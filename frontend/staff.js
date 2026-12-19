// Панель працівника ОСББ.

// Дані із сервера зберігаємо тут. Пошук і фільтри працюють із цих списків,
// тому спрацьовують миттєво, без нових запитів.
let user = null;
let apartments = [];
let types = [];       // види внесків
let payments = [];
let debtors = [];
let requests = [];
let polls = [];
let requestFilter = 'all'; // all, new, in_progress, done

async function start() {
  user = await requireLogin(['staff']);
  if (!user) return;

  drawMenu(user);
  initTabs();
  $('#subtitle').textContent = 'Вітаємо, ' + user.name + ' · ' +
    new Date().toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

  // Початкові значення полів: сьогоднішня дата і поточний місяць
  $('#payment-date').value = todayText();
  $('#charge-month').value = todayText().slice(0, 7);

  $('#staff-cards').innerHTML = skeletonHtml(4);

  try {
    await loadApartments();
    await showChargeTypes();
    await loadPayments();
    await showDebtors();
    await loadRequests();
    await showPolls();
  } catch (error) {
    showMessage(error.message, true);
  }
  drawSummary();
}

start();

// Після оплати чи нарахувань оновлюємо квартири (баланс), оплати й боржників
async function refreshBalances() {
  await loadApartments();
  await loadPayments();
  await showDebtors();
  drawSummary();
}

// ---------- Зведення зверху ----------

function drawSummary() {
  const thisMonth = todayText().slice(0, 7);
  const paidThisMonth = sumByMonth(payments, 'date')[thisMonth] || 0;

  let totalDebt = 0;
  for (const debtor of debtors) totalDebt += -debtor.balance;

  let newRequests = 0;
  let activeRequests = 0;
  for (const request of requests) {
    if (request.status === 'new') newRequests++;
    if (request.status !== 'done') activeRequests++;
  }

  let activePolls = 0;
  for (const poll of polls) {
    if (!poll.closed) activePolls++;
  }

  $('#staff-cards').innerHTML =
    statCard('Квартир', apartments.length, 'загальна площа: ' + sumOf(apartments, 'area').toFixed(1) + ' м²', '', 'building') +
    statCard('Боржників', debtors.length, 'загальний борг: ' + money(totalDebt), debtors.length > 0 ? 'debt' : '', 'alert') +
    statCard('Надійшло цього місяця', money(paidThisMonth), 'усього оплат у журналі: ' + payments.length, 'plus', 'wallet') +
    statCard('Нові заявки', newRequests, 'у роботі та нових: ' + activeRequests, '', 'clipboard') +
    statCard('Активні опитування', activePolls, 'усього опитувань: ' + polls.length, '', 'vote');

  setTabBadge('debtors', debtors.length);
  setTabBadge('requests', newRequests);
}

// ---------- Квартири ----------

// Завантажує квартири із сервера й малює їх
async function loadApartments() {
  apartments = await getApartments();
  drawApartments();
  fillApartmentLists();
}

// Квартири з урахуванням пошуку, сортування й галочки «Лише боржники»
function visibleApartments() {
  const search = $('#apartment-search').value.trim().toLowerCase();
  const onlyDebtors = $('#debtors-only').checked;
  const sort = $('#apartment-sort').value;

  const list = [];
  for (const apartment of apartments) {
    // Пошук: шукаємо текст у назві квартири та імені власника
    const text = (apartment.label + ' ' + apartment.owner).toLowerCase();
    if (search !== '' && !text.includes(search)) continue;
    if (onlyDebtors && apartment.balance >= 0) continue;
    list.push(apartment);
  }

  list.sort(function (a, b) {
    if (sort === 'debt') return a.balance - b.balance;   // найбільший борг першим
    if (sort === 'area') return b.area - a.area;         // найбільша площа першою
    return (a.building + ' ' + a.number).localeCompare(b.building + ' ' + b.number, 'uk', { numeric: true });
  });
  return list;
}

