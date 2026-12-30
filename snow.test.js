import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnow, groundY, shake, step } from './public/snow.js';

const run = (snow, sec) => { let moving; for (let i = 0; i < sec * 60; i++) moving = step(snow, 1 / 60); return moving; };
const share = (snow, fn) => snow.flakes.filter((_, i) => fn(...snow.pos.subarray(i * 3, i * 3 + 3))).length / snow.flakes.length;

test('снег оседает, взлетает от тряски, падает по гравитации и не покидает шар', () => {
  const snow = createSnow(400);
  const airborne = (x, y, z) => y > groundY(x, z) + 0.12;
  const inside = (x, y, z) => Math.hypot(x, y, z) <= 1;

  const moving = run(snow, 70);
  assert.ok(share(snow, airborne) < 0.05, 'осел');
  assert.ok(moving < 20, `почти всё замерло, движется ${moving}`);

  for (let i = 0; i < 20; i++) { shake(snow, 0.12, 0.2, 0.2, 0.1); step(snow, 1 / 60); }
  assert.equal(share(snow, inside), 1);
  run(snow, 1);
  assert.ok(share(snow, airborne) > 0.5, 'взлетел');

  snow.gravity = { x: 0, y: 1, z: 0 };
  run(snow, 80);
  assert.ok(share(snow, (x, y) => y > 0) > 0.95, 'перевёрнутый шар: снег у верха');
  assert.equal(share(snow, inside), 1);

  assert.ok(step(createSnow(400, true), 1 / 60) < 20, 'settled: снег сразу лежит');
});
