// =====================================================================
// server.js — "несправжній сервер" для демонстрації.
//
// Справжнього сервера (PHP + MySQL) поки немає, тому всі дані
// зберігаються прямо в браузері (localStorage). Сторінки викликають
// прості функції звідси: login(), getApartments(), addPayment() тощо.
//
// Коли буде готовий справжній back-end, у цих функціях замість роботи
// з localStorage потрібно буде надсилати запити через fetch().
//
// Демо-акаунти:
//   owner@osbb.ua / owner123   (співвласник)
//   staff@osbb.ua / staff123   (працівник ОСББ)
//   admin@osbb.ua / admin123   (адміністратор)
// Скинути всі дані: у консолі браузера виконати  resetData()
// =====================================================================

const STORAGE_KEY = 'osbb_data';
const API_BASE = 'http://localhost:3000/api';
const AUTH_TOKEN_KEY = 'authToken';
const AUTH_USER_KEY = 'authUser';

// ---------- Невеликі допоміжні функції ----------

// Сьогоднішня дата у форматі 2026-11-24
function today() {
  return new Date().toISOString().slice(0, 10);
}

// Округлення до копійок
function round2(number) {
  return Math.round(number * 100) / 100;
}

// Назва квартири, наприклад "Будинок 1, кв. 12"
function apartmentLabel(apartment) {
  return apartment.building + ', кв. ' + apartment.number;
}

// ---------- Робота зі сховищем ----------

// Початкові дані, з якими система запускається вперше
function createStartData() {
  const inTwoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const data = {
    nextId: 100, // з цього числа починаються id нових записів
    users: [
      { id: 1, email: 'owner@osbb.ua', password: 'owner123', name: 'Олена Коваль', role: 'owner', active: true },
      { id: 2, email: 'staff@osbb.ua', password: 'staff123', name: 'Іван Мельник', role: 'staff', active: true },
      { id: 3, email: 'admin@osbb.ua', password: 'admin123', name: 'Адміністратор', role: 'admin', active: true },
      { id: 4, email: 'petrenko@osbb.ua', password: 'owner123', name: 'Петро Петренко', role: 'owner', active: true },
    ],
    // ownerId — id співвласника (0 — власника ще не призначено)
    apartments: [
      { id: 1, building: 'Будинок 1', number: '12', area: 50, ownerId: 1 },
      { id: 2, building: 'Будинок 1', number: '13', area: 62.5, ownerId: 4 },
      { id: 3, building: 'Будинок 1', number: '14', area: 48.2, ownerId: 0 },
    ],
    // method: 'per_m2' — ставка за 1 м², 'fixed' — фіксована сума за квартиру
    chargeTypes: [
      { id: 1, name: 'Утримання будинку', method: 'per_m2', rate: 12.5 },
      { id: 2, name: 'Внесок на ремонт даху', method: 'fixed', rate: 150 },
    ],
    charges: [],
    payments: [
      { id: 1, apartmentId: 1, date: '2026-10-15', amount: 775, note: 'Жовтень' },
      { id: 2, apartmentId: 2, date: '2026-10-20', amount: 500, note: '' },
    ],
    requests: [
      {
        id: 1, userId: 1, apartmentId: 1, title: 'Не світить лампа в під’їзді',
        description: '3 поверх, друга секція.', status: 'in_progress', date: '2026-11-18',
        comments: [{ author: 'Іван Мельник', text: 'Передано електрику.', date: '2026-11-19' }],
      },
    ],
    announcements: [
      { id: 1, title: 'Відключення води 27 листопада', text: 'З 10:00 до 14:00 через планові роботи на мережі.', date: '2026-11-22' },
      { id: 2, title: 'Загальні збори співвласників', text: 'Збори відбудуться 5 грудня о 18:00 у дворі будинку.', date: '2026-11-15' },
    ],
    polls: [
      {
        id: 1, question: 'Чи погоджуєте встановлення відеонагляду в під’їздах?',
        options: [{ id: 1, text: 'Так' }, { id: 2, text: 'Ні' }, { id: 3, text: 'Утримуюсь' }],
        votes: [{ userId: 4, optionId: 1 }], // хто за що проголосував
        closesAt: inTwoWeeks,
      },
    ],
    log: [
      { user: 'Іван Мельник', action: 'Сформовано нарахування', details: '2026-10', time: '2026-10-01 09:12' },
      { user: 'Іван Мельник', action: 'Зареєстровано оплату', details: 'кв. 12: 775.00', time: '2026-10-15 14:03' },
    ],
  };

  // Нараховуємо внески за жовтень
  makeCharges(data, 1, '2026-10-01');
  makeCharges(data, 2, '2026-10-01');
  return data;
}

