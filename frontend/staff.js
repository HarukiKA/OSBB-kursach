// Панель працівника ОСББ.

let user = null;
let apartments = []; // список квартир із сервера

async function start() {
  user = await requireLogin(['staff']);
  if (!user) return;

  drawMenu(user);
  initTabs();

  // Початкові значення полів: сьогоднішня дата і поточний місяць
  const todayText = new Date().toISOString().slice(0, 10);
  $('#payment-date').value = todayText;
  $('#charge-month').value = todayText.slice(0, 7);

  try {
    await loadApartments();
    await showChargeTypes();
    await showPayments();
    await showDebtors();
    await showRequests();
    await showPolls();
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();

// Після оплати чи нарахувань оновлюємо квартири (баланс) і боржників
async function refreshBalances() {
  await loadApartments();
  await showDebtors();
}

// ---------- Квартири ----------

// Завантажує квартири із сервера й малює їх
async function loadApartments() {
  apartments = await getApartments();
  drawApartments();
}

// Малює таблицю квартир і списки квартир у формах (без запиту до сервера).
// Окрема функція, щоб пошук працював миттєво, поки людина друкує.
function drawApartments() {
  const search = $('#apartment-search').value.trim().toLowerCase();

  const rows = [];
  let options = '';
  for (const apartment of apartments) {
    options += '<option value="' + apartment.id + '">' + esc(apartment.label) + ' — ' + esc(apartment.owner) + '</option>';

    // Пошук: шукаємо текст у назві квартири та імені власника
    const text = (apartment.label + ' ' + apartment.owner).toLowerCase();
    if (search !== '' && !text.includes(search)) continue;

    rows.push([
      esc(apartment.building),
      esc(apartment.number),
      apartment.area + ' м²',
      esc(apartment.owner),
      balanceHtml(apartment.balance),
    ]);
  }
  $('#apartment-table').innerHTML = makeTable(['Будинок', 'Квартира', 'Площа', 'Співвласник', 'Баланс'], rows);

  // Список квартир у формі оплати. Запам'ятовуємо вибір, щоб він не скидався.
  const select = $('#payment-apartment');
  const selected = select.value;
  select.innerHTML = options;
  if (selected) select.value = selected;
}

$('#apartment-search').addEventListener('input', drawApartments);

onFormSubmit('apartment-form', async function (values, form) {
  await addApartment(values.building, values.number, Number(values.area));
  showMessage('Квартиру додано');
  form.reset();
  await refreshBalances();
});

// ---------- Нарахування ----------

async function showChargeTypes() {
  const types = await getChargeTypes();

  let options = '';
  const rows = [];
  for (const type of types) {
    options += '<option value="' + type.id + '">' + esc(type.name) + '</option>';
    const method = type.method === 'per_m2' ? 'за 1 м²' : 'фіксований';
    rows.push([esc(type.name), method, money(type.rate)]);
  }
  $('#charge-type').innerHTML = options;
  $('#types-table').innerHTML = makeTable(['Вид внеску', 'Спосіб', 'Ставка'], rows);
}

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

async function showPayments() {
  const rows = [];
  for (const payment of await getPayments()) {
    rows.push([formatDate(payment.date), esc(payment.apartment), esc(payment.note) || '—', money(payment.amount)]);
  }
  $('#payment-table').innerHTML = makeTable(['Дата', 'Квартира', 'Примітка', 'Сума'], rows);
}

onFormSubmit('payment-form', async function (values, form) {
  await addPayment(Number(values.apartmentId), values.date, Number(values.amount), values.note);
  showMessage('Оплату зареєстровано, баланс перераховано');
  form.elements.amount.value = '';
  form.elements.note.value = '';
  await showPayments();
  await refreshBalances();
});

// ---------- Боржники ----------

let debtors = []; // зберігаємо, щоб потім записати в CSV

async function showDebtors() {
  debtors = await getDebtors();

  let total = 0;
  const rows = [];
  for (const debtor of debtors) {
    total += -debtor.balance; // баланс від'ємний, тому беремо з мінусом
    rows.push([esc(debtor.label), esc(debtor.owner), '<span class="red">' + money(-debtor.balance) + '</span>']);
  }
  $('#debtor-table').innerHTML = makeTable(['Квартира', 'Співвласник', 'Борг'], rows);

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

async function showRequests() {
  const requests = await getRequests();
  let html = '';

  for (const request of requests) {
    html += '<li class="card">';
    html += '<strong>№' + request.id + ' ' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html += '<div class="muted">' + esc(request.author) + ' · ' + esc(request.apartment) + ' · ' + formatDate(request.date) + '</div>';
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    for (const comment of request.comments) {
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
  if (requests.length === 0) {
    html = '<li class="muted">Заявок немає.</li>';
  }
  $('#request-list').innerHTML = html;
}

async function saveRequestClick(requestId, button) {
  button.disabled = true; // захист від подвійного кліку
  try {
    const status = document.getElementById('status-' + requestId).value;
    const comment = document.getElementById('comment-' + requestId).value;
    await updateRequest(requestId, status, comment);
    showMessage('Заявку оновлено');
    await showRequests();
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
});

async function showPolls() {
  const polls = await getPolls();
  let html = '';

  for (const poll of polls) {
    html += '<li class="card">';
    html += '<strong>' + esc(poll.question) + '</strong>';
    html += '<div class="muted">' + (poll.closed ? 'Завершено ' : 'Діє до ') +
      formatDate(poll.closesAt) + ' · голосів: ' + poll.total + '</div>';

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
    html = '<li class="muted">Опитувань немає.</li>';
  }
  $('#poll-results').innerHTML = html;
}
