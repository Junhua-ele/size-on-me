import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aidgeConfig, generateAidgeImage } from '../ai-try-on/aidge.mjs';
import { moderationConfig } from '../ai-try-on/moderation.mjs';
import { previewAccess, previewQuota } from '../ai-try-on/preview-access.mjs';
import { defaultPoseByClothType } from '../ai-try-on/poses.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.TRY_ON_PORT || 8789);
const origin = 'http://127.0.0.1:' + port;
const prefix = '/ai-try-on/';
const previewFiles = new Set([
  'index.html', 'try-on.css', 'try-on.mjs', 'LICENSE-PoseWear.txt',
  'gallery/sample-model.jpg', 'gallery/olive-knit-top.jpg', 'gallery/olive-knit-top-try-on.jpg',
  'gallery/cognac-crossbody-bag.jpg', 'gallery/cognac-crossbody-bag-try-on.jpg',
  'gallery/gold-hoop-earrings.jpg', 'gallery/gold-hoop-earrings-try-on.jpg',
]);
const maxFileBytes = 8 * 1024 * 1024;
const maxRequestBytes = 2 * maxFileBytes + 64 * 1024;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const provider = aidgeConfig(process.env);
const moderate = moderationConfig(process.env);
const access = previewAccess(process.env.TRY_ON_ACCESS_KEY?.trim());
const ready = Boolean(provider && moderate && access && process.env.TRY_ON_PAUSED !== '1');
const reserve = ready && previewQuota(process.env.TRY_ON_QUOTA_DB || resolve(root, '.aidge-preview-state.sqlite'));
let processing = false;
const mime = {
  '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.json': 'application/json', '.xml': 'application/xml',
};

function fail(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify({ error: { message } }));
}

function sameOrigin(request) {
  return request.headers.origin === origin && (!request.headers['sec-fetch-site'] || request.headers['sec-fetch-site'] === 'same-origin');
}

async function readBody(request, response, limit) {
  if (Number(request.headers['content-length']) > limit) {
    response.setHeader('Connection', 'close');
    return null;
  }
  const parts = [];
  let length = 0;
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    length += part.length;
    if (length > limit) {
      response.setHeader('Connection', 'close');
      return null;
    }
    parts.push(part);
  }
  return Buffer.concat(parts, length);
}

async function session(request, response) {
  if (request.method === 'GET') {
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return response.end(JSON.stringify({ ready, authorized: Boolean(access?.authorized(request)) }));
  }
  if (request.method !== 'POST') return fail(response, 405, 'Use GET or POST.');
  if (!sameOrigin(request)) return fail(response, 403, 'Use the local try-on page.');
  if (!ready) return fail(response, 503, 'Try-on is paused until image safety checks are available.');
  if (request.headers['content-type']?.split(';', 1)[0] !== 'text/plain') return fail(response, 415, 'Unexpected unlock request.');
  const body = await readBody(request, response, 128);
  if (!body) return fail(response, 413, 'Invalid access key length.');
  const result = access.open(body.toString('utf8').trim());
  if (result.error) return fail(response, result.status, result.error);
  response.writeHead(204, { 'Set-Cookie': result.cookie });
  response.end();
}

