// Головна сторінка: діючі тарифи із MariaDB. Входити в систему не потрібно.

async function start() {
  const user = await getCurrentUser();
  drawMenu(user);

  const primaryBtn = $('#hero-primary-btn');
  if (user && primaryBtn) {
    primaryBtn.href = HOME_PAGES[user.role] || 'login.html';
    primaryBtn.textContent =
      user.role === 'ADMIN' ? 'Відкрити панель управління' : 'Мій особистий кабінет';
  }

  try {
    const tariffs = await getTariffs();
    const rows = [];
    for (const item of tariffs) {
      const method =
        item.unit === 'м²' ? 'за 1 м² загальної площі' : 'фіксований (' + esc(item.unit) + ')';
      rows.push([
        '<strong>' +
          esc(item.name) +
          '</strong>' +
          (item.description ? '<div class="muted">' + esc(item.description) + '</div>' : ''),
        method,
        '<strong>' + money(item.rate) + '</strong>',
      ]);
    }
    $('#tariffs').innerHTML = makeTable(['Вид внеску', 'Спосіб розрахунку', 'Ставка'], rows);
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();
