// Адмін-панель: користувачі, ролі, журнал дій.

let user = null;
let users = [];      // усі користувачі
let logEntries = []; // записи журналу

async function start() {
  user = await requireLogin(['admin']);
  if (!user) return;

  drawMenu(user);
  initTabs();
  $('#subtitle').textContent = 'Вітаємо, ' + user.name;
  $('#admin-cards').innerHTML = skeletonHtml(4);
  drawRolesTable();

  try {
    users = await getUsers();
    logEntries = await getLog();
  } catch (error) {
    $('#admin-cards').innerHTML = '';
    showMessage(error.message, true);
    return;
  }

  drawSummary();
  drawUsers();
  fillLogActions();
  drawLog();
}

start();

// ---------- Зведення ----------

function drawSummary() {
  let owners = 0;
  let staff = 0;
  let admins = 0;
  let blocked = 0;
  for (const person of users) {
    if (person.role === 'owner') owners++;
    if (person.role === 'staff') staff++;
    if (person.role === 'admin') admins++;
    if (!person.active) blocked++;
  }

  $('#admin-cards').innerHTML =
    statCard('Користувачів', users.length, 'усього акаунтів у системі', '', 'users') +
    statCard('Співвласників', owners, 'мають доступ до кабінету', '', 'building') +
    statCard('Працівників і адмінів', staff + admins, 'працівників: ' + staff + ', адміністраторів: ' + admins, '', 'shield') +
    statCard('Заблоковано', blocked, blocked === 0 ? 'усі акаунти активні' : 'не можуть увійти', blocked > 0 ? 'debt' : '', 'alert');
}

// ---------- Користувачі ----------

// Користувачі з урахуванням пошуку й фільтрів
function visibleUsers() {
  const search = $('#user-search').value.trim().toLowerCase();
  const role = $('#user-role-filter').value;
  const status = $('#user-status-filter').value;

  return users.filter(function (person) {
    const text = (person.name + ' ' + person.email).toLowerCase();
    if (search !== '' && !text.includes(search)) return false;
    if (role !== '' && person.role !== role) return false;
    if (status === 'active' && !person.active) return false;
    if (status === 'blocked' && person.active) return false;
    return true;
  });
}

function drawUsers() {
  const list = visibleUsers();
  const rows = [];

  for (const person of list) {
    // Себе змінювати не можна, тому для свого рядка поля вимкнені
    const disabled = person.id === user.id ? ' disabled' : '';

    let roleOptions = '';
    for (const key in ROLE_NAMES) {
      const selected = key === person.role ? ' selected' : '';
      roleOptions += '<option value="' + key + '"' + selected + '>' + ROLE_NAMES[key] + '</option>';
    }

    const checked = person.active ? ' checked' : '';

    rows.push([
      '<strong>' + esc(person.name) + '</strong>' + (person.id === user.id ? ' <span class="tag">це ви</span>' : ''),
      esc(person.email),
      '<select id="role-' + person.id + '"' + disabled + '>' + roleOptions + '</select>',
      '<label><input type="checkbox" id="active-' + person.id + '"' + checked + disabled + '> Активний</label>',
      '<button class="button small"' + disabled + ' onclick="saveUserClick(' + person.id + ', this)">Зберегти</button>',
    ]);
  }
  $('#user-table').innerHTML = makeTable(['ПІБ', 'Email', 'Роль', 'Статус', ''], rows, 'Користувачів не знайдено');
  $('#user-summary').textContent = 'Показано: ' + list.length + ' з ' + users.length;
}

$('#user-search').addEventListener('input', drawUsers);
$('#user-role-filter').addEventListener('change', drawUsers);
$('#user-status-filter').addEventListener('change', drawUsers);

async function saveUserClick(userId, button) {
  button.disabled = true; // захист від подвійного кліку
  try {
    const role = document.getElementById('role-' + userId).value;
    const active = document.getElementById('active-' + userId).checked;
    await updateUser(userId, role, active);
    showMessage('Зміни збережено');
    users = await getUsers();
    logEntries = await getLog(); // зміна одразу з'являється в журналі
    drawSummary();
    drawUsers();
    fillLogActions();
    drawLog();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ---------- Журнал дій ----------

// Список «Дія» у фільтрі: усі різні дії з журналу
function fillLogActions() {
  const select = $('#log-action');
  const selected = select.value;

  const actions = [];
  for (const entry of logEntries) {
    if (!actions.includes(entry.action)) actions.push(entry.action);
  }
  actions.sort();

  let options = '<option value="">Усі дії</option>';
  for (const action of actions) {
    options += '<option value="' + esc(action) + '">' + esc(action) + '</option>';
  }
  select.innerHTML = options;
  select.value = selected;
}

function visibleLog() {
  const search = $('#log-search').value.trim().toLowerCase();
  const action = $('#log-action').value;

  return logEntries.filter(function (entry) {
    const text = (entry.user + ' ' + entry.action + ' ' + (entry.details || '')).toLowerCase();
    if (search !== '' && !text.includes(search)) return false;
    if (action !== '' && entry.action !== action) return false;
    return true;
  });
}

function drawLog() {
  const list = visibleLog();
  const rows = [];
  for (const entry of list) {
    rows.push([esc(entry.time), esc(entry.user), esc(entry.action), esc(entry.details) || '—']);
  }
  $('#log-table').innerHTML = makeTable(['Час', 'Користувач', 'Дія', 'Деталі'], rows, 'Записів не знайдено');
  $('#log-summary').textContent = 'Записів: ' + list.length + ' з ' + logEntries.length;
}

$('#log-search').addEventListener('input', drawLog);
$('#log-action').addEventListener('change', drawLog);

$('#log-csv').addEventListener('click', function () {
  const rows = [['Час', 'Користувач', 'Дія', 'Деталі']];
  for (const entry of visibleLog()) {
    rows.push([entry.time, entry.user, entry.action, entry.details || '']);
  }
  if (rows.length === 1) {
    showMessage('Немає даних для збереження', true);
    return;
  }
  downloadCsv('zhurnal-dij.csv', rows);
});

// ---------- Права ролей ----------

function drawRolesTable() {
  const yes = '<span class="green">✓</span>';
  const no = '<span class="muted">—</span>';

  // Кожен рядок: що можна, і чи можуть це співвласник, працівник, адміністратор
  const rows = [
    ['Бачити свої квартири, нарахування й оплати', yes, no, no],
    ['Надсилати заявки', yes, no, no],
    ['Голосувати в опитуваннях', yes, no, no],
    ['Нараховувати внески й реєструвати оплати', no, yes, no],
    ['Бачити боржників і всі квартири', no, yes, no],
    ['Змінювати статус заявок, коментувати', no, yes, no],
    ['Публікувати оголошення та опитування', no, yes, no],
    ['Керувати користувачами та ролями', no, no, yes],
    ['Переглядати журнал дій', no, no, yes],
  ];
  $('#roles-table').innerHTML = makeTable(['Можливість', 'Співвласник', 'Працівник', 'Адміністратор'], rows);
}
