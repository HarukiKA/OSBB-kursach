// Панель управління ОСББ (ADMIN) — квартири, нарахування за тарифами, платежі, боржники, заявки.

let user = null;
let cachedApartments = [];
let cachedDebtors = [];

(async function () {
  user = await requireLogin(['ADMIN']);
  if (user) {
    drawMenu(user);
    initTabs();

    const todayText = new Date().toISOString().slice(0, 10);
    $('#payment-date').value = todayText;
    $('#charge-month').value = todayText.slice(0, 7);

    try {
      await Promise.all([
        showApartments(),
        showTariffs(),
        showPayments(),
        showDebtors(),
        showRequests(),
      ]);
    } catch (error) {
      showMessage(error.message, true);
    }
  }
})();

async function refreshAllFinancials() {
  await Promise.all([showApartments(), showPayments(), showDebtors()]);
}

// ---------- Квартири ----------

function renderApartmentsTable() {
  const search = $('#apartment-search').value.trim().toLowerCase();

  const rows = [];
  let options = '';
  for (const apt of cachedApartments) {
    const residentsNames =
      apt.residents && apt.residents.length > 0
        ? apt.residents.map(function (r) { return r.name; }).join(', ')
        : 'Вільна (без мешканців)';

    options +=
      '<option value="' +
      apt.id +
      '">Кв. №' +
      esc(apt.number) +
      ' (' +
      apt.area +
      ' м²) — ' +
      esc(residentsNames) +
      '</option>';

    const haystack = ('кв ' + apt.number + ' ' + residentsNames).toLowerCase();
    if (search !== '' && !haystack.includes(search)) continue;

    rows.push([
      '<strong>№' + esc(apt.number) + '</strong>',
      'Під’їзд ' + apt.entrance + ', пов. ' + apt.floor,
      apt.area + ' м² (' + apt.roomsCount + ' кімн.)',
      esc(residentsNames),
    ]);
  }
  $('#apartment-table').innerHTML = makeTable(
    ['Квартира', 'Розташування', 'Площа / Кімнати', 'Мешканці'],
    rows,
  );

  const select = $('#payment-apartment');
  const selected = select.value;
  select.innerHTML = options;
  if (selected) select.value = selected;
}

async function showApartments() {
  cachedApartments = await getApartments();
  renderApartmentsTable();
}

$('#apartment-search').addEventListener('input', renderApartmentsTable);

onFormSubmit('apartment-form', async function (values, form) {
  await addApartment(
    values.entrance,
    values.floor,
    values.number,
    values.area,
    values.roomsCount,
  );
  showMessage('Квартиру №' + values.number + ' додано');
  form.reset();
  await showApartments();
});

// ---------- Тарифи та масове нарахування ----------

async function showTariffs() {
  const tariffs = await getTariffs();

  let options = '';
  const rows = [];
  for (const t of tariffs) {
    if (t.active) {
      options += '<option value="' + t.id + '">' + esc(t.name) + ' (' + money(t.rate) + '/' + esc(t.unit) + ')</option>';
    }
    const method = t.unit === 'м²' ? 'за 1 м² площі' : 'фіксований (' + esc(t.unit) + ')';
    rows.push([esc(t.name), method, money(t.rate)]);
  }
  $('#charge-type').innerHTML = options;
  $('#types-table').innerHTML = makeTable(['Вид внеску', 'Спосіб', 'Ставка'], rows);
}

onFormSubmit('charge-form', async function (values) {
  const tariffId = Number(values.typeId);
  const period = values.month.slice(0, 7);

  const existingPayload = await getPayments('period=' + encodeURIComponent(period) + '&tariffId=' + tariffId);
  const existingAptIds = new Set(
    (existingPayload.payments || []).map(function (p) { return p.apartmentId; }),
  );

  let created = 0;
  for (const apt of cachedApartments) {
    if (existingAptIds.has(apt.id)) continue;
    await createPaymentRecord({
      apartmentId: apt.id,
      tariffId: tariffId,
      period: period,
      status: 'PENDING',
    });
    created += 1;
  }

  if (created > 0) {
    showMessage('Створено нових нарахувань: ' + created);
  } else {
    showMessage('За період ' + period + ' за цим тарифом нарахування вже сформовані');
  }
  await refreshAllFinancials();
});

// ---------- Платежі ----------

