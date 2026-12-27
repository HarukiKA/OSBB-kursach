// =====================================================================
// api.js — зв'язок із сервером (Back-end: Node.js + Express 5 + Prisma 7 + MariaDB).
// Маршрути відповідають контракту docs/api/API.md.
// =====================================================================

const API_BASE = '/api';

async function apiRequest(path, options = {}) {
  const headers = {};
  const token = sessionStorage.getItem('token');
  if (token) {
    headers['Authorization'] = 'Bearer ' + token;
  }

  const settings = {
    method: options.method || 'GET',
    headers: headers,
    credentials: 'same-origin',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    settings.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(API_BASE + path, settings);
  } catch (error) {
    throw new Error('Немає зв’язку із сервером. Перевірте, чи запущено back-end.');
  }

  let data = {};
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
  }

  const onLoginPage = location.pathname.endsWith('login.html');
  const redirectOn401 = options.redirectOn401 !== false && path !== '/auth/login' && !onLoginPage;
  if (response.status === 401 && redirectOn401) {
    sessionStorage.clear();
    location.href = 'login.html';
    throw new Error('Потрібно увійти в систему');
  }

  if (!response.ok) {
    throw new Error(data.message || 'Помилка сервера');
  }
  return data;
}

// ---------- Модуль 1: Авторизація ----------

async function login(email, password) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password: password },
  });
  sessionStorage.setItem('token', data.token);
  sessionStorage.setItem('user', JSON.stringify(data.user));
  return data.user;
}

async function logout() {
  try {
    await apiRequest('/auth/logout', { method: 'POST', redirectOn401: false });
  } catch (error) {
    // виходимо локально навіть за відсутності мережі
  }
  sessionStorage.clear();
}

async function getCurrentUser() {
  try {
    const data = await apiRequest('/auth/me', { redirectOn401: false });
    if (data && data.user) {
      sessionStorage.setItem('user', JSON.stringify(data.user));
      return data.user;
    }
    sessionStorage.clear();
    return null;
  } catch (error) {
    sessionStorage.clear();
    return null;
  }
}

// ---------- Модуль 6: Dashboard ----------

async function getDashboard() {
  return await apiRequest('/dashboard');
}

// ---------- Модуль 2: Користувачі (/api/users) ----------

async function getUsers() {
  const data = await apiRequest('/users');
  return data.users || [];
}

async function createUser(payload) {
  const data = await apiRequest('/users', {
    method: 'POST',
    body: payload,
  });
  return data.user;
}

async function updateUser(userId, payload) {
  const data = await apiRequest('/users/' + userId, {
    method: 'PUT',
    body: payload,
  });
  return data.user;
}

async function deleteUser(userId) {
  return await apiRequest('/users/' + userId, {
    method: 'DELETE',
  });
}

// ---------- Модуль 3: Квартири (/api/apartments) ----------

async function getApartments() {
  const data = await apiRequest('/apartments');
  return data.apartments || [];
}

async function addApartment(payload) {
  const data = await apiRequest('/apartments', {
    method: 'POST',
    body: payload,
  });
  return data.apartment;
}

async function updateApartment(apartmentId, payload) {
  const data = await apiRequest('/apartments/' + apartmentId, {
    method: 'PUT',
    body: payload,
  });
  return data.apartment;
}

// ---------- Модуль 4: Тарифи та Платежі (/api/tariffs, /api/payments) ----------

async function getTariffs() {
  const data = await apiRequest('/tariffs', { redirectOn401: false });
  return data.tariffs || [];
}

async function addTariff(payload) {
  const data = await apiRequest('/tariffs', {
    method: 'POST',
    body: payload,
  });
  return data.tariff;
}

async function getPayments(queryString) {
  const suffix = queryString ? '?' + queryString : '';
  return await apiRequest('/payments' + suffix);
}

async function addPayment(payload) {
  const data = await apiRequest('/payments', {
    method: 'POST',
    body: payload,
  });
  return data.payment;
}

async function payBill(paymentId) {
  const data = await apiRequest('/payments/' + paymentId, {
    method: 'PUT',
    body: { status: 'PAID' },
  });
  return data.payment;
}

// ---------- Модуль 5: Заявки (/api/requests) ----------

async function getRequests(queryString) {
  const suffix = queryString ? '?' + queryString : '';
  const data = await apiRequest('/requests' + suffix);
  return data.requests || [];
}

async function addRequest(payload) {
  const data = await apiRequest('/requests', {
    method: 'POST',
    body: payload,
  });
  return data.request;
}

async function updateRequestStatus(requestId, status, adminComment) {
  const data = await apiRequest('/requests/' + requestId + '/status', {
    method: 'PATCH',
    body: { status: status, adminComment: adminComment },
  });
  return data.request;
}

// ---------- Адаптери для нових сторінок (index, news, pay) ----------

async function getChargeTypes() {
  const tariffs = await getTariffs();
  return tariffs.map(function (t) {
    return {
      id: t.id,
      name: t.name,
      rate: Number(t.rate),
      method: String(t.unit || '').includes('м') ? 'per_m2' : 'fixed',
    };
  });
}

async function getAnnouncements() {
  return [
    {
      id: 1,
      title: 'Планове оновлення тарифів та графіка прийому',
      date: new Date().toISOString().slice(0, 10),
      text: 'Усі актуальні нарахування, тарифи та заявки доступні в особистому кабінеті мешканця.',
    },
    {
      id: 2,
      title: 'Нагадування про оплату внесків до 20 числа',
      date: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
      text: 'Просимо своєчасно сплачувати щомісячні внески за реквізитами ОСББ або через кабінет.',
    },
  ];
}

async function getMyApartments() {
  const user = await getCurrentUser();
  if (!user || !user.apartment) return [];
  const res = await getPayments();
  const s = res.summary || {};
  const debt = Number(s.pendingAmount || 0) + Number(s.overdueAmount || 0);
  return [
    {
      id: user.apartment.id,
      label: 'Кв. ' + user.apartment.number + ' (під\'їзд ' + user.apartment.entrance + ', ' + user.apartment.area + ' м²)',
      balance: -debt,
    },
  ];
}

async function getMyPayments() {
  const res = await getPayments();
  return (res.payments || [])
    .filter(function (p) { return p.status === 'PAID'; })
    .map(function (p) {
      return {
        date: (p.paidAt || p.createdAt || '').slice(0, 10),
        apartment: p.apartment ? 'Кв. ' + p.apartment.number : '—',
        note: p.description || p.period || 'Внесок ОСББ',
        amount: Number(p.amount),
      };
    });
}
