// =====================================================================
// common.js — функції, які потрібні на всіх сторінках.
// =====================================================================

const ORG_NAME = 'ОСББ «Затишок»'; // змініть на назву свого ОСББ

const STATUS_NAMES = { new: 'Нова', in_progress: 'У роботі', done: 'Виконана' };
const ROLE_NAMES = { owner: 'Співвласник', staff: 'Працівник ОСББ', admin: 'Адміністратор' };
// Яка сторінка є головною для кожної ролі
const HOME_PAGES = { owner: 'cabinet.html', staff: 'staff.html', admin: 'admin.html' };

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
  return new Date(text + 'T00:00:00').toLocaleDateString('uk-UA');
}

// "2026-11-01" -> "листопад 2026"
function formatMonth(text) {
  return new Date(text + 'T00:00:00').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
}

// Коротке повідомлення внизу екрана (зникає за 3,5 секунди)
function showMessage(text, isError) {
  const box = document.createElement('div');
  box.className = isError ? 'message error' : 'message';
  box.textContent = text;
  document.body.appendChild(box);
  setTimeout(function () { box.remove(); }, 3500);
}

// Будує HTML-таблицю.
//   headers — масив заголовків, наприклад ['Дата', 'Сума']
//   rows    — масив рядків, кожен рядок — масив клітинок (HTML-текст)
// Якщо в клітинці є текст від користувача — загорніть його в esc().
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
      // data-label потрібен, щоб на телефоні біля значення був підпис стовпця
      html += '<td data-label="' + headers[i] + '">' + row[i] + '</td>';
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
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
  return '<span class="badge ' + status + '">' + STATUS_NAMES[status] + '</span>';
}

// Малює верхнє меню. user — той, хто увійшов, або null для гостя.
function drawMenu(user) {
  let html = '<a class="brand" href="index.html">' + ORG_NAME + '</a><nav><a href="index.html">Головна</a>';
  if (user) {
    let title = 'Адмін-панель';
    if (user.role === 'owner') title = 'Особистий кабінет';
    if (user.role === 'staff') title = 'Панель працівника';
    html += '<a href="' + HOME_PAGES[user.role] + '">' + title + '</a>';
  }
  html += '</nav>';

  if (user) {
    html += '<span>' + esc(user.name) + ' · ' + ROLE_NAMES[user.role] + '</span> ';
    html += '<button class="button small gray" onclick="logoutClick()">Вийти</button>';
  } else {
    html += '<a class="button small gray" href="login.html">Увійти</a>';
  }
  $('#topbar').innerHTML = html;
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

// Вкладки: кнопки .tab-button (з data-tab="id панелі") і панелі .tab-panel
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
    button.addEventListener('click', function () { showTab(button.dataset.tab); });
  }
  showTab(buttons[0].dataset.tab); // спочатку відкрита перша вкладка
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

// Підказка з тестовими акаунтами для сторінки входу
const DEMO_HINT = 'Тестові акаунти: ' +
  '<b>owner@osbb.ua / owner123</b>, <b>staff@osbb.ua / staff123</b>, <b>admin@osbb.ua / admin123</b>.';
