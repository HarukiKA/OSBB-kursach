// =====================================================================
// common.js — функції, які потрібні на всіх сторінках.
// =====================================================================

const ORG_NAME = 'ОСББ «Затишок»'; // змініть на назву свого ОСББ

// Контакти правління. Змініть на справжні — вони з'являються на головній і в підвалі.
const ORG_INFO = {
  address: 'м. Вінниця, вул. Соборна, 15',
  phone: '+38 (0432) 00-00-00',
  email: 'info@zatyshok.example',
  hours: 'Пн–Пт, 10:00–17:00',
  // Платіжні реквізити (приклад — замініть на справжні)
  recipient: 'ОСББ «Затишок»',
  edrpou: '12345678',
  iban: 'UA00 0000 0000 0000 0000 0000 00000',
  bank: 'АТ «Приклад Банк»',
};

const STATUS_NAMES = { new: 'Нова', in_progress: 'У роботі', done: 'Виконана' };
const ROLE_NAMES = { owner: 'Співвласник', staff: 'Працівник ОСББ', admin: 'Адміністратор' };
// Яка сторінка є головною для кожної ролі
const HOME_PAGES = { owner: 'cabinet.html', staff: 'staff.html', admin: 'admin.html' };
const PANEL_NAMES = { owner: 'Кабінет', staff: 'Панель працівника', admin: 'Адмін-панель' };

// Короткі назви місяців для підписів під графіками
const MONTH_SHORT = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];

// Тестові акаунти для сторінки входу
const DEMO_ACCOUNTS = [
  { title: 'Співвласник', email: 'owner@osbb.ua', password: 'owner123' },
  { title: 'Працівник', email: 'staff@osbb.ua', password: 'staff123' },
  { title: 'Адміністратор', email: 'admin@osbb.ua', password: 'admin123' },
];

// ---------------------------------------------------------------------
// Дрібні помічники
// ---------------------------------------------------------------------

// Скорочення: $('#menu') замість document.querySelector('#menu')
function $(selector) {
  return document.querySelector(selector);
}

// Захист від підміни коду: перетворює < > & " на безпечні символи.
// ЗАВЖДИ використовуйте esc() для тексту, який ввів користувач
// (теми заявок, оголошення, імена), коли вставляєте його в HTML.
function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 1234.5 -> "1 234,50 грн"
function money(number) {
  return Number(number).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' грн';
}

// "2026-11-24" -> "24.11.2026"
function formatDate(text) {
  if (!text) return '—';
  return new Date(text + 'T00:00:00').toLocaleDateString('uk-UA');
}

// "2026-11-01" -> "листопад 2026"
function formatMonth(text) {
  return new Date(text.slice(0, 7) + '-01T00:00:00').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
}

// "2026-11" -> "лис 26" (для підписів під графіками)
function monthShort(key) {
  const number = Number(key.slice(5, 7));
  return MONTH_SHORT[number - 1] + ' ' + key.slice(2, 4);
}

// Сьогоднішня дата у форматі "2026-12-19" (за місцевим часом)
function todayText() {
  return new Date().toLocaleDateString('sv-SE');
}

// Скільки днів лишилось до дати (0 — сьогодні, від'ємне — вже минуло)
function daysUntil(dateText) {
  const end = new Date(dateText + 'T23:59:59');
  return Math.ceil((end - new Date()) / 86400000) - 1;
}

// Чи подія сталася не раніше ніж N днів тому (для позначки «Нове»)
function isRecent(dateText, days) {
  const age = (new Date() - new Date(dateText + 'T00:00:00')) / 86400000;
  return age <= days;
}