function loadData() {
  const text = localStorage.getItem(STORAGE_KEY);
  if (text) {
    return JSON.parse(text);
  }
  const data = createStartData();
  saveData(data);
  return data;
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function resetData() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.clear();
}

// Запис у журнал дій
function addLog(data, user, action, details) {
  data.log.unshift({
    user: user.name,
    action: action,
    details: details,
    time: new Date().toISOString().replace('T', ' ').slice(0, 16),
  });
}

// ---------- Розрахунки ----------

// Баланс квартири = сума оплат - сума нарахувань.
// Мінус означає борг, плюс — переплату.
function getBalance(data, apartmentId) {
  let paid = 0;
  for (const payment of data.payments) {
    if (payment.apartmentId === apartmentId) paid += payment.amount;
  }
  let charged = 0;
  for (const charge of data.charges) {
    if (charge.apartmentId === apartmentId) charged += charge.amount;
  }
  return round2(paid - charged);
}

// Нараховує внесок усім квартирам за місяць. Повертає, скільки нарахувань створено.
// Якщо нарахування для квартири за цей місяць уже є — пропускає її (дублікатів не буде).
function makeCharges(data, typeId, month) {
  const type = data.chargeTypes.find(function (t) { return t.id === typeId; });
  if (!type) throw new Error('Вид внеску не знайдено');

  let created = 0;
  for (const apartment of data.apartments) {
    const alreadyExists = data.charges.some(function (c) {
      return c.apartmentId === apartment.id && c.typeId === typeId && c.month === month;
    });
    if (alreadyExists) continue;

    let amount;
    if (type.method === 'per_m2') {
      amount = round2(apartment.area * type.rate); // сума = площа × ставка
    } else {
      amount = round2(type.rate);
    }
    data.charges.push({ id: data.nextId++, apartmentId: apartment.id, typeId: typeId, month: month, amount: amount });
    created++;
  }
  return created;
}

// ---------- Користувач і права доступу ----------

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

// Повертає кешованого користувача, який зараз увійшов, або null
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

// Перевіряє токен на бекенді й повертає актуального користувача або null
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

// Перевіряє, що користувач увійшов і має одну з потрібних ролей
function needRole(roles) {
  const user = getCurrentUser();
  if (!user) throw new Error('Спочатку увійдіть у систему');
  if (!roles.includes(user.role)) throw new Error('Доступ заборонено');
  return user;
}

async function login(email, password) {
  const response = await fetch(API_BASE + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, password: password }),
  });

  const payload = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    throw new Error(payload.message || 'Невірний email або пароль');
  }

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

// ---------- Публічні дані (бачать усі) ----------

function getAnnouncements() {
  const data = loadData();
  // Нові оголошення — першими
  return data.announcements.slice().sort(function (a, b) {
    return b.date.localeCompare(a.date) || b.id - a.id;
  });
}

function getChargeTypes() {
  return loadData().chargeTypes;
}

// ---------- Співвласник ----------

// Квартири поточного співвласника з балансом
function getMyApartments() {
  const user = needRole(['owner']);
  const data = loadData();
  const result = [];
  for (const apartment of data.apartments) {
    if (apartment.ownerId === user.id) {
      result.push({
        id: apartment.id,
        label: apartmentLabel(apartment),
        area: apartment.area,
        balance: getBalance(data, apartment.id),
      });
    }
  }
  return result;
}

function getMyCharges() {
  const user = needRole(['owner']);
  const data = loadData();
  const result = [];
  for (const charge of data.charges) {
    const apartment = data.apartments.find(function (a) { return a.id === charge.apartmentId; });
    if (apartment.ownerId !== user.id) continue;
    const type = data.chargeTypes.find(function (t) { return t.id === charge.typeId; });
    result.push({
      month: charge.month,
      apartment: apartmentLabel(apartment),
      type: type.name,
      amount: charge.amount,
    });
  }
  return result.sort(function (a, b) { return b.month.localeCompare(a.month); });
}

function getMyPayments() {
  const user = needRole(['owner']);
  const data = loadData();
  const result = [];
  for (const payment of data.payments) {
    const apartment = data.apartments.find(function (a) { return a.id === payment.apartmentId; });
    if (apartment.ownerId !== user.id) continue;
    result.push({
      date: payment.date,
      apartment: apartmentLabel(apartment),
      note: payment.note,
      amount: payment.amount,
    });
  }
  return result.sort(function (a, b) { return b.date.localeCompare(a.date); });
}