// Малює таблицю квартир (без запиту до сервера).
// Окрема функція, щоб пошук працював миттєво, поки людина друкує.
function drawApartments() {
  const list = visibleApartments();
  const rows = [];
  for (const apartment of list) {
    rows.push([
      esc(apartment.building),
      esc(apartment.number),
      apartment.area + ' м²',
      esc(apartment.owner),
      balanceHtml(apartment.balance),
    ]);
  }
  $('#apartment-table').innerHTML = makeTable(['Будинок', 'Квартира', 'Площа', 'Співвласник', 'Баланс'], rows, 'Квартир не знайдено');
  $('#apartment-summary').textContent = 'Показано: ' + list.length + ' з ' + apartments.length +
    ' · площа: ' + sumOf(list, 'area').toFixed(1) + ' м² · баланс: ' + money(sumOf(list, 'balance'));
}

// Списки квартир у формі оплати та у фільтрі журналу оплат
function fillApartmentLists() {
  let options = '';
  let filterOptions = '<option value="">Усі квартири</option>';
  for (const apartment of apartments) {
    options += '<option value="' + apartment.id + '">' + esc(apartment.label) + ' — ' + esc(apartment.owner) + '</option>';
    filterOptions += '<option value="' + esc(apartment.label) + '">' + esc(apartment.label) + '</option>';
  }

  // Запам'ятовуємо вибір, щоб він не скидався після оновлення
  const select = $('#payment-apartment');
  const selected = select.value;
  select.innerHTML = options;
  if (selected) select.value = selected;

  const filter = $('#pay-apartment');
  const filterSelected = filter.value;
  filter.innerHTML = filterOptions;
  if (filterSelected) filter.value = filterSelected;
}

$('#apartment-search').addEventListener('input', drawApartments);
$('#apartment-sort').addEventListener('change', drawApartments);
$('#debtors-only').addEventListener('change', drawApartments);

$('#apartments-csv').addEventListener('click', function () {
  const rows = [['Будинок', 'Квартира', 'Площа, м²', 'Співвласник', 'Баланс, грн']];
  for (const apartment of visibleApartments()) {
    rows.push([apartment.building, apartment.number, apartment.area, apartment.owner, Number(apartment.balance).toFixed(2)]);
  }
  if (rows.length === 1) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  downloadCsv('kvartyry.csv', rows);
});

onFormSubmit('apartment-form', async function (values, form) {
  await addApartment(values.building, values.number, Number(values.area));
  showMessage('Квартиру додано');
  form.reset();
  await refreshBalances();
});

// ---------- Нарахування ----------

async function showChargeTypes() {
  types = await getChargeTypes();

  let options = '';
  const rows = [];
  for (const type of types) {
    options += '<option value="' + type.id + '">' + esc(type.name) + '</option>';
    const method = type.method === 'per_m2' ? 'за 1 м²' : 'фіксований';
    rows.push([esc(type.name), method, money(type.rate)]);
  }
  $('#charge-type').innerHTML = options;
  $('#types-table').innerHTML = makeTable(['Вид внеску', 'Спосіб', 'Ставка'], rows, 'Види внесків ще не додані');
  drawChargePreview();
}

// Підказка перед нарахуванням: скільком квартирам і на яку суму
function drawChargePreview() {
  const typeId = Number($('#charge-type').value);
  let type = null;
  for (const item of types) {
    if (item.id === typeId) type = item;
  }

  if (type === null || apartments.length === 0) {
    $('#charge-preview').hidden = true;
    return;
  }

  // Ставка за м² множиться на загальну площу, фіксована — на кількість квартир
  let estimate = type.rate * apartments.length;
  if (type.method === 'per_m2') estimate = type.rate * sumOf(apartments, 'area');

  $('#charge-preview').hidden = false;
  $('#charge-preview').innerHTML = icon('wallet') + '<span>Буде нараховано <strong>' + apartments.length + '</strong> ' +
    plural(apartments.length, 'квартирі', 'квартирам', 'квартирам') + ' орієнтовно на <strong>' + money(estimate) + '</strong></span>';
}

