import { plans } from './dist/plans.mjs';

const descriptions = {
  free: ['For checking sizes and trying your first look.', 'All size visualizers and conversion charts', '1 one-time AI try-on credit', 'Try on with your original pose'],
  plus: ['For comparing styles before you shop.', `${plans.plus.credits} AI try-on credits each month`, 'Original pose or automatic posing', 'Side-by-side previews and image downloads'],
  pro: ['For trying more outfits and accessories.', `${plans.pro.credits} AI try-on credits each month`, 'All Plus features', 'More room to generate and compare looks'],
};

const cards = Object.entries(plans).map(([id, plan]) => {
  const [intro, ...features] = descriptions[id];
  const featured = id === 'plus';
  const action = id === 'free' ? '<a class="button plan-action" href="/">Explore free tools</a>'
    : `<button type="button" class="plan-action" data-checkout="${id}" data-checkout-label="Choose ${plan.name}" disabled>Coming soon</button>`;
  return `<article class="plan${featured ? ' plan-featured' : ''}" aria-labelledby="plan-${id}">
    <div class="plan-heading"><h2 id="plan-${id}">${plan.name}</h2>${featured ? '<span>Recommended</span>' : ''}</div>
    <p class="plan-intro">${intro}</p>
    <p class="plan-price"><span>$${plan.price}</span> <small>${id === 'free' ? 'USD' : 'USD / month'}</small></p>
    ${action}
    <ul>${features.map(feature => `<li>${feature}</li>`).join('')}</ul>
  </article>`;
}).join('');

export const pricingPage = `<div class="pricing">
  <div class="pricing-hero">
    <h1>Find your fit.<br><i>Choose your plan.</i></h1>
    <p>Compare real dimensions for free. Add photo try-on for bags, clothing and jewelry when you want to see the look on you.</p>
  </div>
  <div class="plan-grid" aria-label="Membership plans">${cards}</div>
  <div class="pricing-status">
    <p id="billing-status" role="status">AI try-on and paid subscriptions are coming soon.</p>
    <a id="billing-sign-in" href="/account/" hidden>Sign in with Google</a>
    <a id="billing-manage" href="/account/" hidden>Manage in your account</a>
    <p>Paid plans renew monthly until canceled. See the <a href="/terms/">Terms of Service</a> and <a href="/terms/#refunds">Refund Policy</a>.</p>
  </div>
  <section class="pricing-faq" aria-labelledby="credit-guide">
    <div><h2 id="credit-guide">How credits work</h2><p>Preview supported styles in the <a href="/ai-try-on/">AI try-on gallery</a>.</p></div>
    <dl>
      <div><dt>What can I make with a credit?</dt><dd>Use one credit for one image with your original pose. Automatic posing or comparing two items with separate images uses two credits.</dd></div>
      <div><dt>When do credits reset?</dt><dd>Plus and Pro credits refresh each billing month. Unused credits expire at the end of that period.</dd></div>
      <div><dt>How do I cancel?</dt><dd>Open your account and choose Manage subscription. You keep your plan through the end of the paid period.</dd></div>
    </dl>
  </section>
</div>
<script type="module" src="/pricing-ui.mjs"></script>`;
