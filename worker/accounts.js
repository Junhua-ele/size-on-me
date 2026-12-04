import { EncryptJWT, base64url, createRemoteJWKSet, jwtDecrypt, jwtVerify } from 'jose';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const callback = '/auth/google/callback';
const issuer = 'size-on-me';
const encoder = new TextEncoder();
const oauthSeconds = 600;
const sessionSeconds = 604800;
const routes = new Set(['/auth/google', callback, '/auth/logout', '/api/account']);
const diagnosticCode = value => typeof value === 'string' && /^[A-Za-z0-9_]{1,60}$/.test(value) ? value : 'unknown';

function authConfig(env) {
  const origin = URL.parse(env.AUTH_ORIGIN ?? '');
  const loopback = origin?.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname);
  if (!origin || origin.origin !== env.AUTH_ORIGIN || (origin.protocol !== 'https:' && !loopback)
    || !env.GOOGLE_CLIENT_ID?.endsWith('.apps.googleusercontent.com') || !env.GOOGLE_CLIENT_SECRET
    || !/^[A-Za-z0-9_-]{43}$/.test(env.AUTH_SESSION_KEY ?? '')) return null;
  const prefix = loopback ? '' : '__Host-';
  return { origin: origin.origin, secure: !loopback, key: base64url.decode(env.AUTH_SESSION_KEY),
    flowCookie: prefix + 'som_google_flow', sessionCookie: prefix + 'som_account',
    clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
}

const random = () => base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));

function cookie(name, value, seconds, config) {
  return `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${config.secure ? '; Secure' : ''}`;
}

function readCookie(request, name) {
  return request.headers.get('Cookie')?.split(';').map(piece => piece.trim())
    .find(piece => piece.startsWith(name + '='))?.slice(name.length + 1);
}

function seal(config, audience, data, ttl) {
  return new EncryptJWT(data).setProtectedHeader({ alg:'dir', enc:'A256GCM' })
    .setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + ttl)
    .encrypt(config.key);
}

async function unseal(config, audience, value) {
  if (!value || value.length > 3000) return null;
  try {
    return (await jwtDecrypt(value, config.key, {
      issuer, audience, requiredClaims: ['exp'], keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
    })).payload;
  } catch {
    return null;
  }
}

function privateHeaders() {
  return { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
}

function redirect(path, cookies = []) {
  const headers = new Headers({ ...privateHeaders(), Location: path });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}

function accountJson(data, status = 200) {
  return Response.json(data, { status, headers: privateHeaders() });
}

export async function authenticatedAccountKey(request, env) {
  const config = authConfig(env);
  if (!config || new URL(request.url).origin !== config.origin) return null;
  const session = await unseal(config, 'session', readCookie(request, config.sessionCookie));
  return /^[A-Za-z0-9_-]{43}$/.test(session?.sub ?? '') ? session.sub : null;
}

async function begin(config) {
  const state = random();
  const nonce = random();
  const verifier = random();
  const ticket = await seal(config, 'oauth', { state, nonce, verifier }, oauthSeconds);
  const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.origin + callback, response_type: 'code',
    scope: 'openid email', state, nonce, code_challenge: await digest(verifier), code_challenge_method: 'S256',
  });
  return redirect(authorize.href, [cookie(config.flowCookie, ticket, oauthSeconds, config)]);
}

