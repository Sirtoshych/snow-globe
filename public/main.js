import { createSnow, shake, step } from './snow.js';
import { createScene } from './scene.js';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(console.error);
}

const button = document.querySelector('#globe');
const hint = document.querySelector('#hint');
const note = document.querySelector('#note');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Снег и сцена ---

const snow = createSnow(2500, calm);
if (!calm) shake(snow, 0.6);

let view;
try {
  view = createScene(button.querySelector('canvas'), snow);
} catch (err) {
  hint.textContent = 'Не получилось включить 3D: браузеру нужен WebGL';
  throw err;
}

let dirty = true;
new ResizeObserver(() => {
  view.resize(button.clientWidth, button.clientHeight);
  dirty = true;
}).observe(button);

const world = { x: 0, y: -1, z: 0 }; // куда тянет вниз, в осях экрана
let yaw = 0; // поворот шара пальцем вбок
let spin = 0; // его скорость, рад/с
let pitch = 0; // наклон пальцем вверх-вниз, можно перевернуть целиком
let pitchSpeed = 0;
const PEEK = -1.8; // наклон, при котором дно с запиской смотрит на зрителя
const bottomShown = () => Math.cos(pitch - PEEK) > 0.7;
let hintBefore = null; // подсказка, которую на время сменила записка
let swing = 0; // качание после касания
let swingSpeed = 0;
let lean = 0; // лёгкий поворот вслед за наклоном телефона

const down = [];
let last = performance.now();
requestAnimationFrame(function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
  last = now;

  if (!drag) {
    yaw += spin * dt;
    spin *= Math.exp(-dt * 2);
    // Отпустили — шар плавно встаёт на подставку ближайшим путём, а повёрнутый дном к зрителю так и остаётся
    const pose = bottomShown() ? PEEK : 0;
    const rest = pose + Math.round((pitch - pose) / (Math.PI * 2)) * Math.PI * 2;
    pitchSpeed += (-9 * (pitch - rest) - 6 * pitchSpeed) * dt;
    pitch += pitchSpeed * dt;
  }
  if (bottomShown() !== (hintBefore !== null)) {
    if (hintBefore === null) {
      hintBefore = hint.textContent;
      hint.textContent = 'Нажмите на записку';
    } else {
      hint.textContent = hintBefore;
      hintBefore = null;
    }
  }
  lean += ((calm ? 0 : world.x * 0.35) - lean) * Math.min(1, dt * 5);
  swingSpeed += (-150 * swing - 7 * swingSpeed) * dt;
  swing += swingSpeed * dt;

  const turned = dirty || Math.abs(view.globe.rotation.y - yaw - lean) > 1e-4 || Math.abs(view.tilt.rotation.x - pitch) > 1e-4 || Math.abs(view.wobble.rotation.z - swing) > 1e-4;
  if (turned) {
    view.globe.rotation.y = yaw + lean;
    view.tilt.rotation.x = pitch;
    view.wobble.rotation.z = swing;
  }
  view.toGlobe(world.x, world.y, world.z).toArray(down);
  [snow.gravity.x, snow.gravity.y, snow.gravity.z] = down;

  // Всё замерло — не рисуем, бережём батарею
  if (step(snow, dt) || turned) view.render(turned);
  dirty = false;
});

// --- Тряска телефона ---

// iOS отдаёт ускорение с обратным знаком относительно стандарта
const sign = CSS.supports('-webkit-touch-callout', 'none') ? 1 : -1;
const SHAKE_FROM = 3; // м/с², порог срабатывания: меньше — чувствительнее
let g = null;

addEventListener('devicemotion', ({ accelerationIncludingGravity: a }) => {
  if (a?.x == null) return; // на компьютере датчика нет

  // Из осей телефона в оси экрана с учётом поворота
  const angle = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  const x = sign * (a.x * Math.cos(angle) - a.y * Math.sin(angle));
  const y = sign * (a.x * Math.sin(angle) + a.y * Math.cos(angle));
  const z = sign * a.z;

  if (!g) {
    g = { x, y, z };
    hint.textContent = 'Потрясите телефон';
  }
  g.x += (x - g.x) * 0.1;
  g.y += (y - g.y) * 0.1;
  g.z += (z - g.z) * 0.1;

  // Телефон обычно держат полулёжа, поэтому наклон от себя ослаблен:
  // иначе весь снег уезжал бы на заднюю стенку
  const flat = 1 - Math.min(1, Math.hypot(g.x, g.y) / 9.8);
  world.x = g.x / 9.8;
  world.y = g.y / 9.8 - flat * 0.4;
  world.z = (g.z / 9.8) * 0.2;

  const force = Math.hypot(x - g.x, y - g.y, z - g.z);
  if (force > SHAKE_FROM) {
    const push = view.toGlobe(x - g.x, y - g.y, z - g.z).multiplyScalar(0.007);
    shake(snow, Math.min((force - SHAKE_FROM) / 100, 0.15), push.x, push.y, push.z);
    hint.textContent = '';
  }
});

// --- Касания: провести — повернуть шар, нажать — встряхнуть ---

let drag = null;
button.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, path: 0 };
  spin = pitchSpeed = 0;
  button.setPointerCapture(e.pointerId);
});
button.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  const turn = (dx / button.clientWidth) * 3.5;
  drag.path += Math.hypot(dx, dy);
  if (drag.path > 8) {
    // У перевёрнутого шара ось смотрит вниз: разворачиваем знак, чтобы он шёл за пальцем
    yaw += Math.cos(pitch) < 0 ? -turn : turn;
    pitch += (dy / button.clientWidth) * 3.5;
    spin = (Math.cos(pitch) < 0 ? -turn : turn) / Math.max((e.timeStamp - drag.t) / 1000, 0.008);
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.t = e.timeStamp;
});
let dragged = false;
for (const type of ['pointerup', 'pointercancel']) {
  button.addEventListener(type, (e) => {
    dragged = drag?.path > 8;
    if (calm || (drag && e.timeStamp - drag.t > 80)) spin = 0; // палец остановился перед отпусканием
    drag = null;
  });
}
button.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') yaw -= 0.2;
  if (e.key === 'ArrowRight') yaw += 0.2;
  if (e.key === 'ArrowUp') pitchSpeed -= 4;
  if (e.key === 'ArrowDown') pitchSpeed += 4;
  if (e.key.startsWith('Arrow')) e.preventDefault();
});

// Нажатие встряхивает шар на компьютере, а на iPhone ещё и включает датчик:
// Safari даёт к нему доступ только после нажатия.
const askPermission = globalThis.DeviceMotionEvent?.requestPermission?.bind(DeviceMotionEvent);
if (askPermission && matchMedia('(pointer: coarse)').matches) hint.textContent = 'Коснитесь шара, чтобы включить датчик движения';

button.addEventListener('click', async (e) => {
  if (dragged && e.detail) return; // это был поворот, а не нажатие
  if (bottomShown()) return note.showModal();
  shake(snow, 0.8);
  if (!calm) swingSpeed += 1.1;
  if (g) return;
  hint.textContent = '';
  if (!askPermission) return;
  const state = await askPermission().catch(() => 'denied');
  if (state !== 'granted') {
    hint.textContent = 'Нет доступа к датчику движения. Шар можно встряхивать касанием.';
  }
});
