// =====================================================================
// common.js — спільні функції та константи для всіх сторінок порталу ОСББ.
// =====================================================================

const ORG_NAME = 'ОСББ «Сонячний Затишок»';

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
  let html =
    '<a class="brand" href="index.html">' +
    ORG_NAME +
    '</a><nav><a href="index.html">Головна</a>';
  if (user) {
    if (user.role === 'RESIDENT') {
      html += '<a href="cabinet.html">Особистий кабінет</a>';
    } else if (user.role === 'ADMIN') {
      html += '<a href="staff.html">Управління будинком</a>';
      html += '<a href="admin.html">Користувачі та ролі</a>';
    }
  }
  html += '</nav>';

  if (user) {
    html +=
      '<span class="user">' +
      esc(user.name) +
      ' · ' +
      esc(ROLE_NAMES[user.role] || user.role) +
      '</span> ';
    html += '<button class="button small gray" onclick="logoutClick()">Вийти</button>';
  } else {
    html += '<a class="button small accent" href="login.html">Увійти</a>';
  }
  $('#topbar').innerHTML = html;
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
