const endpoint = 'https://aidge.cn-beijing.aliyuncs.com/';
const emptyBodyHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

export async function aidgeCall(job, modelUrl, parameters) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ Format: 'JSON', ModelImageUrl: modelUrl, Resolution: '1K', ...parameters });
  const response = await fetch(url, {
    method: 'POST', redirect: 'manual', signal: job.signal,
    headers: { Authorization: 'Bearer ' + job.key, Accept: 'application/json', 'x-acs-action': 'AiTryOn',
      'x-acs-version': '2026-04-28', 'x-acs-date': new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      'x-acs-signature-nonce': crypto.randomUUID(), 'x-acs-content-sha256': emptyBodyHash },
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data?.Success !== false && aidgeImageUrl(data?.Data?.ImageUrl)) return data.Data.ImageUrl;
  console.warn('Aidge try-on failed', response.status);
  return null;
}

export function aidgeImageUrl(address) {
  if (typeof address !== 'string') return null;
  const url = URL.parse(address);
  return url?.protocol === 'https:' && !url.username && !url.password && !url.port
    && /^[a-z0-9][a-z0-9-]*\.oss(?:-[a-z0-9-]+)?\.aliyuncs\.com$/.test(url.hostname) ? url : null;
}