async function relay(request, response) {
  if (request.method !== 'POST') return fail(response, 405, 'Use POST to generate an image.');
  if (!sameOrigin(request)) return fail(response, 403, 'Use the local try-on page.');
  if (!ready) return fail(response, 503, 'Try-on is paused until image safety checks are available.');
  if (!access.authorized(request)) return fail(response, 401, 'Unlock the local try-on preview first.');

  const contentType = request.headers['content-type'] ?? '';
  if (!contentType.startsWith('multipart/form-data;')) return fail(response, 415, 'Unexpected image request format.');
  if (processing) return fail(response, 429, 'One preview is already running. Wait for it to finish.');
  const retry = reserve();
  if (retry) {
    response.setHeader('Retry-After', retry);
    return fail(response, 429, 'The preview request limit has been reached. Please try again later.');
  }
  processing = true;
  const abort = new AbortController();
  response.once('close', () => abort.abort());
  try {
    const body = await readBody(request, response, maxRequestBytes);
    if (!body) return fail(response, 413, 'The photos are too large.');
    const form = await new Response(body, { headers: { 'Content-Type': contentType } })
    .formData().catch(() => null);
    const fields = ['person', 'product', 'clothType', 'keepPose', 'consent'];
    if (!form || [...form.keys()].some(key => !fields.includes(key)) || fields.some(key => form.getAll(key).length > 1)) {
      return fail(response, 400, 'Unexpected generation request fields.');
    }
    if (form.get('consent') !== '1') return fail(response, 400, 'Confirm that you have permission to use both photos.');
    const images = [form.get('person'), form.get('product')];
    const clothType = form.get('clothType');
    const keepPose = form.get('keepPose');
    if (keepPose != null && keepPose !== '1') return fail(response, 400, 'Invalid pose preference.');
    if (images.some(image => !(image instanceof File) || !imageTypes.has(image.type) || !image.size || image.size > maxFileBytes)
      || !defaultPoseByClothType.has(clothType)) {
      return fail(response, 400, 'Upload two supported photos and choose a supported item type.');
    }
    const poseUrl = keepPose === '1' ? undefined : defaultPoseByClothType.get(clothType);

    const result = await generateAidgeImage({
      ...provider, moderate, images, clothType, poseUrl,
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(poseUrl ? 300_000 : 180_000)]),
    });
    if (result.error) return fail(response, result.status, result.error);
    response.writeHead(200, { 'Content-Type': result.mime, 'Content-Length': result.bytes.length });
    response.end(result.bytes);
  } catch {
    if (!response.destroyed) fail(response, 502, 'The image provider did not respond. Please retry.');
  } finally {
    processing = false;
  }
}

async function serve(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  if (request.headers.host !== new URL(origin).host) return fail(response, 403, 'Use ' + origin + '.');
  const pathname = decodeURIComponent(new URL(request.url, origin).pathname);
  if (pathname === '/ai-try-on' || pathname.startsWith(prefix)) {
    response.setHeader('X-Robots-Tag', 'noindex');
    response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  }
  if (pathname === prefix + 'api/generate') return relay(request, response);
  if (pathname === prefix + 'api/session') return session(request, response);
  if (!['GET', 'HEAD'].includes(request.method)) return fail(response, 405, 'Use GET or HEAD.');
  if (pathname === '/ai-try-on') {
    response.writeHead(308, { Location: prefix });
    return response.end();
  }
  if (pathname.split('/').some(segment => segment.startsWith('.')) || pathname.includes('\\')) {
    return fail(response, 404, 'Page not found.');
  }

  const base = resolve(root, pathname.startsWith(prefix) ? 'ai-try-on' : 'dist');
  const relative = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname.slice(1);
  let file = resolve(base, relative || 'index.html');
  if (!file.startsWith(base + sep) || (base.endsWith(sep + 'ai-try-on') && !previewFiles.has(relative || 'index.html'))) {
    return fail(response, 404, 'Page not found.');
  }
  if (pathname.endsWith('/') && relative) file = resolve(file, 'index.html');
  const information = await stat(file).catch(() => null);
  if (!information?.isFile()) return fail(response, 404, 'Page not found.');
  if (!pathname.startsWith(prefix) && extname(file) === '.html') {
    const html = (await readFile(file, 'utf8')).replace(/<p class="try-on-entry" data-try-on-gallery>.*?<\/p><!--try-on-entry:(.*?)-->/, '$1');
    response.writeHead(200, { 'Content-Type': mime['.html'], 'Content-Length': Buffer.byteLength(html) });
    return response.end(request.method === 'HEAD' ? undefined : html);
  }
  response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': information.size });
  if (request.method === 'HEAD') return response.end();
  const body = createReadStream(file);
  body.on('error', () => response.destroy());
  body.pipe(response);
}

createServer({ requestTimeout: 30_000, headersTimeout: 15_000, connectionsCheckingInterval: 5_000 }, (request, response) => {
  serve(request, response).catch(() => {
    if (!response.headersSent) fail(response, 400, 'Invalid request.');
    else response.destroy();
  });
}).listen(port, '127.0.0.1', () => console.log(origin + prefix));

