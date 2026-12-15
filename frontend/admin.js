// Адмін-панель користувачів (ADMIN): управління ролями, активністю та прив’язкою до квартири (/api/users).

let user = null;
let apartmentsList = [];

(async function () {
  user = await requireLogin(['ADMIN']);
  if (user) {
    drawMenu(user);
    initTabs();
    try {
      apartmentsList = await getApartments();
      await showUsers();
    } catch (error) {
      showMessage(error.message, true);
    }
  }
})();

async function showUsers() {
  const users = await getUsers();
  const rows = [];

  for (const person of users) {
    const isSelf = person.id === user.id;
    const disabled = isSelf ? ' disabled' : '';

    let roleOptions = '';
    for (const key in ROLE_NAMES) {
      const selected = key === person.role ? ' selected' : '';
      roleOptions += '<option value="' + key + '"' + selected + '>' + ROLE_NAMES[key] + '</option>';
    }

    let aptOptions = '<option value="">— Без квартири —</option>';
    for (const apt of apartmentsList) {
      const selected = person.apartmentId === apt.id ? ' selected' : '';
      aptOptions +=
        '<option value="' + apt.id + '"' + selected + '>Кв. №' + esc(apt.number) + ' (' + apt.area + ' м²)</option>';
    }

    const checked = person.active ? ' checked' : '';

    rows.push([
      esc(person.name) + (person.phone ? '<div class="muted">' + esc(person.phone) + '</div>' : ''),
      esc(person.email),
      '<select id="apt-' + person.id + '">' + aptOptions + '</select>',
      '<select id="role-' + person.id + '"' + disabled + '>' + roleOptions + '</select>',
      '<label><input type="checkbox" id="active-' + person.id + '"' + checked + disabled + '> Активний</label>',
      '<button class="button small" onclick="saveUserClick(' + person.id + ')">Зберегти</button>',
    ]);
  }
  $('#user-table').innerHTML = makeTable(
    ['ПІБ / Телефон', 'Email', 'Квартира', 'Роль', 'Статус', ''],
    rows,
  );
}

async function saveUserClick(userId) {
  try {
    const isSelf = userId === user.id;
    const aptRaw = document.getElementById('apt-' + userId).value;
    const payload = {
      apartmentId: aptRaw ? Number(aptRaw) : null,
    };
    if (!isSelf) {
      payload.role = document.getElementById('role-' + userId).value;
      payload.active = document.getElementById('active-' + userId).checked;
    }
    await updateUserRecord(userId, payload);
    showMessage('Дані користувача оновлено');
    await showUsers();
  } catch (error) {
    showMessage(error.message, true);
  }
}
