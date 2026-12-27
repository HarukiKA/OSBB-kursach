// Особистий кабінет мешканця (RESIDENT) у новому дизайні Dev 2.

let cachedPayments = [];
let user = null;

async function start() {
  user = await requireLogin(['RESIDENT']);
  if (!user) return;

  drawMenu(user);
  initTabs();
  $('#hello').textContent = 'Вітаємо, ' + user.name;

  try {
    await refreshAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function refreshAll() {
  await Promise.all([showOverview(), showCharges(), showRequests()]);
}

start();

// ---------- Огляд (/api/dashboard) ----------

async function showOverview() {
  const payload = await getDashboard();
  const dash = payload.dashboard;
  const apt = dash.profile.apartment;
  const fin = dash.finances;

  let cards = '';
  if (apt) {
    cards += statCardHtml(
      'Квартира №' + apt.number,
      apt.area + ' м²',
      'Під’їзд ' + apt.entrance + ' · поверх ' + apt.floor + ' · кімнат: ' + apt.roomsCount,
      '',
    );
    $('#request-apartment').innerHTML =
      '<option value="' + apt.id + '">Кв. №' + esc(apt.number) + ' (' + apt.area + ' м²)</option>';
  } else {
    cards += statCardHtml('Квартира', 'Не прив’язана', 'Зверніться до правління ОСББ', '');
    $('#request-apartment').innerHTML = '<option value="">Без прив’язки</option>';
  }

  const overdueNum = Number(fin.overdueDebt);
  const dueNum = Number(fin.totalDueNow);

  cards += statCardHtml(
    'До сплати зараз',
    money(fin.totalDueNow),
    overdueNum > 0
      ? 'З них прострочений борг: ' + money(fin.overdueDebt)
      : dueNum > 0
      ? 'Поточні нарахування'
      : 'Заборгованості немає',
    overdueNum > 0 ? 'debt' : dueNum === 0 ? 'plus' : '',
  );

  cards += statCardHtml(
    'Усього сплачено',
    money(fin.totalPaid),
    'Підтверджені платежі',
    'plus',
  );

  cards += statCardHtml(
    'Мої заявки',
    String(dash.requests.counts.total),
    'Нові: ' +
      dash.requests.counts.new +
      ' · У роботі: ' +
      dash.requests.counts.inProgress +
      ' · Виконані: ' +
      dash.requests.counts.resolved,
    '',
  );

  $('#balance-cards').innerHTML = cards;

  const tariffRows = (dash.activeTariffs || []).map(function (t) {
    const unitLabel = t.unit === 'м²' ? 'за 1 м² площі' : 'фіксовано (' + esc(t.unit) + ')';
    return ['<strong>' + esc(t.name) + '</strong>', unitLabel, money(t.rate)];
  });
  $('#cabinet-tariffs').innerHTML = makeTable(['Тариф', 'Одиниця', 'Ставка'], tariffRows);
}

// ---------- Нарахування, оплати, фільтрація, квитанція ----------

async function showCharges() {
  const period = $('#filter-period').value.trim();
  const status = $('#filter-status').value;
  const params = [];
  if (period) params.push('period=' + encodeURIComponent(period));
  if (status) params.push('status=' + encodeURIComponent(status));

  const payload = await getPayments(params.join('&'));
  cachedPayments = payload.payments || [];

  const unpaidRows = [];
  const paidRows = [];
  const months = [];

  for (const p of cachedPayments) {
    const aptLabel = p.apartment ? 'Кв. №' + esc(p.apartment.number) : '—';
    const title = p.tariff ? esc(p.tariff.name) : esc(p.description || 'Внесок ОСББ');

    if (!months.includes(p.period)) {
      months.push(p.period);
    }

    if (p.status === 'PENDING' || p.status === 'OVERDUE') {
      unpaidRows.push([
        formatMonth(p.period),
        aptLabel,
        title,
        paymentStatusHtml(p.status),
        '<strong>' + money(p.amount) + '</strong>',
        '<button class="button small accent" onclick="payBillClick(' +
          p.id +
          ', this)">Оплатити</button>',
      ]);
    } else if (p.status === 'PAID') {
      paidRows.push([
        formatDate(p.paidAt || p.createdAt),
        formatMonth(p.period),
        aptLabel,
        title,
        money(p.amount),
      ]);
    }
  }

  $('#charges-table').innerHTML = makeTable(
    ['Місяць', 'Квартира', 'Вид внеску', 'Статус', 'Сума', 'Дія'],
    unpaidRows,
  );
  $('#payments-table').innerHTML = makeTable(
    ['Дата оплати', 'Період', 'Квартира', 'Вид внеску', 'Сума'],
    paidRows,
  );

  let options = '';
  for (const month of months) {
    options += '<option value="' + esc(month) + '">' + formatMonth(month) + '</option>';
  }
  $('#receipt-month').innerHTML = options;
}

$('#filter-period').addEventListener('change', showCharges);
$('#filter-status').addEventListener('change', showCharges);
$('#filter-reset').addEventListener('click', function () {
  $('#filter-period').value = '';
  $('#filter-status').value = '';
  showCharges();
});

async function payBillClick(paymentId, button) {
  button.disabled = true;
  try {
    await payBill(paymentId);
    showMessage('Рахунок успішно оплачено!');
    await Promise.all([showOverview(), showCharges()]);
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

$('#receipt-button').addEventListener('click', function () {
  const month = $('#receipt-month').value;
  const lines = cachedPayments.filter(function (p) {
    return p.period === month && p.status !== 'CANCELLED';
  });
  if (lines.length === 0) {
    showMessage('Немає записів за обраний місяць', true);
    return;
  }

  let total = 0;
  const rows = [];
  for (const line of lines) {
    total += Number(line.amount);
    const aptLabel = line.apartment ? 'Кв. №' + esc(line.apartment.number) : '—';
    const title = line.tariff ? esc(line.tariff.name) : esc(line.description || 'Внесок');
    rows.push([aptLabel, title, paymentStatusHtml(line.status), money(line.amount)]);
  }

  const box = $('#receipt');
  box.hidden = false;
  box.innerHTML =
    '<h2>Квитанція за ' +
    formatMonth(month) +
    '</h2>' +
    '<p class="muted">Одержувач: ' +
    ORG_NAME +
    ' · Платник: ' +
    esc(user.name) +
    '</p>' +
    makeTable(['Квартира', 'Вид внеску', 'Статус', 'Сума'], rows) +
    '<p><strong>Разом за період: ' +
    money(total) +
    '</strong></p>' +
    '<button class="button no-print" onclick="window.print()">Друкувати</button>';
});

// ---------- Заявки ----------

async function showRequests() {
  const requests = await getRequests();
  let html = '';
  for (const request of requests) {
    const aptLabel = request.apartment ? 'Кв. №' + esc(request.apartment.number) : 'Без квартири';
    const priorityLabel = PRIORITY_NAMES[request.priority] || request.priority;

    html += '<li class="card">';
    html += '<strong>' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html +=
      '<div class="muted">' +
      aptLabel +
      ' · ' +
      esc(request.category) +
      ' · Пріоритет: ' +
      esc(priorityLabel) +
      ' · ' +
      formatDate(request.createdAt) +
      '</div>';
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    if (request.adminComment) {
      html +=
        '<div class="comment"><strong>Коментар правління ОСББ:</strong> ' +
        esc(request.adminComment) +
        '</div>';
    }
    html += '</li>';
  }
  if (requests.length === 0) {
    html = '<li class="muted">Заявок поки немає.</li>';
  }
  $('#request-list').innerHTML = html;
}

onFormSubmit('request-form', async function (values, form) {
  await addRequest({
    apartmentId: values.apartmentId ? Number(values.apartmentId) : undefined,
    title: values.title,
    description: values.description,
    category: values.category,
    priority: values.priority,
  });
  showMessage('Заявку надіслано до правління');
  form.elements.title.value = '';
  form.elements.description.value = '';
  await Promise.all([showRequests(), showOverview()]);
});
