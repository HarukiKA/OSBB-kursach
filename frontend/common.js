// =====================================================================
// common.js — спільні функції та константи для всіх сторінок порталу ОСББ.
// =====================================================================

const ORG_NAME = 'ОСББ «Сонячний Затишок»';

const ORG_INFO = {
  address: 'м. Вінниця, вул. Соборна, 15',
  phone: '+38 (0432) 00-00-00',
  email: 'info@zatyshok.example',
  hours: 'Пн–Пт, 10:00–17:00',
  recipient: 'ОСББ «Сонячний Затишок»',
  edrpou: '12345678',
  iban: 'UA00 0000 0000 0000 0000 0000 00000',
  bank: 'АТ «Приклад Банк»',
};

const STATUS_NAMES = {
  NEW: 'Нова',
  IN_PROGRESS: 'У роботі',
  RESOLVED: 'Виконана',
  REJECTED: 'Відхилена',
};

const STATUS_CLASSES = {
  NEW: 'new',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'done',
  REJECTED: 'rejected',
};

const PAYMENT_STATUS_NAMES = {
  PENDING: 'Очікує оплати',
  PAID: 'Оплачено',
  OVERDUE: 'Прострочено',
  CANCELLED: 'Скасовано',
};

const PAYMENT_STATUS_CLASSES = {
  PENDING: 'new',
  PAID: 'done',
  OVERDUE: 'rejected',
  CANCELLED: '',
};

const PRIORITY_NAMES = {
  LOW: 'Низький',
  MEDIUM: 'Звичайний',
  HIGH: 'Високий',
  URGENT: 'Терміновий',
};

const ROLE_NAMES = {
  RESIDENT: 'Мешканець',
  ADMIN: 'Адміністратор',
};

const HOME_PAGES = {
  RESIDENT: 'cabinet.html',
  ADMIN: 'staff.html',
};

const PANEL_NAMES = {
  RESIDENT: 'Кабінет',
  ADMIN: 'Управління будинком',
};

function $(selector) {
  return document.querySelector(selector);
}