// Правильна форма слова: plural(2, 'день', 'дні', 'днів') -> 'дні'
function plural(number, one, few, many) {
  const last = number % 10;
  const lastTwo = number % 100;
  if (last === 1 && lastTwo !== 11) return one;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

// Сума поля в списку: sumOf(payments, 'amount')
function sumOf(list, field) {
  let total = 0;
  for (const item of list) total += Number(item[field]) || 0;
  return total;
}

// Суми по місяцях: { "2026-10": 775, "2026-11": 300 }
// dateField — поле з датою (у нарахувань 'month', в оплат 'date')
function sumByMonth(list, dateField) {
  const result = {};
  for (const item of list) {
    const key = String(item[dateField]).slice(0, 7);
    result[key] = (result[key] || 0) + (Number(item.amount) || 0);
  }
  return result;
}

// Останні N місяців із переліку ключів: lastMonths(['2026-10', '2026-11'], 6)
function lastMonths(keys, count) {
  const unique = [];
  for (const key of keys) {
    if (!unique.includes(key)) unique.push(key);
  }
  unique.sort();
  return unique.slice(-count);
}

// "Олена Коваль" -> "ОК" (для круглого аватара)
function initials(name) {
  const words = String(name).trim().split(/\s+/);
  let result = words[0] ? words[0][0] : '?';
  if (words[1]) result += words[1][0];
  return result.toUpperCase();
}

// ---------------------------------------------------------------------
// Іконки. Кожна — це вміст тегу <svg> розміром 24×24.
// Використання: icon('wallet')
// ---------------------------------------------------------------------
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-4v4"/><circle cx="17" cy="14" r="1.2"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  vote: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  building: '<path d="M5 21V4h10v17M15 9h4v12M9 8h2M9 12h2M9 16h2M3 21h18"/>',
  file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
};

function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
}

// ---------------------------------------------------------------------
// Повідомлення, таблиці, стани «завантаження» і «порожньо»
// ---------------------------------------------------------------------

// Коротке повідомлення внизу екрана (зникає за 3,5 секунди)
function showMessage(text, isError) {
  const box = document.createElement('div');
  box.className = isError ? 'message error' : 'message';
  box.textContent = text;
  document.body.appendChild(box);
  setTimeout(function () { box.remove(); }, 3500);
}

