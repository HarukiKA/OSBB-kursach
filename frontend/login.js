// Сторінка входу.

drawMenu(null);

const DEMO_USERS = [
  { label: 'Адміністратор', email: 'b.savchuk@osbb-zatyshok.ua', password: 'Savchuk#Admin2026' },
  { label: 'Мешканець (кв. 12)', email: 'o.kovalchuk@ukr.net', password: 'Kovalchuk!12osbb' },
  { label: 'Мешканець (кв. 24)', email: 'i.lysenko@ukr.net', password: 'Lysenko!24osbb' },
];

const hintEl = $('#hint');
if (hintEl) {
  hintEl.innerHTML = DEMO_HINT;
}

const demoBox = $('#demo-accounts');
if (demoBox) {
  demoBox.innerHTML = DEMO_USERS.map(function (acc, idx) {
    return '<button type="button" class="chip" data-demo="' + idx + '">' + esc(acc.label) + '</button>';
  }).join('');

  demoBox.addEventListener('click', function (event) {
    const btn = event.target.closest('[data-demo]');
    if (!btn) return;
    const acc = DEMO_USERS[Number(btn.dataset.demo)];
    const form = $('#login-form');
    if (acc && form) {
      form.elements.email.value = acc.email;
      form.elements.password.value = acc.password;
    }
  });
}

const showPwdBtn = $('#show-password');
const pwdInput = $('#password');
if (showPwdBtn && pwdInput) {
  showPwdBtn.innerHTML = icon('eye');
  showPwdBtn.addEventListener('click', function () {
    pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
  });
}

if ($('#role-owner-title')) $('#role-owner-title').innerHTML = icon('home') + ' Мешканець';
if ($('#role-staff-title')) $('#role-staff-title').innerHTML = icon('clipboard') + ' Правління';
if ($('#role-admin-title')) $('#role-admin-title').innerHTML = icon('shield') + ' Адміністратор';

onFormSubmit('login-form', async function (values) {
  $('#login-error').textContent = '';
  try {
    const user = await login(values.email, values.password);
    location.href = HOME_PAGES[user.role] || 'index.html';
  } catch (error) {
    $('#login-error').textContent = error.message;
  }
});
