// Адмін-панель користувачів (ADMIN): створення, ролі, активність, прив’язка до квартири (/api/users).

let user = null;
let apartments = [];

async function start() {
  user = await requireLogin(['ADMIN']);
  if (!user) return;

  drawMenu(user);
  initTabs();

  try {
    apartments = await getApartments();
    fillNewUserApartmentOptions();
    await showUsers();
  } catch (error) {
    showMessage(error.message, true);
  }
}

start();

function buildApartmentSelectOptions(selectedId) {
  let html = '<option value="">— Без квартири —</option>';
  for (const apt of apartments) {
    const selected = selectedId === apt.id ? ' selected' : '';
    html +=
      '<option value="' +
      apt.id +
      '"' +
      selected +
      '>Кв. №' +
      esc(apt.number) +
      ' (' +
      apt.area +
      ' м²)</option>';
  }
  return html;
}

function fillNewUserApartmentOptions() {
  $('#new-user-apartment').innerHTML = buildApartmentSelectOptions(null);
}

async function showUsers() {
  const rows = [];

  for (const person of await getUsers()) {
    const isSelf = person.id === user.id;
    const disabled = isSelf ? ' disabled' : '';

    let roleOptions = '';
    for (const key in ROLE_NAMES) {
      const selected = key === person.role ? ' selected' : '';
      roleOptions += '<option value="' + key + '"' + selected + '>' + ROLE_NAMES[key] + '</option>';
    }

    const checked = person.active ? ' checked' : '';
    const actionsHtml =
      '<button class="button small" onclick="saveUserClick(' +
      person.id +
      ', this)">Зберегти</button>' +
      (isSelf
        ? ''
        : ' <button class="button small gray" onclick="deleteUserClick(' +
          person.id +
          ', this)">Видалити</button>');

    rows.push([
      '<strong>' +
        esc(person.name) +
        '</strong>' +
        (person.phone ? '<div class="muted">' + esc(person.phone) + '</div>' : ''),
      esc(person.email),
      '<select id="apt-' +
        person.id +
        '">' +
        buildApartmentSelectOptions(person.apartmentId) +
        '</select>',
      '<select id="role-' + person.id + '"' + disabled + '>' + roleOptions + '</select>',
      '<label><input type="checkbox" id="active-' +
        person.id +
        '"' +
        checked +
        disabled +
        '> Активний</label>',
      actionsHtml,
    ]);
  }
  $('#user-table').innerHTML = makeTable(
    ['ПІБ / Телефон', 'Email', 'Квартира', 'Роль', 'Статус', 'Дії'],
    rows,
  );
}

async function saveUserClick(userId, button) {
  button.disabled = true;
  try {
    const isSelf = userId === user.id;
    const aptValue = document.getElementById('apt-' + userId).value;
    const payload = {
      apartmentId: aptValue ? Number(aptValue) : null,
    };
    if (!isSelf) {
      payload.role = document.getElementById('role-' + userId).value;
      payload.active = document.getElementById('active-' + userId).checked;
    }
    await updateUser(userId, payload);
    showMessage('Зміни збережено');
    await showUsers();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

async function deleteUserClick(userId, button) {
  if (!confirm('Видалити цього користувача?')) return;
  button.disabled = true;
  try {
    await deleteUser(userId);
    showMessage('Користувача видалено');
    await showUsers();
  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

onFormSubmit('user-create-form', async function (values, form) {
  await createUser({
    name: values.name,
    email: values.email,
    password: values.password,
    phone: values.phone || null,
    role: values.role,
    apartmentId: values.apartmentId ? Number(values.apartmentId) : null,
  });
  showMessage('Користувача успішно створено');
  form.reset();
  await showUsers();
});
