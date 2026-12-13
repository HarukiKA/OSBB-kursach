// =====================================================================
// api.js — зв'язок із сервером (back-end: Node.js + MariaDB).
//
// Тут немає логіки сайту: кожна функція надсилає запит на сервер
// і повертає відповідь. Сторінки викликають їх з await, наприклад:
//     const apartments = await getApartments();
//
// Маршрути (збігаються з контрактом backend-розробника):
//  POST  /auth/login           {email, password}    -> { token, user }
//  GET   /auth/me                                   -> { user }
//  POST  /auth/logout
//  GET   /announcements        POST {title, text}
//  GET   /charge-types                              -> види внесків
//  GET   /apartments/my  /charges/my  /payments/my  -> дані співвласника
//  GET   /apartments           POST {building, number, area}
//  POST  /charges/generate     {typeId, month}      -> { created, month, typeId }
//  GET   /payments             POST {apartmentId, date, amount, note}
//  GET   /debtors                                   -> { debtors, count, totalDebt }
//  GET   /requests             POST {apartmentId, title, description}
//  PATCH /requests/:id         {status, comment}
//  GET   /polls                POST {question, options, closesAt}
//  POST  /polls/:id/vote       {optionId}
//  GET   /users                PATCH /users/:id {role, active}   (тільки admin)
//  GET   /audit-logs                                             (тільки admin)
//
// Маршрути звірені з backend/src/routes (гілка main, 13.12.2026).
//
// ❓ У backend цих маршрутів поки немає, тому в інтерфейсі цих функцій теж немає.
//    Коли з'являться — повернемо:
//  POST  /users                {name, email, password, role}   — створення користувача
//  GET   /dashboard            — статистика для адміністратора
//  PATCH /apartments/:id       {ownerId}  — прив'язка співвласника до квартири
//                                (і список співвласників для вибору)
// =====================================================================

const API_BASE = 'http://localhost:3000/api';

// Єдина функція, через яку йдуть усі запити до сервера.
//   path    — адреса після /api, наприклад '/apartments'
//   options — { method: 'POST', body: {...} }. Для GET можна не вказувати.
async function apiRequest(path, options = {}) {
  // 1. Заголовки: токен (якщо є) і тип даних (якщо є тіло запиту)
  const headers = {};
  const token = sessionStorage.getItem('token');
  if (token) {
    headers['Authorization'] = 'Bearer ' + token;
  }

  const settings = { method: options.method || 'GET', headers: headers };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    settings.body = JSON.stringify(options.body);
  }

  // 2. Надсилаємо запит
  let response;
  try {
    response = await fetch(API_BASE + path, settings);
  } catch (error) {
    throw new Error('Немає зв’язку із сервером. Перевірте, чи запущено back-end.');
  }

  // 3. 204 No Content — відповідь порожня, читати нічого
  let data = {};
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
  }

  // 4. 401 — сесія закінчилась: очищуємо токен і відправляємо на сторінку входу.
  //    Винятки: сам вхід (невірний пароль теж дає 401) і сторінка login.html.
  const onLoginPage = location.pathname.endsWith('login.html');
  const redirectOn401 = options.redirectOn401 !== false && path !== '/auth/login' && !onLoginPage;
  if (response.status === 401 && redirectOn401) {
    sessionStorage.clear();
    location.href = 'login.html';
    throw new Error('Потрібно увійти в систему');
  }

  // 5. Будь-яка інша помилка: сервер пише текст у поле message
  if (!response.ok) {
    throw new Error(data.message || 'Помилка сервера');
  }
  return data;
}

// ---------- Вхід і вихід ----------

async function login(email, password) {
  const data = await apiRequest('/auth/login', { method: 'POST', body: { email: email.trim(), password: password } });
  sessionStorage.setItem('token', data.token);
  sessionStorage.setItem('user', JSON.stringify(data.user));
  return data.user;
}

async function logout() {
  try {
    await apiRequest('/auth/logout', { method: 'POST', redirectOn401: false });
  } catch (error) {
    // Якщо сервер недоступний — все одно виходимо на цьому комп'ютері
  }
  sessionStorage.clear(); // видаляє токен і дані користувача
}

// Повертає того, хто увійшов, або null (якщо не входив чи токен недійсний)
async function getCurrentUser() {
  if (!sessionStorage.getItem('token')) return null;
  try {
    const data = await apiRequest('/auth/me', { redirectOn401: false });
    return data.user || data;
  } catch (error) {
    sessionStorage.clear();
    return null;
  }
}

// ---------- Публічні дані ----------

async function getAnnouncements() {
  return await apiRequest('/announcements');
}

async function getChargeTypes() {
  return await apiRequest('/charge-types');
}

// ---------- Співвласник ----------

async function getMyApartments() {
  return await apiRequest('/apartments/my');
}

async function getMyCharges() {
  return await apiRequest('/charges/my');
}

async function getMyPayments() {
  return await apiRequest('/payments/my');
}

// ---------- Заявки ----------

async function getRequests() {
  return await apiRequest('/requests');
}

async function addRequest(apartmentId, title, description) {
  return await apiRequest('/requests', {
    method: 'POST',
    body: { apartmentId: apartmentId, title: title, description: description },
  });
}

async function updateRequest(requestId, status, comment) {
  return await apiRequest('/requests/' + requestId, {
    method: 'PATCH',
    body: { status: status, comment: comment },
  });
}

// ---------- Працівник ОСББ ----------

async function getApartments() {
  return await apiRequest('/apartments');
}

async function addApartment(building, number, area) {
  return await apiRequest('/apartments', {
    method: 'POST',
    body: { building: building, number: number, area: area },
  });
}

// month приходить у форматі "2026-11". Повертає, скільки нарахувань створено.
async function generateCharges(typeId, month) {
  const data = await apiRequest('/charges/generate', {
    method: 'POST',
    body: { typeId: typeId, month: month },
  });
  return data.created;
}

async function getPayments() {
  return await apiRequest('/payments');
}

async function addPayment(apartmentId, date, amount, note) {
  return await apiRequest('/payments', {
    method: 'POST',
    body: { apartmentId: apartmentId, date: date, amount: amount, note: note },
  });
}

// Сервер повертає { debtors, count, totalDebt } — нам потрібен лише список
async function getDebtors() {
  const data = await apiRequest('/debtors');
  return data.debtors;
}

async function addAnnouncement(title, text) {
  return await apiRequest('/announcements', {
    method: 'POST',
    body: { title: title, text: text },
  });
}

// ---------- Опитування ----------

async function getPolls() {
  return await apiRequest('/polls');
}

// optionsText — варіанти відповіді, кожен з нового рядка
async function addPoll(question, optionsText, closesAt) {
  const options = [];
  for (const line of optionsText.split('\n')) {
    if (line.trim() !== '') options.push(line.trim());
  }
  return await apiRequest('/polls', {
    method: 'POST',
    body: { question: question, options: options, closesAt: closesAt },
  });
}

async function vote(pollId, optionId) {
  return await apiRequest('/polls/' + pollId + '/vote', {
    method: 'POST',
    body: { optionId: optionId },
  });
}

// ---------- Адміністратор ----------

async function getUsers() {
  return await apiRequest('/users');
}

async function updateUser(userId, role, active) {
  return await apiRequest('/users/' + userId, {
    method: 'PATCH',
    body: { role: role, active: active },
  });
}

async function getLog() {
  return await apiRequest('/audit-logs');
}
