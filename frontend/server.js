// =====================================================================
// server.js — клієнт для роботи з REST API бекенду ОСББ.
// =====================================================================

const API_BASE = 'http://localhost:3000/api';
const AUTH_TOKEN_KEY = 'authToken';
const AUTH_USER_KEY = 'authUser';

// ---------- Сесія користувача ----------

function getAuthToken() {
  return sessionStorage.getItem(AUTH_TOKEN_KEY);
}

function setAuthSession(token, user) {
  sessionStorage.setItem(AUTH_TOKEN_KEY, token);
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  sessionStorage.setItem('userId', String(user.id));
}

function clearAuthSession() {
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  sessionStorage.removeItem(AUTH_USER_KEY);
  sessionStorage.removeItem('userId');
}

function getCurrentUser() {
  const raw = sessionStorage.getItem(AUTH_USER_KEY);
  if (raw) {
    try {
      const user = JSON.parse(raw);
      return user && user.active ? user : null;
    } catch {
      return null;
    }
  }
  return null;
}

// ---------- Базовий HTTP-запит ----------

async function apiRequest(path, options) {
  const opts = options || {};
  const headers = Object.assign({}, opts.headers || {});
  const token = getAuthToken();

  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }

  let body = opts.body;
  if (body !== undefined && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const response = await fetch(API_BASE + path, {
    method: opts.method || 'GET',
    headers: headers,
    body: body,
  });

  const payload = await response.json().catch(function () { return null; });
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') {
      clearAuthSession();
    }
    const message = payload && payload.message ? payload.message : 'Помилка запиту до сервера';
    throw new Error(message);
  }

  return payload;
}

// ---------- Авторизація ----------

async function fetchCurrentUser() {
  const token = getAuthToken();
  if (!token) {
    clearAuthSession();
    return null;
  }

  try {
    const response = await fetch(API_BASE + '/auth/me', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!response.ok) {
      clearAuthSession();
      return null;
    }
    const payload = await response.json();
    if (!payload || !payload.user) {
      clearAuthSession();
      return null;
    }
    setAuthSession(token, payload.user);
    return payload.user;
  } catch {
    return getCurrentUser();
  }
}

async function login(email, password) {
  const payload = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: email, password: password },
  });
  setAuthSession(payload.token, payload.user);
  return payload.user;
}

async function logout() {
  const token = getAuthToken();
  clearAuthSession();
  if (token) {
    try {
      await fetch(API_BASE + '/auth/logout', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      });
    } catch {
      // Ігноруємо мережеві помилки при виході — локальна сесія вже очищена
    }
  }
}

// ---------- Публічні дані ----------

async function getAnnouncements() {
  return apiRequest('/announcements');
}

async function getChargeTypes() {
  return apiRequest('/charge-types');
}

// ---------- Співвласник ----------

async function getMyApartments() {
  return apiRequest('/apartments/my');
}

async function getMyCharges() {
  return apiRequest('/charges/my');
}

async function getMyPayments() {
  return apiRequest('/payments/my');
}

// ---------- Заявки ----------

async function getRequests() {
  return apiRequest('/requests');
}

async function addRequest(apartmentId, title, description) {
  return apiRequest('/requests', {
    method: 'POST',
    body: { apartmentId: apartmentId, title: title, description: description },
  });
}

async function updateRequest(requestId, status, comment) {
  return apiRequest('/requests/' + requestId, {
    method: 'PATCH',
    body: { status: status, comment: comment },
  });
}

// ---------- Працівник ОСББ ----------

async function getApartments() {
  return apiRequest('/apartments');
}

async function addApartment(building, number, area) {
  return apiRequest('/apartments', {
    method: 'POST',
    body: { building: building, number: number, area: area },
  });
}

async function generateCharges(typeId, month) {
  const result = await apiRequest('/charges/generate', {
    method: 'POST',
    body: { typeId: typeId, month: month },
  });
  return result.created;
}

async function addPayment(apartmentId, date, amount, note) {
  return apiRequest('/payments', {
    method: 'POST',
    body: { apartmentId: apartmentId, date: date, amount: amount, note: note },
  });
}

async function getPayments() {
  return apiRequest('/payments');
}

async function getDebtors() {
  return apiRequest('/debtors');
}

async function addAnnouncement(title, text) {
  return apiRequest('/announcements', {
    method: 'POST',
    body: { title: title, text: text },
  });
}

// ---------- Опитування ----------

async function getPolls() {
  return apiRequest('/polls');
}

async function addPoll(question, optionsText, closesAt) {
  return apiRequest('/polls', {
    method: 'POST',
    body: { question: question, options: optionsText, closesAt: closesAt },
  });
}

async function vote(pollId, optionId) {
  return apiRequest('/polls/' + pollId + '/vote', {
    method: 'POST',
    body: { optionId: optionId },
  });
}

// ---------- Адміністратор ----------

async function getUsers() {
  return apiRequest('/users');
}

async function updateUser(userId, role, active) {
  return apiRequest('/users/' + userId, {
    method: 'PATCH',
    body: { role: role, active: active },
  });
}

async function getLog() {
  return apiRequest('/audit-logs');
}
