# Waffo Pancake for Size on Me

The pricing page is `/pricing/`. Checkout uses the official `@waffo/pancake-ts` SDK and the signed-in Google account's internal ID. D1 receives subscription changes through `POST /api/webhooks/waffo`. The account page links subscribers to Waffo's customer portal.

## Local test setup

1. Open the [Waffo Pancake Dashboard](https://pancake.waffo.ai/merchant/dashboard/integration). In **API & Development**, choose **Test mode**. Use an existing Test API key or create one. Use **Copy .env config** and copy only the `WAFFO_PRIVATE_KEY` assignment into the ignored `.dev.vars` file. The SDK accepts a quoted PEM with escaped newlines or single-line base64 of the PKCS#8 key body.
2. In your store, create two monthly subscription products in USD with SaaS tax category. Use **Size on Me Plus** at `$6.99` and **Size on Me Pro** at `$12.99`. This implementation uses standalone products and handles new purchases, renewals, and cancellation. Leave plan groups and self-service plan changes off.
3. Fill in `WAFFO_MERCHANT_ID`, `WAFFO_STORE_ID`, `WAFFO_PLUS_PRODUCT_ID`, and `WAFFO_PRO_PRODUCT_ID` in `.dev.vars`. Use the store's `STO_…` ID and each product's `PROD_…` ID. For test checkout, set `WAFFO_MODE=test` and `WAFFO_CHECKOUT_ENABLED=true`.
4. Run `npm run accounts:db`. Sign in to the [Pancake CLI](https://docs.waffo.ai/integrate/cli#listener-signing) and forward Test events to the local Worker. Read the protocol 2 `ready` record and put `data.signingPublicKey` in `WAFFO_TEST_WEBHOOK_PUBLIC_KEY` in `.dev.vars`. Restart the Worker with `npm run accounts:dev` after loading the session key. Refresh the key whenever the listener restarts.

```sh
pancake listen --store-id STO_xxx --forward-to http://localhost:8798/api/webhooks/waffo --events subscription.activated,subscription.renewed,subscription.recovered,subscription.canceled --json
```

5. Open [local Pricing](http://localhost:8798/pricing/) in Edge, sign in with Google, and choose Plus. Pay with an official [Waffo test card](https://docs.waffo.ai/integrate/skill#test-cards), then reopen `/account/` to check the 20 credits. The checkout API requires HTTPS for custom success URLs, so local checkout omits that override.

## Production setup

Use separate Live credentials and a separate D1 database. Configure the production values through the hosting platform's server-side secrets and apply the D1 migrations. In Waffo, register the Live **Raw JSON / HTTP** webhook at `https://sizechart2.com/api/webhooks/waffo` for the same four events. Production signature verification uses the SDK's Live public key.

Set `TRY_ON_ENABLED=true` with the Aidge, private OSS and Alibaba Cloud Image Moderation settings listed in `.env.aidge.example`. `TRY_ON_DAILY_LIMIT` caps combined generation attempts across accounts in a rolling 24-hour window and defaults to 100. The hosted service uses Google sign-in and D1. The local preview key is not a hosted binding. Allow only the `try-on-temp/` prefix on the OSS identity, including reads for OSS image processing. Keep an OSS lifecycle rule on that prefix as a fallback for interrupted jobs.

Enable `WAFFO_CHECKOUT_ENABLED` after verifying generation. Production checkout also requires the try-on settings to be present. A successful trial uses the account's one-time Free credit. Paid generation reserves one credit for the original pose or two for automatic posing. Unsuccessful requests refund the reservation to the same billing period. Comparing two products uses one original-pose request per product. Unfinished reservations expire after five minutes.

See the [official SDK skill](https://docs.waffo.ai/integrate/skill) and [webhook documentation](https://docs.waffo.ai/api-reference/webhooks) for credential and delivery details.
