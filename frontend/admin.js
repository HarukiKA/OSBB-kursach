// Адмін-панель: користувачі, ролі, журнал дій.

let user = null;
(async function () {
  user = await requireLogin(['admin']);
  if (user) {
    drawMenu(user);
    initTabs();
    try {
      await Promise.all([showUsers(), showLog()]);
    } catch (error) {
      showMessage(error.message, true);
    }
  }
})();

// ---------- Користувачі ----------

async function showUsers() {
  const users = await getUsers();
  const rows = [];

  for (const person of users) {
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
      '<button class="button small"' + disabled + ' onclick="saveUserClick(' + person.id + ')">Зберегти</button>',
    ]);
  }
  $('#user-table').innerHTML = makeTable(['ПІБ', 'Email', 'Роль', 'Статус', ''], rows);
}

async function saveUserClick(userId) {
  try {
    const role = document.getElementById('role-' + userId).value;
    const active = document.getElementById('active-' + userId).checked;
    await updateUser(userId, role, active);
    showMessage('Зміни збережено');
    await Promise.all([showUsers(), showLog()]);
  } catch (error) {
    showMessage(error.message, true);
  }
}

// ---------- Журнал дій ----------

async function showLog() {
  const logs = await getLog();
  const rows = [];
  for (const entry of logs) {
    rows.push([entry.time, esc(entry.user), esc(entry.action), esc(entry.details) || '—']);
  }
  $('#log-table').innerHTML = makeTable(['Час', 'Користувач', 'Дія', 'Деталі'], rows);
}
