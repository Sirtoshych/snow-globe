import { createSnow, shake, step } from './snow.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.error);
}

const globe = document.querySelector('#globe');
const hint = document.querySelector('#hint');
const [back, front] = [...document.querySelectorAll('canvas')].map((c) => c.getContext('2d'));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Ближайший Новый год: до июля — текущий, после — следующий
document.querySelector('#year').textContent = new Date(Date.now() + 182 * 864e5).getFullYear();

// --- Снег ---

const snow = createSnow(2500);
if (calm) for (let i = 0; i < 400; i++) step(snow, 1 / 20); // сразу осевший
else shake(snow, 0.6);

new ResizeObserver(() => {
  const dpr = Math.min(devicePixelRatio, 2);
  for (const { canvas } of [back, front]) {
    canvas.width = globe.clientWidth * dpr;
    canvas.height = globe.clientHeight * dpr;
  }
}).observe(globe);

function draw(ctx, color, visible) {
  const k = ctx.canvas.width / 400;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const f of snow.flakes) {
    if (!visible(f)) continue;
    ctx.moveTo(f.x + f.size, f.y);
    ctx.arc(f.x, f.y, f.size, 0, 7);
  }
  ctx.fill();
}

let last = performance.now();
requestAnimationFrame(function frame(now) {
  step(snow, Math.min(Math.max(now - last, 0) / 1000, 1 / 30));
  last = now;
  draw(back, '#dcebf8', (f) => f.z < 0.6);
  draw(front, '#fff', (f) => f.z >= 0.6);
  requestAnimationFrame(frame);
});

// --- Тряска телефона ---

// iOS отдаёт ускорение с обратным знаком относительно стандарта
const sign = CSS.supports('-webkit-touch-callout', 'none') ? 1 : -1;
const SHAKE_FROM = 3; // м/с², порог срабатывания: меньше — чувствительнее
let g = null;

addEventListener('devicemotion', ({ accelerationIncludingGravity: a }) => {
  if (a?.x == null) return; // на компьютере датчика нет

  // Из осей телефона в оси экрана (y вниз) с учётом поворота
  const angle = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  const x = sign * (a.x * Math.cos(angle) - a.y * Math.sin(angle));
  const y = -sign * (a.x * Math.sin(angle) + a.y * Math.cos(angle));
  const z = sign * a.z;

  if (!g) {
    g = { x, y, z };
    hint.textContent = 'Потрясите телефон';
  }
  g.x += (x - g.x) * 0.1;
  g.y += (y - g.y) * 0.1;
  g.z += (z - g.z) * 0.1;

  // Если телефон лежит плашмя, снег всё равно медленно оседает вниз
  const flat = 1 - Math.min(1, Math.hypot(g.x, g.y) / 9.8);
  snow.gravity.x = g.x / 9.8;
  snow.gravity.y = g.y / 9.8 + flat * 0.4;

  const force = Math.hypot(x - g.x, y - g.y, z - g.z);
  if (force > SHAKE_FROM) {
    shake(snow, Math.min((force - SHAKE_FROM) / 100, 0.15), (x - g.x) * 1.5, (y - g.y) * 1.5);
    hint.textContent = '';
  }
});

// Касание встряхивает шар на компьютере, а на iPhone ещё и включает датчик:
// Safari даёт к нему доступ только после нажатия.
const askPermission = globalThis.DeviceMotionEvent?.requestPermission?.bind(DeviceMotionEvent);
if (askPermission && matchMedia('(pointer: coarse)').matches) hint.textContent = 'Коснитесь шара, чтобы включить датчик движения';

globe.addEventListener('click', async () => {
  shake(snow, 0.8);
  if (!calm) {
    globe.animate(
      { rotate: ['0deg', '-5deg', '4deg', '-2deg', '0deg'] },
      { duration: 500, easing: 'ease-in-out' },
    );
  }
  if (g) return;
  hint.textContent = '';
  if (!askPermission) return;
  const state = await askPermission().catch(() => 'denied');
  if (state !== 'granted') {
    hint.textContent = 'Нет доступа к датчику движения. Шар можно встряхивать касанием.';
  }
});
