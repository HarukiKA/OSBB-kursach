// Сторінка «Контакти»: дані правління, аварійні номери, форма листа.

const EMERGENCY = [
  ['Рятувальна служба', '101'],
  ['Поліція', '102'],
  ['Швидка допомога', '103'],
  ['Аварійна служба газу', '104'],
];

async function start() {
  drawMenu(await getCurrentUser());

  $('#contact-info').innerHTML =
    '<div class="calc-row"><span>' + icon('pin') + ' Адреса</span><strong>' + esc(ORG_INFO.address) + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('phone') + ' Телефон</span><strong>' + esc(ORG_INFO.phone) + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('mail') + ' Пошта</span><strong>' + esc(ORG_INFO.email) + '</strong></div>' +
    '<div class="calc-row"><span>' + icon('clock') + ' Прийом</span><strong>' + esc(ORG_INFO.hours) + '</strong></div>';

  $('#map-link').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ORG_INFO.address);

  let emergency = '';
  for (const row of EMERGENCY) {
    emergency += '<div class="calc-row"><span>' + row[0] + '</span><strong><a href="tel:' + row[1] + '">' + row[1] + '</a></strong></div>';
  }
  $('#emergency').innerHTML = emergency;
}

// Складаємо лист і відкриваємо поштову програму
$('#contact-form').addEventListener('submit', function (event) {
  event.preventDefault();
  const form = event.target;
  const subject = form.topic.value;
  const body = form.text.value + '\n\nЗ повагою,\n' + form.name.value;
  location.href = 'mailto:' + ORG_INFO.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
});

start();
