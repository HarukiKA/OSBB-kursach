// Особистий кабінет співвласника.

// Усі дані завантажуємо один раз на початку й зберігаємо тут.
// Фільтри та графіки потім працюють із цих списків, без нових запитів.
let user = null;
let apartments = [];
let charges = [];
let payments = [];
let requests = [];
let polls = [];
let news = [];
let requestFilter = 'all'; // який фільтр заявок обрано: all, new, in_progress, done

async function start() {
  // Якщо користувач не увійшов або це не співвласник — requireLogin відправить його на вхід
  user = await requireLogin(['owner']);
  if (!user) return;

  drawMenu(user);
  initTabs();

  const hour = new Date().getHours();
  let greeting = 'Доброго дня';
  if (hour < 12) greeting = 'Доброго ранку';
  if (hour >= 18) greeting = 'Доброго вечора';
  $('#hello').textContent = greeting + ', ' + user.name;
  $('#subtitle').textContent = new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Поки йде завантаження — сірі «скелети»
  $('#balance-cards').innerHTML = skeletonHtml(4);

  try {
    apartments = await getMyApartments();
    charges = await getMyCharges();
    payments = await getMyPayments();
    requests = await getRequests();
    polls = await getPolls();
    news = await getAnnouncements();
  } catch (error) {
    $('#balance-cards').innerHTML = '';
    showMessage(error.message, true);
    return;
  }

  drawOverview();
  drawAlerts();
  fillFilters();
  drawCharges();
  drawPayments();
  drawRequests();
  drawPolls();
  drawNews();
  drawProfile();
}

start();

// ---------- Огляд ----------

function openRequestsCount() {
  let count = 0;
  for (const request of requests) {
    if (request.status !== 'done') count++;
  }
  return count;
}

// Опитування, у яких можна проголосувати й де людина ще не голосувала
function pollsWaitingForVote() {
  const result = [];
  for (const poll of polls) {
    if (!poll.closed && poll.myVote === 0) result.push(poll);
  }
  return result;
}

function drawOverview() {
  const balance = sumOf(apartments, 'balance');
  const charged = sumOf(charges, 'amount');
  const paid = sumOf(payments, 'amount');
  const waiting = pollsWaitingForVote().length;

  let balanceNote = 'Заборгованості немає';
  let balanceColor = '';
  let kind = '';
  if (balance < 0) { balanceNote = 'Заборгованість'; balanceColor = 'red'; kind = 'debt'; }
  if (balance > 0) { balanceNote = 'Переплата'; balanceColor = 'green'; kind = 'plus'; }

  $('#balance-cards').innerHTML =
    statCard('Загальний баланс', '<span class="' + balanceColor + '">' + money(Math.abs(balance)) + '</span>', balanceNote, kind, 'wallet') +
    statCard('Нараховано всього', money(charged), 'нарахувань: ' + charges.length, '', 'file') +
    statCard('Сплачено всього', money(paid), 'оплат: ' + payments.length, '', 'download') +
    statCard('Відкриті заявки', openRequestsCount(), 'усього заявок: ' + requests.length, '', 'clipboard') +
    statCard('Опитування', waiting, 'чекають вашого голосу', '', 'vote');

  drawMonthChart();
  drawTypeChart();
  drawApartmentCards();
  drawActivity();
}

// Графік: скільки нараховано і скільки сплачено по місяцях (останні шість)
function drawMonthChart() {
  const chargedByMonth = sumByMonth(charges, 'month');
  const paidByMonth = sumByMonth(payments, 'date');
  const months = lastMonths(Object.keys(chargedByMonth).concat(Object.keys(paidByMonth)), 6);

  const rows = [];
  for (const month of months) {
    rows.push({ label: monthShort(month), values: [chargedByMonth[month] || 0, paidByMonth[month] || 0] });
  }
  $('#month-chart').innerHTML = barChart(rows, ['Нараховано', 'Сплачено']);
}

// Смужки: яка частина нарахувань припадає на кожен вид внеску
function drawTypeChart() {
  const totals = {};
  for (const charge of charges) {
    totals[charge.type] = (totals[charge.type] || 0) + Number(charge.amount);
  }
  const rows = [];
  for (const name in totals) {
    rows.push({ label: esc(name), value: totals[name], text: money(totals[name]) });
  }
  rows.sort(function (a, b) { return b.value - a.value; });
  $('#type-chart').innerHTML = barList(rows, '');
}

