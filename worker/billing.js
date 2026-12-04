import { TaxCategory, WaffoPancake, WebhookEventType, verifyWebhook } from '@waffo/pancake-ts';
import { plans } from '../dist/plans.mjs';
import { authenticatedAccountKey } from './accounts.js';
import { tryOnReady } from './try-on.js';

const paths = new Map([
  ['/api/billing', 'GET'], ['/api/billing/checkout', 'POST'],
  ['/api/billing/portal', 'POST'], ['/api/webhooks/waffo', 'POST'],
]);
const orderEvents = new Set([
  WebhookEventType.SubscriptionActivated, WebhookEventType.SubscriptionRenewed,
  WebhookEventType.SubscriptionRecovered, WebhookEventType.SubscriptionCanceled,
]);
const reference = /^som_[a-f0-9-]{36}$/;
const shortId = (value, prefix) => new RegExp(`^${prefix}_[A-Za-z0-9]{22}$`).test(value ?? '');
const sessionSeconds = 20 * 60;
const privateHeaders = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers: privateHeaders });

function settings(env) {
  const origin = URL.parse(env.AUTH_ORIGIN ?? '');
  const local = ['localhost', '127.0.0.1'].includes(origin?.hostname);
  const mode = env.WAFFO_MODE;
  if (!origin || origin.origin !== env.AUTH_ORIGIN || !env.DB || !shortId(env.WAFFO_STORE_ID, 'STO')
    || (local ? mode !== 'test' : mode !== 'prod' || origin.protocol !== 'https:')) return null;
  const products = { plus: env.WAFFO_PLUS_PRODUCT_ID, pro: env.WAFFO_PRO_PRODUCT_ID };
  const apiReady = shortId(env.WAFFO_MERCHANT_ID, 'MER') && Boolean(env.WAFFO_PRIVATE_KEY);
  const checkout = apiReady && env.WAFFO_CHECKOUT_ENABLED === 'true' && products.plus !== products.pro
    && (local || tryOnReady(env))
    && Object.values(products).every(id => shortId(id, 'PROD'));
  return { origin: origin.origin, local, mode, products, apiReady, checkout, storeId: env.WAFFO_STORE_ID };
}

function merchant(env) {
  return new WaffoPancake({ merchantId: env.WAFFO_MERCHANT_ID, privateKey: env.WAFFO_PRIVATE_KEY,
    fetch: (url, options) => fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(10_000) }) });
}

function hostedUrl(value, ...domains) {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  if (!url || !domains.some(domain => url.origin === `https://${domain}`)
    || url.username || url.password || !url.hash.startsWith('#token=')) {
    throw new Error('Unexpected Waffo destination');
  }
  return url.href;
}

async function readBody(request, maxBytes) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBytes) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let bytes = 0;
  let body = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return body + decoder.decode();
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

async function checkout(request, env, config, key) {
  if (!config.checkout) return json({ error: 'checkout_unavailable' }, 503);
  const raw = await readBody(request, 1024);
  let tier;
  try { tier = JSON.parse(raw)?.tier; } catch { return json({ error: 'invalid_plan' }, 400); }
  if (tier !== 'plus' && tier !== 'pro') return json({ error: 'invalid_plan' }, 400);

  const now = Date.now();
  const resumeUntil = now + (sessionSeconds - 10) * 1000;
  const [block, , current] = await env.DB.batch([
    env.DB.prepare(`SELECT 1 FROM waffo_orders o JOIN waffo_checkouts c ON c.id = o.checkout_id
      WHERE o.google_key = ? AND c.store_id = ? AND c.mode = ? AND o.terminated = 0 LIMIT 1`)
      .bind(key, config.storeId, config.mode),
    env.DB.prepare(`INSERT INTO waffo_checkouts
      (id, google_key, store_id, mode, tier, product_id, resumable_until, blocked_until)
      SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (
        SELECT 1 FROM waffo_checkouts WHERE google_key = ? AND store_id = ? AND mode = ? AND blocked_until > ?
      ) AND NOT EXISTS (
        SELECT 1 FROM waffo_orders o JOIN waffo_checkouts c ON c.id = o.checkout_id
        WHERE o.google_key = ? AND c.store_id = ? AND c.mode = ? AND o.terminated = 0
      )`).bind(`som_${crypto.randomUUID()}`, key, config.storeId, config.mode, tier, config.products[tier],
      resumeUntil, now + (sessionSeconds + 120) * 1000, key, config.storeId, config.mode, now,
      key, config.storeId, config.mode),
    env.DB.prepare(`SELECT id, tier, product_id, resumable_until, session_created FROM waffo_checkouts
      WHERE google_key = ? AND store_id = ? AND mode = ? AND blocked_until > ? LIMIT 1`)
      .bind(key, config.storeId, config.mode, now),
  ]);
  if (block.results.length) return json({ error: 'manage_subscription' }, 409);
  const attempt = current.results[0];
  // Start an upstream session only in the first minute so it expires before this account's checkout hold.
  const tooLateToStart = attempt && !attempt.session_created && attempt.resumable_until - now < (sessionSeconds - 70) * 1000;
  if (!attempt || attempt.tier !== tier || attempt.resumable_until <= now || tooLateToStart) {
    return json({ error: 'checkout_in_progress', tier: attempt?.tier }, 409);
  }

  const session = await merchant(env).checkout.authenticated.create({
    productId: attempt.product_id, currency: 'USD', buyerIdentity: key,
    ...(config.local ? {} : { successUrl: `${config.origin}/account/?checkout=returned` }),
    orderMerchantExternalId: attempt.id,
    priceSnapshot: { amount: plans[tier].price, taxCategory: TaxCategory.SaaS },
    expiresInSeconds: sessionSeconds, withTrial: false, allowPromotionCodes: false,
  }, { idempotencyKey: `${env.WAFFO_MERCHANT_ID}-${attempt.id}` });
  const url = hostedUrl(session.checkoutUrl, 'pancake.waffo.ai', 'checkout.waffo.ai');
  if (!attempt.session_created) await env.DB.prepare(`UPDATE waffo_checkouts SET session_created = 1 WHERE id = ?`).bind(attempt.id).run();
  return json({ url });
}

