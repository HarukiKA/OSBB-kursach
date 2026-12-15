// =====================================================================
// server.js — клієнт для роботи з REST API бекенду ОСББ (відповідно до docs/api/API.md).
// =====================================================================

const API_BASE = '/api';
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

// ---------- Модуль 1: Авторизація ----------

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
      // локальна сесія вже очищена
    }
  }
}

// ---------- Модуль 6: Dashboard ----------

async function getDashboard() {
  return apiRequest('/dashboard');
}

// ---------- Тарифи та Платежі (Модуль 4) ----------

async function getTariffs() {
  const payload = await apiRequest('/tariffs');
  return payload.tariffs || [];
}

async function getPayments(queryString) {
  const suffix = queryString ? '?' + queryString : '';
  return apiRequest('/payments' + suffix);
}

async function createPaymentRecord(data) {
  const payload = await apiRequest('/payments', {
    method: 'POST',
    body: data,
  });
  return payload.payment;
}

async function payOwnBill(paymentId) {
  const payload = await apiRequest('/payments/' + paymentId, {
    method: 'PUT',
    body: { status: 'PAID' },
  });
  return payload.payment;
}

// ---------- Квартири (Модуль 3) ----------

async function getApartments() {
  const payload = await apiRequest('/apartments');
  return payload.apartments || [];
}

async function addApartment(entrance, floor, number, area, roomsCount) {
  const payload = await apiRequest('/apartments', {
    method: 'POST',
    body: {
      entrance: Number(entrance) || 1,
      floor: Number(floor) || 1,
      number: String(number).trim(),
      area: String(area),
      roomsCount: Number(roomsCount) || 1,
    },
  });
  return payload.apartment;
}

// ---------- Заявки (Модуль 5) ----------

async function getRequests() {
  const payload = await apiRequest('/requests');
  return payload.requests || [];
}

async function addRequest(apartmentId, title, description, category, priority) {
  const body = {
    title: title,
    description: description,
    category: category || 'Загальне',
    priority: priority || 'MEDIUM',
  };
  if (apartmentId) {
    body.apartmentId = Number(apartmentId);
  }
  const payload = await apiRequest('/requests', {
    method: 'POST',
    body: body,
  });
  return payload.request;
}

async function updateRequestStatus(requestId, status, adminComment) {
  const payload = await apiRequest('/requests/' + requestId + '/status', {
    method: 'PATCH',
    body: { status: status, adminComment: adminComment },
  });
  return payload.request;
}

// ---------- Користувачі (Модуль 2) ----------

async function getUsers() {
  const payload = await apiRequest('/users');
  return payload.users || [];
}

async function updateUserRecord(userId, data) {
  const payload = await apiRequest('/users/' + userId, {
    method: 'PUT',
    body: data,
  });
  return payload.user;
}
