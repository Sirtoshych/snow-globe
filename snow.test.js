import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnow, groundY, shake, step, GLOBE } from './public/snow.js';

const run = (snow, sec) => { for (let i = 0; i < sec * 60; i++) step(snow, 1 / 60); };
const share = (snow, fn) => snow.flakes.filter(fn).length / snow.flakes.length;

test('снег оседает, взлетает от тряски, падает по гравитации и не покидает шар', () => {
  const snow = createSnow(400);
  const airborne = (f) => f.y < groundY(f.x) - 20;
  const inside = (f) => Math.hypot(f.x - GLOBE.x, f.y - GLOBE.y) <= GLOBE.r + 0.01;

  run(snow, 30);
  assert.ok(share(snow, airborne) < 0.05, 'осел');

  for (let i = 0; i < 20; i++) { shake(snow, 0.12, 30, -30); step(snow, 1 / 60); }
  assert.equal(share(snow, inside), 1);
  run(snow, 1);
  assert.ok(share(snow, airborne) > 0.5, 'взлетел');

  snow.gravity = { x: 0, y: -1 };
  run(snow, 40);
  assert.ok(share(snow, (f) => f.y < GLOBE.y) > 0.95, 'перевёрнутый шар: снег у верха');
  assert.equal(share(snow, inside), 1);
});
