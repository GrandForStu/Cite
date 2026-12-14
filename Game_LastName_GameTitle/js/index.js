renderSiteBar();
document.getElementById('title').textContent = TITLE;
const input = document.getElementById('name');
input.value = Store.get('player', '') || '';

let launching = false;
document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  if (launching) return;
  const name = input.value.trim();
  if (name.length < 2) { document.getElementById('err').textContent = 'Введите имя (минимум 2 символа)'; return; }
  launching = true;
  Store.set('player', name);
  Store.del('last');
  document.getElementById('play').disabled = true;
  document.getElementById('err').textContent = '';
  document.body.classList.add('ignite');
  setTimeout(() => document.body.classList.add('fly'), 1100);
  setTimeout(() => { go('levels.html'); }, 4000);
});