function drawApartmentCards() {
  let html = '';
  for (const apartment of apartments) {
    html += '<div class="card apartment-card">' +
      '<div><strong>' + esc(apartment.label) + '</strong><span class="muted">' + apartment.area + ' м²</span></div>' +
      '<div>' + balanceHtml(apartment.balance) + '</div></div>';
  }
  if (apartments.length === 0) {
    html = emptyHtml('building', 'До вашого акаунта ще не прив’язано квартир', 'Зверніться до правління.');
  }
  $('#apartment-list').innerHTML = html;
}

// Стрічка: останні оплати, заявки й оголошення в одному списку
function drawActivity() {
  const events = [];
  for (const payment of payments) {
    events.push({ date: payment.date, title: 'Оплата ' + money(payment.amount), text: esc(payment.apartment) });
  }
  for (const request of requests) {
    events.push({ date: request.date, title: 'Заявка: ' + esc(request.title), text: STATUS_NAMES[request.status] });
  }
  for (const item of news) {
    events.push({ date: item.date, title: 'Оголошення: ' + esc(item.title), text: '' });
  }
  // Спочатку найновіші
  events.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

  let html = '';
  for (const event of events.slice(0, 6)) {
    html += '<li><strong>' + event.title + '</strong><small>' + formatDate(event.date) +
      (event.text ? ' · ' + event.text : '') + '</small></li>';
  }
  if (events.length === 0) {
    html = '<li class="muted">Подій поки немає.</li>';
  }
  $('#activity').innerHTML = html;
}

// ---------- Нагадування над вкладками ----------

function drawAlerts() {
  let html = '';

  const balance = sumOf(apartments, 'balance');
  if (balance < 0) {
    html += '<div class="banner">' + icon('alert') +
      '<span>У вас є заборгованість <strong>' + money(-balance) + '</strong>. Внесіть оплату у правлінні, і баланс оновиться.</span>' +
      '<button class="button small" onclick="goToTab(\'charges\')">Подивитися нарахування</button></div>';
  }

  const waiting = pollsWaitingForVote().length;
  if (waiting > 0) {
    html += '<div class="banner info">' + icon('vote') +
      '<span>' + waiting + ' ' + plural(waiting, 'опитування чекає', 'опитування чекають', 'опитувань чекають') + ' вашого голосу.</span>' +
      '<button class="button small gray" onclick="goToTab(\'polls\')">Проголосувати</button></div>';
  }
  $('#alerts').innerHTML = html;
}

// ---------- Нарахування й оплати ----------

// Заповнює списки фільтрів: квартири і місяці
function fillFilters() {
  let apartmentOptions = '<option value="">Усі квартири</option>';
  let requestOptions = '';
  for (const apartment of apartments) {
    apartmentOptions += '<option value="' + esc(apartment.label) + '">' + esc(apartment.label) + '</option>';
    requestOptions += '<option value="' + apartment.id + '">' + esc(apartment.label) + '</option>';
  }
  $('#filter-apartment').innerHTML = apartmentOptions;
  $('#request-apartment').innerHTML = requestOptions; // квартири у формі заявки

  // Якщо квартира одна — фільтр за квартирою не потрібен
  $('#apartment-filter-box').hidden = apartments.length < 2;

  // Місяці беремо з нарахувань і оплат; найновіший зверху
  const keys = [];
  for (const charge of charges) keys.push(String(charge.month).slice(0, 7));
  for (const payment of payments) keys.push(String(payment.date).slice(0, 7));
  const months = lastMonths(keys, 60).reverse();

  let monthOptions = '<option value="">Усі місяці</option>';
  for (const month of months) {
    monthOptions += '<option value="' + month + '">' + formatMonth(month) + '</option>';
  }
  $('#filter-month').innerHTML = monthOptions;

  // Місяці для квитанції — ті, за які є нарахування
  const chargeMonths = [];
  for (const charge of charges) chargeMonths.push(String(charge.month).slice(0, 7));
  let receiptOptions = '';
  for (const month of lastMonths(chargeMonths, 60).reverse()) {
    receiptOptions += '<option value="' + month + '">' + formatMonth(month) + '</option>';
  }
  $('#receipt-month').innerHTML = receiptOptions;
}

// Нарахування з урахуванням обраних фільтрів
function filteredCharges() {
  const apartment = $('#filter-apartment').value;
  const month = $('#filter-month').value;
  return charges.filter(function (charge) {
    if (apartment !== '' && charge.apartment !== apartment) return false;
    if (month !== '' && String(charge.month).slice(0, 7) !== month) return false;
    return true;
  });
}

