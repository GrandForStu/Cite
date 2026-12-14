const player = Store.get('player', null);
const READY = CFG.levels.filter(l => !l.soon).length;
const startIdx = (parseInt(new URLSearchParams(location.search).get('level'), 10) || 1) - 1;
const valid = !!player && startIdx >= 0 && startIdx < READY && startIdx <= Store.prog(player).passed;
if (!valid) {
  if (!player) showProblem(NO_PLAYER, 'index.html', 'На заставку');
  else if (startIdx < 0 || startIdx >= READY) showProblem('Этот уровень ещё в разработке.', 'levels.html', 'К выбору уровня');
  else showProblem('Уровень закрыт: сначала пройдите предыдущий.', 'levels.html', 'К выбору уровня');
}

const $   = id => document.getElementById(id);
const box = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };

const PLANETS = [
  { n: 'Меркурий', c1: '#c9bfb4', c2: '#6b625a', r: 22 },
  { n: 'Венера',   c1: '#f3d08a', c2: '#a8742c', r: 30 },
  { n: 'Земля',    c1: '#6fb4ff', c2: '#1b4f9c', r: 32 },
  { n: 'Марс',     c1: '#ef8a5c', c2: '#8c2f14', r: 27 },
  { n: 'Юпитер',   c1: '#e8c49a', c2: '#9a5f33', r: 46 },
  { n: 'Нептун',   c1: '#7aa8ff', c2: '#243a9c', r: 38 }
];
let lastTarget = null;
function fieldSize(arena, extra) {
  const availH = Math.max(300, innerHeight - arena.getBoundingClientRect().top - extra - 30);
  const availW = document.documentElement.clientWidth - (innerWidth < 600 ? 30 : 54);
  const ratio = Math.min(2.6, Math.max(1.25, availW / availH));
  const W = ratio > 800 / 420 ? Math.round(420 * ratio) : 800;
  const H = ratio > 800 / 420 ? 420 : Math.round(800 / ratio);
  arena.style.maxWidth = Math.round(availH * W / H + 14) + 'px';
  arena.style.margin = '0 auto';
  return { W, H };
}

const starsSvg = (n, W = 800, H = 420) => Array.from({ length: n }, () =>
  `<circle cx="${Math.round(Math.random() * W)}" cy="${Math.round(Math.random() * H)}" r="${(0.5 + Math.random() * 1.2).toFixed(1)}" fill="#fff" opacity="${(0.3 + Math.random() * 0.6).toFixed(2)}"/>`).join('');

