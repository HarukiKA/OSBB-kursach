// Головна сторінка: оголошення, тарифи, калькулятор. Входити в систему не потрібно.

let allNews = [];        // усі оголошення із сервера
let showAllNews = false; // false — показуємо тільки три останні
let tariffs = [];        // види внесків

async function start() {
  drawMenu(await getCurrentUser());
  drawInfoTiles();

  // Поки дані завантажуються, показуємо сірі «скелети»
  $('#announcements').innerHTML = skeletonHtml(2);
  $('#tariffs').innerHTML = skeletonHtml(2);

  try {
    allNews = await getAnnouncements();
    tariffs = await getChargeTypes();
  } catch (error) {
    showMessage(error.message, true);
  }

  drawNews();
  drawTariffs();
  drawCalculator();
}

start();

// ---------- Плитки з контактами ----------

function drawInfoTiles() {
  $('#info-tiles').innerHTML =
    infoTile('pin', 'Адреса', ORG_INFO.address) +
    infoTile('clock', 'Години прийому', ORG_INFO.hours) +
    infoTile('phone', 'Телефон правління', ORG_INFO.phone);

  $('#contacts').innerHTML =
    '<h3>Правління</h3>' +
    '<div class="calc-row"><span>' + icon('pin') + ' Адреса</span><strong>' + ORG_INFO.address + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('phone') + ' Телефон</span><strong>' + ORG_INFO.phone + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('mail') + ' Пошта</span><strong>' + ORG_INFO.email + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('clock') + ' Прийом</span><strong>' + ORG_INFO.hours + '</strong></div>';
}

function infoTile(iconName, title, text) {
  return '<div class="card info-tile"><span class="stat-icon">' + icon(iconName) + '</span>' +
    '<div><strong>' + title + '</strong><span>' + text + '</span></div></div>';
}

// ---------- Оголошення ----------

function drawNews() {
  const search = $('#news-search').value.trim().toLowerCase();

  // Беремо тільки ті оголошення, у яких є введений текст
  const found = [];
  for (const item of allNews) {
    const text = (item.title + ' ' + item.text).toLowerCase();
    if (search === '' || text.includes(search)) found.push(item);
  }

  // Без пошуку показуємо три останні; кнопка «Показати всі» відкриває решту
  let visible = found;
  if (search === '' && !showAllNews) visible = found.slice(0, 3);

  let html = '';
  for (const item of visible) {
    html += '<li class="card">';
    html += '<strong>' + esc(item.title) + '</strong> ';
    if (isRecent(item.date, 7)) html += '<span class="tag">Нове</span>';
    html += '<div class="muted">' + formatDate(item.date) + '</div>';
    html += '<p>' + esc(item.text) + '</p>';
    html += '</li>';
  }
  if (found.length === 0) {
    html = '<li>' + emptyHtml('bell', 'Оголошень не знайдено', search ? 'Спробуйте інше слово для пошуку.' : 'Нових оголошень поки немає.') + '</li>';
  }
  $('#announcements').innerHTML = html;

  // Кнопка «Показати всі / Згорнути»
  const button = $('#news-more');
  button.hidden = search !== '' || found.length <= 3;
  button.textContent = showAllNews ? 'Згорнути' : 'Показати всі (' + found.length + ')';
}

$('#news-search').addEventListener('input', drawNews);
$('#news-more').addEventListener('click', function () {
  showAllNews = !showAllNews;
  drawNews();
});

// ---------- Тарифи ----------

function drawTariffs() {
  let html = '';
  for (const type of tariffs) {
    const unit = type.method === 'per_m2' ? 'за 1 м²' : 'за квартиру';
    html += '<div class="card tariff">' +
      '<div class="muted">' + esc(type.name) + '</div>' +
      '<div class="rate">' + money(type.rate) + ' <small>' + unit + '</small></div>' +
      '</div>';
  }
  if (tariffs.length === 0) {
    html = emptyHtml('wallet', 'Тарифи ще не встановлені', '');
  }
  $('#tariffs').innerHTML = html;
}

// ---------- Калькулятор ----------

function drawCalculator() {
  const area = Number($('#calc-area').value);

  if (!(area > 0) || tariffs.length === 0) {
    $('#calc-result').innerHTML = '<p class="muted">Введіть площу квартири, щоб побачити розрахунок.</p>';
    return;
  }

  let total = 0;
  let html = '';
  for (const type of tariffs) {
    let amount = type.rate; // фіксований внесок — однаковий для всіх
    let how = 'фіксований';
    if (type.method === 'per_m2') {
      amount = type.rate * area; // ставка за 1 м² множимо на площу
      how = money(type.rate) + ' × ' + area + ' м²';
    }
    total += amount;
    html += '<div class="calc-row"><span>' + esc(type.name) + ' <span class="muted">(' + how + ')</span></span>' +
      '<strong>' + money(amount) + '</strong></div>';
  }
  html += '<div class="calc-total"><span>Разом на місяць</span><span>' + money(total) + '</span></div>';
  $('#calc-result').innerHTML = html;
}

$('#calc-area').addEventListener('input', drawCalculator);