function filteredPayments() {
  const apartment = $('#filter-apartment').value;
  const month = $('#filter-month').value;
  return payments.filter(function (payment) {
    if (apartment !== '' && payment.apartment !== apartment) return false;
    if (month !== '' && String(payment.date).slice(0, 7) !== month) return false;
    return true;
  });
}

function drawCharges() {
  const list = filteredCharges();
  const rows = [];
  for (const charge of list) {
    rows.push([formatMonth(charge.month), esc(charge.apartment), esc(charge.type), money(charge.amount)]);
  }
  $('#charges-table').innerHTML = makeTable(['Місяць', 'Квартира', 'Вид внеску', 'Сума'], rows, 'Нарахувань немає');
  $('#charges-summary').textContent = 'Записів: ' + list.length + ' · разом: ' + money(sumOf(list, 'amount'));
}

function drawPayments() {
  const list = filteredPayments();
  const rows = [];
  for (const payment of list) {
    rows.push([formatDate(payment.date), esc(payment.apartment), esc(payment.note) || '—', money(payment.amount)]);
  }
  $('#payments-table').innerHTML = makeTable(['Дата', 'Квартира', 'Примітка', 'Сума'], rows, 'Оплат немає');
  $('#payments-summary').textContent = 'Записів: ' + list.length + ' · разом: ' + money(sumOf(list, 'amount'));
}

$('#filter-apartment').addEventListener('change', function () { drawCharges(); drawPayments(); });
$('#filter-month').addEventListener('change', function () { drawCharges(); drawPayments(); });

// Зберігаємо в CSV те, що зараз видно в таблицях
$('#csv-button').addEventListener('click', function () {
  const rows = [['Тип', 'Дата або місяць', 'Квартира', 'Опис', 'Сума, грн']];
  for (const charge of filteredCharges()) {
    rows.push(['Нарахування', String(charge.month).slice(0, 7), charge.apartment, charge.type, Number(charge.amount).toFixed(2)]);
  }
  for (const payment of filteredPayments()) {
    rows.push(['Оплата', payment.date, payment.apartment, payment.note || '', Number(payment.amount).toFixed(2)]);
  }
  if (rows.length === 1) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  downloadCsv('moi-platezhi.csv', rows);
});

// ---------- Квитанція ----------

