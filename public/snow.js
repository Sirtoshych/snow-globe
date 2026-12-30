// Физика снега: кусочки пенопласта в воде. Шар радиусом 1 с центром в нуле: x вправо, y вверх, z к зрителю.
// Что крутить, если снег движется не так (единица — радиус шара)
const SINK = 0.045; // скорость, с которой тонет самая лёгкая снежинка, в секунду
const CURRENT = 0.42; // скорость течения сразу после сильной тряски
const CALM_DOWN = 4.5; // за сколько секунд течение ослабевает примерно втрое
const DRAG = 4; // насколько быстро вода гасит рывки

const GROUND = -0.6;
const SLOPE = 0.08;
export const groundY = (x, z) => GROUND - SLOPE * (x * x + z * z);

// settled — снег сразу лежит на земле
export function createSnow(count, settled = false) {
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count); // радиус снежинки
  const flakes = Array.from({ length: count }, (_, i) => {
    let x, y, z;
    do {
      x = Math.random() * 2 - 1;
      y = Math.random() * 2 - 1;
      z = Math.random() * 2 - 1;
    } while (x * x + y * y + z * z > 0.9 || (settled ? x * x + z * z > 0.5 : y < groundY(x, z)));
    if (settled) y = groundY(x, z);
    pos.set([x, y, z], i * 3);
    size[i] = 0.006 + Math.random() ** 2 * 0.009;
    return {
      vx: 0,
      vy: 0,
      vz: 0,
      fall: SINK + (size[i] - 0.006) * 2.5 + Math.random() * 0.025,
      phase: Math.random() * Math.PI * 2,
      inset: 0.01 + Math.random() * 0.06, // чтобы у стекла снег ложился слоем
      depth: Math.random() * 0.018, // и на землю тоже
    };
  });
  return { flakes, pos, size, stir: 0, t: 0, gravity: { x: 0, y: -1, z: 0 } };
}

// strength 0..1; push — куда инерция сносит снег
export function shake(snow, strength, pushX = 0, pushY = 0, pushZ = 0) {
  const { flakes, gravity: g } = snow;
  snow.stir = Math.min(1, snow.stir + strength);
  for (const f of flakes) {
    const k = Math.random() * 2.2 * strength;
    const up = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const side = Math.sqrt(1 - up * up);
    f.vx += (Math.cos(a) * side - g.x) * k + pushX;
    f.vy += (up - g.y) * k + pushY;
    f.vz += (Math.sin(a) * side - g.z) * k + pushZ;
  }
}

// Возвращает, сколько снежинок ещё движется
export function step(snow, dt) {
  snow.t += dt;
  snow.stir *= Math.exp(-dt / CALM_DOWN);
  const { t, pos, flakes, gravity: g } = snow;
  const swirl = snow.stir * CURRENT;
  const ease = Math.min(1, DRAG * dt);
  let moving = 0;

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    const k = i * 3;
    let x = pos[k];
    let y = pos[k + 1];
    let z = pos[k + 2];

    // Скорость воды вокруг снежинки плюс её собственное погружение. Сдвиг phase маленький:
    // соседние снежинки плывут вместе, как в общем потоке, а не каждая сама по себе
    const p = f.phase * 0.25;
    const tx = g.x * f.fall + Math.sin(y * 3 + z * 2 + t * 0.7 + p) * swirl + Math.sin(t * 0.9 + f.phase) * 0.012;
    const ty = g.y * f.fall + Math.cos(x * 3.2 - z * 1.5 - t * 0.6 + p) * swirl;
    const tz = g.z * f.fall + Math.sin(x * 2.5 - y * 2 + t * 0.5 + p * 2) * swirl + Math.cos(t * 0.8 + f.phase) * 0.012;
    f.vx += (tx - f.vx) * ease;
    f.vy += (ty - f.vy) * ease;
    f.vz += (tz - f.vz) * ease;
    x += f.vx * dt;
    y += f.vy * dt;
    z += f.vz * dt;

    const floor = groundY(x, z) + f.depth;
    if (y < floor) {
      const len = Math.hypot(2 * SLOPE * x, 1, 2 * SLOPE * z);
      y = floor;
      land(f, (2 * SLOPE * x) / len, 1 / len, (2 * SLOPE * z) / len, tx, ty, tz);
    }

    const d = Math.hypot(x, y, z);
    const r = 1 - f.inset;
    if (d > r) {
      land(f, -x / d, -y / d, -z / d, tx, ty, tz);
      x *= r / d;
      y *= r / d;
      z *= r / d;
    }

    pos[k] = x;
    pos[k + 1] = y;
    pos[k + 2] = z;
    if (f.vx || f.vy || f.vz) moving++;
  }
  return moving;
}

// n — нормаль внутрь шара. Гасим скорость в стенку; на пологом месте трение держит снежинку.
function land(f, nx, ny, nz, tx, ty, tz) {
  const vn = f.vx * nx + f.vy * ny + f.vz * nz;
  if (vn >= 0) return;
  f.vx -= vn * nx;
  f.vy -= vn * ny;
  f.vz -= vn * nz;
  const press = -(tx * nx + ty * ny + tz * nz);
  const slide = Math.hypot(tx + press * nx, ty + press * ny, tz + press * nz);
  if (slide < press * 0.6) f.vx = f.vy = f.vz = 0;
}