$('#charge-type').addEventListener('change', drawChargePreview);

onFormSubmit('charge-form', async function (values) {
  const created = await generateCharges(Number(values.typeId), values.month);
  if (created > 0) {
    showMessage('Створено нарахувань: ' + created);
  } else {
    showMessage('Нових нарахувань немає: за цей місяць вони вже сформовані');
  }
  await refreshBalances();
});

// ---------- Оплати ----------

async function loadPayments() {
  payments = await getPayments();
  drawPayments();
}

// Оплати з урахуванням фільтрів: квартира та проміжок дат
function filteredPayments() {
  const apartment = $('#pay-apartment').value;
  const from = $('#pay-from').value;
  const to = $('#pay-to').value;
  return payments.filter(function (payment) {
    if (apartment !== '' && payment.apartment !== apartment) return false;
    if (from !== '' && payment.date < from) return false;
    if (to !== '' && payment.date > to) return false;
    return true;
  });
}

function drawPayments() {
  const list = filteredPayments();
  const rows = [];
  for (const payment of list) {
    rows.push([formatDate(payment.date), esc(payment.apartment), esc(payment.note) || '—', money(payment.amount)]);
  }
  $('#payment-table').innerHTML = makeTable(['Дата', 'Квартира', 'Примітка', 'Сума'], rows, 'Оплат не знайдено');
  $('#payment-summary').textContent = 'Записів: ' + list.length + ' · разом: ' + money(sumOf(list, 'amount'));

  // Графік надходжень за останні місяці (за всіма оплатами, без фільтрів)
  const byMonth = sumByMonth(payments, 'date');
  const chartRows = [];
  for (const month of lastMonths(Object.keys(byMonth), 6)) {
    chartRows.push({ label: monthShort(month), values: [byMonth[month]] });
  }
  $('#payment-chart').innerHTML = barChart(chartRows, ['Надходження']);
}

$('#pay-apartment').addEventListener('change', drawPayments);
$('#pay-from').addEventListener('change', drawPayments);
$('#pay-to').addEventListener('change', drawPayments);

$('#payments-csv').addEventListener('click', function () {
  const rows = [['Дата', 'Квартира', 'Примітка', 'Сума, грн']];
  for (const payment of filteredPayments()) {
    rows.push([payment.date, payment.apartment, payment.note || '', Number(payment.amount).toFixed(2)]);
  }
  if (rows.length === 1) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  downloadCsv('oplaty.csv', rows);
});

onFormSubmit('payment-form', async function (values, form) {
  await addPayment(Number(values.apartmentId), values.date, Number(values.amount), values.note);
  showMessage('Оплату зареєстровано, баланс перераховано');
  form.elements.amount.value = '';
  form.elements.note.value = '';
  await refreshBalances();
});

// ---------- Боржники ----------

async function showDebtors() {
  debtors = await getDebtors();

  let total = 0;
  const rows = [];
  const chartRows = [];
  // Найбільші борги першими
  const sorted = debtors.slice().sort(function (a, b) { return a.balance - b.balance; });
  for (const debtor of sorted) {
    total += -debtor.balance; // баланс від'ємний, тому беремо з мінусом
    rows.push([esc(debtor.label), esc(debtor.owner), '<span class="red">' + money(-debtor.balance) + '</span>']);
    chartRows.push({ label: esc(debtor.label), value: -debtor.balance, text: money(-debtor.balance) });
  }
  $('#debtor-table').innerHTML = makeTable(['Квартира', 'Співвласник', 'Борг'], rows, 'Боржників немає — усі розрахувалися');
  $('#debtor-chart').innerHTML = barList(chartRows.slice(0, 5), 'red');

  if (debtors.length > 0) {
    $('#debt-total').textContent = 'Боржників: ' + debtors.length + ' · загальний борг: ' + money(total);
  } else {
    $('#debt-total').textContent = 'Боржників немає';
  }
}

