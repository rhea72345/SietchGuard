import { loadClerk, PAGES } from './auth.js';
import { DEMO_USERS, DEMO_PASSWORD, enterDemo } from './demo.js';

const $ = id => document.getElementById(id);
let clerk, needsCode = false;

sessionStorage.removeItem('demo');
$('accounts').innerHTML = Object.entries(DEMO_USERS)
  .map(([email, user]) => `<button type="button" data-email="${email}"><b>${user.label}</b><span>${email}</span></button>`).join('');
$('accounts').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  $('email').value = button.dataset.email;
  $('password').value = DEMO_PASSWORD;
  $('form').requestSubmit();
};

async function enter() {
  const page = PAGES[clerk.user.publicMetadata.role];
  if (page) return location.replace(page);
  await clerk.signOut();
  $('error').textContent = 'This account has no access yet. Contact your administrator.';
}

async function signIn() {
  clerk = clerk || await loadClerk();
  if (clerk.user) return enter();
  const attempt = needsCode
    ? await clerk.client.signIn.attemptSecondFactor({ strategy: 'email_code', code: $('code').value.trim() })
    : await clerk.client.signIn.create({ identifier: $('email').value.trim(), password: $('password').value });
  if (attempt.status === 'complete') {
    await clerk.setActive({ session: attempt.createdSessionId });
    return enter();
  }
  if (['needs_client_trust', 'needs_second_factor'].includes(attempt.status)) {
    await clerk.client.signIn.prepareSecondFactor({ strategy: 'email_code' });
    needsCode = true;
    $('code').hidden = false;
    $('error').textContent = 'Enter the code we sent to your email.';
    return;
  }
  $('error').textContent = 'Could not log in. Please try again.';
}

$('form').onsubmit = async event => {
  event.preventDefault();
  $('error').textContent = '';
  const email = $('email').value.trim().toLowerCase();
  if (DEMO_USERS[email] && $('password').value === DEMO_PASSWORD) return enterDemo(email);
  $('go').disabled = true;
  try {
    await signIn();
  } catch (error) {
    $('error').textContent = error.errors?.[0]?.longMessage || error.message;
  }
  $('go').disabled = false;
};
