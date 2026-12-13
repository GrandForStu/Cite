/* Общее для всех страниц: настройки, хранилище, помощники */
const MODULE = 'Game_LastName_GameTitle';  // ← переименуйте (префикс ключей localStorage)
const TITLE  = 'Космос';                    // ← название игры

// Уровни. soon: true — уровень ещё в разработке. diffs — сложности уровня:
// rounds — число раундов, time — лимит времени на уровень (сек), speed — скорость анимации,
// mult — множитель баллов и штрафа, desc — описание для окна выбора; остальные поля — параметры самой игры
const CFG = {
  levels: [
    { title: 'Считай про себя', info: 'Останови ракету ровно в нужный момент, считая время в уме',
      intro: 'Ракета летит по орбите, а таймер быстро исчезает: остановите её ровно через заданное время.',
      points: 20, penalty: 10, pass: 0.6,
      // targets — возможные цели (сек), show — сколько секунд виден таймер, tol — допустимая ошибка (сек), speed — скорость орбиты
      diffs: [
        { id: 'easy',   name: 'Лёгкая',  desc: 'цель 5–8 с, таймер виден 4 с, допуск ±0,8 с',   targets: [5, 6, 7, 8],       show: 4, tol: 0.8, rounds: 3, time: 60,  speed: 1,   mult: 1 },
        { id: 'normal', name: 'Средняя', desc: 'цель 8–12 с, таймер виден 3 с, допуск ±0,5 с',  targets: [8, 9, 10, 11, 12], show: 3, tol: 0.5, rounds: 4, time: 90,  speed: 1.3, mult: 1.5 },
        { id: 'hard',   name: 'Сложная', desc: 'цель 10–15 с, таймер виден 2 с, допуск ±0,3 с', targets: [10, 12, 13, 15],   show: 2, tol: 0.3, rounds: 5, time: 130, speed: 1.7, mult: 2 }
      ] },
    { title: 'Маршрут ракеты', info: 'Зажми мышь на ракете и проведи маршрут через маяки и уворачивайся от астероидов',
      intro: 'Зажмите мышь на ракете и проведите линию через маяки по порядку, экономя топливо. Затем ракета полетит по маршруту. Астероиды движутся и разбивают ракету: меняйте скорость (↑ ↓, W S, колесо мыши или ползунок), чтобы разминуться.',
      points: 30, penalty: 15, pass: 0.6,
      // beacons — число маяков, rocks — астероидов, slack — запас топлива (длина линии = идеальный путь × slack), speed — скорость полёта
      diffs: [
        { id: 'easy',   name: 'Лёгкая',  desc: 'маяков 2, астероидов 2, запас топлива ×2',    beacons: 2, rocks: 2, slack: 2,    rounds: 3, time: 70,  speed: 1,   mult: 1 },
        { id: 'normal', name: 'Средняя', desc: 'маяков 3, астероидов 4, запас топлива ×1,7',  beacons: 3, rocks: 4, slack: 1.7,  rounds: 4, time: 100, speed: 1.3, mult: 1.5 },
        { id: 'hard',   name: 'Сложная', desc: 'маяков 4, астероидов 6, запас топлива ×1,45', beacons: 4, rocks: 6, slack: 1.45, rounds: 5, time: 140, speed: 1.7, mult: 2 }
      ] },
    { title: 'Лавируй за курсором', info: 'Веди ракету мышью между планетами и астероидами до финиша — её скорость меняется',
      intro: 'Ракета летит за курсором мыши, а её скорость периодически меняется: то ползёт, то мчится. Лавируйте между планетами и дрейфующими астероидами и долетите до финиша — зелёного кольца справа. Не дайте ракете коснуться курсора! Клавиша с буквой астероида убирает его, но скоро он появится в другом месте.',
      points: 40, penalty: 20, pass: 0.6,
      // planets — планет, rocks — астероидов, vmin/vmax — самая медленная и самая быстрая скорость ракеты (ед./с),
      // roundTime — секунд на раунд, speed — ускоряет дрейф астероидов и смену скорости ракеты
      diffs: [
        { id: 'easy',   name: 'Лёгкая',  desc: 'планет 2, астероидов 2, скорость меняется медленно, 30 с на раунд',   planets: 2, rocks: 2, vmin: 150, vmax: 260, roundTime: 30, rounds: 3, time: 110, speed: 1,   mult: 1 },
        { id: 'normal', name: 'Средняя', desc: 'планет 3, астероидов 4, скорость меняется чаще, 26 с на раунд',       planets: 3, rocks: 4, vmin: 130, vmax: 280, roundTime: 26, rounds: 4, time: 140, speed: 1.3, mult: 1.5 },
        { id: 'hard',   name: 'Сложная', desc: 'планет 4, астероидов 6, резкие перепады скорости, 22 с на раунд',     planets: 4, rocks: 6, vmin: 110, vmax: 300, roundTime: 22, rounds: 5, time: 180, speed: 1.7, mult: 2 }
      ] }
  ]
};

