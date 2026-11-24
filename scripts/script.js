(function () {
  'use strict';

  // ---------- Settings ----------
  const DASHBOARD_URL = 'dashboard.html';   // page to open after a successful login
  const SESSION_KEY   = 'okasyonest_session';
  const MAX_ATTEMPTS  = 5;                  // wrong tries before the form locks
  const LOCK_SECONDS  = 30;                 // how long the form stays locked

  // Supabase project settings (Project Settings > API). The anon key is meant to be public.
  const SUPABASE_URL      = 'https://tfciczhabvklbhnvudup.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_VB_AmsUxHvU9TXLCATw2tg_hDZWmI2S';
  const supabaseClient    = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // ---------- Elements ----------
  const form        = document.getElementById('login-form');
  const userInput   = document.getElementById('user');
  const passInput   = document.getElementById('pass');
  const eyeBtn      = document.getElementById('toggle-pass');
  const errorBox    = document.getElementById('error');
  const submitBtn   = form.querySelector('.signin');
  const submitLabel = form.querySelector('.signin-text');

  // Already signed in? Skip the login page.
  if (sessionStorage.getItem(SESSION_KEY)) {
    window.location.replace(DASHBOARD_URL);
    return;
  }

  // ---------- Show / hide password ----------
  eyeBtn.addEventListener('click', function () {
    const show = passInput.type === 'password';
    passInput.type = show ? 'text' : 'password';
    eyeBtn.setAttribute('aria-pressed', show);
    eyeBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  // ---------- Helpers ----------
  function showError(message) {
    errorBox.textContent = message;
  }

  function clearErrors() {
    showError('');
    [userInput, passInput].forEach(function (input) {
      input.removeAttribute('aria-invalid');
      input.closest('.field').classList.remove('invalid');
    });
  }

  function fail(message, input) {
    showError(message);
    input.setAttribute('aria-invalid', 'true');
    input.closest('.field').classList.add('invalid');
    input.focus();
  }

  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    submitLabel.textContent = isLoading ? 'Signing in…' : 'Sign In';
  }

  // ---------- Login check ----------
  // Checks the password inside Supabase (admin_login function), so the
  // password hashes are never sent to the browser.
  async function authenticate(identifier, password) {
    const result = await supabaseClient.rpc('admin_login', {
      p_username: identifier.toLowerCase(),
      p_password: password
    });
    if (result.error) {
      throw new Error('Unable to reach the server. Please try again.');
    }
    if (!result.data) {
      throw new Error('Incorrect Username or password.');
    }
    return { username: result.data, name: result.data };
  }

  // ---------- Lock after too many wrong tries ----------
  let attempts = 0;

  function startLock() {
    let left = LOCK_SECONDS;
    submitBtn.disabled = true;
    showError('Too many attempts. Try again in ' + left + 's.');
    const timer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(timer);
        attempts = 0;
        submitBtn.disabled = false;
        showError('');
      } else {
        showError('Too many attempts. Try again in ' + left + 's.');
      }
    }, 1000);
  }

  // ---------- Submit ----------
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    clearErrors();

    const identifier = userInput.value.trim();
    const password = passInput.value;

    if (!identifier) { fail('Enter your admin email or username.', userInput); return; }
    if (!password)   { fail('Enter your password.', passInput); return; }

    setLoading(true);
    try {
      const user = await authenticate(identifier, password);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        username: user.username,
        name: user.name,
        signedInAt: Date.now()
      }));
      submitLabel.textContent = 'Signed in. Redirecting…';
      window.location.href = DASHBOARD_URL;
    } catch (err) {
      attempts += 1;
      passInput.value = '';
      setLoading(false);
      if (attempts >= MAX_ATTEMPTS) {
        startLock();
      } else {
        fail(err.message, passInput);
      }
    }
  });

  // Clear the error as soon as the person starts typing again
  [userInput, passInput].forEach(function (input) {
    input.addEventListener('input', clearErrors);
  });
})();
