// Особистий кабінет співвласника.

// Нарахування співвласника. Зберігаємо тут, щоб потім сформувати квитанцію.
let myCharges = [];
let user = null;

async function start() {
  // Якщо користувач не увійшов або це не співвласник — requireLogin відправить його на вхід
  user = await requireLogin(['owner']);
  if (!user) return;

  drawMenu(user);
  initTabs();
  $('#hello').textContent = 'Вітаємо, ' + user.name;

  try {
    await showOverview();
    await showCharges();
    await showRequests();
    await showPolls();
    await showNews();
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();

// ---------- Огляд: баланс по кожній квартирі ----------

function balanceCard(title, balance) {
  let note = 'Заборгованості немає';
  let color = '';
  let cardClass = ''; // колір верхньої смужки картки
  if (balance < 0) { note = 'Заборгованість'; color = 'red'; cardClass = ' debt'; }
  if (balance > 0) { note = 'Переплата'; color = 'green'; cardClass = ' plus'; }

  return '<div class="card stat' + cardClass + '">' +
    '<div class="muted">' + title + '</div>' +
    '<div class="big-number ' + color + '">' + money(Math.abs(balance)) + '</div>' +
    '<div class="muted">' + note + '</div>' +
    '</div>';
}

async function showOverview() {
  const apartments = await getMyApartments();

  let total = 0;
  let cards = '';
  let options = '';
  for (const apartment of apartments) {
    total += apartment.balance;
    cards += balanceCard(esc(apartment.label) + ' (' + apartment.area + ' м²)', apartment.balance);
    options += '<option value="' + apartment.id + '">' + esc(apartment.label) + '</option>';
  }
  $('#balance-cards').innerHTML = balanceCard('Загальний баланс', total) + cards;
  $('#request-apartment').innerHTML = options; // список квартир у формі заявки
}

// ---------- Нарахування, оплати, квитанція ----------

async function showCharges() {
  myCharges = await getMyCharges();
  const myPayments = await getMyPayments();

  const chargeRows = [];
  const months = []; // місяці для списку у квитанції
  for (const charge of myCharges) {
    chargeRows.push([formatMonth(charge.month), esc(charge.apartment), esc(charge.type), money(charge.amount)]);
    if (!months.includes(charge.month)) months.push(charge.month);
  }
  $('#charges-table').innerHTML = makeTable(['Місяць', 'Квартира', 'Вид внеску', 'Сума'], chargeRows);

  const paymentRows = [];
  for (const payment of myPayments) {
    paymentRows.push([formatDate(payment.date), esc(payment.apartment), esc(payment.note) || '—', money(payment.amount)]);
  }
  $('#payments-table').innerHTML = makeTable(['Дата', 'Квартира', 'Примітка', 'Сума'], paymentRows);

  let options = '';
  for (const month of months) {
    options += '<option value="' + month + '">' + formatMonth(month) + '</option>';
  }
  $('#receipt-month').innerHTML = options;
}

$('#receipt-button').addEventListener('click', function () {
  const month = $('#receipt-month').value;

  // Беремо тільки нарахування за обраний місяць
  const lines = myCharges.filter(function (charge) { return charge.month === month; });
  if (lines.length === 0) {
    showMessage('Немає нарахувань за обраний місяць', true);
    return;
  }

  let total = 0;
  const rows = [];
  for (const line of lines) {
    total += line.amount;
    rows.push([esc(line.apartment), esc(line.type), money(line.amount)]);
  }

  const box = $('#receipt');
  box.hidden = false;
  box.innerHTML =
    '<h2>Квитанція за ' + formatMonth(month) + '</h2>' +
    '<p class="muted">Одержувач: ' + ORG_NAME + ' · Платник: ' + esc(user.name) + '</p>' +
    makeTable(['Квартира', 'Вид внеску', 'Сума'], rows) +
    '<p><strong>Нараховано за місяць: ' + money(total) + '</strong></p>' +
    '<button class="button no-print" onclick="window.print()">Друкувати</button>';
});

// ---------- Заявки ----------

async function showRequests() {
  const requests = await getRequests();
  let html = '';
  for (const request of requests) {
    html += '<li class="card">';
    html += '<strong>' + esc(request.title) + '</strong> ' + statusHtml(request.status);
    html += '<div class="muted">' + esc(request.apartment) + ' · ' + formatDate(request.date) + '</div>';
    if (request.description) {
      html += '<p>' + esc(request.description) + '</p>';
    }
    for (const comment of request.comments) {
      html += '<div class="comment"><strong>' + esc(comment.author) + '</strong> (' +
        formatDate(comment.date) + '): ' + esc(comment.text) + '</div>';
    }
    html += '</li>';
  }
  if (requests.length === 0) {
    html = '<li class="muted">Заявок поки немає.</li>';
  }
  $('#request-list').innerHTML = html;
}

onFormSubmit('request-form', async function (values, form) {
  await addRequest(Number(values.apartmentId), values.title, values.description);
  showMessage('Заявку надіслано');
  form.elements.title.value = '';
  form.elements.description.value = '';
  await showRequests();
});

// ---------- Опитування ----------

async function showPolls() {
  const polls = await getPolls();
  let html = '';

  for (const poll of polls) {
    html += '<li class="card">';
    html += '<strong>' + esc(poll.question) + '</strong>';
    html += '<div class="muted">' + (poll.closed ? 'Завершено ' : 'Діє до ') +
      formatDate(poll.closesAt) + ' · голосів: ' + poll.total + '</div>';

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
    html = '<li class="muted">Опитувань поки немає.</li>';
  }
  $('#poll-list').innerHTML = html;
}

async function voteClick(pollId, optionId, button) {
  button.disabled = true; // щоб не проголосувати двічі подвійним кліком
  try {
    await vote(pollId, optionId);
    showMessage('Ваш голос враховано');
    await showPolls();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ---------- Оголошення ----------

async function showNews() {
  const announcements = await getAnnouncements();
  let html = '';
  for (const item of announcements) {
    html += '<li class="card"><strong>' + esc(item.title) + '</strong>' +
      '<div class="muted">' + formatDate(item.date) + '</div>' +
      '<p>' + esc(item.text) + '</p></li>';
  }
  if (announcements.length === 0) {
    html = '<li class="muted">Оголошень поки немає.</li>';
  }
  $('#news-list').innerHTML = html;
}