async function finish(request, env, config) {
  const url = new URL(request.url);
  const cleared = cookie(config.flowCookie, '', 0, config);
  const flow = await unseal(config, 'oauth', readCookie(request, config.flowCookie));
  const failed = reason => redirect('/account/?error=' + reason, [cleared]);
  const code = url.searchParams.get('code');
  if (!flow?.state || url.searchParams.get('state') !== flow.state) return failed('expired');
  if (url.searchParams.has('error')) return failed('cancelled');
  if (!code || code.length > 2048) return failed('invalid');

  let person;
  let stage = 'token_exchange';
  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: config.clientId, client_secret: config.clientSecret,
        redirect_uri: config.origin + callback, code_verifier: flow.verifier, grant_type: 'authorization_code',
      }),
    });
    const tokens = await response.json().catch(() => null);
    if (!response.ok || typeof tokens?.id_token !== 'string' || tokens.id_token.length > 8192) {
      console.warn('Google sign-in token exchange failed', response.status, diagnosticCode(tokens?.error));
      return failed('invalid');
    }
    stage = 'id_token_verification';
    const { payload } = await jwtVerify(tokens.id_token, googleKeys, {
      algorithms: ['RS256'], issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: config.clientId,
      requiredClaims: ['exp', 'iat', 'sub', 'nonce', 'email', 'email_verified'], maxTokenAge: '10m',
    });
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (payload.nonce !== flow.nonce || (audiences.length !== 1 && payload.azp !== config.clientId)
      || (payload.azp != null && payload.azp !== config.clientId) || payload.email_verified !== true
      || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 255
      || typeof payload.email !== 'string' || payload.email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(payload.email)) {
      console.warn('Google sign-in identity claims not accepted');
      return failed('invalid');
    }
    person = payload;
  } catch (error) {
    console.warn('Google sign-in verification failed', stage, diagnosticCode(error?.code ?? error?.name), diagnosticCode(error?.claim));
    return failed('invalid');
  }

  const key = await digest('size-on-me/google\0' + person.sub);
  try {
    await env.DB.prepare(`INSERT INTO accounts (google_key, email) VALUES (?, ?)
      ON CONFLICT(google_key) DO UPDATE SET email = excluded.email`).bind(key, person.email).run();
  } catch {
    console.error('Account storage unavailable');
    return failed('storage');
  }
  const session = await seal(config, 'session', { sub: key }, sessionSeconds);
  return redirect('/account/', [cleared, cookie(config.sessionCookie, session, sessionSeconds, config)]);
}

export async function accountRoute(request, env) {
  const url = new URL(request.url);
  if (!routes.has(url.pathname)) return null;
  const method = url.pathname === '/auth/logout' ? 'POST' : 'GET';
  if (request.method !== method) return new Response(null, { status: 405, headers: { ...privateHeaders(), Allow: method } });

  const config = authConfig(env);
  const configured = Boolean(config && env.DB && url.origin === config.origin);
  if (!configured) {
    return url.pathname === '/api/account' ? accountJson({ googleSignInAvailable: false, account: null })
      : redirect('/account/?error=unavailable');
  }
  if (url.pathname === '/auth/google') return begin(config);
  if (url.pathname === callback) return finish(request, env, config);
  if (url.pathname === '/auth/logout') {
    if (request.headers.get('Origin') !== config.origin || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
      return accountJson({ error: 'invalid_origin' }, 403);
    }
    return redirect('/account/', [cookie(config.sessionCookie, '', 0, config), cookie(config.flowCookie, '', 0, config)]);
  }

  const key = await authenticatedAccountKey(request, env);
  if (!key) return accountJson({ googleSignInAvailable: true, account: null });
  try {
    const stored = await env.DB.prepare(`SELECT email, is_subscribed, subscription_tier, remaining_uses, billing_paid_until, free_try_on_used
      FROM accounts WHERE google_key = ?`).bind(key).first();
    const expired = stored?.billing_paid_until != null && stored.billing_paid_until <= Date.now();
    const subscribed = !expired && stored?.is_subscribed === 1;
    const account = stored ? { email: stored.email, subscribed, tier: expired ? 'free' : stored.subscription_tier,
      remainingUses: subscribed ? stored.remaining_uses : env.TRY_ON_ENABLED === 'true' ? 1 - stored.free_try_on_used : 0 } : null;
    return accountJson({ googleSignInAvailable: true, account });
  } catch {
    console.error('Account storage unavailable');
    return accountJson({ error: 'storage_unavailable' }, 503);
  }
}