// ---------- Заявки ----------

// Співвласник бачить свої заявки, працівник — усі
function getRequests() {
  const user = needRole(['owner', 'staff']);
  const data = loadData();
  const result = [];
  for (const request of data.requests) {
    if (user.role === 'owner' && request.userId !== user.id) continue;
    const apartment = data.apartments.find(function (a) { return a.id === request.apartmentId; });
    const author = data.users.find(function (u) { return u.id === request.userId; });
    result.push({
      id: request.id,
      title: request.title,
      description: request.description,
      status: request.status,
      date: request.date,
      comments: request.comments,
      apartment: apartment ? apartmentLabel(apartment) : '—',
      author: author ? author.name : '—',
    });
  }
  return result.sort(function (a, b) { return b.id - a.id; });
}

function addRequest(apartmentId, title, description) {
  const user = needRole(['owner']);
  const data = loadData();

  title = title.trim();
  if (title.length < 3) throw new Error('Вкажіть тему заявки (щонайменше 3 символи)');

  const apartment = data.apartments.find(function (a) { return a.id === apartmentId; });
  if (!apartment || apartment.ownerId !== user.id) throw new Error('Оберіть свою квартиру');

  data.requests.push({
    id: data.nextId++, userId: user.id, apartmentId: apartmentId, title: title,
    description: description.trim(), status: 'new', date: today(), comments: [],
  });
  addLog(data, user, 'Створено заявку', title);
  saveData(data);
}

// Працівник змінює статус заявки та може залишити коментар
function updateRequest(requestId, status, comment) {
  const user = needRole(['staff']);
  const data = loadData();

  const request = data.requests.find(function (r) { return r.id === requestId; });
  if (!request) throw new Error('Заявку не знайдено');
  if (!['new', 'in_progress', 'done'].includes(status)) throw new Error('Невірний статус');

  request.status = status;
  comment = comment.trim();
  if (comment) {
    request.comments.push({ author: user.name, text: comment, date: today() });
  }
  addLog(data, user, 'Оновлено заявку №' + request.id, status);
  saveData(data);
}

// ---------- Працівник ОСББ ----------

function getApartments() {
  needRole(['staff']);
  const data = loadData();
  const result = [];
  for (const apartment of data.apartments) {
    const owner = data.users.find(function (u) { return u.id === apartment.ownerId; });
    result.push({
      id: apartment.id,
      building: apartment.building,
      number: apartment.number,
      area: apartment.area,
      label: apartmentLabel(apartment),
      owner: owner ? owner.name : '—',
      balance: getBalance(data, apartment.id),
    });
  }
  return result;
}

function addApartment(building, number, area) {
  const user = needRole(['staff']);
  const data = loadData();

  building = building.trim();
  number = number.trim();
  if (building === '' || number === '') throw new Error('Заповніть будинок і номер квартири');
  if (!(area > 0)) throw new Error('Площа має бути більшою за 0');

  const exists = data.apartments.some(function (a) { return a.building === building && a.number === number; });
  if (exists) throw new Error('Така квартира вже існує');

  data.apartments.push({ id: data.nextId++, building: building, number: number, area: area, ownerId: 0 });
  addLog(data, user, 'Додано квартиру', building + ', кв. ' + number);
  saveData(data);
}

// month приходить у форматі "2026-11"
function generateCharges(typeId, month) {
  const user = needRole(['staff']);
  const data = loadData();
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Оберіть місяць');

  const created = makeCharges(data, typeId, month + '-01');
  addLog(data, user, 'Сформовано нарахування', month + ': ' + created);
  saveData(data);
  return created;
}

function addPayment(apartmentId, date, amount, note) {
  const user = needRole(['staff']);
  const data = loadData();

  const apartment = data.apartments.find(function (a) { return a.id === apartmentId; });
  if (!apartment) throw new Error('Оберіть квартиру');
  if (!(amount > 0)) throw new Error('Сума оплати має бути більшою за 0');
  if (date === '') throw new Error('Вкажіть дату оплати');

  data.payments.push({ id: data.nextId++, apartmentId: apartmentId, date: date, amount: round2(amount), note: note.trim() });
  addLog(data, user, 'Зареєстровано оплату', apartmentLabel(apartment) + ': ' + round2(amount).toFixed(2));
  saveData(data);
}

