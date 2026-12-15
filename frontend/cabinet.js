// Особистий кабінет мешканця (RESIDENT) — підключено до /api/dashboard, /api/payments, /api/requests.

let allPayments = [];
let user = null;

(async function () {
  user = await requireLogin(['RESIDENT']);
  if (user) {
    drawMenu(user);
    initTabs();
    $('#hello').textContent = 'Вітаємо, ' + user.name;

    try {
      await refreshCabinet();
    } catch (error) {
      showMessage(error.message, true);
    }
  }
})();

async function refreshCabinet() {
  await Promise.all([showOverview(), showChargesAndPayments(), showRequests()]);
}

function statCard(title, valueText, subnote, colorClass) {
  return (
    '<div class="card">' +
    '<div class="muted">' + esc(title) + '</div>' +
    '<div class="big-number ' + (colorClass || '') + '">' + esc(valueText) + '</div>' +
    '<div class="muted">' + esc(subnote) + '</div>' +
    '</div>'
  );
}

async function showOverview() {
  const payload = await getDashboard();
  const dash = payload.dashboard;
  const apt = dash.profile.apartment;
  const fin = dash.finances;

  let cards = '';
  if (apt) {
    cards += statCard(
      'Квартира №' + apt.number,
      apt.area + ' м²',
      'Під’їзд ' + apt.entrance + ' · поверх ' + apt.floor + ' · кімнат: ' + apt.roomsCount,
      '',
    );
    $('#request-apartment').innerHTML =
      '<option value="' + apt.id + '">Кв. №' + esc(apt.number) + ' (' + apt.area + ' м²)</option>';
  } else {
    cards += statCard('Квартира', 'Не прив’язана', 'Зверніться до адміністратора ОСББ', '');
    $('#request-apartment').innerHTML = '<option value="">Без прив’язки</option>';
  }

  const dueNum = Number(fin.totalDueNow);
  cards += statCard(
    'До сплати зараз',
    money(fin.totalDueNow),
    Number(fin.overdueDebt) > 0
      ? 'З них прострочено: ' + money(fin.overdueDebt)
      : dueNum > 0
      ? 'Поточні рахунки (PENDING)'
      : 'Заборгованості немає',
    Number(fin.overdueDebt) > 0 ? 'red' : dueNum === 0 ? 'green' : '',
  );

  cards += statCard('Усього сплачено', money(fin.totalPaid), 'Підтверджені платежі', 'green');
  cards += statCard(
    'Мої заявки',
    String(dash.requests.counts.total),
    'Нові: ' + dash.requests.counts.new + ' · У роботі: ' + dash.requests.counts.inProgress,
    '',
  );

  $('#balance-cards').innerHTML = cards;
}

async function showChargesAndPayments() {
  const payload = await getPayments();
  allPayments = payload.payments || [];

  const unpaidRows = [];
  const paidRows = [];
  const periods = [];

  for (const p of allPayments) {
    const aptLabel = p.apartment ? 'Кв. ' + esc(p.apartment.number) : '—';
    const tariffLabel = p.tariff ? esc(p.tariff.name) : esc(p.description || 'Внесок ОСББ');

    if (!periods.includes(p.period)) {
      periods.push(p.period);
    }

    if (p.status === 'PENDING' || p.status === 'OVERDUE') {
      unpaidRows.push([
        formatMonth(p.period),
        aptLabel,
        tariffLabel,
        paymentStatusHtml(p.status),
        money(p.amount),
        '<button class="button small" onclick="payBillClick(' + p.id + ')">Оплатити</button>',
      ]);
    } else if (p.status === 'PAID') {
      paidRows.push([
        formatDate(p.paidAt || p.createdAt),
        formatMonth(p.period),
        aptLabel,
        tariffLabel,
        money(p.amount),
      ]);
    }
  }

  $('#charges-table').innerHTML = makeTable(
    ['Період', 'Квартира', 'Нарахування', 'Статус', 'Сума', ''],
    unpaidRows,
  );
  $('#payments-table').innerHTML = makeTable(
    ['Дата оплати', 'Період', 'Квартира', 'Призначення', 'Сума'],
    paidRows,
  );

  let options = '';
  for (const period of periods) {
    options += '<option value="' + esc(period) + '">' + formatMonth(period) + '</option>';
  }
  $('#receipt-month').innerHTML = options;
}

async function payBillClick(paymentId) {
  try {
    await payOwnBill(paymentId);
    showMessage('Рахунок успішно оплачено');
    await refreshCabinet();
  } catch (error) {
    showMessage(error.message, true);
  }
}

$('#receipt-button').addEventListener('click', function () {
  const period = $('#receipt-month').value;
  const lines = allPayments.filter(function (p) {
    return p.period === period && p.status !== 'CANCELLED';
  });
  if (lines.length === 0) {
    showMessage('Немає записів за обраний місяць', true);
    return;
  }

  let total = 0;
  const rows = [];
  for (const line of lines) {
    total += Number(line.amount);
    const aptLabel = line.apartment ? 'Кв. ' + esc(line.apartment.number) : '—';
    const title = line.tariff ? esc(line.tariff.name) : esc(line.description || 'Внесок');
    rows.push([aptLabel, title, paymentStatusHtml(line.status), money(line.amount)]);
  }

  const box = $('#receipt');
  box.hidden = false;
  box.innerHTML =
    '<h2>Квитанція за ' + formatMonth(period) + '</h2>' +
    '<p class="muted">Одержувач: ' + ORG_NAME + ' · Платник: ' + esc(user.name) + '</p>' +
    makeTable(['Квартира', 'Вид внеску', 'Статус', 'Сума'], rows) +
    '<p><strong>Разом за період: ' + money(total) + '</strong></p>' +
    '<button class="button no-print" onclick="window.print()">Друкувати</button>';
});

async function showRequests() {
  const requests = await getRequests();
  let html = '';
  for (const request of requests) {
    const aptLabel = request.apartment ? 'Кв. ' + esc(request.apartment.number) : 'Без квартири';
    html += '<li class="card">';
    html += '<strong>' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html +=
      '<div class="muted">' +
      aptLabel +
      ' · ' +
      esc(request.category) +
      ' · ' +
      formatDate(request.createdAt) +
      '</div>';
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    if (request.adminComment) {
      html +=
        '<div class="comment"><strong>Відповідь правління ОСББ:</strong> ' +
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
  await addRequest(values.apartmentId, values.title, values.description);
  showMessage('Заявку надіслано');
  form.elements.title.value = '';
  form.elements.description.value = '';
  await Promise.all([showRequests(), showOverview()]);
});