const LEVELS = [
  {
    mount(arena, L, api) {
      let target; do { target = rnd(L.targets); } while (target === lastTarget && L.targets.length > 1);
      lastTarget = target;
      const text = `Останови ракету ровно через ${target} с. Таймер виден только первые ${L.show} с — дальше считай про себя`;
      $('question').textContent = text;

      arena.classList.add('space', 'big');
      arena.style.height = Math.max(480, innerHeight - arena.getBoundingClientRect().top - 20) + 'px';
      const W = arena.clientWidth, H = arena.clientHeight;
      const sc = Math.min(2.2, Math.max(0.8, Math.min(W / 800, H / 420)));
      const rs = 0.15 * (0.7 + 0.3 * sc);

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
          <div class="hint" id="hint">Нажмите «СТАРТ» — таймер запустится сразу</div></div>
        <div class="verdict" id="verdict"></div>
        <button class="btn stopbtn startbtn" id="start" type="button">СТАРТ (пробел)</button>
        <button class="btn stopbtn" id="stop" type="button" hidden>СТОП (пробел)</button>`;
      const svg = arena.querySelector('svg'), ship = $('ship'), planet = $('planet');
      const clock = $('clock'), hint = $('hint'), verdict = $('verdict'), startBtn = $('start'), stopBtn = $('stop');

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
          if (t < L.show) clock.textContent = t.toFixed(3);
          else if (!hiddenNow) { hiddenNow = true; clock.textContent = '?.???'; clock.classList.add('dim'); }
          if (t > target + 4) end(t, true);
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      let goNext = null, nextDelay = 0;
      api.pause(true);
      const corner = arena.querySelector('.corner'), goal = arena.querySelector('.target');
      const placeClock = () => {
        corner.style.top = '';
        const c = corner.getBoundingClientRect();
        const hit = [...goal.querySelectorAll('.tlabel, .tvalue, .hint')].some(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const t = range.getBoundingClientRect();
          return t.right + 8 > c.left && t.left < c.right + 8 && t.bottom + 4 > c.top && t.top < c.bottom + 4;
        });
        if (hit) corner.style.top = (goal.offsetTop + goal.offsetHeight + 8) + 'px';
      };
      const watcher = new ResizeObserver(placeClock);
      [arena, corner, goal].forEach(el => watcher.observe(el));
      api.cleanup(() => watcher.disconnect());
      function start() {
        if (t0 !== null) return;
        api.pause(false);
        t0 = performance.now();
        api.hideClock(true);
        clock.classList.remove('dim');
        startBtn.hidden = true; stopBtn.hidden = false; stopBtn.disabled = false;
        hint.textContent = `Таймер виден только первые ${L.show} с — дальше считайте про себя`;
      }

      function end(t, late) {
        if (stopped) return;
        stopped = true; stopBtn.disabled = true;
        const err = t - target, abs = Math.abs(err), good = !late && abs <= L.tol;
        clock.textContent = t.toFixed(3);
        clock.classList.remove('dim'); clock.classList.add(good ? 'ok' : 'bad');
        const word = late ? 'Время вышло — ракета не дождалась'
          : abs <= L.tol * 0.35 ? 'В точку!' : good ? 'Засчитано' : err < 0 ? 'Слишком рано' : 'Слишком поздно';
        verdict.textContent = `${word} · цель ${target} с · отклонение ${err > 0 ? '+' : ''}${err.toFixed(3)} с`;
        api.answer(good, good ? 1 - abs / L.tol : 0, 2300, next => {

          nextDelay = setTimeout(() => {
            goNext = next;
            startBtn.textContent = 'СЛЕДУЮЩИЙ РАУНД (пробел)';
            startBtn.onclick = next;
            stopBtn.hidden = true; startBtn.hidden = false;
          }, 700);
        });
      }
      const stop = () => { if (t0 !== null && !stopped) end((performance.now() - t0) / 1000, false); };
      const onKey = e => {
        if (e.code !== 'Space') return;
        e.preventDefault();
        if (e.repeat) return;
        if (stopped) { if (goNext) goNext(); }
        else t0 === null ? start() : stop();
      };
      const onKeyUp = e => { if (e.code === 'Space') e.preventDefault(); };
      startBtn.addEventListener('click', start);
      stopBtn.addEventListener('click', stop);
      document.addEventListener('keydown', onKey);
      document.addEventListener('keyup', onKeyUp);
      api.cleanup(() => { clearTimeout(nextDelay); cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); });

      return text;
    }
  },
  {
    mount(arena, L, api) {
      const { W, H } = fieldSize(arena, 55), R_SHIP = 11, R_BEACON = 20, R_HIT = R_BEACON + 8;
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

      const ship0 = { x: 50, y: 90 + Math.random() * (H - 160) };
      const slab = (W - 220) / L.beacons;
      let beacons = [];
      for (let tries = 0; tries < 200; tries++) {
        beacons = [];
        for (let i = 0; i < L.beacons; i++)
          beacons.push({ x: 160 + i * slab + slab * (0.2 + Math.random() * 0.6), y: 85 + Math.random() * (H - 135) });
        if (beacons.every((b, i) => dist(b, ship0) > 120 && beacons.every((c, j) => i === j || dist(b, c) > 110))) break;
      }
      const seq = shuffle(beacons);
      const looks = shuffle(PLANETS).slice(0, seq.length);
      const rocks = [];
      for (let tries = 0; rocks.length < L.rocks && tries < 300; tries++) {
        const r = 14 + Math.random() * 12, c = { x: 100 + Math.random() * (W - 160), y: 70 + Math.random() * (H - 90), r };
        if (dist(c, ship0) < 80 + r) continue;
        if (beacons.some(b => dist(c, b) < R_HIT + r + 22)) continue;
        if (rocks.some(o => dist(c, o) < o.r + r + 20)) continue;
        const ang = Math.random() * Math.PI * 2, sp = 30 * L.speed * (0.7 + Math.random() * 0.6);
        c.vx = Math.cos(ang) * sp; c.vy = Math.sin(ang) * sp;
        rocks.push(c);
      }
      let ideal = dist(ship0, seq[0]);
      for (let k = 1; k < seq.length; k++) ideal += dist(seq[k - 1], seq[k]);
      const budget = ideal * L.slack;

      const rockSvg = c => {
        let pts = '';
        for (let k = 0; k < 9; k++) {
          const a = k * 2 * Math.PI / 9, rr = c.r * (0.78 + Math.random() * 0.4);
          pts += `${(rr * Math.cos(a)).toFixed(1)},${(rr * Math.sin(a)).toFixed(1)} `;
        }
        return `<g class="ast" transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})"><polygon class="rock" points="${pts}"/></g>`;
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
          ${starsSvg(Math.round(W * H / 4800), W, H)}
          ${rocks.map(rockSvg).join('')}
          ${seq.map(beaconSvg).join('')}
          <polyline class="trail" id="trail" points=""/>
          <g id="ship" class="ship"><path class="gflame" d="M196 540 H236 C236 620 226 700 216 780 C206 700 196 620 196 540 Z" fill="url(#gf)"/>${ROCKET_BODY}</g>
        </svg>
        <div style="display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:8px 12px;color:#cfd8ea">
          <label for="speed">Скорость</label>
          <input type="range" id="speed" min="0.35" max="2" step="0.05" value="1" style="width:min(320px,60%)">
          <b id="speedVal">×1.00</b><small>↑ ↓, W S или колесо мыши</small>
        </div>
        <div class="fuel"><span>Топливо</span><div class="fuel-bar"><i id="fuelFill"></i></div></div>
        <div class="hint" id="hint" style="top:44px">Зажмите мышь на ракете и ведите линию через маяки по порядку: 1 → ${seq.length}. Отпустите кнопку — ракета полетит. Астероиды движутся: меняйте скорость, чтобы разминуться</div>
        <div class="verdict" id="verdict"></div>`;
      const svg = arena.querySelector('svg'), ship = $('ship'), trail = $('trail');
      const fuelFill = $('fuelFill'), hint = $('hint'), verdict = $('verdict');
      const beaconEls = [...arena.querySelectorAll('.beacon')];

      let path = [], len = 0, next = 0, state = 'idle', heading = 90, raf = 0;
      const setShip = (x, y, deg) => ship.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(0.15) translate(-216 -295)`);
      const mark = () => beaconEls.forEach((el, k) => { el.classList.toggle('done', k < next); el.classList.toggle('next', k === next); });
      const setFuel = () => {
        const pct = Math.max(0, 100 * (1 - len / budget));
        fuelFill.style.width = pct + '%';
        fuelFill.style.background = pct > 50 ? '#3ddc84' : pct > 25 ? '#ffd84a' : '#e5483b';
      };
      const pt = e => {
        const r = svg.getBoundingClientRect();
        return { x: Math.min(W, Math.max(0, (e.clientX - r.left) * W / r.width)), y: Math.min(H, Math.max(0, (e.clientY - r.top) * H / r.height)) };
      };
      setShip(ship0.x, ship0.y, heading); mark(); setFuel();
      const speedEl = $('speed'), speedVal = $('speedVal'), astEls = [...arena.querySelectorAll('.ast')];
      let k = 1;
      const setSpeed = v => { k = Math.min(2, Math.max(0.35, v)); speedEl.value = k; speedVal.textContent = '×' + k.toFixed(2); };
      speedEl.addEventListener('input', () => setSpeed(+speedEl.value));
      const onKey = e => {
        const d = e.code === 'ArrowUp' || e.code === 'KeyW' ? 1 : e.code === 'ArrowDown' || e.code === 'KeyS' ? -1 : 0;
        if (d) { e.preventDefault(); setSpeed(k + d * 0.15); }
      };
      document.addEventListener('keydown', onKey);
      api.cleanup(() => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); });

      function finish(good, acc, text) { state = 'done'; verdict.textContent = text; api.answer(good, acc, 2300); }

      function crash(q) {
        state = 'done'; ship.style.opacity = 0;
        svg.insertAdjacentHTML('beforeend', `<circle class="boom" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="14"/>`);
        finish(false, 0, 'Столкновение с астероидом!');
      }

      function step(q) {
        len += dist(path[path.length - 1], q); path.push(q);
        trail.setAttribute('points', path.map(a => a.x.toFixed(0) + ',' + a.y.toFixed(0)).join(' '));
        if (next < seq.length && dist(q, seq[next]) <= R_HIT) { next++; mark(); }
        setFuel();
        if (len >= budget) release('fuel');
      }
      function extend(p) {
        let last = path[path.length - 1], d = dist(last, p);
        while (d > 6 && state === 'drawing') {
          const k = 6 / d;
          last = { x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k };
          step(last); d = dist(last, p);
        }
      }

      function release(why) {
        if (state !== 'drawing') return;
        if (len < 30 && !why) {
          state = 'idle'; path = []; len = 0; next = 0; trail.setAttribute('points', ''); mark(); setFuel(); hint.classList.remove('off');
          return;
        }
        state = 'flying'; fly(why);
      }

      let cum, flown = 0, seg = 1, fuelOut;
      function fly(why) {
        fuelOut = why;
        cum = [0];
        for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + dist(path[i - 1], path[i]));
        hint.textContent = 'Регулируйте скорость, чтобы не столкнуться с астероидами';
        hint.classList.remove('off');
        setTimeout(() => hint.classList.add('off'), 2000);
      }

      function moveRocks(dt) {
        rocks.forEach((o, n) => {
          o.x += o.vx * dt; o.y += o.vy * dt;
          if (o.x < o.r) o.vx = Math.abs(o.vx); else if (o.x > W - o.r) o.vx = -Math.abs(o.vx);
          if (o.y < o.r) o.vy = Math.abs(o.vy); else if (o.y > H - o.r) o.vy = -Math.abs(o.vy);

          const d = dist(o, ship0) || 1;
          if (state !== 'flying' && d < o.r + 50) {
            const nx = (o.x - ship0.x) / d, ny = (o.y - ship0.y) / d, dot = o.vx * nx + o.vy * ny;
            if (dot < 0) { o.vx -= 2 * dot * nx; o.vy -= 2 * dot * ny; }
          }
          astEls[n].setAttribute('transform', `translate(${o.x.toFixed(1)} ${o.y.toFixed(1)})`);
        });
      }

      let prev = performance.now(), pos = { ...ship0 };
      function frame(now) {
        const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000)); prev = now;
        if (state !== 'done') {
          moveRocks(dt);
          if (state === 'flying') {
            const total = cum[cum.length - 1];
            flown = Math.min(total, flown + 110 * L.speed * k * dt);
            while (seg < cum.length - 1 && cum[seg] < flown) seg++;
            const a = path[seg - 1], b = path[seg], f = (flown - cum[seg - 1]) / ((cum[seg] - cum[seg - 1]) || 1);
            pos = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
            const j = Math.min(path.length - 1, seg + 3), dx = path[j].x - pos.x, dy = path[j].y - pos.y;
            if (dx || dy) heading += (((Math.atan2(dx, -dy) * 180 / Math.PI - heading + 540) % 360) - 180) * 0.2;
            setShip(pos.x, pos.y, heading);
          }

          if (rocks.some(o => dist(pos, o) < o.r + R_SHIP)) crash(pos);
          else if (state === 'flying' && flown >= cum[cum.length - 1]) arrive(fuelOut);
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);

      function arrive(why) {
        if (next >= seq.length) {
          const acc = Math.min(1, Math.max(0, (budget - len) / (budget - ideal)));
          finish(true, acc, `Маршрут пройден! Топлива осталось ${Math.max(0, Math.round(100 * (1 - len / budget)))}%`);
        } else {
          finish(false, 0, why === 'fuel' ? `Топливо кончилось — не хватило до маяка №${next + 1}` : `Пропущен маяк №${next + 1}`);
        }
      }

      svg.addEventListener('pointerdown', e => {
        if (state !== 'idle' || dist(pt(e), ship0) > 40) return;
        e.preventDefault(); svg.setPointerCapture(e.pointerId);
        state = 'drawing'; path = [{ ...ship0 }]; hint.classList.add('off');
      });
      svg.addEventListener('pointermove', e => { if (state === 'drawing') extend(pt(e)); });
      svg.addEventListener('pointerup', () => release());
      svg.addEventListener('pointercancel', () => release());

      svg.addEventListener('wheel', e => { e.preventDefault(); setSpeed(k - Math.sign(e.deltaY) * 0.1); }, { passive: false });

      return `Проведи ракету через маяки по порядку (1 → ${seq.length}), уворачивайся от астероидов, меняя скорость, и не потрать всё топливо`;
    }
  },
  {
    mount(arena, L, api) {
      const { W, H } = fieldSize(arena, 0), R_SHIP = 8, R_FIN = 26, SIZE = 0.11;
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const start = { x: 50, y: 100 + Math.random() * (H - 200) };
      const fin   = { x: W - 65, y: 90 + Math.random() * (H - 180) };

      const planets = [];
      for (const p of shuffle(PLANETS).slice(0, L.planets)) {
        for (let tries = 0; tries < 200; tries++) {
          const r = p.r * 1.1, c = { x: 170 + Math.random() * (W - 350), y: 60 + Math.random() * (H - 120), r, look: p };
          if (dist(c, start) < r + 90 || dist(c, fin) < r + 90) continue;
          if (planets.some(o => dist(c, o) < o.r + r + 70)) continue;
          planets.push(c); break;
        }
      }
      const asts = [];
      for (let tries = 0; asts.length < L.rocks && tries < 400; tries++) {
        const r = 12 + Math.random() * 8, a = { x: 80 + Math.random() * (W - 160), y: 40 + Math.random() * (H - 80), r };
        if (dist(a, start) < 110 || dist(a, fin) < 110) continue;
        if (planets.some(o => dist(a, o) < o.r + r + 25)) continue;
        if (asts.some(o => dist(a, o) < o.r + r + 20)) continue;
        const ang = Math.random() * Math.PI * 2, sp = 38 * L.speed * (0.7 + Math.random() * 0.6);
        a.vx = Math.cos(ang) * sp; a.vy = Math.sin(ang) * sp; a.rot = Math.random() * 360; a.w = (Math.random() - 0.5) * 120;
        asts.push(a);
      }
      const letters = shuffle([...'QWERASDFZXC']);
      asts.forEach(a => { a.key = letters.pop(); a.off = 0; });
      const rockSvg = a => {
        let pts = '';
        for (let k = 0; k < 9; k++) {
          const ang = k * 2 * Math.PI / 9, rr = a.r * (0.78 + Math.random() * 0.4);
          pts += `${(rr * Math.cos(ang)).toFixed(1)},${(rr * Math.sin(ang)).toFixed(1)} `;
        }
        return `<g class="ast"><polygon class="rock" points="${pts}"/><text style="fill:#fff;font:700 15px 'Jura',sans-serif;text-anchor:middle;dominant-baseline:central">${a.key}</text></g>`;
      };

      arena.classList.add('space');
      arena.innerHTML = `
        <svg class="space-svg draw" viewBox="0 0 ${W} ${H}">
          <defs>
            ${planets.map((c, k) => `<radialGradient id="pg${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c.look.c1}"/><stop offset="1" stop-color="${c.look.c2}"/></radialGradient>`).join('')}
            <radialGradient id="rk" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8f9c"/><stop offset="1" stop-color="#4a4e5a"/></radialGradient>
            <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3b0a" stop-opacity="0"/></linearGradient>
          </defs>
          ${starsSvg(Math.round(W * H / 4800), W, H)}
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

      let state = 'ready', t = 0, tLeft = L.roundTime, heading = 90, raf = 0;
      let mouse = { ...start }, pos = { ...start };
      const period = 4.6 / L.speed, phi0 = Math.random() * Math.PI * 2;
      const pt = e => {
        const r = svg.getBoundingClientRect();
        return { x: Math.min(W, Math.max(0, (e.clientX - r.left) * W / r.width)), y: Math.min(H, Math.max(0, (e.clientY - r.top) * H / r.height)) };
      };
      const draw = k => {
        ship.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${heading.toFixed(1)}) scale(${SIZE}) translate(-216 -295)`);
        flameg.setAttribute('transform', `translate(0 540) scale(1 ${(0.45 + 1.1 * k).toFixed(2)}) translate(0 -540)`);
        aim.setAttribute('cx', mouse.x.toFixed(1)); aim.setAttribute('cy', mouse.y.toFixed(1));
        asts.forEach((a, i) => {
          astEls[i].setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})`);
          astEls[i].firstElementChild.setAttribute('transform', `rotate(${a.rot.toFixed(0)})`);

          astEls[i].style.opacity = a.off > 0.8 ? 0 : a.off > 0 ? 0.35 : 1;
        });
        thrustFill.style.width = (100 * k) + '%';
        thrustFill.style.background = k > 0.66 ? '#ff7a3a' : k > 0.33 ? '#ffd84a' : '#4aa3ff';
      };
      const finish = (good, acc, text) => { state = 'done'; verdict.textContent = text; api.answer(good, acc, 2300); };
      const crash = what => {
        state = 'done'; ship.style.opacity = 0;
        svg.insertAdjacentHTML('beforeend', `<circle class="boom" cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="14"/>`);
        finish(false, 0, `Столкновение с ${what}!`);
      };

      function relocate(a) {
        for (let tries = 0; tries < 300; tries++) {
          const c = { x: 80 + Math.random() * (W - 160), y: 40 + Math.random() * (H - 80) };
          if (dist(c, pos) < 150 || dist(c, mouse) < 80 || dist(c, fin) < 90) continue;
          if (planets.some(o => dist(c, o) < o.r + a.r + 15)) continue;
          Object.assign(a, c); return;
        }
      }
      const onKey = e => {
        if (state !== 'play' || e.repeat || e.ctrlKey || e.metaKey) return;
        const a = asts.find(x => x.off <= 0 && e.code === 'Key' + x.key);
        if (!a) return;
        relocate(a);
        a.off = 3.8;
      };
      document.addEventListener('keydown', onKey);

      let last = performance.now();
      function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        let k = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / period + phi0);
        if (state === 'play') {
          t += dt; tLeft -= dt;
          k = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / period + phi0);
          const v = L.vmin + (L.vmax - L.vmin) * k;
          const dx = mouse.x - pos.x, dy = mouse.y - pos.y, d = Math.hypot(dx, dy);
          if (d > 0.5) {
            const s = Math.min(d, v * dt);
            pos.x += dx / d * s; pos.y += dy / d * s;
            if (s > 0.2) heading += (((Math.atan2(dx, -dy) * 180 / Math.PI - heading + 540) % 360) - 180) * 0.18;
          }
          for (const a of asts) {
            if (a.off > 0) {
              a.off -= dt;
              if (a.off > 0.8) continue;
            }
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
          const h = heading * Math.PI / 180, ox = mouse.x - pos.x, oy = mouse.y - pos.y;
          const side = ox * Math.cos(h) + oy * Math.sin(h), along = ox * Math.sin(h) - oy * Math.cos(h);
          if ((side / 18) ** 2 + (along / 30) ** 2 < 1) crash('курсором');
          else if (dist(pos, fin) < R_FIN) finish(true, Math.min(1, Math.max(0, tLeft / L.roundTime)), `Финиш! Осталось ${tLeft.toFixed(1)} с`);
          else if (planets.some(p => dist(pos, p) < p.r + R_SHIP - 2)) crash('планетой');
          else if (asts.some(a => a.off <= 0 && dist(pos, a) < a.r + R_SHIP - 2)) crash('астероидом');
          else if (tLeft <= 0) finish(false, 0, 'Время вышло — ракета не долетела');
        }
        draw(k);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      rtime.textContent = L.roundTime + ' с';

      const startTimer = setTimeout(() => { state = 'wait'; hint.textContent = 'Отведите курсор от ракеты, чтобы взлететь'; }, 1200);
      const follow = e => { mouse = pt(e);
        if (state === 'wait' && dist(mouse, pos) > 70) { state = 'play'; hint.textContent = 'Не дайте ракете коснуться курсора! Буквы сбивают астероиды'; }
        else if (state === 'play') hint.classList.add('off'); };
      svg.addEventListener('pointermove', follow);
      svg.addEventListener('pointerdown', follow);
      api.cleanup(() => { clearTimeout(startTimer); cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); });

      return 'Долети до финиша: не задевай планеты, астероиды и курсор. Нажми букву астероида, чтобы убрать его на время';
    }
  }
];

let li = startIdx, ri = 0, score = 0, ok = 0, left = 0, timer = null, lvlStart = 0;
let running = false, paused = false, locked = false, clockHidden = false, diff = null, diffId = null, cleanups = [];
const history = [];

const lvl = () => ({ ...CFG.levels[li], ...diff });

function hud() {
  const L = lvl();
  $('hRound').textContent = `${Math.min(ri + 1, L.rounds)} / ${L.rounds}`;
  $('hScore').textContent = score;
  $('hTime').textContent  = clockHidden ? '—' : left;
  $('hTime').classList.toggle('low', !clockHidden && left <= 10);
}

const api = {
  answer: (right, acc, delay, wait) => onAnswer(right, acc, delay, wait),
  pause: b => { paused = b; },
  hideClock: b => { clockHidden = b; hud(); },
  cleanup: fn => cleanups.push(fn)
};
const runCleanups = () => { cleanups.forEach(f => f()); cleanups = []; };

function startLevel() {
  diff = CFG.levels[li].diffs.find(d => d.id === diffId);
  const L = lvl();
  ri = 0; ok = 0; left = L.time; running = true; lvlStart = score;
  $('hDiff').textContent = diff.name;
  nextRound();
  clearInterval(timer);
  timer = setInterval(() => { if (paused) return; left--; hud(); if (left <= 0) endLevel('time'); }, 1000);
}

function nextRound() {
  runCleanups();
  locked = false; clockHidden = false; paused = false;
  const arena = $('arena');
  arena.className = 'arena'; arena.innerHTML = ''; arena.style.height = arena.style.maxWidth = arena.style.margin = '';
  document.body.classList.toggle('compact', li > 0);
  document.body.classList.add('wide');
  $('question').textContent = LEVELS[li].mount(arena, lvl(), api);
  hud();
}

function onAnswer(right, acc = 1, delay = 600, wait) {
  if (locked || !running) return;
  locked = true; clockHidden = false;
  const L = lvl(), arena = $('arena'), m = L.mult || 1;
  if (right) { score += Math.round(L.points * m * (0.6 + 0.4 * acc)); ok++; }
  else       { score = Math.max(0, score - Math.round(L.penalty * m)); }
  arena.classList.remove('ok', 'bad'); void arena.offsetWidth;
  arena.classList.add(right ? 'ok' : 'bad');
  ri++; hud();

  if (wait && ri < L.rounds) {
    paused = true;
    wait(() => { if (running) { nextRound(); $('start').click(); } });
  } else {
    setTimeout(() => { if (running) ri >= L.rounds ? endLevel('done') : nextRound(); }, delay);
  }
}

function endLevel(reason) {
  if (!running) return;
  running = false; clearInterval(timer); runCleanups(); locked = true;
  const L = lvl();
  const passed = reason !== 'time' && ok / L.rounds >= L.pass;
  const bonus  = passed ? Math.round(left / 2 * (L.mult || 1)) : 0;
  score += bonus; clockHidden = false; hud();
  history.push({ level: li + 1, ok, rounds: L.rounds, passed, bonus });
  if (passed) {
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

function chooseDiff() {
  const Lc = CFG.levels[li];
  const rows = Lc.diffs.map(d => `<li><b>${d.name}</b>: ${d.desc}, раундов ${d.rounds}, баллы ×${d.mult}</li>`).join('');
  overlay('Выберите сложность', `${Lc.intro}<ul class="dlist">${rows}</ul>`,
    [...Lc.diffs.map(d => [d.name, () => { diffId = d.id; startLevel(); }]), ['Назад', () => { go('levels.html'); }]]);
}

function finishGame(status, reason) {
  const res = {
    name: player, score, status, reason, from: startIdx + 1,
    diff: diff && diff.id, diffName: diff && diff.name,
    levelsPassed: history.filter(h => h.passed).length,
    levels: history, ts: Date.now(), date: new Date().toLocaleString('ru')
  };
  Store.addResult(res);
  Store.set('last', res);
  go('rating.html');
}

$('hPlayer').textContent = player;
$('btnEnd').onclick = () => endLevel('quit');
$('btnExit').onclick = e => { if (!confirm('Выйти? Результат этой игры не сохранится.')) e.preventDefault(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') endLevel('quit'); });
if (valid) chooseDiff();