// Останні 20 оплат
function getPayments() {
  needRole(['staff']);
  const data = loadData();
  const result = [];
  for (const payment of data.payments) {
    const apartment = data.apartments.find(function (a) { return a.id === payment.apartmentId; });
    result.push({ id: payment.id, date: payment.date, apartment: apartmentLabel(apartment), note: payment.note, amount: payment.amount });
  }
  result.sort(function (a, b) { return b.date.localeCompare(a.date) || b.id - a.id; });
  return result.slice(0, 20);
}

// Квартири з від'ємним балансом, найбільші борги — першими
function getDebtors() {
  const apartments = getApartments();
  const result = apartments.filter(function (a) { return a.balance < 0; });
  return result.sort(function (a, b) { return a.balance - b.balance; });
}

function addAnnouncement(title, text) {
  const user = needRole(['staff']);
  const data = loadData();
  title = title.trim();
  text = text.trim();
  if (title.length < 3 || text === '') throw new Error('Заповніть заголовок і текст оголошення');

  data.announcements.push({ id: data.nextId++, title: title, text: text, date: today() });
  addLog(data, user, 'Опубліковано оголошення', title);
  saveData(data);
}

// ---------- Опитування ----------

function getPolls() {
  const user = needRole(['owner', 'staff']);
  const data = loadData();
  const result = [];
  for (const poll of data.polls) {
    const options = [];
    for (const option of poll.options) {
      const votes = poll.votes.filter(function (v) { return v.optionId === option.id; }).length;
      options.push({ id: option.id, text: option.text, votes: votes });
    }
    const myVote = poll.votes.find(function (v) { return v.userId === user.id; });
    result.push({
      id: poll.id,
      question: poll.question,
      closesAt: poll.closesAt,
      closed: poll.closesAt < today(),
      options: options,
      total: poll.votes.length,
      myVote: myVote ? myVote.optionId : 0,
    });
  }
  return result.sort(function (a, b) { return b.id - a.id; });
}

// optionsText — варіанти відповіді, кожен з нового рядка
function addPoll(question, optionsText, closesAt) {
  const user = needRole(['staff']);
  const data = loadData();

  question = question.trim();
  if (question.length < 5) throw new Error('Сформулюйте питання (щонайменше 5 символів)');

  const lines = optionsText.split('\n');
  const options = [];
  for (const line of lines) {
    if (line.trim() !== '') {
      options.push({ id: data.nextId++, text: line.trim() });
    }
  }
  if (options.length < 2) throw new Error('Потрібно щонайменше два варіанти відповіді');

  if (closesAt === '') {
    closesAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }
  data.polls.push({ id: data.nextId++, question: question, options: options, votes: [], closesAt: closesAt });
  addLog(data, user, 'Створено опитування', question);
  saveData(data);
}

function vote(pollId, optionId) {
  const user = needRole(['owner']);
  const data = loadData();

  const poll = data.polls.find(function (p) { return p.id === pollId; });
  if (!poll) throw new Error('Опитування не знайдено');
  if (poll.closesAt < today()) throw new Error('Опитування завершено');

  const alreadyVoted = poll.votes.some(function (v) { return v.userId === user.id; });
  if (alreadyVoted) throw new Error('Ви вже проголосували');

  const option = poll.options.find(function (o) { return o.id === optionId; });
  if (!option) throw new Error('Оберіть варіант відповіді');

  poll.votes.push({ userId: user.id, optionId: optionId });
  addLog(data, user, 'Голосування', poll.question);
  saveData(data);
}

// ---------- Адміністратор ----------

function getUsers() {
  needRole(['admin']);
  return loadData().users; // паролі на сторінках не показуємо
}

function updateUser(userId, role, active) {
  const admin = needRole(['admin']);
  const data = loadData();

  const user = data.users.find(function (u) { return u.id === userId; });
  if (!user) throw new Error('Користувача не знайдено');
  if (!['owner', 'staff', 'admin'].includes(role)) throw new Error('Невірна роль');
  if (user.id === admin.id && (role !== user.role || !active)) {
    throw new Error('Не можна змінити власну роль або заблокувати себе');
  }

  user.role = role;
  user.active = active;
  addLog(data, admin, 'Змінено користувача', user.email + ': ' + role + (active ? '' : ', заблоковано'));
  saveData(data);
}

// Останні 100 записів журналу
function getLog() {
  needRole(['admin']);
  return loadData().log.slice(0, 100);
}
