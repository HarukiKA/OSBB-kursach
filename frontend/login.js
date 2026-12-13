// Сторінка входу.

drawMenu(null);
$('#hint').innerHTML = DEMO_HINT;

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
