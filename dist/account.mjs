const status = document.getElementById('account-status');
const login = document.getElementById('google-login');
const details = document.getElementById('account-details');
const manage = document.getElementById('account-billing');
const errors = new Map([
  ['cancelled', 'Google sign-in was canceled. You can try again.'],
  ['expired', 'This sign-in attempt expired. Please try again.'],
  ['invalid', 'We could not verify your Google sign-in. Please try again.'],
  ['storage', 'We could not save your account. Please try again later.'],
  ['unavailable', 'Google sign-in is temporarily unavailable.'],
]);

const url = new URL(location.href);
const error = errors.get(url.searchParams.get('error'));
const checkoutReturn = url.searchParams.get('checkout') === 'returned';
if ([...url.searchParams].length) history.replaceState(null, '', '/account/');

async function loadAccount() {
  const response = await fetch('/api/account', { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Account service unavailable');
  return response.json();
}

function showAccount(account) {
  document.getElementById('account-email').textContent = account.email;
  document.getElementById('account-subscription').textContent = account.subscribed ? 'Active' : 'Inactive';
  document.getElementById('account-tier').textContent = account.tier;
  document.getElementById('account-remaining').textContent = account.remainingUses;
  details.hidden = false;
}

async function showBillingPortal() {
  try {
    const response = await fetch('/api/billing');
    if (response.ok && (await response.json()).canManage) manage.hidden = false;
  } catch {
    // The account is still usable while billing is unavailable.
  }
}

manage.addEventListener('click', async () => {
  manage.disabled = true;
  try {
    const response = await fetch('/api/billing/portal', { method: 'POST' });
    if (response.ok) return location.assign((await response.json()).url);
  } catch {
    // Restore the button so the customer can retry.
  }
  manage.disabled = false;
  status.textContent = 'We could not open the billing portal. Please try again.';
});

try {
  let { googleSignInAvailable, account } = await loadAccount();
  if (account) {
    showAccount(account);
    status.textContent = error || '';
    await showBillingPortal();
    if (checkoutReturn) {
      status.textContent = 'Waiting for payment confirmation…';
      for (let count = 0; !account?.subscribed && count < 8; count += 1) {
        await new Promise(resolve => setTimeout(resolve, 2500));
        ({ account } = await loadAccount());
      }
      if (account) showAccount(account);
      status.textContent = account?.subscribed ? 'Your subscription is active.'
        : 'Payment confirmation is pending. Check this page again in a few minutes.';
      await showBillingPortal();
    }
  } else {
    status.textContent = error || (googleSignInAvailable ? 'Sign in to see your plan and remaining uses.' : 'Google sign-in is temporarily unavailable.');
    login.hidden = !googleSignInAvailable;
  }
} catch {
  status.textContent = 'We could not load your account. Please try again later.';
}