// Модель ракеты (та же, что на заставке). viewBox "63 40 305 510"; контуры class="hit" — для отскоков дождя
const ROCKET_BODY = `    <defs>
      <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#090909"/><stop offset=".5" stop-color="#140a0a"/>
        <stop offset=".72" stop-color="#3a0806"/><stop offset=".82" stop-color="#4a0a06"/>
        <stop offset=".92" stop-color="#7a3a10"/><stop offset="1" stop-color="#b0621c"/>
      </linearGradient>
      <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0807"/><stop offset="1" stop-color="#2c160d"/></linearGradient>
      <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a140c"/><stop offset="1" stop-color="#9a5518"/></linearGradient>
    </defs>
    <!-- опоры и «юбка» за корпусом (class="hit" — участвуют в отскоках дождя) -->
    <path class="hit" d="M63 470 H93 L66 550 H63 Z" fill="url(#lg)"/>
    <path class="hit" d="M369 470 H339 L366 550 H369 Z" fill="url(#lg)"/>
    <path class="hit" d="M128 415 H304 L369 470 H63 Z" fill="url(#sk)"/>
    <!-- сопло -->
    <rect x="180" y="500" width="71" height="40" fill="#a85a1a"/>
    <!-- корпус: острый нос, круглое дно -->
    <path class="hit" d="M216 40 C271 110 310 200 310 295 C310 440 286 530 216 530 C146 530 122 440 122 295 C122 200 161 110 216 40 Z" fill="url(#rg)"/>
    <!-- иллюминатор -->
    <circle cx="216" cy="228" r="47" fill="#000"/>
    <circle cx="216" cy="228" r="36" fill="#a5b5c8"/>
    <!-- лампа сопла -->
    <path class="lamp" d="M201 537 H231 V541 Q231 550 216 550 Q201 550 201 541 Z"/>
  `;
function makeRocketSvg(w, h, id) {
  return `<svg ${id ? 'id="' + id + '"' : ''} width="${w}" height="${h}" viewBox="63 40 305 510" aria-hidden="true">${ROCKET_BODY}</svg>`;
}

// Хранилище на localStorage (данные в JSON). Ключи: player, last, results
const Store = {
  // Запасная копия в window.name: переживает переходы между страницами в одной вкладке, даже если браузер
  // не делится localStorage между файлами (так бывает при открытии файлов двойным кликом в Firefox/Safari)
  _mirror() { try { const o = JSON.parse(window.name); return o && o.m === MODULE ? o : { m: MODULE, d: {} }; } catch (e) { return { m: MODULE, d: {} }; } },
  _save(o)  { try { window.name = JSON.stringify(o); } catch (e) {} },
  get(k, d) {
    try { const v = localStorage.getItem(MODULE + ':' + k); if (v !== null) return JSON.parse(v); } catch (e) {}
    const m = this._mirror().d;
    return k in m ? m[k] : d;
  },
  set(k, v) {
    try { localStorage.setItem(MODULE + ':' + k, JSON.stringify(v)); } catch (e) {}
    const o = this._mirror(); o.d[k] = v; this._save(o);
  },
  del(k) {
    try { localStorage.removeItem(MODULE + ':' + k); } catch (e) {}
    const o = this._mirror(); delete o.d[k]; this._save(o);
  },
  // Прогресс игрока: passed — сколько уровней подряд пройдено, best — лучший счёт по уровням
  prog(name)         { const p = this.get('progress', {})[name]; return p || { passed: 0, best: {} }; },
  setProg(name, p)   { const all = this.get('progress', {}); all[name] = p; this.set('progress', all); },
  results() { return this.get('results', []); },
  addResult(r) { const all = this.results(); all.push(r); this.set('results', all); }
};