$('#csv-button').addEventListener('click', function () {
  if (debtors.length === 0) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  const rows = [['Квартира', 'Співвласник', 'Борг, грн']];
  for (const debtor of debtors) {
    rows.push([debtor.label, debtor.owner, (-debtor.balance).toFixed(2)]);
  }
  downloadCsv('debtors.csv', rows);
});

// ---------- Заявки ----------

async function loadRequests() {
  requests = await getRequests();
  drawRequests();
}

function drawRequests() {
  const search = $('#request-search').value.trim().toLowerCase();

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
    const text = (request.title + ' ' + request.author + ' ' + request.apartment + ' ' + (request.description || '')).toLowerCase();
    if (search !== '' && !text.includes(search)) continue;

    html += '<li class="card">';
    html += '<strong>№' + request.id + ' ' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html += '<div class="muted">' + esc(request.author) + ' · ' + esc(request.apartment) + ' · ' + formatDate(request.date) + '</div>';
    html += stepperHtml(request.status);
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    for (const comment of request.comments || []) {
      html += '<div class="comment"><strong>' + esc(comment.author) + '</strong> (' +
        formatDate(comment.date) + '): ' + esc(comment.text) + '</div>';
    }

    // Список статусів. Обраний статус позначаємо словом selected.
    let statusOptions = '';
    for (const key in STATUS_NAMES) {
      const selected = key === request.status ? ' selected' : '';
      statusOptions += '<option value="' + key + '"' + selected + '>' + STATUS_NAMES[key] + '</option>';
    }

    // id полів містять номер заявки, щоб потім знайти потрібні поля
    html += '<div class="toolbar">' +
      '<select id="status-' + request.id + '">' + statusOptions + '</select>' +
      '<input id="comment-' + request.id + '" placeholder="Коментар (необов’язково)" maxlength="500">' +
      '<button class="button small" onclick="saveRequestClick(' + request.id + ', this)">Зберегти</button>' +
      '</div>';
    html += '</li>';
  }
  if (html === '') {
    html = '<li>' + emptyHtml('clipboard', 'Заявок не знайдено', requests.length === 0 ? 'Співвласники ще не надсилали заявок.' : 'Змініть фільтр або пошук.') + '</li>';
  }
  $('#request-list').innerHTML = html;
}

$('#request-search').addEventListener('input', drawRequests);

async function saveRequestClick(requestId, button) {
  button.disabled = true; // захист від подвійного кліку
  try {
    const status = document.getElementById('status-' + requestId).value;
    const comment = document.getElementById('comment-' + requestId).value;
    await updateRequest(requestId, status, comment);
    showMessage('Заявку оновлено');
    await loadRequests();
    drawSummary();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ---------- Оголошення та опитування ----------

onFormSubmit('news-form', async function (values, form) {
  await addAnnouncement(values.title, values.text);
  showMessage('Оголошення опубліковано');
  form.reset();
});

onFormSubmit('poll-form', async function (values, form) {
  await addPoll(values.question, values.options, values.closesAt);
  showMessage('Опитування створено');
  form.reset();
  await showPolls();
  drawSummary();
});

async function showPolls() {
  polls = await getPolls();
  let html = '';

  for (const poll of polls) {
    html += '<li class="card">';
    html += '<strong>' + esc(poll.question) + '</strong>';
    html += '<div class="muted">' + pollDeadline(poll) + ' · голосів: ' + poll.total + '</div>';

    for (const option of poll.options) {
      let percent = 0;
      if (poll.total > 0) percent = Math.round(option.votes / poll.total * 100);
      html += '<div class="poll-line">' +
        '<span>' + esc(option.text) + '</span>' +
        '<span class="bar"><div style="width:' + percent + '%"></div></span>' +
        '<span class="muted">' + option.votes + ' (' + percent + '%)</span>' +
        '</div>';
    }
    html += '</li>';
  }
  if (polls.length === 0) {
    html = '<li>' + emptyHtml('vote', 'Опитувань немає', 'Створіть перше за формою вище.') + '</li>';
  }
  $('#poll-results').innerHTML = html;
}
