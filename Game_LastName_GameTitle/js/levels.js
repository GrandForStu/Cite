renderSiteBar();
const player = Store.get('player', null);
if (!player) showProblem(NO_PLAYER, 'index.html', 'На заставку');
document.getElementById('who').textContent = player;

const prog = Store.prog(player);
const grid = document.getElementById('levels');

CFG.levels.forEach((L, i) => {
  const state = L.soon ? 'soon' : prog.passed >= i + 1 ? 'passed' : (i <= prog.passed ? 'open' : 'locked');
  const card = document.createElement(state === 'locked' || state === 'soon' ? 'div' : 'a');
  card.className = 'lvl ' + state;
  const note = { locked: '🔒 Сначала пройдите предыдущий уровень',
                 open: 'Доступен · сложность выбирается перед стартом',
                 soon: 'Скоро',
                 passed: 'Пройден · лучший счёт: ' + (prog.best[i + 1] || 0) }[state];
  card.innerHTML = `<div class="lvl-num">${i + 1}</div><h3>${L.title}</h3>
    <p>${L.info}</p>
    <p><b>${note}</b></p>`;
  if (state === 'open' || state === 'passed') card.href = 'game.html?level=' + (i + 1);
  grid.append(card);
});

grid.addEventListener('click', e => {
  const a = e.target.closest('a.lvl');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  if (document.body.classList.contains('launch')) return;
  document.body.classList.add('launch');
  setTimeout(() => go(a.getAttribute('href')), 1450);
});
addEventListener('pageshow', () => document.body.classList.remove('launch'));

const held = new Set();
document.addEventListener('keydown', e => {
  held.add(e.code);
  if (player && ['KeyU', 'KeyI', 'KeyO'].every(c => held.has(c))) {
    const p = Store.prog(player);
    p.passed = CFG.levels.length;
    Store.setProg(player, p);
    location.reload();
  }
});
document.addEventListener('keyup', e => held.delete(e.code));
addEventListener('blur', () => held.clear());