$('#receipt-button').addEventListener('click', function () {
  const month = $('#receipt-month').value;

  // Беремо тільки нарахування за обраний місяць
  const lines = charges.filter(function (charge) { return String(charge.month).slice(0, 7) === month; });
  if (lines.length === 0) {
    showMessage('Немає нарахувань за обраний місяць', true);
    return;
  }

  const total = sumOf(lines, 'amount');
  const rows = [];
  for (const line of lines) {
    rows.push([esc(line.apartment), esc(line.type), money(line.amount)]);
  }

  // Скільки людина вже сплатила в цьому місяці
  const paidInMonth = sumOf(payments.filter(function (payment) {
    return String(payment.date).slice(0, 7) === month;
  }), 'amount');

  const box = $('#receipt');
  box.hidden = false;
  box.innerHTML =
    '<h2>Квитанція за ' + formatMonth(month) + '</h2>' +
    '<p class="muted">Одержувач: ' + ORG_NAME + ' · Платник: ' + esc(user.name) + ' · Дата: ' + formatDate(todayText()) + '</p>' +
    makeTable(['Квартира', 'Вид внеску', 'Сума'], rows) +
    '<p><strong>Нараховано за місяць: ' + money(total) + '</strong></p>' +
    '<p class="muted">Сплачено в цьому місяці: ' + money(paidInMonth) + '</p>' +
    '<button class="button no-print" onclick="window.print()">' + icon('print') + ' Друкувати</button>';
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// ---------- Заявки ----------

function drawRequests() {
  // Лічильники для кнопок-фільтрів
  const counts = { all: requests.length, new: 0, in_progress: 0, done: 0 };
  for (const request of requests) {
    if (counts[request.status] !== undefined) counts[request.status]++;
  }
  drawChips('request-chips', [
    { key: 'all', label: 'Усі', count: counts.all },
    { key: 'new', label: 'Нові', count: counts.new },
    { key: 'in_progress', label: 'У роботі', count: counts.in_progress },
    { key: 'done', label: 'Виконані', count: counts.done },
  ], requestFilter, function (key) {
    requestFilter = key;
    drawRequests();
  });

  let html = '';
  for (const request of requests) {
    if (requestFilter !== 'all' && request.status !== requestFilter) continue;

    html += '<li class="card">';
    html += '<strong>' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html += '<div class="muted">' + esc(request.apartment) + ' · ' + formatDate(request.date) + '</div>';
    html += stepperHtml(request.status);
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    for (const comment of request.comments || []) {
      html += '<div class="comment"><strong>' + esc(comment.author) + '</strong> (' +
        formatDate(comment.date) + '): ' + esc(comment.text) + '</div>';
    }
    html += '</li>';
  }
  if (html === '') {
    html = '<li>' + emptyHtml('clipboard', 'Заявок немає', requests.length === 0 ? 'Надішліть першу заявку за формою вище.' : 'У цьому розділі порожньо.') + '</li>';
  }
  $('#request-list').innerHTML = html;

  setTabBadge('requests', openRequestsCount());
}

onFormSubmit('request-form', async function (values, form) {
  await addRequest(Number(values.apartmentId), values.title, values.description);
  showMessage('Заявку надіслано');
  form.elements.title.value = '';
  form.elements.description.value = '';
  requests = await getRequests();
  requestFilter = 'all';
  drawRequests();
  drawOverview();
});

// ---------- Опитування ----------

function drawPolls() {
  let html = '';

  for (const poll of polls) {
    html += '<li class="card">';
    html += '<strong>' + esc(poll.question) + '</strong> ';
    if (poll.myVote !== 0) html += '<span class="badge done">Ви проголосували</span>';
    else if (!poll.closed) html += '<span class="tag">Чекає голосу</span>';
    html += '<div class="muted">' + pollDeadline(poll) + ' · голосів: ' + poll.total + '</div>';

    // Результати показуємо, якщо людина вже проголосувала або опитування закінчилось
    const showResults = poll.myVote !== 0 || poll.closed;

    for (const option of poll.options) {
      if (showResults) {
        let percent = 0;
        if (poll.total > 0) percent = Math.round(option.votes / poll.total * 100);
        const mark = poll.myVote === option.id ? ' ✓' : '';
        html += '<div class="poll-line">' +
          '<span>' + esc(option.text) + mark + '</span>' +
          '<span class="bar"><div style="width:' + percent + '%"></div></span>' +
          '<span class="muted">' + option.votes + ' (' + percent + '%)</span>' +
          '</div>';
      } else {
        html += '<div class="poll-line"><button class="button gray small" ' +
          'onclick="voteClick(' + poll.id + ', ' + option.id + ', this)">' + esc(option.text) + '</button></div>';
      }
    }
    html += '</li>';
  }
  if (polls.length === 0) {
    html = '<li>' + emptyHtml('vote', 'Опитувань поки немає', '') + '</li>';
  }
  $('#poll-list').innerHTML = html;

  setTabBadge('polls', pollsWaitingForVote().length);
}

async function voteClick(pollId, optionId, button) {
  button.disabled = true; // щоб не проголосувати двічі подвійним кліком
  try {
    await vote(pollId, optionId);
    showMessage('Ваш голос враховано');
    polls = await getPolls();
    drawPolls();
    drawAlerts();
    drawOverview();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ---------- Оголошення ----------

function drawNews() {
  const search = $('#news-search').value.trim().toLowerCase();

  let html = '';
  for (const item of news) {
    const text = (item.title + ' ' + item.text).toLowerCase();
    if (search !== '' && !text.includes(search)) continue;

    html += '<li class="card"><strong>' + esc(item.title) + '</strong> ';
    if (isRecent(item.date, 7)) html += '<span class="tag">Нове</span>';
    html += '<div class="muted">' + formatDate(item.date) + '</div>' +
      '<p>' + esc(item.text) + '</p></li>';
  }
  if (html === '') {
    html = '<li>' + emptyHtml('bell', 'Оголошень не знайдено', '') + '</li>';
  }
  $('#news-list').innerHTML = html;
}

$('#news-search').addEventListener('input', drawNews);

// ---------- Профіль ----------

function drawProfile() {
  $('#profile-card').innerHTML =
    '<div class="avatar">' + esc(initials(user.name)) + '</div>' +
    '<dl>' +
      '<dt>ПІБ</dt><dd>' + esc(user.name) + '</dd>' +
      '<dt>Email</dt><dd>' + esc(user.email || '—') + '</dd>' +
      '<dt>Роль</dt><dd>' + ROLE_NAMES[user.role] + '</dd>' +
    '</dl>';

  const rows = [];
  for (const apartment of apartments) {
    rows.push([esc(apartment.label), apartment.area + ' м²', balanceHtml(apartment.balance)]);
  }
  $('#profile-apartments').innerHTML = makeTable(['Квартира', 'Площа', 'Баланс'], rows, 'Квартир немає');
}