async function showPayments() {
  const payload = await getPayments();
  const payments = payload.payments || [];
  const rows = [];
  for (const p of payments) {
    const aptLabel = p.apartment ? 'Кв. №' + esc(p.apartment.number) : '—';
    const desc = p.description || (p.tariff ? p.tariff.name : 'Платіж');
    rows.push([
      formatMonth(p.period),
      aptLabel,
      esc(desc),
      paymentStatusHtml(p.status),
      money(p.amount),
    ]);
  }
  $('#payment-table').innerHTML = makeTable(
    ['Період', 'Квартира', 'Призначення', 'Статус', 'Сума'],
    rows,
  );
}

onFormSubmit('payment-form', async function (values, form) {
  const dateStr = values.date || new Date().toISOString().slice(0, 10);
  await createPaymentRecord({
    apartmentId: Number(values.apartmentId),
    period: dateStr.slice(0, 7),
    amount: String(values.amount),
    status: 'PAID',
    paidAt: new Date(dateStr + 'T12:00:00Z').toISOString(),
    description: values.note || 'Оплата внеску ОСББ',
  });
  showMessage('Оплату зареєстровано');
  form.elements.amount.value = '';
  form.elements.note.value = '';
  await refreshAllFinancials();
});

// ---------- Боржники (із /api/dashboard) ----------

async function showDebtors() {
  const payload = await getDashboard();
  cachedDebtors = (payload.dashboard && payload.dashboard.finances && payload.dashboard.finances.debtors) || [];

  const rows = [];
  for (const d of cachedDebtors) {
    const names =
      d.residents && d.residents.length > 0
        ? d.residents.map(function (r) { return r.name + (r.phone ? ' (' + r.phone + ')' : ''); }).join(', ')
        : '—';
    rows.push([
      'Кв. №' + esc(d.apartmentNumber) + ' (під’їзд ' + d.entrance + ', пов. ' + d.floor + ')',
      esc(names),
      '<span class="red">' + money(d.overdueAmount) + '</span>',
      money(d.pendingAmount),
    ]);
  }
  $('#debtor-table').innerHTML = makeTable(
    ['Квартира', 'Мешканці', 'Прострочений борг', 'Поточні рахунки'],
    rows,
  );

  if (cachedDebtors.length > 0) {
    $('#debt-total').textContent =
      'Квартир із простроченим боргом: ' +
      cachedDebtors.length +
      ' · загальна прострочена заборгованість: ' +
      money(payload.dashboard.finances.totalOverdue);
  } else {
    $('#debt-total').textContent = 'Простроченої заборгованості немає';
  }
}

$('#csv-button').addEventListener('click', function () {
  if (cachedDebtors.length === 0) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  const rows = [['Квартира', 'Мешканці', 'Прострочений борг, грн', 'Поточні рахунки, грн']];
  for (const d of cachedDebtors) {
    const names = (d.residents || []).map(function (r) { return r.name; }).join(', ');
    rows.push(['Кв. №' + d.apartmentNumber, names, d.overdueAmount, d.pendingAmount]);
  }
  downloadCsv('debtors.csv', rows);
});

// ---------- Заявки ----------

async function showRequests() {
  const requests = await getRequests();
  let html = '';

  for (const request of requests) {
    const aptLabel = request.apartment ? 'Кв. №' + esc(request.apartment.number) : 'Без квартири';
    const authorName = request.author ? request.author.name : '—';

    html += '<li class="card">';
    html += '<strong>№' + request.id + ' ' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html +=
      '<div class="muted">' +
      esc(authorName) +
      ' · ' +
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
      '<select id="status-' + request.id + '">' + statusOptions + '</select>' +
      '<input id="comment-' +
      request.id +
      '" placeholder="Коментар адміністратора" maxlength="500" value="' +
      esc(request.adminComment || '') +
      '">' +
      '<button class="button small" onclick="saveRequestClick(' + request.id + ')">Зберегти</button>' +
      '</div>';
    html += '</li>';
  }
  if (requests.length === 0) {
    html = '<li class="muted">Заявок немає.</li>';
  }
  $('#request-list').innerHTML = html;
}

async function saveRequestClick(requestId) {
  try {
    const status = document.getElementById('status-' + requestId).value;
    const comment = document.getElementById('comment-' + requestId).value;
    await updateRequestStatus(requestId, status, comment);
    showMessage('Статус заявки оновлено');
    await showRequests();
  } catch (error) {
    showMessage(error.message, true);
  }
}
