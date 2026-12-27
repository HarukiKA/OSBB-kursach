// Сторінка «Документи». Тексти документів — приклад, їх можна замінити на справжні.

const DOCUMENTS = [
  { title: 'Статут ОСББ «Затишок»', category: 'Статутні', date: '2019-03-12',
    text: 'Статут визначає мету об\'єднання, права й обов\'язки співвласників, склад і повноваження органів управління, порядок формування й використання коштів.' },
  { title: 'Протокол загальних зборів від 15.11.2026', category: 'Протоколи', date: '2026-11-15',
    text: 'Порядок денний: звіт правління за рік, затвердження кошторису на наступний рік, ремонт даху. Рішення ухвалено більшістю голосів співвласників.' },
  { title: 'Кошторис на 2027 рік', category: 'Фінанси', date: '2026-11-20',
    text: 'Кошторис містить статті: утримання будинку, прибирання, електроенергія місць загального користування, ремонтний фонд, послуги ліфтів.' },
  { title: 'Річний звіт правління за 2026 рік', category: 'Фінанси', date: '2026-12-01',
    text: 'У звіті подано надходження внесків, витрати за статтями, залишок на рахунку й перелік виконаних робіт.' },
  { title: 'Заява про зміну даних співвласника', category: 'Шаблони заяв', date: '2026-01-10',
    text: 'Подайте заяву правлінню, якщо змінилися ПІБ, телефон чи електронна пошта. До заяви додайте копію документа, що підтверджує зміну.' },
  { title: 'Заява на перерахунок внесків', category: 'Шаблони заяв', date: '2026-01-10',
    text: 'Заява подається, якщо ви вважаєте нарахування помилковим. Вкажіть квартиру, місяць і причину. Правління відповідає протягом 10 робочих днів.' },
  { title: 'Правила користування спільними приміщеннями', category: 'Статутні', date: '2020-06-01',
    text: 'Правила тиші: з 22:00 до 08:00. Не залишайте речі в під\'їздах і на сходах. Велосипеди зберігайте в спеціальній кімнаті.' },
];

let category = '';

async function start() {
  drawMenu(await getCurrentUser());
  drawCategories();
  drawDocuments();
}

function drawCategories() {
  // Рахуємо, скільки документів у кожній категорії
  const items = [{ key: '', label: 'Усі', count: DOCUMENTS.length }];
  for (const doc of DOCUMENTS) {
    let found = null;
    for (const item of items) if (item.key === doc.category) found = item;
    if (found) found.count++;
    else items.push({ key: doc.category, label: doc.category, count: 1 });
  }
  drawChips('doc-chips', items, category, function (key) {
    category = key;
    drawCategories();
    drawDocuments();
  });
}

function drawDocuments() {
  const search = $('#doc-search').value.trim().toLowerCase();
  let html = '';
  let count = 0;
  for (const doc of DOCUMENTS) {
    if (category !== '' && doc.category !== category) continue;
    if (search !== '' && !(doc.title + ' ' + doc.text).toLowerCase().includes(search)) continue;
    count++;
    html += '<details><summary>' + icon('file') + ' ' + esc(doc.title) + ' <span class="tag">' + esc(doc.category) + '</span></summary>' +
      '<p class="muted">Дата: ' + formatDate(doc.date) + '</p><p>' + esc(doc.text) + '</p></details>';
  }
  if (count === 0) html = emptyHtml('file', 'Документів не знайдено', 'Змініть пошук або категорію.');
  $('#doc-list').innerHTML = html;
  $('#doc-summary').textContent = 'Документів: ' + count;
}

$('#doc-search').addEventListener('input', drawDocuments);

start();
