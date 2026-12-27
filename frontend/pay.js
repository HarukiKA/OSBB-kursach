// Сторінка «Оплата» для співвласника: сума, реквізити, призначення платежу.
// Онлайн-оплати в бекенді немає: платіж реєструє працівник ОСББ після надходження коштів.

let apartments = [];
let payments = [];

async function start() {
  const user = await requireLogin(['RESIDENT']);
  if (!user) return;
  drawMenu(user);

  try {
    apartments = await getMyApartments();
    payments = await getMyPayments();
  } catch (error) {
    showMessage(error.message, true);
    return;
  }

  if (apartments.length === 0) {
    $('#pay-amount').innerHTML = '—';
    $('#pay-note').textContent = 'До вашого акаунта ще не прив\'язано жодної квартири. Зверніться до правління.';
    return;
  }

  let options = '';
  for (const apartment of apartments) {
    options += '<option value="' + apartment.id + '">' + esc(apartment.label) + '</option>';
  }
  $('#pay-apartment').innerHTML = options;

  drawRequisites();
  drawSteps();
  drawHistory();
  drawAmount();
}

function currentApartment() {
  const id = Number($('#pay-apartment').value);
  for (const apartment of apartments) {
    if (apartment.id === id) return apartment;
  }
  return apartments[0];
}

// Призначення платежу, яке треба вказати в банку
function purposeText(apartment) {
  return 'Внески ОСББ, ' + apartment.label + ', ' + userName();
}

function userName() {
  return JSON.parse(sessionStorage.getItem('user') || '{}').name || '';
}

function drawAmount() {
  const apartment = currentApartment();
  // Баланс менший за нуль — це борг
  const debt = apartment.balance < 0 ? -apartment.balance : 0;

  $('#pay-amount').innerHTML = debt > 0 ? '<span class="red">' + money(debt) + '</span>' : '<span class="green">' + money(0) + '</span>';
  $('#pay-note').textContent = debt > 0
    ? 'Це поточний борг по квартирі. Сплатіть його, щоб баланс став нульовим.'
    : (apartment.balance > 0
      ? 'Боргу немає, на балансі переплата ' + money(apartment.balance) + '.'
      : 'Заборгованості немає. Дякуємо!');

  $('#pay-alert').innerHTML = debt > 0
    ? '<div class="banner">' + icon('alert') + ' Є заборгованість: ' + money(debt) + '. Будь ласка, сплатіть її якнайшвидше.</div>'
    : '';
  drawRequisites();
}

function copyText(text, message) {
  try {
    navigator.clipboard.writeText(text).then(function () { showMessage(message); });
  } catch (error) {
    showMessage('Не вдалося скопіювати. Виділіть текст вручну.', true);
  }
}

function drawRequisites() {
  const rows = [
    ['Отримувач', ORG_INFO.recipient],
    ['Код ЄДРПОУ', ORG_INFO.edrpou],
    ['IBAN', ORG_INFO.iban],
    ['Банк', ORG_INFO.bank],
    ['Призначення', purposeText(currentApartment())],
  ];
  let html = '';
  for (let i = 0; i < rows.length; i++) {
    html += '<div class="calc-row"><span>' + rows[i][0] + '</span>' +
      '<span class="req-value"><strong>' + esc(rows[i][1]) + '</strong> <button type="button" class="icon-button no-print" title="Скопіювати" aria-label="Скопіювати" data-copy="' + i + '">' + icon('file') + '</button></span></div>';
  }
  $('#requisites').innerHTML = html;
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.addEventListener('click', function () {
      copyText(rows[Number(button.dataset.copy)][1], 'Скопійовано');
    });
  }
}

function drawSteps() {
  $('#pay-steps').innerHTML =
    '<div class="card step"><h3>Скопіюйте реквізити</h3><p>Використовуйте кнопки копіювання поруч із кожним рядком.</p></div>' +
    '<div class="card step"><h3>Оплатіть у банку</h3><p>У застосунку банку або в касі. Обов\'язково вкажіть призначення платежу з номером квартири.</p></div>' +
    '<div class="card step"><h3>Дочекайтеся зарахування</h3><p>Працівник ОСББ зареєструє оплату, і вона з\'явиться тут та в кабінеті. Зазвичай це 1–2 робочі дні.</p></div>';
}

function drawHistory() {
  const rows = [];
  const last = payments.slice(0, 5);
  for (const payment of last) {
    rows.push([formatDate(payment.date), esc(payment.apartment), esc(payment.note || '—'), money(payment.amount)]);
  }
  $('#pay-history').innerHTML = makeTable(['Дата', 'Квартира', 'Примітка', 'Сума'], rows, 'Оплат поки немає');
}

$('#pay-apartment').addEventListener('change', drawAmount);
$('#pay-copy-amount').addEventListener('click', function () {
  const apartment = currentApartment();
  const debt = apartment.balance < 0 ? -apartment.balance : 0;
  copyText(String(debt.toFixed(2)), 'Суму скопійовано');
});

start();
