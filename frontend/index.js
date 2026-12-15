// Головна сторінка: діючі тарифи ОСББ із MariaDB.

(async function () {
  const user = await fetchCurrentUser();
  drawMenu(user);

  const heroBtn = document.querySelector('.hero a.button');
  if (user && heroBtn) {
    heroBtn.href = HOME_PAGES[user.role] || 'login.html';
    heroBtn.textContent =
      user.role === 'ADMIN' ? 'Перейти до панелі управління' : 'Перейти до особистого кабінету';
  }

  try {
    const tariffs = await getTariffs();
    const rows = [];
    for (const item of tariffs) {
      const method = item.unit === 'м²' ? 'за 1 м² площі' : 'фіксований (' + esc(item.unit) + ')';
      rows.push([
        '<strong>' + esc(item.name) + '</strong>' +
          (item.description ? '<div class="muted">' + esc(item.description) + '</div>' : ''),
        method,
        money(item.rate),
      ]);
    }
    $('#tariffs').innerHTML = makeTable(['Вид внеску', 'Спосіб розрахунку', 'Ставка'], rows);
  } catch (error) {
    showMessage(error.message, true);
  }
})();
