// Сторінка «Новини»: усі оголошення з пошуком. Входити в систему не потрібно.

let allNews = [];

async function start() {
  drawMenu(await getCurrentUser());
  $('#news-list').innerHTML = skeletonHtml(3);
  try {
    allNews = await getAnnouncements();
  } catch (error) {
    $('#news-list').innerHTML = '';
    showMessage(error.message, true);
    return;
  }
  drawNews();
}

function drawNews() {
  const search = $('#news-search').value.trim().toLowerCase();

  const found = [];
  for (const item of allNews) {
    const text = (item.title + ' ' + item.text).toLowerCase();
    if (search === '' || text.includes(search)) found.push(item);
  }

  let html = '';
  for (const item of found) {
    html += '<article class="card">';
    html += '<strong>' + esc(item.title) + '</strong> ';
    if (isRecent(item.date, 7)) html += '<span class="tag">Нове</span>';
    html += '<div class="muted">' + formatDate(item.date) + '</div>';
    html += '<p>' + esc(item.text) + '</p>';
    html += '</article>';
  }
  if (found.length === 0) html = emptyHtml('bell', 'Оголошень не знайдено', 'Спробуйте інше слово.');

  $('#news-list').innerHTML = html;
  $('#news-summary').textContent = 'Показано: ' + found.length + ' з ' + allNews.length;
}

$('#news-search').addEventListener('input', drawNews);

start();
