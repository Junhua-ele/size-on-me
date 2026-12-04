import { createHmac, randomUUID } from 'node:crypto';

const supportedRegions = new Set(['cn-beijing', 'cn-shanghai', 'cn-hangzhou', 'cn-shenzhen']);
const encode = value => encodeURIComponent(value).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());

export function moderationConfig(env) {
  const id = env.GREEN_ACCESS_KEY_ID?.trim();
  const secret = env.GREEN_ACCESS_KEY_SECRET?.trim();
  const region = env.GREEN_REGION?.trim() || 'cn-beijing';
  if (!id || !secret || !supportedRegions.has(region)) return null;

  return async (imageUrl, signal) => {
    const fields = {
      AccessKeyId: id, Action: 'ImageModeration', Format: 'JSON', Version: '2022-03-02',
      SignatureMethod: 'HMAC-SHA1', SignatureVersion: '1.0', SignatureNonce: randomUUID(),
      Timestamp: new Date().toISOString().split('.')[0] + 'Z', Service: 'baselineCheck',
      ServiceParameters: JSON.stringify({ imageUrl, dataId: randomUUID() }),
    };
    const token = env.GREEN_STS_TOKEN?.trim();
    if (token) fields.SecurityToken = token;
    const query = Object.keys(fields).sort().map(key => encode(key) + '=' + encode(fields[key])).join('&');
    const signature = createHmac('sha1', secret + '&').update('POST&%2F&' + encode(query)).digest('base64');
    const response = await fetch('https://green-cip.' + region + '.aliyuncs.com/', {
      method: 'POST', redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: query + '&Signature=' + encode(signature),
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    const body = await response.json().catch(() => null);
    const result = body?.Data?.Result;
    if (!response.ok || Number(body?.Code) !== 200 || !Array.isArray(result) || !result.length
      || result.some(item => typeof item?.Label !== 'string' || !item.Label)) return 'unavailable';
    if (body.Data.RiskLevel && body.Data.RiskLevel !== 'none') return 'blocked';
    return result.every(item => item.Label === 'nonLabel' && (!item.RiskLevel || item.RiskLevel === 'none'))
      ? 'allowed' : 'blocked';
  };
}
