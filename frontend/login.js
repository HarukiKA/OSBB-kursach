// Сторінка входу.

drawMenu(null);
$('#hint').innerHTML = DEMO_HINT;

onFormSubmit('login-form', async function (values) {
  $('#login-error').textContent = '';
  try {
    const user = await login(values.email, values.password);
    location.href = HOME_PAGES[user.role] || 'index.html';
  } catch (error) {
    $('#login-error').textContent = error.message;
  }
});
