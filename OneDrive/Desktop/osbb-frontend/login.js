// Сторінка входу.

drawMenu(null);
$('#hint').innerHTML = DEMO_HINT;

onFormSubmit('login-form', function (values) {
  $('#login-error').textContent = '';
  try {
    const user = login(values.email, values.password);
    // Після входу відкриваємо сторінку, яка відповідає ролі користувача
    location.href = HOME_PAGES[user.role];
  } catch (error) {
    $('#login-error').textContent = error.message;
  }
});
