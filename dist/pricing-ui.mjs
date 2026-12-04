const status = document.querySelector('#billing-status');
const signIn = document.querySelector('#billing-sign-in');
const manage = document.querySelector('#billing-manage');
const buttons = [...document.querySelectorAll('[data-checkout]')];

async function buy(tier) {
  buttons.forEach(button => { button.disabled = true; });
  status.textContent = 'Opening Waffo checkout…';
  try {
    const response = await fetch('/api/billing/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tier }),
    });
    const data = await response.json();
    if (response.ok) return location.assign(data.url);
    if (data.error === 'sign_in_required') return location.assign('/account/');
    if (data.error === 'manage_subscription') {
      status.textContent = 'You already have a subscription.';
      manage.hidden = false;
      return;
    }
    status.textContent = data.error === 'checkout_in_progress'
      ? 'A checkout is pending. Continue with the original plan or try again after the checkout expires.'
      : 'Checkout is temporarily unavailable. Please try again.';
  } catch {
    status.textContent = 'Checkout is temporarily unavailable. Please try again.';
  }
  buttons.forEach(button => { button.disabled = false; });
}

try {
  const response = await fetch('/api/billing');
  if (response.ok) {
    const billing = await response.json();
    if (billing.canManage) manage.hidden = false;
    if (billing.tryOnAvailable) status.textContent = 'AI try-on is available. Paid subscriptions are coming soon.';
    if (billing.subscriptionOpen) status.textContent = 'You already have a subscription.';
    if (billing.checkoutAvailable && !billing.subscriptionOpen) {
      status.textContent = billing.sandbox ? 'Test checkout · AI try-on generation is currently closed.'
        : 'Subscriptions renew monthly through Waffo. Manage or cancel in your account.';
      signIn.hidden = billing.signedIn;
      for (const button of buttons) {
        button.textContent = button.dataset.checkoutLabel;
        button.disabled = false;
        button.addEventListener('click', () => billing.signedIn ? buy(button.dataset.checkout) : location.assign('/account/'));
      }
    }
  }
} catch {
  // Keep the static comparison available if billing status cannot be loaded.
}