// Будує HTML-таблицю.
//   headers   — масив заголовків, наприклад ['Дата', 'Сума']
//   rows      — масив рядків, кожен рядок — масив клітинок (HTML-текст)
//   emptyText — що написати, якщо рядків немає (необов'язково)
// Якщо в клітинці є текст від користувача — загорніть його в esc().
function makeTable(headers, rows, emptyText) {
  if (rows.length === 0) {
    return emptyHtml('inbox', emptyText || 'Немає даних', '');
  }
  let html = '<table class="responsive"><thead><tr>';
  for (const header of headers) {
    html += '<th>' + header + '</th>';
  }
  html += '</tr></thead><tbody>';
  for (const row of rows) {
    html += '<tr>';
    for (let i = 0; i < row.length; i++) {
      // data-label потрібен, щоб на телефоні біля значення був підпис стовпця
      html += '<td data-label="' + headers[i] + '">' + row[i] + '</td>';
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
}

// Порожній стан: іконка, заголовок і пояснення
function emptyHtml(iconName, title, text) {
  let html = '<div class="empty">' + icon(iconName) + '<strong>' + title + '</strong>';
  if (text) html += '<span>' + text + '</span>';
  return html + '</div>';
}

// Сірі «скелети» на місці даних, поки вони завантажуються
function skeletonHtml(count) {
  let html = '';
  for (let i = 0; i < count; i++) html += '<div class="skeleton"></div>';
  return html;
}

// Картка з числом. kind: '' (звичайна), 'debt' (червона смужка), 'plus' (зелена)
function statCard(title, valueHtml, note, kind, iconName) {
  return '<div class="card stat ' + kind + '">' +
    '<span class="stat-icon">' + icon(iconName) + '</span>' +
    '<div class="muted stat-title">' + title + '</div>' +
    '<div class="big-number">' + valueHtml + '</div>' +
    '<div class="muted">' + note + '</div>' +
    '</div>';
}

// Червона сума для боргу, зелена для переплати
function balanceHtml(balance) {
  let color = '';
  if (balance < 0) color = 'red';
  if (balance > 0) color = 'green';
  return '<span class="' + color + '">' + money(balance) + '</span>';
}

// Мітка статусу заявки
function statusHtml(status) {
  return '<span class="badge ' + status + '">' + (STATUS_NAMES[status] || status) + '</span>';
}

// Три етапи заявки: Нова → У роботі → Виконана
function stepperHtml(status) {
  const order = ['new', 'in_progress', 'done'];
  const current = order.indexOf(status);
  let html = '<ol class="stepper">';
  for (let i = 0; i < order.length; i++) {
    let cssClass = '';
    if (i < current) cssClass = 'done';
    if (i === current) cssClass = 'current';
    if (status === 'done') cssClass = 'done';
    html += '<li class="' + cssClass + '">' + STATUS_NAMES[order[i]] + '</li>';
  }
  return html + '</ol>';
}

// «Діє ще 3 дні» або «Завершено 05.12.2026» — підпис для опитування
function pollDeadline(poll) {
  if (poll.closed) return 'Завершено ' + formatDate(poll.closesAt);
  if (!poll.closesAt) return 'Без обмеження за часом';
  const days = daysUntil(poll.closesAt);
  if (days <= 0) return 'Завершується сьогодні';
  return 'Діє ще ' + days + ' ' + plural(days, 'день', 'дні', 'днів') + ' (до ' + formatDate(poll.closesAt) + ')';
}

// ---------------------------------------------------------------------
// Графіки (без бібліотек — просто div-и з різною висотою)
// ---------------------------------------------------------------------

// Стовпчастий графік.
//   rows        — [{ label: 'жов 26', values: [775, 500] }, ...]
//   seriesNames — назви рядів для підпису: ['Нараховано', 'Сплачено']
function barChart(rows, seriesNames) {
  if (rows.length === 0) {
    return emptyHtml('chart', 'Поки немає даних для графіка', '');
  }

  // Найбільше значення — це 100% висоти
  let max = 0;
  for (const row of rows) {
    for (const value of row.values) {
      if (value > max) max = value;
    }
  }
  if (max === 0) max = 1;

  let legend = '<div class="chart-legend">';
  for (let i = 0; i < seriesNames.length; i++) {
    legend += '<span><i class="s' + i + '"></i>' + seriesNames[i] + '</span>';
  }
  legend += '</div>';

  let bars = '<div class="chart-bars">';
  let labels = '<div class="chart-labels">';
  for (const row of rows) {
    bars += '<div class="chart-col">';
    for (let i = 0; i < row.values.length; i++) {
      const height = Math.round(row.values[i] / max * 100);
      const tip = row.label + ', ' + seriesNames[i] + ': ' + money(row.values[i]);
      bars += '<div class="chart-bar s' + i + '" style="height:' + height + '%" title="' + tip + '"></div>';
    }
    bars += '</div>';
    labels += '<span>' + row.label + '</span>';
  }
  return legend + bars + '</div>' + labels + '</div>';
}

// Горизонтальні смужки.
//   rows — [{ label: 'Утримання', value: 775, text: '775,00 грн' }, ...]
//   cssClass — '' або 'red'
function barList(rows, cssClass) {
  if (rows.length === 0) {
    return emptyHtml('chart', 'Поки немає даних', '');
  }
  let max = 0;
  for (const row of rows) {
    if (row.value > max) max = row.value;
  }
  if (max === 0) max = 1;

  let html = '';
  for (const row of rows) {
    const width = Math.round(row.value / max * 100);
    html += '<div class="hbar"><span>' + row.label + '</span>' +
      '<span class="hbar-track"><span class="hbar-fill ' + (cssClass || '') + '" style="width:' + width + '%"></span></span>' +
      '<span class="hbar-value">' + row.text + '</span></div>';
  }
  return html;
}

// ---------------------------------------------------------------------
// Тема оформлення (світла / темна)
// ---------------------------------------------------------------------

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

// Іконка на кнопці теми: у світлій темі показуємо місяць, у темній — сонце
function themeIcon() {
  return icon(currentTheme() === 'dark' ? 'sun' : 'moon');
}

function toggleTheme() {
  const name = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = name;
  try {
    localStorage.setItem('theme', name); // запам'ятовуємо вибір
  } catch (error) {
    // браузер заборонив зберігання — нічого страшного, тема зміниться лише зараз
  }
  $('#theme-button').innerHTML = themeIcon();
}

// ---------------------------------------------------------------------
// Меню, підвал, вхід і вихід
// ---------------------------------------------------------------------

// Малює верхнє меню й підвал. user — той, хто увійшов, або null для гостя.
function drawMenu(user) {
  const page = location.pathname.split('/').pop() || 'index.html';

  // Посилання меню. Поточну сторінку підсвічуємо.
  const links = [
    { href: 'index.html', text: 'Головна' },
    { href: 'news.html', text: 'Новини' },
    { href: 'about.html', text: 'Про ОСББ' },
    { href: 'documents.html', text: 'Документи' },
    { href: 'contacts.html', text: 'Контакти' },
  ];
  if (user && user.role === 'owner') {
    links.push({ href: 'pay.html', text: 'Оплата' });
    links.push({ href: 'meters.html', text: 'Лічильники' });
  }
  if (user) links.push({ href: HOME_PAGES[user.role], text: PANEL_NAMES[user.role] });
  let nav = '';
  for (const link of links) {
    const current = link.href === page ? ' class="current" aria-current="page"' : '';
    nav += '<a href="' + link.href + '"' + current + '>' + link.text + '</a>';
  }

  let html = '<a class="brand" href="index.html">' + ORG_NAME + '</a>';
  html += '<button class="icon-button menu-toggle" id="menu-toggle" aria-label="Відкрити меню" aria-expanded="false">' + icon('menu') + '</button>';
  html += '<nav>' + nav + '</nav>';
  html += '<div class="topbar-right">';
  html += '<button class="icon-button" id="theme-button" title="Змінити тему" aria-label="Змінити тему" onclick="toggleTheme()"></button>';
  if (user) {
    html += '<span class="user">' + esc(user.name) + '<small>' + ROLE_NAMES[user.role] + '</small></span>';
    html += '<button class="button small gray" onclick="logoutClick()">Вийти</button>';
  } else if (page !== 'login.html') {
    html += '<a class="button small accent" href="login.html">Увійти</a>';
  }
  html += '</div>';
  $('#topbar').innerHTML = html;
  $('#theme-button').innerHTML = themeIcon();

  // Кнопка «бургер» на телефоні відкриває й закриває меню
  $('#menu-toggle').addEventListener('click', function () {
    const isOpen = $('#topbar').classList.toggle('open');
    $('#menu-toggle').setAttribute('aria-expanded', isOpen);
  });

  drawFooter(user);
}

function drawFooter(user) {
  const footer = $('#footer');
  if (!footer) return;

  let links = '<a href="index.html">Головна</a><a href="news.html">Новини</a><a href="about.html">Про ОСББ</a>' +
    '<a href="documents.html">Документи</a><a href="contacts.html">Контакти</a>';
  if (user) {
    links += '<a href="' + HOME_PAGES[user.role] + '">' + PANEL_NAMES[user.role] + '</a>';
  } else {
    links += '<a href="login.html">Вхід для співвласників</a>';
  }

  footer.innerHTML =
    '<div class="footer-grid">' +
      '<div><strong>' + ORG_NAME + '</strong><p>Портал співвласників: баланс, заявки, оголошення й опитування в одному місці.</p></div>' +
      '<div><strong>Сторінки</strong>' + links + '</div>' +
      '<div><strong>Контакти</strong><p>' + ORG_INFO.address + '</p><p>' + ORG_INFO.phone + '</p><p>' + ORG_INFO.hours + '</p></div>' +
    '</div>' +
    '<div class="footer-bottom">© ' + new Date().getFullYear() + ' ' + ORG_NAME + '</div>';
}

async function logoutClick() {
  await logout(); // повідомляємо сервер і очищаємо токен
  location.href = 'index.html';
}

// Перевіряє, що користувач увійшов і має потрібну роль.
// Якщо ні — відправляє на сторінку входу й повертає null.
async function requireLogin(roles) {
  const user = await getCurrentUser(); // сервер перевіряє токен
  if (!user || !roles.includes(user.role)) {
    location.href = 'login.html';
    return null;
  }
  return user;
}

// ---------------------------------------------------------------------
// Вкладки, фільтри, форми
// ---------------------------------------------------------------------

// Вкладки: кнопки .tab-button (з data-tab="id панелі") і панелі .tab-panel.
// Відкрита вкладка записується в адресу (#charges), тому після F5 вона не збивається.
function initTabs() {
  const buttons = document.querySelectorAll('.tab-button');
  const panels = document.querySelectorAll('.tab-panel');

  function showTab(name) {
    for (const button of buttons) {
      button.classList.toggle('active', button.dataset.tab === name);
    }
    for (const panel of panels) {
      panel.hidden = panel.id !== name;
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', function () {
      showTab(button.dataset.tab);
      history.replaceState(null, '', '#' + button.dataset.tab);
    });
  }

  // Якщо в адресі є #назва_вкладки — відкриваємо її, інакше першу
  const wanted = location.hash.slice(1);
  let first = buttons[0].dataset.tab;
  for (const button of buttons) {
    if (button.dataset.tab === wanted) first = wanted;
  }
  showTab(first);
}

// Відкриває вкладку програмно: goToTab('requests')
function goToTab(name) {
  const button = document.querySelector('.tab-button[data-tab="' + name + '"]');
  if (button) button.click();
  window.scrollTo({ top: 0 });
}

// Маленьке число на вкладці (кількість нових заявок тощо). 0 — прибирає число.
function setTabBadge(name, number) {
  const button = document.querySelector('.tab-button[data-tab="' + name + '"]');
  if (!button) return;
  const old = button.querySelector('.tab-badge');
  if (old) old.remove();
  if (number > 0) {
    button.insertAdjacentHTML('beforeend', '<span class="tab-badge">' + number + '</span>');
  }
}

// Кнопки-фільтри.
//   boxId    — id елемента, куди їх малювати
//   items    — [{ key: 'new', label: 'Нові', count: 2 }, ...]
//   activeKey — яка кнопка зараз обрана
//   onPick   — функція, яку викличемо з ключем обраної кнопки
function drawChips(boxId, items, activeKey, onPick) {
  let html = '';
  for (const item of items) {
    const active = item.key === activeKey ? ' active' : '';
    html += '<button type="button" class="chip' + active + '" data-key="' + item.key + '">' +
      item.label + '<span>' + item.count + '</span></button>';
  }
  const box = document.getElementById(boxId);
  box.innerHTML = html;
  for (const button of box.querySelectorAll('.chip')) {
    button.addEventListener('click', function () { onPick(button.dataset.key); });
  }
}

// Обробка відправки форми.
// Збирає значення полів в об'єкт { імʼя_поля: значення } і передає у функцію callback.
// callback може бути async: ми чекаємо на її завершення (await).
// Якщо callback викине помилку — вона з'явиться у повідомленні.
function onFormSubmit(formId, callback) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', async function (event) {
    event.preventDefault(); // не перезавантажувати сторінку
    const values = {};
    for (const field of form.elements) {
      if (field.name) values[field.name] = field.value;
    }

    // Поки сервер відповідає, кнопка вимкнена — щоб не надіслати форму двічі
    const button = form.querySelector('button[type=submit]');
    if (button) button.disabled = true;
    try {
      await callback(values, form);
    } catch (error) {
      showMessage(error.message, true);
    }
    if (button) button.disabled = false;
  });
}

// Зберігає таблицю у файл CSV (роздільник «;» — його розуміє Excel).
// rows — масив рядків, кожен рядок — масив значень.
function downloadCsv(fileName, rows) {
  let text = '﻿'; // позначка кодування, щоб Excel правильно показав кирилицю
  for (const row of rows) {
    const cells = [];
    for (const value of row) {
      cells.push('"' + String(value).replace(/"/g, '""') + '"');
    }
    text += cells.join(';') + '\r\n';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  link.download = fileName;
  link.click();
}

// ---------------------------------------------------------------------
// Кнопка «нагору»: з'являється, коли сторінку прокрутили вниз
// ---------------------------------------------------------------------
function addScrollTopButton() {
  const button = document.createElement('button');
  button.className = 'scroll-top no-print';
  button.setAttribute('aria-label', 'Нагору');
  button.innerHTML = icon('arrowUp');
  button.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
  document.body.appendChild(button);

  window.addEventListener('scroll', function () {
    button.classList.toggle('visible', window.scrollY > 500);
  });
}
addScrollTopButton();
