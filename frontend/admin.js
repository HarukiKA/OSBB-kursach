// Адмін-панель: користувачі, ролі, журнал дій.

let user = null;

async function start() {
  user = await requireLogin(['admin']);
  if (!user) return;

  drawMenu(user);
  initTabs();

  try {
    await showUsers();
    await showLog();
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();

// ---------- Користувачі ----------

async function showUsers() {
  const rows = [];

  for (const person of await getUsers()) {
    // Себе змінювати не можна, тому для свого рядка поля вимкнені
    const disabled = person.id === user.id ? ' disabled' : '';

    let roleOptions = '';
    for (const key in ROLE_NAMES) {
      const selected = key === person.role ? ' selected' : '';
      roleOptions += '<option value="' + key + '"' + selected + '>' + ROLE_NAMES[key] + '</option>';
    }

    const checked = person.active ? ' checked' : '';

    rows.push([
      esc(person.name),
      esc(person.email),
      '<select id="role-' + person.id + '"' + disabled + '>' + roleOptions + '</select>',
      '<label><input type="checkbox" id="active-' + person.id + '"' + checked + disabled + '> Активний</label>',
      '<button class="button small"' + disabled + ' onclick="saveUserClick(' + person.id + ', this)">Зберегти</button>',
    ]);
  }
  $('#user-table').innerHTML = makeTable(['ПІБ', 'Email', 'Роль', 'Статус', ''], rows);
}

async function saveUserClick(userId, button) {
  button.disabled = true; // захист від подвійного кліку
  try {
    const role = document.getElementById('role-' + userId).value;
    const active = document.getElementById('active-' + userId).checked;
    await updateUser(userId, role, active);
    showMessage('Зміни збережено');
    await showUsers();
    await showLog(); // зміна одразу з'являється в журналі
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ---------- Журнал дій ----------

async function showLog() {
  const rows = [];
  for (const entry of await getLog()) {
    rows.push([entry.time, esc(entry.user), esc(entry.action), esc(entry.details) || '—']);
  }
  $('#log-table').innerHTML = makeTable(['Час', 'Користувач', 'Дія', 'Деталі'], rows);
}