// Перемешивание (Фишер—Йетса) и случайный элемент
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const rnd = arr => arr[Math.floor(Math.random() * arr.length)];

// Верхняя полоса со ссылками на остальной сайт (модуль лежит в подпапке, поэтому ../)
// Ссылки меняйте только здесь — полоса строится на всех страницах игры из этого списка
const SITE = [
  ['Главная', '../index.html'], ['Анимация', '../anim.html'], ['Тест', '../quiz.html'],
  ['Слова', '../word.html'], ['Про меня', '../about.html'], ['Игра', 'index.html']
];
function renderSiteBar() {
  const bar = document.getElementById('sitebar');
  if (!bar) return;
  bar.className = 'sitebar';
  bar.innerHTML = '<a class="brand" href="../index.html">Мой Сайт</a><nav><ul></ul></nav>';
  const ul = bar.querySelector('ul');
  SITE.forEach(([title, href]) => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.textContent = title; a.href = href;
    if (title === 'Игра') a.className = 'cur';   // мы внутри вкладки «Игра»
    li.append(a); ul.append(li);
  });
}

// Понятное сообщение вместо «тихого» возврата в меню
const NO_PLAYER = 'Имя игрока не найдено: браузер не передал его между страницами. Так бывает, если открывать файлы двойным кликом ' +
  'в Firefox или Safari, либо при отключённом хранилище. Откройте игру через локальный сервер (например, расширение «Live Server» ' +
  'в VS Code) или в Chrome/Edge и начните со заставки.';
function showProblem(text, href, label) {
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = '<div class="card"><h2>Не удалось открыть страницу</h2><p class="problem"></p><div class="row"><a class="btn"></a></div></div>';
  o.querySelector('.problem').textContent = text;
  const a = o.querySelector('a'); a.href = href; a.textContent = label;
  document.body.append(o);
}

/* ---- Передача данных между страницами при открытии двойным кликом (file://) ----
   Firefox и Safari не делятся хранилищем между файлами, поэтому данные едут в адресе после # */
const IS_FILE = location.protocol === 'file:';
const KEYS = ['player', 'last', 'results', 'progress'];

// Приём: раскладываем данные из адреса в хранилище новой страницы
if (IS_FILE && location.hash.startsWith('#s=')) {
  try {
    const data = JSON.parse(decodeURIComponent(location.hash.slice(3)));
    KEYS.forEach(k => k in data ? Store.set(k, data[k]) : Store.del(k));
    history.replaceState(null, '', location.pathname + location.search);
  } catch (e) { console.warn('Не удалось принять данные страницы', e); }
}

// Переход на другую страницу игры (используйте вместо location.href = ...)
function go(url) {
  if (IS_FILE) {
    const data = {};
    KEYS.forEach(k => { const v = Store.get(k, null); if (v !== null) data[k] = v; });
    url += '#s=' + encodeURIComponent(JSON.stringify(data));
  }
  location.href = url;
}

// Обычные ссылки между страницами игры тоже передают данные
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]');
  if (!IS_FILE || !a || e.defaultPrevented) return;
  const href = a.getAttribute('href');
  if (!/^(index|levels|game|rating)\.html(\?.*)?$/.test(href)) return;
  e.preventDefault();
  go(href);
});
