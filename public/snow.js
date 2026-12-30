// Физика снега. Координаты совпадают с viewBox сцены (400×500), скорости в единицах/с.
export const GLOBE = { x: 200, y: 190, r: 160 };
export const groundY = (x) => 285 + 16 * ((x - 200) / 128) ** 2;

export function createSnow(count) {
  const flakes = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * GLOBE.r * 0.95;
    const z = Math.random(); // 0 — дальний план, 1 — ближний
    return {
      x: GLOBE.x + Math.cos(a) * d,
      y: GLOBE.y + Math.sin(a) * d,
      vx: 0,
      vy: 0,
      z,
      size: 0.8 + z * 1.4 + Math.random() * 0.7,
      fall: 20 + z * 14 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      inset: Math.random() * 12, // чтобы у стекла снег ложился слоем, а не линией
    };
  });
  return { flakes, stir: 0, t: 0, gravity: { x: 0, y: 1 } };
}

// strength 0..1; push — куда инерция сносит снег
export function shake(snow, strength, pushX = 0, pushY = 0) {
  snow.stir = Math.min(1, snow.stir + strength);
  for (const f of snow.flakes) {
    const a = Math.random() * Math.PI * 2;
    const k = Math.random() * 260 * strength;
    f.vx += Math.cos(a) * k - snow.gravity.x * k + pushX;
    f.vy += Math.sin(a) * k - snow.gravity.y * k + pushY;
  }
}

export function step(snow, dt) {
  snow.t += dt;
  snow.stir *= Math.exp(-dt / 2.5);
  const { t, gravity } = snow;
  const swirl = snow.stir * 130;
  const ease = Math.min(1, 3 * dt);

  for (const f of snow.flakes) {
    // Скорость, к которой снежинку тянет жидкость в шаре
    const tx = gravity.x * f.fall + Math.sin(f.y * 0.025 + t * 1.7 + f.phase) * swirl + Math.sin(t * 1.5 + f.phase) * 5;
    const ty = gravity.y * f.fall + Math.cos(f.x * 0.025 - t * 1.4 + f.phase) * swirl;
    f.vx += (tx - f.vx) * ease;
    f.vy += (ty - f.vy) * ease;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    const floor = groundY(f.x) + f.z * 44;
    if (f.y > floor) {
      const slope = (32 * (f.x - 200)) / 128 ** 2;
      const len = Math.hypot(slope, 1);
      f.y = floor;
      land(f, slope / len, -1 / len, tx, ty);
    }

    const dx = f.x - GLOBE.x;
    const dy = f.y - GLOBE.y;
    const d = Math.hypot(dx, dy);
    const r = GLOBE.r - f.inset;
    if (d > r) {
      f.x = GLOBE.x + (dx / d) * r;
      f.y = GLOBE.y + (dy / d) * r;
      land(f, -dx / d, -dy / d, tx, ty);
    }
  }
}

// n — нормаль внутрь шара. Гасим скорость в стенку; на пологом месте трение держит снежинку.
function land(f, nx, ny, tx, ty) {
  const vn = f.vx * nx + f.vy * ny;
  if (vn >= 0) return;
  f.vx -= vn * nx;
  f.vy -= vn * ny;
  const press = -(tx * nx + ty * ny);
  const slide = Math.abs(tx * ny - ty * nx);
  if (slide < press * 0.6) f.vx = f.vy = 0;
}
