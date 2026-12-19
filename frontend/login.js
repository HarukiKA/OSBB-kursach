// Сторінка входу.

drawMenu(null);

// Заголовки карток праворуч — з іконками
$('#role-owner-title').innerHTML = icon('wallet') + ' Співвласнику';
$('#role-staff-title').innerHTML = icon('clipboard') + ' Працівнику ОСББ';
$('#role-admin-title').innerHTML = icon('shield') + ' Адміністратору';

// ---------- Кнопки тестових акаунтів ----------
let accountButtons = '';
for (let i = 0; i < DEMO_ACCOUNTS.length; i++) {
  accountButtons += '<button type="button" class="chip" data-index="' + i + '">' + DEMO_ACCOUNTS[i].title + '</button>';
}
$('#demo-accounts').innerHTML = accountButtons;

for (const button of document.querySelectorAll('#demo-accounts .chip')) {
  button.addEventListener('click', function () {
    const account = DEMO_ACCOUNTS[Number(button.dataset.index)];
    document.querySelector('[name=email]').value = account.email;
    document.querySelector('[name=password]').value = account.password;
  });
}

// ---------- «Показати пароль» ----------
$('#show-password').innerHTML = icon('eye');
$('#show-password').addEventListener('click', function () {
  const field = $('#password');
  const hidden = field.type === 'password';
  field.type = hidden ? 'text' : 'password';
  $('#show-password').setAttribute('aria-label', hidden ? 'Сховати пароль' : 'Показати пароль');
});

// ---------- Вхід ----------
onFormSubmit('login-form', async function (values) {
  $('#login-error').textContent = '';
  try {
    // Сервер перевіряє пароль і повертає токен; login() зберігає його в sessionStorage
    const user = await login(values.email, values.password);
    // Після входу відкриваємо сторінку, яка відповідає ролі користувача
    location.href = HOME_PAGES[user.role];
  } catch (error) {
    $('#login-error').textContent = error.message;
  }
});
