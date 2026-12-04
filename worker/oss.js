import { createHash, createHmac } from 'node:crypto';

const version = 'OSS4-HMAC-SHA256';
const unsigned = 'UNSIGNED-PAYLOAD';
const encode = value => encodeURIComponent(value).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const query = fields => Object.keys(fields).sort().map(key => `${encode(key)}=${encode(fields[key])}`).join('&');
const hmac = (key, input) => createHmac('sha256', key).update(input);

export function tryOnStorage(env) {
  const bucket = env.OSS_BUCKET?.trim();
  const region = env.OSS_REGION?.trim()?.replace(/^oss-/, '');
  const id = env.OSS_ACCESS_KEY_ID?.trim();
  const secret = env.OSS_ACCESS_KEY_SECRET?.trim();
  const token = env.OSS_STS_TOKEN?.trim();
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket ?? '') || !/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(region ?? '') || !id || !secret) return null;
  const host = `https://${bucket}.oss-${region}.aliyuncs.com/`;
  const date = () => new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const scope = time => `${time.slice(0, 8)}/${region}/oss/aliyun_v4_request`;

  function signature(method, object, time, fields, headers) {
    const canonicalHeaders = Object.keys(headers).sort().map(key => `${key}:${headers[key]}\n`).join('');
    const canonical = [method, `/${bucket}/${object}`, query(fields), canonicalHeaders, '', unsigned].join('\n');
    const text = [version, time, scope(time), createHash('sha256').update(canonical).digest('hex')].join('\n');
    const dayKey = hmac('aliyun_v4' + secret, time.slice(0, 8)).digest();
    const regional = hmac(dayKey, region).digest();
    return hmac(hmac(hmac(regional, 'oss').digest(), 'aliyun_v4_request').digest(), text).digest('hex');
  }

  async function request(method, object, body, mime, signal) {
    const time = date();
    const headers = { 'x-oss-date': time, 'x-oss-content-sha256': unsigned };
    if (mime) headers['content-type'] = mime;
    if (token) headers['x-oss-security-token'] = token;
    const signed = signature(method, object, time, {}, headers);
    const response = await fetch(host + object, { method, body, redirect: 'manual',
      signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(15_000)]),
      headers: { ...headers, Authorization: `${version} Credential=${id}/${scope(time)},Signature=${signed}` } });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`OSS ${method} returned ${response.status}`);
  }

  return {
    put: (object, bytes, mime, signal) => request('PUT', object, bytes, mime, signal),
    delete: object => request('DELETE', object),
    normalizedUrl(object) {
      const time = date();
      const fields = { 'x-oss-credential': `${id}/${scope(time)}`, 'x-oss-date': time, 'x-oss-expires': 300,
        'x-oss-signature-version': version, 'x-oss-process': 'image/format,jpg' };
      if (token) fields['x-oss-security-token'] = token;
      fields['x-oss-signature'] = signature('GET', object, time, fields, {});
      return host + object + '?' + query(fields);
    },
  };
}
