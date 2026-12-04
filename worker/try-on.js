import { aidgeCall, aidgeImageUrl } from '../ai-try-on/aidge-api.mjs';
import { moderationConfig } from '../ai-try-on/moderation.mjs';
import { defaultPoseByClothType } from '../ai-try-on/poses.mjs';
import { authenticatedAccountKey } from './accounts.js';
import { tryOnStorage } from './oss.js';

const lease = 5 * 60_000;
const hour = 60 * 60_000;
const day = 24 * hour;
const maxFile = 4 * 1024 * 1024;
const maxRequest = 2 * maxFile + 16 * 1024;
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (data, status = 200) => Response.json(data, { status, headers });
const fail = (status, message) => json({ error: { message } }, status);

function config(env) {
  if (env.TRY_ON_ENABLED !== 'true' || !env.DB || !env.AIDGE_API_KEY?.trim()) return null;
  const oss = tryOnStorage(env);
  const moderate = moderationConfig(env);
  return oss && moderate ? { oss, moderate, key: env.AIDGE_API_KEY.trim() } : null;
}

export const tryOnReady = env => Boolean(config(env));

async function readBytes(source, limit) {
  if (!source.body || Number(source.headers.get('Content-Length')) > limit) return null;
  const parts = [];
  let size = 0;
  for await (const part of source.body) {
    size += part.length;
    if (size > limit) return null;
    parts.push(part);
  }
  return new Blob(parts);
}

function jpegSize(bytes) {
  if (bytes[0] !== 255 || bytes[1] !== 216) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 2; i + 8 < bytes.length;) {
    if (bytes[i++] !== 255) return false;
    while (bytes[i] === 255) i++;
    const marker = bytes[i++];
    if (i + 7 >= bytes.length || marker === 218 || marker === 217) return false;
    const length = view.getUint16(i);
    if (length < 2 || i + length > bytes.length) return false;
    if ([192, 193, 194].includes(marker) && length >= 8) {
      return [view.getUint16(i + 3), view.getUint16(i + 5)].every(n => n >= 256 && n <= 2048);
    }
    i += length;
  }
  return false;
}

async function readInput(request) {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.startsWith('multipart/form-data;')) return null;
  const bytes = await readBytes(request, maxRequest);
  if (!bytes) return null;
  const form = await new Response(bytes, { headers: { 'Content-Type': contentType } }).formData().catch(() => null);
  const fields = ['person', 'product', 'clothType', 'keepPose', 'consent'];
  if (!form || [...form.keys()].some(key => !fields.includes(key)) || fields.some(key => form.getAll(key).length > 1)) return null;
  const clothType = form.get('clothType');
  const keepPose = form.get('keepPose');
  if (form.get('consent') !== '1' || !defaultPoseByClothType.has(clothType) || (keepPose !== null && keepPose !== '1')) return null;
  const files = [form.get('person'), form.get('product')];
  if (files.some(file => !(file instanceof File) || file.type !== 'image/jpeg' || !file.size || file.size > maxFile)) return null;
  const photos = await Promise.all(files.map(async file => new Uint8Array(await file.arrayBuffer())));
  if (!photos.every(jpegSize)) return null;
  return { clothType, keepPose: keepPose === '1', photos };
}

const expiredJobs = (db, key, now) => db.prepare(`UPDATE try_on_jobs SET state = 'refunded'
  WHERE google_key = ? AND state = 'reserved' AND started_at < ?`).bind(key, now - lease);
const paid = 'is_subscribed = 1 AND subscription_tier IN (\'plus\', \'pro\') AND billing_paid_until > ?';

async function balance(db, key) {
  const now = Date.now();
  const [, rows] = await db.batch([expiredJobs(db, key, now), db.prepare(`SELECT
    CASE WHEN ${paid} THEN 1 ELSE 0 END AS paid, remaining_uses, free_try_on_used
    FROM accounts WHERE google_key = ?`).bind(now, key)]);
  const row = rows.results[0];
  return row && { paid: Boolean(row.paid), remaining: row.paid ? row.remaining_uses : 1 - row.free_try_on_used };
}

async function reserve(env, key, id, cost) {
  const now = Date.now();
  const cap = Number(env.TRY_ON_DAILY_LIMIT ?? 100);
  const limit = Number.isInteger(cap) && cap > 0 && cap <= 1000 ? cap : 100;
  const [, inserted] = await env.DB.batch([expiredJobs(env.DB, key, now), env.DB.prepare(`
    INSERT INTO try_on_jobs (id, google_key, cost, source, billing_order_id, billing_paid_until, started_at)
    SELECT ?, google_key, ?, CASE WHEN ${paid} THEN 'paid' ELSE 'free' END, billing_order_id, billing_paid_until, ?
    FROM accounts WHERE google_key = ? AND CASE WHEN ${paid} THEN remaining_uses >= ? ELSE free_try_on_used = 0 AND ? = 1 END
      AND NOT EXISTS (SELECT 1 FROM try_on_jobs WHERE google_key = ? AND state = 'reserved')
      AND (SELECT COUNT(*) FROM try_on_jobs WHERE google_key = ? AND started_at > ?) < 12
      AND (SELECT COUNT(*) FROM try_on_jobs WHERE started_at > ?) < ?
    RETURNING id`).bind(id, cost, now, now, key, now, cost, cost, key, key, now-hour, now-day, limit)]);
  return Boolean(inserted.results.length);
}

