// Головна сторінка: оголошення і тарифи. Входити в систему не потрібно.

(async function () {
  drawMenu(await fetchCurrentUser());

  try {
    const [announcements, chargeTypes] = await Promise.all([
      getAnnouncements(),
      getChargeTypes(),
    ]);

    // ---------- Оголошення ----------
    let html = '';
    for (const item of announcements) {
      html += '<li class="card">';
      html += '<strong>' + esc(item.title) + '</strong>';
      html += '<div class="muted">' + formatDate(item.date) + '</div>';
      html += '<p>' + esc(item.text) + '</p>';
      html += '</li>';
    }
    if (announcements.length === 0) {
      html = '<li class="muted">Оголошень поки немає.</li>';
    }
    $('#announcements').innerHTML = html;

    // ---------- Тарифи ----------
    const rows = [];
    for (const type of chargeTypes) {
      let method = 'фіксований за квартиру';
      if (type.method === 'per_m2') method = 'за 1 м² площі';
      rows.push([esc(type.name), method, money(type.rate)]);
    }
    $('#tariffs').innerHTML = makeTable(['Вид внеску', 'Спосіб розрахунку', 'Ставка'], rows);
  } catch (error) {
    showMessage(error.message, true);
  }
})();
