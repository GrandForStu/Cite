const player = Store.get('player', null);
const READY = CFG.levels.filter(l => !l.soon).length;          // сколько уровней уже готово
// Номер стартового уровня берём из адреса: game.html?level=1
const startIdx = (parseInt(new URLSearchParams(location.search).get('level'), 10) || 1) - 1;
const valid = !!player && startIdx >= 0 && startIdx < READY && startIdx <= Store.prog(player).passed;
if (!valid) {                                                    // закрытый или недоделанный уровень не открыть — и объясняем почему
  if (!player) showProblem(NO_PLAYER, 'index.html', 'На заставку');
  else if (startIdx < 0 || startIdx >= READY) showProblem('Этот уровень ещё в разработке.', 'levels.html', 'К выбору уровня');
  else showProblem('Уровень закрыт: сначала пройдите предыдущий.', 'levels.html', 'К выбору уровня');
}

const $   = id => document.getElementById(id);
const box = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };

/* ================= ЗОНА ИГРЫ ================= */

// Коллекция планет: цвета для градиента и радиус
const PLANETS = [
  { n: 'Меркурий', c1: '#c9bfb4', c2: '#6b625a', r: 22 },
  { n: 'Венера',   c1: '#f3d08a', c2: '#a8742c', r: 30 },
  { n: 'Земля',    c1: '#6fb4ff', c2: '#1b4f9c', r: 32 },
  { n: 'Марс',     c1: '#ef8a5c', c2: '#8c2f14', r: 27 },
  { n: 'Юпитер',   c1: '#e8c49a', c2: '#9a5f33', r: 46 },
  { n: 'Нептун',   c1: '#7aa8ff', c2: '#243a9c', r: 38 }
];
let lastTarget = null;
const starsSvg = (n, W = 800, H = 420) => Array.from({ length: n }, () =>
  `<circle cx="${Math.round(Math.random() * W)}" cy="${Math.round(Math.random() * H)}" r="${(0.5 + Math.random() * 1.2).toFixed(1)}" fill="#fff" opacity="${(0.3 + Math.random() * 0.6).toFixed(2)}"/>`).join('');

/* Уровень = { mount(arena, L, api) -> текст вопроса }
   L — настройки уровня (с учётом сложности), api.answer(ok, точность 0..1, пауза мс) — сообщить результат раунда,
   api.hideClock(true) — спрятать общий таймер, api.cleanup(fn) — что сделать при завершении раунда */