function esc(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money(number) {
  return (
    Number(number || 0).toLocaleString('uk-UA', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' грн'
  );
}

function todayText() {
  return new Date().toLocaleDateString('sv-SE');
}

function isRecent(dateText, days) {
  if (!dateText) return false;
  const dt = String(dateText).includes('T') ? new Date(dateText) : new Date(dateText + 'T00:00:00');
  const age = (new Date() - dt) / 86400000;
  return age <= days;
}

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
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function emptyHtml(iconName, title, text) {
  let html = '<div class="empty">' + icon(iconName) + '<strong>' + title + '</strong>';
  if (text) html += '<span>' + text + '</span>';
  return html + '</div>';
}

function skeletonHtml(count) {
  let html = '';
  for (let i = 0; i < count; i++) html += '<div class="skeleton"></div>';
  return html;
}

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function themeIcon() {
  return icon(currentTheme() === 'dark' ? 'sun' : 'moon');
}

function toggleTheme() {
  const name = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = name;
  try {
    localStorage.setItem('theme', name);
  } catch (error) {}
  const btn = $('#theme-button');
  if (btn) btn.innerHTML = themeIcon();
}

function formatDate(text) {
  if (!text) return '—';
  const raw = String(text);
  const dt = raw.includes('T') ? new Date(raw) : new Date(raw + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return esc(raw);
  return dt.toLocaleDateString('uk-UA');
}

function formatMonth(period) {
  if (!period) return '—';
  const raw = String(period).slice(0, 7);
  const dt = new Date(raw + '-01T00:00:00');
  if (Number.isNaN(dt.getTime())) return esc(raw);
  return dt.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
}

function showMessage(text, isError) {
  const box = document.createElement('div');
  box.className = isError ? 'message error' : 'message';
  box.textContent = text;
  document.body.appendChild(box);
  setTimeout(function () {
    box.remove();
  }, 3500);
}

function makeTable(headers, rows) {
  if (rows.length === 0) {
    return '<p class="muted">Немає даних.</p>';
  }
  let html = '<table class="responsive"><thead><tr>';
  for (const header of headers) {
    html += '<th>' + header + '</th>';
  }
  html += '</tr></thead><tbody>';
  for (const row of rows) {
    html += '<tr>';
    for (let i = 0; i < row.length; i++) {
      html += '<td data-label="' + headers[i] + '">' + row[i] + '</td>';
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
}

function statusHtml(status) {
  const cls = STATUS_CLASSES[status] || '';
  const label = STATUS_NAMES[status] || status;
  return '<span class="badge ' + cls + '">' + esc(label) + '</span>';
}

function paymentStatusHtml(status) {
  const cls = PAYMENT_STATUS_CLASSES[status] || '';
  const label = PAYMENT_STATUS_NAMES[status] || status;
  return '<span class="badge ' + cls + '">' + esc(label) + '</span>';
}

function statCardHtml(title, valueText, note, variantClass) {
  const extra = variantClass ? ' ' + variantClass : '';
  const numColor =
    variantClass === 'debt' ? ' red' : variantClass === 'plus' ? ' green' : '';
  return (
    '<div class="card stat' +
    extra +
    '">' +
    '<div class="muted">' +
    esc(title) +
    '</div>' +
    '<div class="big-number' +
    numColor +
    '">' +
    esc(valueText) +
    '</div>' +
    '<div class="muted">' +
    esc(note) +
    '</div>' +
    '</div>'
  );
}

function drawMenu(user) {
  const page = location.pathname.split('/').pop() || 'index.html';
  const links = [
    { href: 'index.html', text: 'Головна' },
    { href: 'news.html', text: 'Новини' },
    { href: 'about.html', text: 'Про ОСББ' },
    { href: 'documents.html', text: 'Документи' },
    { href: 'contacts.html', text: 'Контакти' },
  ];
  if (user && user.role === 'RESIDENT') {
    links.push({ href: 'pay.html', text: 'Оплата' });
    links.push({ href: 'meters.html', text: 'Лічильники' });
    links.push({ href: 'cabinet.html', text: 'Кабінет' });
  } else if (user && user.role === 'ADMIN') {
    links.push({ href: 'staff.html', text: 'Управління' });
    links.push({ href: 'admin.html', text: 'Користувачі' });
  }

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
    html += '<span class="user">' + esc(user.name) + '<small>' + esc(ROLE_NAMES[user.role] || user.role) + '</small></span>';
    html += '<button class="button small gray" onclick="logoutClick()">Вийти</button>';
  } else if (page !== 'login.html') {
    html += '<a class="button small accent" href="login.html">Увійти</a>';
  }
  html += '</div>';
  $('#topbar').innerHTML = html;
  const themeBtn = $('#theme-button');
  if (themeBtn) themeBtn.innerHTML = themeIcon();

  const toggle = $('#menu-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      const isOpen = $('#topbar').classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen);
    });
  }

  drawFooter(user);
}

function drawFooter(user) {
  const footer = $('#footer');
  if (!footer) return;
  let links = '<a href="index.html">Головна</a><a href="news.html">Новини</a><a href="about.html">Про ОСББ</a>' +
    '<a href="documents.html">Документи</a><a href="contacts.html">Контакти</a>';
  if (user) {
    links += '<a href="' + (HOME_PAGES[user.role] || 'index.html') + '">' + (PANEL_NAMES[user.role] || 'Кабінет') + '</a>';
  } else {
    links += '<a href="login.html">Вхід для співвласників</a>';
  }
  footer.innerHTML =
    '<div class="footer-grid">' +
      '<div><strong>' + ORG_NAME + '</strong><div class="muted">' + esc(ORG_INFO.address) + '</div></div>' +
      '<div class="footer-links">' + links + '</div>' +
      '<div class="muted">' + esc(ORG_INFO.phone) + ' · ' + esc(ORG_INFO.hours) + '</div>' +
    '</div>';
}

async function logoutClick() {
  await logout();
  location.replace('index.html');
}

async function requireLogin(roles) {
  const user = await getCurrentUser();
  if (!user) {
    location.replace('login.html');
    return null;
  }
  if (!roles.includes(user.role)) {
    location.replace(HOME_PAGES[user.role] || 'index.html');
    return null;
  }

  document.body.removeAttribute('data-protected');

  window.addEventListener('pageshow', async function (event) {
    if (event.persisted) {
      document.body.setAttribute('data-protected', 'locked');
      const freshUser = await getCurrentUser();
      if (!freshUser || !roles.includes(freshUser.role)) {
        location.replace('login.html');
      } else {
        document.body.removeAttribute('data-protected');
      }
    }
  });

  return user;
}

function initTabs() {
  const buttons = document.querySelectorAll('.tab-button');
  const panels = document.querySelectorAll('.tab-panel');
  if (buttons.length === 0) return;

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
    });
  }
  showTab(buttons[0].dataset.tab);
}

function onFormSubmit(formId, callback) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const values = {};
    for (const field of form.elements) {
      if (field.name) values[field.name] = field.value;
    }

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

function downloadCsv(fileName, rows) {
  let text = '\uFEFF';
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

const DEMO_HINT =
  'Тестові акаунти (MariaDB):<br>' +
  '<b>ADMIN:</b> <code>b.savchuk@osbb-zatyshok.ua</code> / <code>Savchuk#Admin2026</code><br>' +
  '<b>RESIDENT (кв. 12):</b> <code>o.kovalchuk@ukr.net</code> / <code>Kovalchuk!12osbb</code><br>' +
  '<b>RESIDENT (кв. 24, борг):</b> <code>i.lysenko@ukr.net</code> / <code>Lysenko!24osbb</code>';
