// Панель управління будинком (ADMIN) у новому дизайні Dev 2.

let user = null;
let apartments = [];
let debtors = [];

async function start() {
  user = await requireLogin(['ADMIN']);
  if (!user) return;

  drawMenu(user);
  initTabs();

  const todayText = new Date().toISOString().slice(0, 10);
  $('#payment-date').value = todayText;
  $('#charge-month').value = todayText.slice(0, 7);

  try {
    await Promise.all([
      loadDashboardAndDebtors(),
      loadApartments(),
      showTariffs(),
      showPayments(),
      showRequests(),
    ]);
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();

async function refreshFinancialViews() {
  await Promise.all([loadDashboardAndDebtors(), loadApartments(), showPayments()]);
}

// ---------- Модуль 6: Огляд та Боржники (/api/dashboard) ----------

async function loadDashboardAndDebtors() {
  const payload = await getDashboard();
  const dash = payload.dashboard;
  const ov = dash.overview;
  const fin = dash.finances;
  const req = dash.requests;

  let cards = '';
  cards += statCardHtml(
    'Квартири будинку',
    ov.occupiedApartments + ' / ' + ov.totalApartments,
    'Загальна площа: ' + ov.totalArea + ' м² · мешканців: ' + ov.activeResidents,
    '',
  );
  cards += statCardHtml(
    'Сплачено внесків',
    money(fin.totalPaid),
    'Рівень оплат: ' + fin.collectionRatePercent + '% із ' + money(fin.totalBilled),
    'plus',
  );
  cards += statCardHtml(
    'Очікує оплати',
    money(fin.totalPending),
    'Поточних рахунків: ' + fin.paymentsCount.pending,
    '',
  );
  cards += statCardHtml(
    'Прострочений борг',
    money(fin.totalOverdue),
    'Квартир-боржників: ' + fin.debtors.length,
    Number(fin.totalOverdue) > 0 ? 'debt' : 'plus',
  );
  cards += statCardHtml(
    'Заявки мешканців',
    String(req.counts.new + req.counts.inProgress) + ' активних',
    'Нові: ' + req.counts.new + ' · Термінові: ' + req.counts.urgentOpen + ' · Усього: ' + req.counts.total,
    req.counts.urgentOpen > 0 ? 'debt' : '',
  );
  $('#admin-stats').innerHTML = cards;

  const recentReqRows = (req.recentRequests || []).map(function (r) {
    return [
      '#' + r.id + ' <strong>' + esc(r.title) + '</strong>',
      r.apartmentNumber ? 'Кв. №' + esc(r.apartmentNumber) : '—',
      esc(r.authorName),
      statusHtml(r.status),
      formatDate(r.createdAt),
    ];
  });
  $('#recent-requests-table').innerHTML = makeTable(
    ['Заявка', 'Квартира', 'Автор', 'Статус', 'Дата'],
    recentReqRows,
  );

  const recentPayRows = (dash.recentPayments || []).map(function (p) {
    return [
      formatMonth(p.period),
      'Кв. №' + esc(p.apartmentNumber),
      esc(p.tariffName || 'Платіж'),
      paymentStatusHtml(p.status),
      money(p.amount),
    ];
  });
  $('#recent-payments-table').innerHTML = makeTable(
    ['Період', 'Квартира', 'Тариф / Призначення', 'Статус', 'Сума'],
    recentPayRows,
  );

  // Боржники
  debtors = fin.debtors || [];
  const debtorRows = debtors.map(function (d) {
    const names =
      d.residents && d.residents.length > 0
        ? d.residents
            .map(function (r) {
              return r.name + (r.phone ? ' (' + r.phone + ')' : '');
            })
            .join(', ')
        : '—';
    return [
      '<strong>Кв. №' + esc(d.apartmentNumber) + '</strong> (під’їзд ' + d.entrance + ', пов. ' + d.floor + ')',
      esc(names),
      '<span class="red"><strong>' + money(d.overdueAmount) + '</strong></span>',
      money(d.pendingAmount),
    ];
  });
  $('#debtor-table').innerHTML = makeTable(
    ['Квартира', 'Мешканці', 'Прострочений борг', 'Поточні рахунки'],
    debtorRows,
  );

  if (debtors.length > 0) {
    $('#debt-total').textContent =
      'Квартир із простроченим боргом: ' +
      debtors.length +
      ' · загальна прострочена сума: ' +
      money(fin.totalOverdue);
  } else {
    $('#debt-total').textContent = 'Простроченої заборгованості немає';
  }
}

$('#csv-button').addEventListener('click', function () {
  if (debtors.length === 0) {
    showMessage('Немає даних про боржників для експорту', true);
    return;
  }
  const rows = [['Квартира', 'Під’їзд', 'Поверх', 'Мешканці', 'Прострочений борг, грн', 'Поточні рахунки, грн']];
  for (const d of debtors) {
    const names = (d.residents || []).map(function (r) { return r.name; }).join(', ');
    rows.push(['Кв. №' + d.apartmentNumber, d.entrance, d.floor, names, d.overdueAmount, d.pendingAmount]);
  }
  downloadCsv('debtors_osbb.csv', rows);
});

// ---------- Квартири ----------

async function loadApartments() {
  apartments = await getApartments();
  drawApartments();
}

function drawApartments() {
  const search = $('#apartment-search').value.trim().toLowerCase();

  const rows = [];
  let options = '';
  for (const apt of apartments) {
    const ownerText =
      apt.residents && apt.residents.length > 0
        ? apt.residents.map(function (r) { return r.name; }).join(', ')
        : 'Вільна квартира';

    options +=
      '<option value="' +
      apt.id +
      '">Кв. №' +
      esc(apt.number) +
      ' (' +
      apt.area +
      ' м²) — ' +
      esc(ownerText) +
      '</option>';

    const text = ('кв ' + apt.number + ' ' + ownerText).toLowerCase();
    if (search !== '' && !text.includes(search)) continue;

    rows.push([
      '<strong>№' + esc(apt.number) + '</strong>',
      'Під’їзд ' + apt.entrance + ', поверх ' + apt.floor,
      apt.area + ' м² (' + apt.roomsCount + ' кімн.)',
      esc(ownerText),
      'Платежів: ' + apt.counts.payments + ' · Заявок: ' + apt.counts.requests,
    ]);
  }
  $('#apartment-table').innerHTML = makeTable(
    ['Квартира', 'Розташування', 'Площа / Кімнати', 'Мешканці', 'Активність'],
    rows,
  );

  const select = $('#payment-apartment');
  const selected = select.value;
  select.innerHTML = options;
  if (selected) select.value = selected;
}

$('#apartment-search').addEventListener('input', drawApartments);

onFormSubmit('apartment-form', async function (values, form) {
  await addApartment({
    number: values.number,
    entrance: Number(values.entrance),
    floor: Number(values.floor),
    roomsCount: Number(values.roomsCount),
    area: String(values.area),
  });
  showMessage('Квартиру №' + values.number + ' додано');
  form.reset();
  await Promise.all([loadApartments(), loadDashboardAndDebtors()]);
});

// ---------- Тарифи та масові нарахування ----------

async function showTariffs() {
  const tariffs = await getTariffs();

  let options = '';
  const rows = [];
  for (const t of tariffs) {
    if (t.active) {
      options +=
        '<option value="' +
        t.id +
        '">' +
        esc(t.name) +
        ' (' +
        money(t.rate) +
        ' / ' +
        esc(t.unit) +
        ')</option>';
    }
    const method = t.unit === 'м²' ? 'за 1 м² площі' : 'фіксований (' + esc(t.unit) + ')';
    rows.push([
      '<strong>' + esc(t.name) + '</strong>' + (t.description ? '<div class="muted">' + esc(t.description) + '</div>' : ''),
      method,
      money(t.rate),
    ]);
  }
  $('#charge-type').innerHTML = options;
  $('#types-table').innerHTML = makeTable(['Вид внеску', 'Спосіб розрахунку', 'Ставка'], rows);
}

onFormSubmit('tariff-form', async function (values, form) {
  await addTariff({
    name: values.name,
    unit: values.unit,
    rate: String(values.rate),
    description: values.description,
  });
  showMessage('Новий тариф додано');
  form.reset();
  await Promise.all([showTariffs(), loadDashboardAndDebtors()]);
});

onFormSubmit('charge-form', async function (values) {
  const tariffId = Number(values.typeId);
  const period = values.month.slice(0, 7);

  const existing = await getPayments('period=' + encodeURIComponent(period) + '&tariffId=' + tariffId);
  const billedAptIds = new Set(
    (existing.payments || []).map(function (p) { return p.apartmentId; }),
  );

  let created = 0;
  for (const apt of apartments) {
    if (billedAptIds.has(apt.id)) continue;
    await addPayment({
      apartmentId: apt.id,
      tariffId: tariffId,
      period: period,
      status: 'PENDING',
    });
    created += 1;
  }

  if (created > 0) {
    showMessage('Сформовано нових рахунків: ' + created);
  } else {
    showMessage('За період ' + period + ' за цим тарифом рахунки вже сформовані');
  }
  await refreshFinancialViews();
});

// ---------- Платежі ----------

async function showPayments() {
  const payload = await getPayments();
  const rows = [];
  for (const p of payload.payments || []) {
    const aptLabel = p.apartment ? 'Кв. №' + esc(p.apartment.number) : '—';
    const desc = p.description || (p.tariff ? p.tariff.name : 'Платіж');
    rows.push([
      formatMonth(p.period),
      aptLabel,
      esc(desc),
      paymentStatusHtml(p.status),
      '<strong>' + money(p.amount) + '</strong>',
    ]);
  }
  $('#payment-table').innerHTML = makeTable(
    ['Період', 'Квартира', 'Призначення', 'Статус', 'Сума'],
    rows,
  );
}

onFormSubmit('payment-form', async function (values, form) {
  const dateStr = values.date || new Date().toISOString().slice(0, 10);
  await addPayment({
    apartmentId: Number(values.apartmentId),
    period: dateStr.slice(0, 7),
    amount: String(values.amount),
    status: 'PAID',
    paidAt: new Date(dateStr + 'T12:00:00Z').toISOString(),
    description: values.note || 'Оплата внеску ОСББ',
  });
  showMessage('Оплату успішно зареєстровано');
  form.elements.amount.value = '';
  form.elements.note.value = '';
  await refreshFinancialViews();
});

// ---------- Заявки ----------

async function showRequests() {
  const requests = await getRequests();
  let html = '';

  for (const request of requests) {
    const aptLabel = request.apartment ? 'Кв. №' + esc(request.apartment.number) : 'Без квартири';
    const authorName = request.author ? request.author.name : '—';
    const priorityLabel = PRIORITY_NAMES[request.priority] || request.priority;

    html += '<li class="card">';
    html +=
      '<strong>№' +
      request.id +
      ' ' +
      esc(request.title) +
      '</strong> ' +
      statusHtml(request.status);
    html +=
      '<div class="muted">' +
      esc(authorName) +
      ' · ' +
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
        '<div class="comment"><strong>Коментар адміністратора:</strong> ' +
        esc(request.adminComment) +
        '</div>';
    }

    let statusOptions = '';
    for (const key in STATUS_NAMES) {
      const selected = key === request.status ? ' selected' : '';
      statusOptions += '<option value="' + key + '"' + selected + '>' + STATUS_NAMES[key] + '</option>';
    }

    html +=
      '<div class="toolbar">' +
      '<select id="status-' +
      request.id +
      '">' +
      statusOptions +
      '</select>' +
      '<input id="comment-' +
      request.id +
      '" placeholder="Коментар правління (необов’язково)" maxlength="500" value="' +
      esc(request.adminComment || '') +
      '">' +
      '<button class="button small" onclick="saveRequestClick(' +
      request.id +
      ', this)">Зберегти</button>' +
      '</div>';
    html += '</li>';
  }
  if (requests.length === 0) {
    html = '<li class="muted">Заявок немає.</li>';
  }
  $('#request-list').innerHTML = html;
}

async function saveRequestClick(requestId, button) {
  button.disabled = true;
  try {
    const status = document.getElementById('status-' + requestId).value;
    const comment = document.getElementById('comment-' + requestId).value;
    await updateRequestStatus(requestId, status, comment);
    showMessage('Заявку №' + requestId + ' оновлено');
    await Promise.all([showRequests(), loadDashboardAndDebtors()]);
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}
