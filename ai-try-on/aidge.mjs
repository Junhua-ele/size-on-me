import { randomUUID } from 'node:crypto';
import OSS from 'ali-oss';
import sharp from 'sharp';

const aidgeEndpoint = 'https://aidge.cn-beijing.aliyuncs.com/';
const emptyBodyHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const maxResultBytes = 16 * 1024 * 1024;
const minSide = 256;
const maxSide = 2049;

function imageType(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function normalizePhoto(bytes, declaredType) {
  const type = imageType(bytes);
  if (!type || (declaredType && type !== declaredType)) return null;
  try {
    const image = sharp(bytes, { limitInputPixels: maxSide ** 2, failOn: 'warning' });
    const { width, height, pages = 1 } = await image.metadata();
    if (pages !== 1 || ![width, height].every(side => side >= minSide && side <= maxSide)) return null;
    // Encode one metadata-free frame. The moderator, Aidge and the browser see these same pixels.
    return await image.autoOrient().flatten({ background: '#ffffff' }).jpeg({ quality: 93 }).toBuffer();
  } catch {
    return null;
  }
}
export function aidgeConfig(env) {
  const key = env.AIDGE_API_KEY?.trim();
  const region = env.OSS_REGION?.trim() || 'oss-cn-beijing';
  const bucket = env.OSS_BUCKET?.trim();
  const accessKeyId = env.OSS_ACCESS_KEY_ID?.trim();
  const accessKeySecret = env.OSS_ACCESS_KEY_SECRET?.trim();
  if (!key || !bucket || !accessKeyId || !accessKeySecret) return null;
  return {
    key,
    oss: new OSS({
      accessKeyId, accessKeySecret, region, bucket, secure: true, authorizationV4: true,
      stsToken: env.OSS_STS_TOKEN?.trim() || undefined, timeout: 15000,
    }),
  };
}

async function aidgeCall(job, modelUrl, parameters) {
  const url = new URL(aidgeEndpoint);
  url.search = new URLSearchParams({
    Format: 'JSON', ModelImageUrl: modelUrl, Resolution: '1K', ...parameters,
  });
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + job.key,
      Accept: 'application/json',
      'x-acs-action': 'AiTryOn',
      'x-acs-version': '2026-04-28',
      'x-acs-date': new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      'x-acs-signature-nonce': randomUUID(),
      'x-acs-content-sha256': emptyBodyHash,
    },
    redirect: 'error',
    signal: job.signal,
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data?.Success !== false && data?.Data?.ImageUrl) return { imageUrl: data.Data.ImageUrl };
  const code = typeof data?.Code === 'string' ? data.Code : '';
  if (response.status === 429 || /throttl|quota|rate.?limit/i.test(code)) {
    return { status: 429, error: 'Aidge is busy or its quota was reached. Please try later.' };
  }
  if ([401, 403].includes(response.status) || /unauthor|denied|invalid.*key/i.test(code)) {
    return { status: 502, error: 'Aidge did not authorize this request. Check the server API key and AiTryOn permissions.' };
  }
  if (/invalidparameter|input.*block|image.*format/i.test(code)) {
    return { status: 422, error: 'Aidge could not use these photos. Try clearer photos of the person and a single item.' };
  }
  return { status: 502, error: 'Aidge could not produce an image. Please try again.' };
}

function aidgeImageUrl(address) {
  const url = URL.parse(address);
  return url?.protocol === 'https:' && !url.username && !url.password && !url.port
    && /^[a-z0-9][a-z0-9-]*\.oss(?:-[a-z0-9-]+)?\.aliyuncs\.com$/.test(url.hostname) ? url : null;
}