async function saveOrder(env, config, event) {
  const data = event.data;
  const canceled = event.eventType === WebhookEventType.SubscriptionCanceled;
  const start = Date.parse(data?.currentPeriodStart);
  const end = Date.parse(data?.currentPeriodEnd);
  if (!shortId(data?.orderId, 'ORD') || !Number.isFinite(start) || !Number.isFinite(end) || end <= start
    || data.currency !== 'USD' || data.billingPeriod !== 'monthly') return json({ error: 'invalid_event' }, 400);

  const linked = await env.DB.prepare(`SELECT c.* FROM waffo_checkouts c LEFT JOIN waffo_orders o ON o.checkout_id = c.id
    WHERE c.store_id = ? AND c.mode = ? AND (o.order_id = ? OR c.id = ?)
    ORDER BY (o.order_id = ?) DESC LIMIT 1`).bind(config.storeId, config.mode, data.orderId,
    reference.test(data.orderMerchantExternalId ?? '') ? data.orderMerchantExternalId : '', data.orderId).first();
  // A store can send events from other sales channels. Only this app's checkout references grant an entitlement.
  if (!linked) return json({ ok: true });
  if (data.merchantProvidedBuyerIdentity && data.merchantProvidedBuyerIdentity !== linked.google_key) {
    return json({ error: 'wrong_buyer' }, 400);
  }

  const delivery = crypto.randomUUID();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO waffo_events (store_id, mode, event_type, event_id, delivery_id) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (store_id, mode, event_type, event_id) DO NOTHING`)
      .bind(config.storeId, config.mode, event.eventType, event.eventId, delivery),
    env.DB.prepare(`INSERT INTO waffo_orders (order_id, checkout_id, google_key, tier, started_at, paid_until, terminated)
      SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (
        SELECT 1 FROM waffo_events WHERE store_id = ? AND mode = ? AND event_type = ? AND event_id = ? AND delivery_id = ?
      ) ON CONFLICT (order_id) DO UPDATE SET
        paid_until = MAX(waffo_orders.paid_until, excluded.paid_until),
        terminated = MAX(waffo_orders.terminated, excluded.terminated)
      WHERE waffo_orders.checkout_id = excluded.checkout_id`)
      .bind(data.orderId, linked.id, linked.google_key, linked.tier, start, end, Number(canceled),
        config.storeId, config.mode, event.eventType, event.eventId, delivery),
    env.DB.prepare(`WITH current_order AS (
        SELECT o.order_id, o.tier, o.paid_until FROM waffo_orders o JOIN waffo_checkouts c ON c.id = o.checkout_id
        WHERE o.google_key = ? AND c.store_id = ? AND c.mode = ? AND o.terminated = 0 AND o.paid_until > ?
        ORDER BY o.paid_until DESC, o.started_at DESC, o.order_id LIMIT 1
      ) UPDATE accounts SET
        is_subscribed = EXISTS (SELECT 1 FROM current_order),
        subscription_tier = COALESCE((SELECT tier FROM current_order), 'free'),
        remaining_uses = CASE
          WHEN NOT EXISTS (SELECT 1 FROM current_order) THEN 0
          WHEN billing_order_id = (SELECT order_id FROM current_order)
            AND billing_paid_until = (SELECT paid_until FROM current_order) THEN remaining_uses
          WHEN (SELECT tier FROM current_order) = 'plus' THEN ? ELSE ? END,
        billing_order_id = (SELECT order_id FROM current_order), billing_paid_until = (SELECT paid_until FROM current_order)
      WHERE google_key = ? AND EXISTS (
        SELECT 1 FROM waffo_events WHERE store_id = ? AND mode = ? AND event_type = ? AND event_id = ? AND delivery_id = ?
      )`).bind(linked.google_key, config.storeId, config.mode, now, plans.plus.credits, plans.pro.credits, linked.google_key,
        config.storeId, config.mode, event.eventType, event.eventId, delivery),
  ]);
  return json({ ok: true });
}

async function webhook(request, env, config) {
  if (!config) return json({ error: 'billing_unavailable' }, 503);
  let event;
  try {
    const raw = await readBody(request, 128 * 1024);
    if (raw === null) return json({ error: 'invalid_body' }, 413);
    const localKey = config.local && env.WAFFO_TEST_WEBHOOK_PUBLIC_KEY;
    event = verifyWebhook(raw, request.headers.get('X-Waffo-Signature'),
      localKey ? { publicKey: localKey } : { environment: config.mode });
  } catch {
    return json({ error: 'invalid_signature' }, 401);
  }
  if (event?.storeId !== config.storeId || event.mode !== config.mode) return json({ error: 'wrong_webhook_scope' }, 403);
  if (!orderEvents.has(event.eventType)) return json({ ok: true });
  if (typeof event.eventId !== 'string' || !event.eventId || event.eventId.length > 160) {
    return json({ error: 'invalid_event' }, 400);
  }
  return saveOrder(env, config, event);
}

export async function billingRoute(request, env) {
  const url = new URL(request.url);
  const method = paths.get(url.pathname);
  if (!method) return null;
  if (request.method !== method) return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: method } });
  const config = settings(env);
  const isWebhook = url.pathname === '/api/webhooks/waffo';
  try {
    if (isWebhook) return await webhook(request, env, config);
    if (url.origin !== env.AUTH_ORIGIN || (method === 'POST' && (request.headers.get('Origin') !== url.origin
      || request.headers.get('Sec-Fetch-Site') === 'cross-site'))) return json({ error: 'invalid_origin' }, 403);
    const key = await authenticatedAccountKey(request, env);
    const tryOnAvailable = tryOnReady(env);
    if (!config && method === 'GET') return json({ checkoutAvailable: false, signedIn: Boolean(key), canManage: false, tryOnAvailable });
    if (!config) return json({ error: 'billing_unavailable' }, 503);
    const account = key && await env.DB.prepare('SELECT 1 AS present FROM accounts WHERE google_key = ?').bind(key).first();
    if (!account && method === 'GET') return json({ checkoutAvailable: config.checkout, signedIn: false,
      canManage: false, sandbox: config.local, tryOnAvailable });
    if (!account) return json({ error: 'sign_in_required' }, 401);
    if (url.pathname === '/api/billing/checkout') return await checkout(request, env, config, key);
    const order = await env.DB.prepare(`SELECT o.terminated FROM waffo_orders o JOIN waffo_checkouts c ON c.id = o.checkout_id
      WHERE o.google_key = ? AND c.store_id = ? AND c.mode = ? ORDER BY o.terminated, o.paid_until DESC LIMIT 1`)
      .bind(key, config.storeId, config.mode).first();
    if (method === 'GET') return json({ checkoutAvailable: config.checkout,
      signedIn: true, canManage: config.apiReady && Boolean(order), subscriptionOpen: order?.terminated === 0, sandbox: config.local, tryOnAvailable });
    if (!order || !config.apiReady) return json({ error: 'portal_unavailable' }, 409);
    const { portalUrl } = await merchant(env).auth.createCustomerPortalLink({ storeId: config.storeId, buyerIdentity: key });
    return json({ url: hostedUrl(portalUrl, 'pancake.waffo.ai') });
  } catch (error) {
    console.error('Waffo billing request failed', url.pathname, Number.isInteger(error?.status) ? error.status : 'internal');
    return json({ error: 'billing_unavailable' }, 503);
  }
}