const LEVELS = [
  { // Уровень 1: ракета летит по орбите, таймер (с миллисекундами) виден первые секунды — дальше считаем в уме.
    // Поле на весь экран: целевое время крупно сверху по центру, таймер — в углу.
    // События: click по кнопке «СТОП» и keydown (пробел)
    mount(arena, L, api) {
      // Случайная цель из набора сложности, подряд не повторяется
      let target; do { target = rnd(L.targets); } while (target === lastTarget && L.targets.length > 1);
      lastTarget = target;
      const text = `Останови ракету ровно через ${target} с. Таймер виден только первые ${L.show} с — дальше считай про себя`;
      $('question').textContent = text;   // сразу, чтобы высота панели не менялась после расчёта размера поля

      // Поле во всё окно: высота — остаток экрана под панелью
      arena.classList.add('space', 'big');
      arena.style.height = Math.max(480, innerHeight - arena.getBoundingClientRect().top - 20) + 'px';
      const W = arena.clientWidth, H = arena.clientHeight;
      const sc = Math.min(2.2, Math.max(0.8, Math.min(W / 800, H / 420)));   // масштаб размеров под размер поля
      const rs = 0.15 * (0.7 + 0.3 * sc);                                    // размер ракеты

      // Случайные планета, форма и направление орбиты, период обращения
      const p = rnd(PLANETS), pr = p.r * sc;
      const cx = W * (0.4 + Math.random() * 0.2), cy = H * (0.54 + Math.random() * 0.06);
      const rx = W * (0.15 + Math.random() * 0.08), ry = H * (0.13 + Math.random() * 0.05);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const period = (4.5 + Math.random() * 3.5) / L.speed;
      let th = Math.random() * Math.PI * 2;

      arena.innerHTML = `
        <svg class="space-svg" viewBox="0 0 ${W} ${H}">
          <defs><radialGradient id="pg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${p.c1}"/><stop offset="1" stop-color="${p.c2}"/></radialGradient>
                <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3b0a" stop-opacity="0"/></linearGradient></defs>
          ${starsSvg(Math.round(W * H / 5000), W, H)}
          <ellipse class="orbit" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>
          <g id="planet"><circle cx="${cx}" cy="${cy}" r="${pr}" fill="url(#pg)"/>
            <text class="plabel" x="${cx}" y="${cy + pr + 22 * sc}" style="font-size:${Math.round(15 * sc)}px">${p.n}</text></g>
          <g id="ship"><path class="gflame" d="M196 540 H236 C236 620 226 700 216 780 C206 700 196 620 196 540 Z" fill="url(#gf)"/>${ROCKET_BODY}</g>
        </svg>
        <div class="corner"><div class="clabel">ТАЙМЕР</div><div class="clock dim" id="clock">0.000</div></div>
        <div class="target"><div class="tlabel">ЦЕЛЕВОЕ ВРЕМЯ</div><div class="tvalue">${target}.000<span class="tunit">с</span></div>
          <div class="hint" id="hint">Приготовьтесь…</div></div>
        <div class="verdict" id="verdict"></div>
        <button class="btn stopbtn" id="stop" type="button" disabled>СТОП (пробел)</button>`;
      const svg = arena.querySelector('svg'), ship = $('ship'), planet = $('planet');
      const clock = $('clock'), hint = $('hint'), verdict = $('verdict'), stopBtn = $('stop');
      api.hideClock(true);   // общий таймер уровня не должен помогать считать

      // Ракета летит по эллипсу и «смотрит» по направлению движения; на дальней стороне орбиты заходит за планету
      let behind = null;
      function place() {
        const x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th);
        const vx = -dir * rx * Math.sin(th), vy = dir * ry * Math.cos(th);
        const phi = Math.atan2(vx, -vy) * 180 / Math.PI;
        ship.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${phi.toFixed(1)}) scale(${rs.toFixed(3)}) translate(-216 -295)`);
        const back = Math.sin(th) < 0;
        if (back !== behind) { behind = back; back ? svg.insertBefore(ship, planet) : svg.appendChild(ship); }
      }
      place();

      let t0 = null, stopped = false, hiddenNow = false, last = performance.now(), raf = 0;
      function frame(now) {
        th += dir * ((now - last) / 1000) * 2 * Math.PI / period; last = now;
        place();
        if (t0 !== null && !stopped) {
          const t = Math.max(0, (now - t0) / 1000);
          if (t < L.show) clock.textContent = t.toFixed(3);                 // секунды.миллисекунды
          else if (!hiddenNow) { hiddenNow = true; clock.textContent = '?.???'; clock.classList.add('dim'); }
          if (t > target + 4) end(t, true);                                  // слишком долго ждали
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      const startTimer = setTimeout(() => {            // короткая пауза и старт отсчёта
        t0 = performance.now();
        clock.classList.remove('dim'); stopBtn.disabled = false;
        hint.textContent = `Таймер виден только первые ${L.show} с — дальше считайте про себя`;
      }, 1200);

      function end(t, late) {
        if (stopped) return;
        stopped = true; stopBtn.disabled = true;
        const err = t - target, abs = Math.abs(err), good = !late && abs <= L.tol;
        clock.textContent = t.toFixed(3);
        clock.classList.remove('dim'); clock.classList.add(good ? 'ok' : 'bad');
        const word = late ? 'Время вышло — ракета не дождалась'
          : abs <= L.tol * 0.35 ? 'В точку!' : good ? 'Засчитано' : err < 0 ? 'Слишком рано' : 'Слишком поздно';
        verdict.textContent = `${word} · цель ${target} с · отклонение ${err > 0 ? '+' : ''}${err.toFixed(3)} с`;
        api.answer(good, good ? 1 - abs / L.tol : 0, 2300);
      }
      const stop = () => { if (t0 !== null && !stopped) end((performance.now() - t0) / 1000, false); };
      const onKey = e => { if (e.code === 'Space') { e.preventDefault(); stop(); } };
      stopBtn.addEventListener('click', stop);
      document.addEventListener('keydown', onKey);
      api.cleanup(() => { clearTimeout(startTimer); cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); });

      return text;
    }
  },
  { // Уровень 2: зажмите мышь на ракете и проведите маршрут через маяки по порядку.
    // События: pointerdown / pointermove / pointerup (мышь и касание), анимация полёта по нарисованной линии
    mount(arena, L, api) {
      const W = 800, H = 420, R_SHIP = 11, R_BEACON = 20, R_HIT = R_BEACON + 8;
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

      // Случайная расстановка: ракета слева, маяки в «полосах» экрана, номера перемешаны, астероиды вне маяков
      const ship0 = { x: 50, y: 90 + Math.random() * 260 };
      const slab = (W - 220) / L.beacons;
      let beacons = [];
      for (let tries = 0; tries < 200; tries++) {
        beacons = [];
        for (let i = 0; i < L.beacons; i++)
          beacons.push({ x: 160 + i * slab + slab * (0.2 + Math.random() * 0.6), y: 85 + Math.random() * 285 });
        if (beacons.every((b, i) => dist(b, ship0) > 120 && beacons.every((c, j) => i === j || dist(b, c) > 110))) break;
      }
      const seq = shuffle(beacons);                          // seq[k] — маяк № k+1
      const looks = shuffle(PLANETS).slice(0, seq.length);   // у каждого маяка свой вид планеты
      const rocks = [];
      for (let tries = 0; rocks.length < L.rocks && tries < 300; tries++) {
        const r = 14 + Math.random() * 12, c = { x: 100 + Math.random() * 640, y: 70 + Math.random() * 330, r };
        if (dist(c, ship0) < 80 + r) continue;
        if (beacons.some(b => dist(c, b) < R_HIT + r + 22)) continue;
        if (rocks.some(o => dist(c, o) < o.r + r + 20)) continue;
        rocks.push(c);
      }
      let ideal = dist(ship0, seq[0]);
      for (let k = 1; k < seq.length; k++) ideal += dist(seq[k - 1], seq[k]);
      const budget = ideal * L.slack;                        // запас топлива = допустимая длина линии

      const rockSvg = c => {
        let pts = '';
        for (let k = 0; k < 9; k++) {
          const a = k * 2 * Math.PI / 9, rr = c.r * (0.78 + Math.random() * 0.4);
          pts += `${(c.x + rr * Math.cos(a)).toFixed(1)},${(c.y + rr * Math.sin(a)).toFixed(1)} `;
        }
        return `<polygon class="rock" points="${pts}"/>`;
      };
      const beaconSvg = (b, k) => `<g class="beacon">
          <circle class="ring" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="${R_HIT}"/>
          <circle class="planet" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="${R_BEACON}" fill="url(#pg${k})"/>
          <text class="num" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}">${k + 1}</text>
          <text class="chk" x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}">✓</text></g>`;

      arena.classList.add('space');
      arena.innerHTML = `
        <svg class="space-svg draw" viewBox="0 0 ${W} ${H}">
          <defs>
            ${looks.map((p, k) => `<radialGradient id="pg${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${p.c1}"/><stop offset="1" stop-color="${p.c2}"/></radialGradient>`).join('')}
            <radialGradient id="rk" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8f9c"/><stop offset="1" stop-color="#4a4e5a"/></radialGradient>
            <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3b0a" stop-opacity="0"/></linearGradient>
          </defs>
          ${starsSvg(70)}
          ${rocks.map(rockSvg).join('')}
          ${seq.map(beaconSvg).join('')}
          <polyline class="trail" id="trail" points=""/>
          <g id="ship" class="ship"><path class="gflame" d="M196 540 H236 C236 620 226 700 216 780 C206 700 196 620 196 540 Z" fill="url(#gf)"/>${ROCKET_BODY}</g>
        </svg>
        <div class="fuel"><span>Топливо</span><div class="fuel-bar"><i id="fuelFill"></i></div></div>
        <div class="hint" id="hint" style="top:84px">Зажмите мышь на ракете и ведите линию через маяки по порядку: 1 → ${seq.length}. Отпустите кнопку — ракета полетит</div>
        <div class="verdict" id="verdict"></div>`;
      const svg = arena.querySelector('svg'), ship = $('ship'), trail = $('trail');
      const fuelFill = $('fuelFill'), hint = $('hint'), verdict = $('verdict');
      const beaconEls = [...arena.querySelectorAll('.beacon')];

      let path = [], len = 0, next = 0, state = 'idle', heading = 90, raf = 0;   // idle → drawing → flying → done
      const setShip = (x, y, deg) => ship.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(0.15) translate(-216 -295)`);
      const mark = () => beaconEls.forEach((el, k) => { el.classList.toggle('done', k < next); el.classList.toggle('next', k === next); });
      const setFuel = () => {
        const pct = Math.max(0, 100 * (1 - len / budget));
        fuelFill.style.width = pct + '%';
        fuelFill.style.background = pct > 50 ? '#3ddc84' : pct > 25 ? '#ffd84a' : '#e5483b';
      };
      const pt = e => {                                       // координаты мыши -> координаты сцены
        const r = svg.getBoundingClientRect();
        return { x: Math.min(W, Math.max(0, (e.clientX - r.left) * W / r.width)), y: Math.min(H, Math.max(0, (e.clientY - r.top) * H / r.height)) };
      };
      setShip(ship0.x, ship0.y, heading); mark(); setFuel();
      api.cleanup(() => cancelAnimationFrame(raf));

      function finish(good, acc, text) { state = 'done'; verdict.textContent = text; api.answer(good, acc, 2300); }

      function crash(q) {
        state = 'done'; ship.style.opacity = 0;
        svg.insertAdjacentHTML('beforeend', `<circle class="boom" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="14"/>`);
        finish(false, 0, 'Столкновение с астероидом!');
      }

      // Каждая точка линии проверяется: маяки засчитываются строго по порядку, астероид = авария, топливо ограничено
      function step(q) {
        len += dist(path[path.length - 1], q); path.push(q);
        trail.setAttribute('points', path.map(a => a.x.toFixed(0) + ',' + a.y.toFixed(0)).join(' '));
        if (next < seq.length && dist(q, seq[next]) <= R_HIT) { next++; mark(); }
        setFuel();
        if (rocks.some(o => dist(q, o) < o.r + R_SHIP)) { crash(q); return; }
        if (len >= budget) release('fuel');
      }
      function extend(p) {                                    // дополняем линию шагами по 6 единиц, чтобы быстрая мышь ничего не «перепрыгнула»
        let last = path[path.length - 1], d = dist(last, p);
        while (d > 6 && state === 'drawing') {
          const k = 6 / d;
          last = { x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k };
          step(last); d = dist(last, p);
        }
      }

      function release(why) {
        if (state !== 'drawing') return;
        if (len < 30 && !why) {                               // случайный клик — рисуем заново
          state = 'idle'; path = []; len = 0; next = 0; trail.setAttribute('points', ''); mark(); setFuel(); hint.classList.remove('off');
          return;
        }
        state = 'flying'; fly(why);
      }

      // Полёт по нарисованной линии с постоянной скоростью; ракета плавно поворачивается по ходу движения
      function fly(why) {
        const cum = [0];
        for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + dist(path[i - 1], path[i]));
        const total = cum[cum.length - 1], v = 260 * L.speed;
        let t0 = null, i = 1;
        const tick = now => {
          if (t0 === null) t0 = now;
          const s = Math.min(total, (now - t0) / 1000 * v);
          while (i < cum.length - 1 && cum[i] < s) i++;
          const a = path[i - 1], b = path[i], k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
          const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
          const j = Math.min(path.length - 1, i + 4), dx = path[j].x - x, dy = path[j].y - y;
          if (dx || dy) heading += (((Math.atan2(dx, -dy) * 180 / Math.PI - heading + 540) % 360) - 180) * 0.2;
          setShip(x, y, heading);
          if (s >= total) return arrive(why);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }

      function arrive(why) {
        if (next >= seq.length) {                             // точность = экономия топлива
          const acc = Math.min(1, Math.max(0, (budget - len) / (budget - ideal)));
          finish(true, acc, `Маршрут пройден! Топлива осталось ${Math.max(0, Math.round(100 * (1 - len / budget)))}%`);
        } else {
          finish(false, 0, why === 'fuel' ? `Топливо кончилось — не хватило до маяка №${next + 1}` : `Пропущен маяк №${next + 1}`);
        }
      }

      svg.addEventListener('pointerdown', e => {
        if (state !== 'idle' || dist(pt(e), ship0) > 40) return;   // начинать нужно с ракеты
        e.preventDefault(); svg.setPointerCapture(e.pointerId);
        state = 'drawing'; path = [{ ...ship0 }]; hint.classList.add('off');
      });
      svg.addEventListener('pointermove', e => { if (state === 'drawing') extend(pt(e)); });
      svg.addEventListener('pointerup', () => release());
      svg.addEventListener('pointercancel', () => release());

      return `Проведи ракету через маяки по порядку (1 → ${seq.length}), не задевай астероиды и не потрать всё топливо`;
    }
  },
  { // Уровень 3: ракета летит за курсором мыши, а её скорость периодически меняется.
    // Нужно лавировать между планетами и дрейфующими астероидами и долететь до финиша.
    // События: pointermove / pointerdown (мышь и касание), анимация движения
    mount(arena, L, api) {
      const W = 800, H = 420, R_SHIP = 11, R_FIN = 26;
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const start = { x: 50, y: 100 + Math.random() * 220 };
      const fin   = { x: 735, y: 90 + Math.random() * 240 };

      // Планеты (неподвижные): случайные места с зазорами, чтобы между ними можно было пролететь
      const planets = [];
      for (const p of shuffle(PLANETS).slice(0, L.planets)) {
        for (let tries = 0; tries < 200; tries++) {
          const r = p.r * 1.1, c = { x: 170 + Math.random() * 450, y: 60 + Math.random() * 300, r, look: p };
          if (dist(c, start) < r + 90 || dist(c, fin) < r + 90) continue;
          if (planets.some(o => dist(c, o) < o.r + r + 70)) continue;
          planets.push(c); break;
        }
      }
      // Астероиды: дрейфуют в случайных направлениях, отскакивают от краёв и планет
      const asts = [];
      for (let tries = 0; asts.length < L.rocks && tries < 400; tries++) {
        const r = 12 + Math.random() * 8, a = { x: 80 + Math.random() * 640, y: 40 + Math.random() * 340, r };
        if (dist(a, start) < 110 || dist(a, fin) < 110) continue;
        if (planets.some(o => dist(a, o) < o.r + r + 25)) continue;
        if (asts.some(o => dist(a, o) < o.r + r + 20)) continue;
        const ang = Math.random() * Math.PI * 2, sp = 38 * L.speed * (0.7 + Math.random() * 0.6);
        a.vx = Math.cos(ang) * sp; a.vy = Math.sin(ang) * sp; a.rot = Math.random() * 360; a.w = (Math.random() - 0.5) * 120;
        asts.push(a);
      }
      const rockSvg = a => {
        let pts = '';
        for (let k = 0; k < 9; k++) {
          const ang = k * 2 * Math.PI / 9, rr = a.r * (0.78 + Math.random() * 0.4);
          pts += `${(rr * Math.cos(ang)).toFixed(1)},${(rr * Math.sin(ang)).toFixed(1)} `;
        }
        return `<g class="ast"><polygon class="rock" points="${pts}"/></g>`;
      };

      arena.classList.add('space');
      arena.innerHTML = `
        <svg class="space-svg draw" viewBox="0 0 ${W} ${H}">
          <defs>
            ${planets.map((c, k) => `<radialGradient id="pg${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c.look.c1}"/><stop offset="1" stop-color="${c.look.c2}"/></radialGradient>`).join('')}
            <radialGradient id="rk" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8f9c"/><stop offset="1" stop-color="#4a4e5a"/></radialGradient>
            <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3b0a" stop-opacity="0"/></linearGradient>
          </defs>
          ${starsSvg(70)}
          ${planets.map((c, k) => `<circle class="planet" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.r.toFixed(1)}" fill="url(#pg${k})"/>`).join('')}
          ${asts.map(rockSvg).join('')}
          <g class="finish"><circle class="fin-ring" cx="${fin.x.toFixed(1)}" cy="${fin.y.toFixed(1)}" r="30"/>
            <circle cx="${fin.x.toFixed(1)}" cy="${fin.y.toFixed(1)}" r="14" fill="rgba(94,224,138,.35)"/>
            <text class="plabel" x="${fin.x.toFixed(1)}" y="${(fin.y + 50).toFixed(1)}">ФИНИШ</text></g>
          <circle class="aim" id="aim" cx="${start.x}" cy="${start.y}" r="9"/>
          <g id="ship" class="ship"><g id="flameg"><path class="gflame" d="M196 540 H236 C236 620 226 700 216 780 C206 700 196 620 196 540 Z" fill="url(#gf)"/></g>${ROCKET_BODY}</g>
        </svg>
        <div class="fuel"><span>Тяга</span><div class="fuel-bar"><i id="thrustFill"></i></div></div>
        <div class="rtime" id="rtime"></div>
        <div class="hint" id="hint" style="top:44px">Приготовьтесь…</div>
        <div class="verdict" id="verdict"></div>`;
      const svg = arena.querySelector('svg'), ship = $('ship'), flameg = $('flameg'), aim = $('aim');
      const thrustFill = $('thrustFill'), rtime = $('rtime'), hint = $('hint'), verdict = $('verdict');
      const astEls = [...arena.querySelectorAll('.ast')];

      let state = 'ready', t = 0, tLeft = L.roundTime, heading = 90, raf = 0;      // ready → play → done
      let mouse = { ...start }, pos = { ...start };
      const period = 4.6 / L.speed, phi0 = Math.random() * Math.PI * 2;           // ритм смены скорости
      const pt = e => {
        const r = svg.getBoundingClientRect();
        return { x: Math.min(W, Math.max(0, (e.clientX - r.left) * W / r.width)), y: Math.min(H, Math.max(0, (e.clientY - r.top) * H / r.height)) };
      };
      const draw = k => {
        ship.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${heading.toFixed(1)}) scale(0.15) translate(-216 -295)`);
        flameg.setAttribute('transform', `translate(0 540) scale(1 ${(0.45 + 1.3 * k).toFixed(2)}) translate(0 -540)`);   // чем быстрее, тем длиннее пламя
        aim.setAttribute('cx', mouse.x.toFixed(1)); aim.setAttribute('cy', mouse.y.toFixed(1));
        asts.forEach((a, i) => astEls[i].setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${a.rot.toFixed(0)})`));
        thrustFill.style.width = (100 * k) + '%';
        thrustFill.style.background = k > 0.66 ? '#ff7a3a' : k > 0.33 ? '#ffd84a' : '#4aa3ff';
      };
      const finish = (good, acc, text) => { state = 'done'; verdict.textContent = text; api.answer(good, acc, 2300); };
      const crash = what => {
        state = 'done'; ship.style.opacity = 0;
        svg.insertAdjacentHTML('beforeend', `<circle class="boom" cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="14"/>`);
        finish(false, 0, `Столкновение с ${what}!`);
      };

      let last = performance.now();
      function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        let k = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / period + phi0);                 // 0 … 1: насколько сейчас «жмёт» двигатель
        if (state === 'play') {
          t += dt; tLeft -= dt;
          k = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / period + phi0);
          const v = L.vmin + (L.vmax - L.vmin) * k;
          // Ракета движется к курсору со скоростью v; поворачивается по ходу движения
          const dx = mouse.x - pos.x, dy = mouse.y - pos.y, d = Math.hypot(dx, dy);
          if (d > 0.5) {
            const s = Math.min(d, v * dt);
            pos.x += dx / d * s; pos.y += dy / d * s;
            if (s > 0.2) heading += (((Math.atan2(dx, -dy) * 180 / Math.PI - heading + 540) % 360) - 180) * 0.18;
          }
          // Астероиды дрейфуют, отражаясь от краёв и планет
          for (const a of asts) {
            a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.w * dt;
            if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx); } else if (a.x > W - a.r) { a.x = W - a.r; a.vx = -Math.abs(a.vx); }
            if (a.y < a.r) { a.y = a.r; a.vy = Math.abs(a.vy); } else if (a.y > H - a.r) { a.y = H - a.r; a.vy = -Math.abs(a.vy); }
            for (const p of planets) {
              const dd = dist(a, p) || 1, min = p.r + a.r;
              if (dd < min) {
                const nx = (a.x - p.x) / dd, ny = (a.y - p.y) / dd, dot = a.vx * nx + a.vy * ny;
                if (dot < 0) { a.vx -= 2 * dot * nx; a.vy -= 2 * dot * ny; }
                a.x = p.x + nx * min; a.y = p.y + ny * min;
              }
            }
          }
          rtime.textContent = Math.max(0, Math.ceil(tLeft)) + ' с';
          rtime.classList.toggle('low', tLeft < 5);
          // Что случилось: финиш, авария или время вышло
          if (dist(pos, fin) < R_FIN) finish(true, Math.min(1, Math.max(0, tLeft / L.roundTime)), `Финиш! Осталось ${tLeft.toFixed(1)} с`);
          else if (planets.some(p => dist(pos, p) < p.r + R_SHIP - 2)) crash('планетой');
          else if (asts.some(a => dist(pos, a) < a.r + R_SHIP - 2)) crash('астероидом');
          else if (tLeft <= 0) finish(false, 0, 'Время вышло — ракета не долетела');
        }
        draw(k);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      rtime.textContent = L.roundTime + ' с';

      const startTimer = setTimeout(() => { state = 'play'; hint.textContent = 'Ведите курсор — ракета летит за ним, а её скорость меняется'; }, 1200);
      const follow = e => { mouse = pt(e); if (state === 'play') hint.classList.add('off'); };
      svg.addEventListener('pointermove', follow);
      svg.addEventListener('pointerdown', follow);
      api.cleanup(() => { clearTimeout(startTimer); cancelAnimationFrame(raf); });

      return 'Долети до финиша, не задев планеты и астероиды. Ракета следует за курсором, а её скорость периодически меняется';
    }
  }
];

/* ================= ДВИЖОК: сложность, уровни, таймер, баллы ================= */
let li = startIdx, ri = 0, score = 0, ok = 0, left = 0, timer = null, lvlStart = 0;
let running = false, locked = false, clockHidden = false, diff = null, diffId = null, cleanups = [];
const history = [];

// Настройки текущего уровня: базовые из CFG + выбранная сложность
const lvl = () => ({ ...CFG.levels[li], ...diff });

function hud() {
  const L = lvl();
  $('hRound').textContent = `${Math.min(ri + 1, L.rounds)} / ${L.rounds}`;
  $('hScore').textContent = score;
  $('hTime').textContent  = clockHidden ? '—' : left;
  $('hTime').classList.toggle('low', !clockHidden && left <= 10);
}

const api = {
  answer: (right, acc, delay) => onAnswer(right, acc, delay),
  hideClock: b => { clockHidden = b; hud(); },
  cleanup: fn => cleanups.push(fn)
};
const runCleanups = () => { cleanups.forEach(f => f()); cleanups = []; };

function startLevel() {
  diff = CFG.levels[li].diffs.find(d => d.id === diffId);   // сложность выбирается один раз за игру
  const L = lvl();
  ri = 0; ok = 0; left = L.time; running = true; lvlStart = score;
  $('hDiff').textContent = diff.name;
  nextRound();
  clearInterval(timer);
  timer = setInterval(() => { left--; hud(); if (left <= 0) endLevel('time'); }, 1000);
}

function nextRound() {
  runCleanups();
  locked = false; clockHidden = false;
  const arena = $('arena');
  arena.className = 'arena'; arena.innerHTML = ''; arena.style.height = '';
  document.body.classList.toggle('wide', li === 0);   // уровень 1 — поле во всё окно
  $('question').textContent = LEVELS[li].mount(arena, lvl(), api);
  hud();
}

// Верный ответ: баллы × сложность × точность (от 60% до 100%). Ошибка: штраф × сложность, ниже нуля не уходим
function onAnswer(right, acc = 1, delay = 600) {
  if (locked || !running) return;
  locked = true; clockHidden = false;
  const L = lvl(), arena = $('arena'), m = L.mult || 1;
  if (right) { score += Math.round(L.points * m * (0.6 + 0.4 * acc)); ok++; }
  else       { score = Math.max(0, score - Math.round(L.penalty * m)); }
  arena.classList.remove('ok', 'bad'); void arena.offsetWidth;
  arena.classList.add(right ? 'ok' : 'bad');
  ri++; hud();
  setTimeout(() => { if (running) ri >= L.rounds ? endLevel('done') : nextRound(); }, delay);
}

function endLevel(reason) {   // reason: 'done' | 'time' | 'quit'
  if (!running) return;
  running = false; clearInterval(timer); runCleanups(); locked = true;
  const L = lvl();
  const passed = reason !== 'time' && ok / L.rounds >= L.pass;
  const bonus  = passed ? Math.round(left / 2 * (L.mult || 1)) : 0;   // бонус за остаток времени
  score += bonus; clockHidden = false; hud();
  history.push({ level: li + 1, ok, rounds: L.rounds, passed, bonus });
  if (passed) {   // открываем следующий уровень и запоминаем лучший счёт
    const p = Store.prog(player);
    p.passed = Math.max(p.passed, li + 1);
    p.best[li + 1] = Math.max(p.best[li + 1] || 0, score - lvlStart);
    Store.setProg(player, p);
  }
  const info = `Удачных раундов: ${ok} из ${L.rounds}<br>Бонус за время: +${bonus}<br>Всего баллов: ${score}`;

  if (!passed) overlay('Уровень не пройден', (reason === 'time' ? 'Время вышло.<br>' : '') + info,
                       [['К итогам', () => finishGame('lose', reason)]]);
  else if (li < READY - 1) overlay('Уровень пройден!', info,
                       [['Следующий уровень', () => { li++; startLevel(); }], ['Завершить игру', () => finishGame('stop', 'done')]]);
  else overlay(READY < CFG.levels.length ? 'Уровень пройден!' : 'Все уровни пройдены!',
                       info + (READY < CFG.levels.length ? '<br>Остальные уровни в разработке' : ''), [['К итогам', () => finishGame('win', 'done')]]);
}

function overlay(title, html, buttons) {
  const o = box('overlay', `<div class="card"><h2>${title}</h2><div class="otext">${html}</div><div class="row"></div></div>`);
  buttons.forEach(([label, fn]) => {
    const b = document.createElement('button');
    b.className = 'btn'; b.textContent = label;
    b.onclick = () => { o.remove(); fn(); };
    o.querySelector('.row').append(b);
  });
  document.body.append(o);
}

// Выбор сложности перед стартом (описание берётся из CFG для текущего уровня)
function chooseDiff() {
  const Lc = CFG.levels[li];
  const rows = Lc.diffs.map(d => `<li><b>${d.name}</b>: ${d.desc}, раундов ${d.rounds}, баллы ×${d.mult}</li>`).join('');
  overlay('Выберите сложность', `${Lc.intro}<ul class="dlist">${rows}</ul>`,
    [...Lc.diffs.map(d => [d.name, () => { diffId = d.id; startLevel(); }]), ['Назад', () => { location.href = 'levels.html'; }]]);
}

// Сохраняем результат и передаём на страницу рейтинга через localStorage
function finishGame(status, reason) {
  const res = {
    name: player, score, status, reason, from: startIdx + 1,
    diff: diff && diff.id, diffName: diff && diff.name,
    levelsPassed: history.filter(h => h.passed).length,
    levels: history, ts: Date.now(), date: new Date().toLocaleString('ru')
  };
  Store.addResult(res);
  Store.set('last', res);
  location.href = 'rating.html';
}

$('hPlayer').textContent = player;
$('btnEnd').onclick = () => endLevel('quit');
$('btnExit').onclick = e => { if (!confirm('Выйти? Результат этой игры не сохранится.')) e.preventDefault(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') endLevel('quit'); });   // событие клавиатуры
if (valid) chooseDiff();