async function downloadResult(address, signal) {
  const url = aidgeImageUrl(address);
  if (!url) return { status: 502, error: 'Aidge returned an unexpected image address.' };
  const response = await fetch(url, { redirect: 'error', signal });
  const mime = response.headers.get('content-type')?.split(';', 1)[0];
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxResultBytes) {
    await response.body?.cancel();
    return { status: 502, error: 'Could not download the Aidge result.' };
  }

  const parts = [];
  let length = 0;
  for await (const part of response.body) {
    length += part.length;
    if (length > maxResultBytes) return { status: 502, error: 'The Aidge result is too large.' };
    parts.push(part);
  }
  const bytes = await normalizePhoto(Buffer.concat(parts, length), mime === 'application/octet-stream' ? null : mime);
  if (!bytes) {
    return { status: 502, error: 'Aidge returned an invalid image.' };
  }
  return { bytes, mime: 'image/jpeg' };
}

async function moderationError(job, urls, phase) {
  const reviews = await Promise.allSettled(urls.map(url => job.moderate(url, job.signal)));
  if (reviews.some(result => result.status === 'fulfilled' && result.value === 'blocked')) {
    console.warn('Try-on moderation blocked ' + phase + '.');
    return { status: 422, error: phase === 'upload' ? 'A photo did not pass the content policy. Choose appropriate photos and try again.'
      : 'The generated preview did not pass the content policy. Choose different photos and try again.' };
  }
  if (!reviews.every(result => result.status === 'fulfilled' && result.value === 'allowed')) {
    console.warn('Try-on moderation unavailable for ' + phase + '.');
    return { status: 503, error: 'Image safety checks are unavailable. Please try again later.' };
  }
}

export async function generateAidgeImage(job) {
  if (typeof job.moderate !== 'function') return { status: 503, error: 'Image safety checks are unavailable.' };
  const folder = 'try-on-temp/' + randomUUID();
  const objects = [];
  const stagePhoto = async (name, bytes) => {
    job.signal.throwIfAborted();
    const object = folder + '/' + name + '.jpg';
    objects.push(object);
    await job.oss.put(object, bytes, { mime: 'image/jpeg', headers: { 'Cache-Control': 'no-store' } });
    return job.oss.signatureUrlV4('GET', 300, {}, object);
  };
  const reviewResult = async (address, name) => {
    const image = await downloadResult(address, job.signal);
    if (image.error) return image;
    const url = await stagePhoto(name, image.bytes);
    return await moderationError(job, [url], name) || { ...image, url };
  };
  try {
    const photos = await Promise.all(job.images.map(async image => normalizePhoto(Buffer.from(await image.arrayBuffer()), image.type)));
    if (photos.some(image => !image)) return { status: 422, error: 'Upload valid single-frame JPG, PNG or WebP photos with sides between 256 and 2049 pixels.' };
    const uploads = await Promise.allSettled(photos.map((image, index) => stagePhoto(['person', 'product'][index], image)));
    if (uploads.some(upload => upload.status === 'rejected')) {
      return { status: 502, error: 'Photo upload failed. Check the server’s OSS bucket and credentials.' };
    }
    job.signal.throwIfAborted();
    const [modelUrl, productUrl] = uploads.map(upload => upload.value);
    const inputReview = await moderationError(job, [modelUrl, productUrl], 'upload');
    if (inputReview) return inputReview;
    job.signal.throwIfAborted();
    const result = await aidgeCall(job, modelUrl, {
      ClothImageUrl: productUrl, ClothType: job.clothType, TryonType: 'singletryon', Mode: 'lite',
    });
    if (result.error) return result;
    const reviewed = await reviewResult(result.imageUrl, 'try-on');
    if (reviewed.error || !job.poseUrl) return reviewed;
    job.signal.throwIfAborted();
    const posed = await aidgeCall(job, reviewed.url, { PoseTemplateUrl: job.poseUrl });
    if (posed.error) return { ...posed, error: 'Pose change failed. ' + posed.error };
    return await reviewResult(posed.imageUrl, 'posed-result');
  } finally {
    const cleanup = await Promise.allSettled(objects.map(object => job.oss.delete(object)));
    if (cleanup.some(item => item.status === 'rejected')) console.warn('Aidge preview could not remove all temporary OSS uploads.');
  }
}