async function generate(provider, input, signal) {
  const objects = [];
  const folder = `try-on-temp/${crypto.randomUUID()}/`;
  async function stage(bytes, type) {
    const object = folder + objects.length + '.img';
    objects.push(object);
    await provider.oss.put(object, bytes, type, signal);
    return provider.oss.normalizedUrl(object);
  }
  async function check(urls) {
    const result = await Promise.allSettled(urls.map(url => provider.moderate(url, signal)));
    if (result.some(r => r.value === 'blocked')) return fail(422, 'An image did not pass the content policy. Choose different photos.');
    if (!result.every(r => r.value === 'allowed')) return fail(503, 'Image safety checks are temporarily unavailable.');
  }
  async function stageResult(address) {
    const url = aidgeImageUrl(address);
    if (!url) throw new Error('Missing output image');
    const response = await fetch(url, { redirect: 'manual', signal });
    const type = response.headers.get('Content-Type')?.split(';')[0];
    if (!response.ok || !['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'].includes(type)) {
      await response.body?.cancel();
      throw new Error('Invalid output image');
    }
    const bytes = await readBytes(response, 16 * 1024 * 1024);
    if (!bytes?.size) throw new Error('Output image could not be read');
    return stage(bytes, type);
  }
  try {
    const uploads = await Promise.allSettled(input.photos.map(bytes => stage(bytes, 'image/jpeg')));
    if (uploads.some(result => result.status !== 'fulfilled')) throw new Error('Image staging failed');
    const [person, product] = uploads.map(result => result.value);
    const blocked = await check([person, product]);
    if (blocked) return blocked;
    const job = { key: provider.key, signal };
    const first = await aidgeCall(job, person, { ClothImageUrl: product, ClothType: input.clothType, TryonType: 'singletryon', Mode: 'lite' });
    let output = await stageResult(first);
    const firstReview = await check([output]);
    if (firstReview) return firstReview;
    if (!input.keepPose) {
      output = await stageResult(await aidgeCall(job, output, { PoseTemplateUrl: defaultPoseByClothType.get(input.clothType) }));
      const poseReview = await check([output]);
      if (poseReview) return poseReview;
    }
    const response = await fetch(output, { redirect: 'manual', signal });
    const bytes = response.ok && response.headers.get('Content-Type')?.split(';')[0] === 'image/jpeg'
      ? await readBytes(response, 16 * 1024 * 1024) : null;
    if (!bytes?.size) throw new Error('Normalized output unavailable');
    return new Response(bytes, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
  } finally {
    const cleanup = await Promise.allSettled(objects.map(object => provider.oss.delete(object)));
    if (cleanup.some(result => result.status === 'rejected')) console.warn('Temporary try-on cleanup failed');
  }
}

export async function tryOnRoute(request, env) {
  const url = new URL(request.url);
  const session = url.pathname === '/ai-try-on/api/session';
  if (!session && url.pathname !== '/ai-try-on/api/generate') return null;
  const method = session ? 'GET' : 'POST';
  if (request.method !== method) return fail(405, `Use ${method} for this endpoint.`);
  const provider = config(env);
  if (!provider) return session ? json({ ready: false }) : fail(503, 'AI try-on is temporarily unavailable.');
  if (url.origin !== env.AUTH_ORIGIN || (!session && (request.headers.get('Origin') !== url.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site'))) {
    return fail(403, 'Use the Size on Me website to try on an item.');
  }
  const key = await authenticatedAccountKey(request, env);
  if (!key) return session ? json({ ready: true, authorized: false }) : fail(401, 'Sign in with Google to use AI try-on.');
  try {
    if (session) {
      const available = await balance(env.DB, key);
      return json({ ready: true, authorized: Boolean(available), ...available });
    }
    const input = await readInput(request);
    if (!input) return fail(400, 'Upload two valid photos and confirm you have permission to use them.');
    const cost = input.keepPose ? 1 : 2;
    const id = crypto.randomUUID();
    if (!await reserve(env, key, id, cost)) {
      const available = await balance(env.DB, key);
      if (!available || available.remaining < cost) return fail(402, 'You need more credits for this try-on.');
      return fail(429, 'Try-on is busy or a request limit has been reached. Try again later.');
    }
    let result;
    try {
      result = await generate(provider, input, AbortSignal.any([request.signal, AbortSignal.timeout(250_000)]));
    } catch (error) {
      console.warn('Try-on generation failed', error?.name, error?.message?.startsWith('OSS ') ? error.message : 'provider or image error');
      result = fail(502, 'The image provider could not complete this try-on. Please retry.');
    }
    const finalized = await env.DB.prepare(`UPDATE try_on_jobs SET state = ? WHERE id = ? AND state = 'reserved'`)
      .bind(result.ok && !request.signal.aborted ? 'complete' : 'refunded', id).run();
    if (!finalized.meta.changes) return fail(503, 'This request expired. Please retry.');
    return result;
  } catch {
    console.warn('Try-on account storage unavailable');
    return fail(503, 'Try-on is temporarily unavailable.');
  }
}
