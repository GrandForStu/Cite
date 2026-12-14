renderSiteBar();
engineShutdown();
const player = Store.get('player', null);
const last   = Store.get('last', null);
const STATUS = { win: 'Победа!', lose: 'Игра окончена', stop: 'Игра завершена' };
const REASON = { time: 'вышло время', quit: 'уровень завершён досрочно', done: 'мало верных ответов' };

if (last) {
  document.getElementById('final').hidden = false;
  document.getElementById('fTitle').textContent = STATUS[last.status];
  document.getElementById('fText').textContent =
    `${last.name}: ${last.score} баллов, сложность: ${last.diffName || '—'}, пройдено уровней: ${last.levelsPassed}` +
    (last.status === 'lose' ? ` (причина: ${REASON[last.reason] || '—'})` : '');
}

function fill(table, head, rows, markTs) {
  table.innerHTML = '';
  const hr = table.insertRow();
  head.forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.append(th); });
  if (!rows.length) { const r = table.insertRow(), c = r.insertCell(); c.colSpan = head.length; c.textContent = 'Пока пусто'; return; }
  rows.forEach(({ cells, ts }) => {
    const r = table.insertRow();
    if (markTs && ts === markTs) r.className = 'me';
    cells.forEach(t => { r.insertCell().textContent = t; });
  });
}

const all = Store.results().slice().sort((a, b) => b.score - a.score || b.ts - a.ts);
fill(document.getElementById('top'), ['#', 'Игрок', 'Баллы', 'Сложность', 'Пройдено', 'Дата'],
  all.slice(0, 10).map((r, i) => ({ ts: r.ts, cells: [i + 1, r.name, r.score, r.diffName || '—', r.levelsPassed, r.date] })),
  last && last.ts);

if (player) {
  fill(document.getElementById('hist'), ['Дата', 'Баллы', 'Сложность', 'Пройдено', 'Итог'],
    all.filter(r => r.name === player).map(r => ({ ts: r.ts, cells: [r.date, r.score, r.diffName || '—', r.levelsPassed, STATUS[r.status]] })),
    last && last.ts);
  document.getElementById('histTitle').textContent = 'Ваши игры: ' + player;
} else {
  document.getElementById('histTitle').hidden = true;
  document.getElementById('hist').hidden = true;
}

document.getElementById('again').onclick   = () => { go(player ? 'levels.html' : 'index.html'); };
document.getElementById('newName').onclick = () => { Store.del('player'); Store.del('last'); go('index.html'); };
document.getElementById('clear').onclick   = () => { if (confirm('Удалить весь рейтинг?')) { Store.del('results'); Store.del('last'); location.reload(); } };
