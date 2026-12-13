/* Ночная сцена: ракета, дождь, земля и свечение двигателя.
   Подключается на заставке (index.html) и в рейтинге (rating.html). */
(function () {
  document.body.insertAdjacentHTML('beforeend', `
<div class="rocket" id="rocket"><div class="shake">
  ${makeRocketSvg(112, 187, 'rocketSvg')}
  <svg class="flame" width="30" height="110" viewBox="0 0 36 110" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fffbd0"/><stop offset=".25" stop-color="#ffd84a"/>
        <stop offset=".65" stop-color="#ff7a1a" stop-opacity=".85"/><stop offset="1" stop-color="#ff3b0a" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="M5 0 H31 C31 40 24 80 18 110 C12 80 5 40 5 0 Z" fill="url(#fg)"/>
  </svg>
</div></div>
<canvas id="rain" aria-hidden="true"></canvas>
<div class="glow"></div>
<div class="ground"></div>`);

// Дальний город и туман (на выборе уровня их нет: ракета уже в воздухе)
const sky = document.body.classList.contains('sky');
if (!sky) {
  const row = (color, minH, maxH, lit) => {
    let out = '';
    for (let x = 0; x < 1440;) {
      const w = 34 + Math.random() * 46, h = minH + Math.random() * (maxH - minH), y = 130 - h;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
      for (let wy = y + 8; wy < 122; wy += 13)
        for (let wx = x + 6; wx < x + w - 8; wx += 11)
          if (Math.random() < lit) out += `<rect x="${wx}" y="${wy}" width="4" height="5" fill="#e8c27a" opacity="${(0.25 + Math.random() * 0.4).toFixed(2)}"/>`;
      x += w + 3;
    }
    return out;
  };
  document.body.insertAdjacentHTML('afterbegin',
    `<svg class="city" viewBox="0 0 1440 130" preserveAspectRatio="none" aria-hidden="true">${row('#2b3d55', 60, 128, .08)}${row('#172335', 30, 80, .12)}</svg>
     <div class="fog far"></div><div class="fog"></div>`);
}

/* ================= ДОЖДЬ (canvas) ================= */
const cv = document.getElementById('rain'), ctx = cv.getContext('2d');
const rocketNode = document.getElementById('rocketSvg');
const DIR = { x: -0.42, y: 0.91 };   // куда падает дождь (вниз-влево)
const GROUND = document.body.classList.contains('sky') ? 0 : 21;                   // высота нижней полосы
let W, H, drops = [], sparks = [];

function newDrop(anywhere) {
  return { x: Math.random() * (W + 300), y: anywhere ? Math.random() * H : -20,
           len: 10 + Math.random() * 12, v: 650 + Math.random() * 350, a: 0.2 + Math.random() * 0.3 };
}
function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round(W * H / 3200);                 // густота дождя
  while (drops.length < n) drops.push(newDrop(true));
  drops.length = n;
}

// Силуэт для проверки попаданий строится из тех же <path class="hit">, что нарисованы в SVG
const hitPath = new Path2D();
rocketNode.querySelectorAll('.hit').forEach(p => hitPath.addPath(new Path2D(p.getAttribute('d'))));
const hitCtx = document.createElement('canvas').getContext('2d');
const VB = { x: 63, y: 40, w: 305, h: 510 };          // viewBox ракеты

function rocketHit(x, y, r) {                          // r — положение SVG на экране (ракета может лететь)
  const vx = VB.x + (x - r.left) * VB.w / r.width;
  const vy = VB.y + (y - r.top)  * VB.h / r.height;
  if (vx < VB.x || vx > VB.x + VB.w || vy < VB.y || vy > VB.y + VB.h) return false;
  return hitCtx.isPointInPath(hitPath, vx, vy);
}

// «Отскок»: веер брызг вверх, в сторону от поверхности (side: -1 слева, 1 справа, 0 земля)
function splash(x, y, n, side) {
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 70 + Math.random() * 130;
    sparks.push({ x, y, vx: Math.cos(ang) * sp + side * (40 + Math.random() * 80), vy: Math.sin(ang) * sp,
                  life: 0, max: 0.25 + Math.random() * 0.25 });
  }
}

let last = performance.now();
let climb = sky ? 700 : 0;                           // добавочная скорость дождя по y
function frame(t) {
  const dt = Math.min((t - last) / 1000, 0.05); last = t;
  // на выборе уровня дождь несётся вниз быстрее — это скорость ракеты; после старта камера «отстаёт», и добавка гаснет
  const target = sky && !document.body.classList.contains('launch') ? 700 : 0;
  climb += (target - climb) * Math.min(1, dt * 5);
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round'; ctx.lineWidth = 1.2;
  const r = rocketNode.getBoundingClientRect();        // ракета может лететь — берём позицию каждый кадр

  for (const d of drops) {
    d.x += DIR.x * d.v * dt; d.y += (DIR.y * d.v + climb) * dt;
    if (rocketHit(d.x, d.y, r)) {
      splash(d.x, d.y, 3 + (Math.random() * 3 | 0), Math.sign(d.x - (r.left + r.width / 2)) || 1);
      Object.assign(d, newDrop(false)); continue;
    }
    if (d.y > H - GROUND) { if (!sky) splash(d.x, H - GROUND, 1 + (Math.random() * 2 | 0), 0); Object.assign(d, newDrop(false)); continue; }
    if (d.x < -30) { Object.assign(d, newDrop(false)); continue; }
    ctx.strokeStyle = sky ? `rgba(95,135,185,${d.a + 0.25})` : `rgba(150,185,220,${d.a})`;   // темнее, чтобы был виден на белом
    ctx.beginPath(); ctx.moveTo(d.x, d.y); const vx = DIR.x * d.v, vy = DIR.y * d.v + climb, k = d.len * (1 + climb / 900) / Math.hypot(vx, vy);
    ctx.lineTo(d.x - vx * k, d.y - vy * k); ctx.stroke();
  }

  for (let i = sparks.length - 1; i >= 0; i--) {      // брызги: летят, падают и гаснут
    const s = sparks[i]; s.life += dt;
    if (s.life > s.max) { sparks.splice(i, 1); continue; }
    s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    ctx.strokeStyle = `rgba(170,205,235,${0.7 * (1 - s.life / s.max)})`;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035); ctx.stroke();
  }
  requestAnimationFrame(frame);
}
resize();
addEventListener('resize', resize);
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(frame);

  // Двигатель: страница стартует с классом "engine" (сильное свечение, дрожь),
  // через delay мс добавляется "off" — мотор гаснет (CSS плавно убирает свечение, огонь и свет лампы)
  window.engineShutdown = function (delay) {
    const off = () => document.body.classList.add('off');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) off();
    else setTimeout(off, delay == null ? 900 : delay);
  };
})();
