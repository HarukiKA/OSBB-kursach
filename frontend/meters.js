// Сторінка «Лічильники»: особистий нотатник показників.
// Дані зберігаються в браузері (localStorage) окремо для кожного користувача.

const METERS = [
  { key: 'cold', name: 'Холодна вода', unit: 'м³' },
  { key: 'hot', name: 'Гаряча вода', unit: 'м³' },
  { key: 'power', name: 'Електрика', unit: 'кВт·год' },
];

let storageKey = '';
let readings = []; // [{ kind, date, value }]

async function start() {
  const user = await requireLogin(['RESIDENT']);
  if (!user) return;
  drawMenu(user);

  storageKey = 'meters-' + user.id;
  loadReadings();

  let options = '';
  for (const meter of METERS) {
    options += '<option value="' + meter.key + '">' + meter.name + ', ' + meter.unit + '</option>';
  }
  $('#meter-kind').innerHTML = options;
  $('#meter-date').value = todayText();

  drawAll();
}

function loadReadings() {
  try {
    readings = JSON.parse(localStorage.getItem(storageKey) || '[]');
  } catch (error) {
    readings = [];
  }
}

function saveReadings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(readings));
  } catch (error) {
    showMessage('Браузер не дозволяє зберігати дані.', true);
  }
}

function meterByKey(key) {
  for (const meter of METERS) if (meter.key === key) return meter;
  return METERS[0];
}

// Показники одного лічильника від старих до нових
function readingsOf(key) {
  const list = readings.filter(function (item) { return item.kind === key; });
  list.sort(function (a, b) { return a.date.localeCompare(b.date); });
  return list;
}

function drawAll() {
  // Підсумок: різниця між двома останніми показниками
  let summary = '';
  for (const meter of METERS) {
    const list = readingsOf(meter.key);
    let text = 'Потрібно щонайменше два показники';
    if (list.length >= 2) {
      const diff = list[list.length - 1].value - list[list.length - 2].value;
      text = diff.toFixed(2) + ' ' + meter.unit;
    }
    summary += '<div class="calc-row"><span>' + meter.name + '</span><strong>' + text + '</strong></div>';
  }
  $('#meter-summary').innerHTML = summary + '<p class="muted">Витрата — різниця між двома останніми показниками.</p>';

  // Таблиця: нові зверху, з витратою відносно попереднього показника
  const rows = [];
  for (const meter of METERS) {
    const list = readingsOf(meter.key);
    for (let i = list.length - 1; i >= 0; i--) {
      const used = i > 0 ? (list[i].value - list[i - 1].value).toFixed(2) + ' ' + meter.unit : '—';
      rows.push([
        formatDate(list[i].date), meter.name, list[i].value + ' ' + meter.unit, used,
        '<button class="button small gray" onclick="removeReading(\'' + meter.key + '\', \'' + list[i].date + '\')">Видалити</button>',
      ]);
    }
  }
  $('#meter-table').innerHTML = makeTable(['Дата', 'Лічильник', 'Показник', 'Витрата', ''], rows, 'Показників ще немає');
}

function removeReading(kind, date) {
  readings = readings.filter(function (item) { return !(item.kind === kind && item.date === date); });
  saveReadings();
  drawAll();
}

$('#meter-form').addEventListener('submit', function (event) {
  event.preventDefault();
  const kind = $('#meter-kind').value;
  const date = $('#meter-date').value;
  const value = Number($('#meter-value').value);

  // Новий показник не може бути меншим за попередній
  const list = readingsOf(kind);
  const before = list.filter(function (item) { return item.date <= date; });
  if (before.length > 0 && value < before[before.length - 1].value) {
    showMessage('Показник менший за попередній (' + before[before.length - 1].value + ')', true);
    return;
  }

  // Якщо на цю дату вже є показник, замінюємо його
  readings = readings.filter(function (item) { return !(item.kind === kind && item.date === date); });
  readings.push({ kind: kind, date: date, value: value });
  saveReadings();
  $('#meter-value').value = '';
  showMessage('Показник збережено');
  drawAll();
});

start();
