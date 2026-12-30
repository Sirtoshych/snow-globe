// Модель шара: стекло, подставка с надписью, ёлки, пара и точки снега.
// Радиус шара 1, центр в нуле: x вправо, y вверх, z к зрителю.
import * as T from './vendor/three.js';
import { groundY } from './snow.js';

const INSCRIPTION = ['Поздравляю', 'с новым годом!'];

const MOON = [0.4, 0.48, -0.68];

const mat = (color, roughness = 0.75, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  skin: mat('#dca585'),
  lips: mat('#b4584c'),
  hair: mat('#2f1f19', 0.6),
  brown: mat('#6b442e', 0.7),
  beard: mat('#38261e', 0.85),
  black: mat('#1c1b21', 0.8),
  lens: mat('#0c0b0e', 0.12),
  tee: mat('#eae5da', 0.85),
  shorts: mat('#766b64', 0.85),
  jeans: mat('#5f86b4', 0.85),
  shoes: mat('#f4f1ea', 0.6),
  snow: mat('#dfe7f2', 0.9),
  fir: mat('#1f6350', 0.85),
  bark: mat('#5b3a29', 0.9),
  wood: mat('#8f2329', 0.28),
  brass: mat('#d9a850', 0.24, 1),
};

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const v = (p) => new T.Vector3(...p);
const ball = (parent, m, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const mesh = add(parent, new T.SphereGeometry(r, 32, 20), m, x, y, z);
  mesh.scale.set(sx, sy, sz);
  return mesh;
};
const lathe = (points, ...arc) => new T.LatheGeometry(points.map((p) => new T.Vector2(...p)), ...arc);

// Цилиндр со скруглёнными концами между двумя точками
function limb(parent, m, r, from, to) {
  const a = v(from);
  const dir = v(to).sub(a);
  const mesh = add(parent, new T.CapsuleGeometry(r, dir.length(), 6, 16), m);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
}

// Трубка по точкам; taper сужает её к концу, как прядь волос
function tube(parent, m, r, points, taper = false, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map(v), closed);
  const rings = 32;
  const geometry = new T.TubeGeometry(curve, rings, r, 10, closed);
  if (taper) {
    const p = geometry.attributes.position;
    const q = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 11) / rings;
      const c = curve.getPointAt(u);
      q.fromBufferAttribute(p, i).sub(c).multiplyScalar(1 - u ** 2).add(c);
      p.setXYZ(i, q.x, q.y, q.z);
    }
    geometry.computeVertexNormals();
  }
  return add(parent, geometry, m);
}

function glasses(head, y, z, lensX, r, squash) {
  for (const s of [-1, 1]) {
    ball(head, M.lens, r, s * lensX, y, z, 1, squash, 0.35).rotation.y = s * 0.28;
    limb(head, M.lens, 0.7, [s * (lensX + r - 1), y + 2, z - 1.5], [s * 16, y + 2.5, 1]);
  }
  limb(head, M.lens, 0.8, [-3, y + 1.5, z + 1], [3, y + 1.5, z + 1]);
}

function smile(head, y, z, r) {
  const mesh = add(head, new T.TorusGeometry(r, 0.75, 8, 20, Math.PI * 0.56), M.lips, 0, y, z);
  mesh.rotation.z = Math.PI * 1.22;
}

const shoe = (g, x) => ball(g, M.shoes, 6.5, x, 4, 3, 0.95, 0.75, 1.45);

// --- Фигурки: рост около 140, ступни на y = 0, лицом к зрителю ---

function bearded() {
  const g = new T.Group();
  for (const s of [-1, 1]) {
    shoe(g, s * 8);
    limb(g, M.skin, 4.9, [s * 8, 8, 0], [s * 8, 26, 0]);
    add(g, new T.CylinderGeometry(9, 8.8, 24, 24), M.shorts, s * 8, 34, 0);
  }
  // Торс клином; грудь — лёгкий рельеф спереди, шов сферы вращения спрятан на спине
  const outline = [[0, 41], [18.4, 41], [18, 55], [20.6, 73], [21, 83], [17.5, 91.5], [8.5, 97], [0, 98]];
  const rows = outline.slice(1).flatMap(([r1, y1], i) => {
    const [r0, y0] = outline[i];
    return Array.from({ length: 8 }, (_, k) => [r0 + ((r1 - r0) * k) / 8, y0 + ((y1 - y0) * k) / 8]);
  });
  const torso = lathe([...rows, outline.at(-1)], 72, Math.PI);
  const p = torso.attributes.position;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const chest = smooth(69, 76, y) * (1 - smooth(80, 93, y)) * (1 - smooth(11, 19, Math.abs(x))) * (1 - 0.45 * Math.exp(-((x / 2.5) ** 2)));
    if (z > 0) p.setZ(i, z + chest * 2.6);
  }
  torso.computeVertexNormals();
  add(g, torso, M.tee).scale.z = 0.7;

  // Одна рука заведена назад, другая обнимает
  limb(g, M.tee, 7.8, [18.5, 86, 0], [26, 72, -2]);
  limb(g, M.skin, 5.3, [26, 71, -2], [26.5, 55, -5]);
  limb(g, M.skin, 4.7, [26.5, 55, -5], [10, 47, -16]);
  limb(g, M.tee, 7.6, [-18.5, 86, -3], [-28, 78, -9]);
  limb(g, M.skin, 5.1, [-28, 78, -9], [-46, 68, -13]);

  // Сумка через плечо
  tube(g, M.black, 1.5, [[10, 97.5, 1], [6, 87, 14.5], [-3, 73, 16.8], [-13, 55, 11.5], [-19.5, 50, 0], [-7, 68, -15.8], [7, 88, -13]], false, true);
  const s = new T.Shape();
  s.moveTo(-6, -8).lineTo(6, -8).lineTo(6, 8).lineTo(-6, 8);
  const bag = new T.ExtrudeGeometry(s, { depth: 3, bevelSize: 2.5, bevelThickness: 2.5, bevelSegments: 5 });
  add(g, bag, M.black, -12, 46, 12).rotation.y = -0.35;

  limb(g, M.skin, 6.6, [0, 94, 0], [0, 104, 0]);
  const head = new T.Group();
  head.position.set(0, 117, 0);
  head.rotation.z = 0.15;
  g.add(head);
  ball(head, M.skin, 17, 0, 0, 0, 0.94, 1.05, 0.94);
  for (const e of [-1, 1]) ball(head, M.skin, 3.6, e * 16, -1, 0, 0.6, 1, 0.8);
  ball(head, M.skin, 2.7, 0, -2.5, 16.5, 0.9, 1, 1);
  // Борода: нижняя передняя часть сферы, усы, подбородок
  add(head, new T.SphereGeometry(17.7, 40, 20, -0.12, Math.PI + 0.24, Math.PI * 0.6, Math.PI * 0.4), M.beard).scale.set(0.95, 1.1, 0.97);
  for (const e of [-1, 1]) limb(head, M.beard, 2, [e * 1, -6.3, 15.6], [e * 7, -8, 13.6]);
  smile(head, -6.6, 16.4, 4.6);
  glasses(head, 2, 14.6, 7.2, 6.3, 0.82);
  // Волосы гладко зачёсаны назад
  add(head, new T.SphereGeometry(18.2, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), M.brown).scale.set(0.97, 1.08, 0.97);
  add(head, new T.SphereGeometry(18, 40, 16, Math.PI * 0.95, Math.PI * 1.1, 0, Math.PI * 0.68), M.brown).scale.set(0.97, 1.06, 0.98);
  for (let x = -12; x <= 12; x += 1.5) {
    const top = Math.sqrt(18.4 ** 2 - x * x) * 1.06;
    const front = Math.sqrt(16 ** 2 - x * x);
    tube(head, M.brown, 4, [[x * 0.8, 7, front * 0.7], [x, top * 0.8, front * 0.8], [x * 1.04, top + 0.6, 1], [x * 1.02, top * 0.72, -front * 0.85], [x * 0.8, 0, -front]], true);
  }
  return g;
}

function kerchief() {
  const g = new T.Group();
  for (const s of [-1, 1]) {
    shoe(g, s * 7);
    limb(g, M.jeans, 6.4, [s * 7, 11, 0], [s * 7, 38, 0]);
  }
  add(g, lathe([[0, 31], [18.5, 31], [17.5, 52], [15.5, 68], [12, 77], [5, 82], [0, 82]], 40), M.black).scale.z = 0.72;
  for (const s of [-1, 1]) {
    limb(g, M.black, 6, [s * 13, 72, 0], [s * 19, 57, 1]);
    limb(g, M.skin, 3.7, [s * 19, 56, 1], [s * 20.5, 36, 4]);
  }
  limb(g, M.skin, 4.6, [0, 79, 0], [0, 88, 0]);

  const head = new T.Group();
  head.position.set(0, 98, 0);
  head.rotation.z = -0.17;
  g.add(head);
  ball(head, M.skin, 15.5, 0, 0, 0, 0.93, 1.04, 0.92);
  ball(head, M.skin, 2.1, 0, -2.5, 14.6);
  smile(head, -5.5, 13.2, 4.2);
  glasses(head, 1.5, 13.2, 6.3, 5.6, 1);
  // Волосы: затылок, пряди вдоль лица и развевающиеся на ветру
  add(head, new T.SphereGeometry(16.6, 40, 20, Math.PI * 0.93, Math.PI * 1.14, 0, Math.PI * 0.8), M.hair);
  add(head, new T.SphereGeometry(16.3, 40, 12, 0, Math.PI * 2, 0, Math.PI * 0.33), M.hair);
  for (const [x, z, r, dx, dy] of [[-13, 5, 4.5, -7, -38], [-13, -2, 6, -13, -46], [-8, -9, 7, -14, -50], [0, -11, 7.5, -9, -52], [8, -9, 6.5, -5, -48], [13, 0, 4.5, 1, -34], [13, 5, 3.6, 1, -26]]) {
    tube(head, M.hair, r, [[x * 0.8, 9, z * 0.8], [x * 1.12, -10, z - 1], [x + dx * 0.5, dy * 0.65, z - 3], [x + dx, dy, z - 4]], true);
  }
  for (const [y, z, len] of [[2, -3, 26], [-6, -6, 32], [-14, -4, 28], [-22, -7, 30]]) {
    tube(head, M.hair, 1.8, [[-13, y, z], [-13 - len * 0.4, y - 5, z], [-13 - len * 0.75, y - 3, z - 2], [-13 - len, y - 8, z - 1]], true);
  }
  // Косынка с острым верхом
  const cap = add(head, lathe([[17.5, 1], [17.6, 5], [16.4, 10], [13.4, 14.5], [9, 18.5], [4.5, 22], [1.5, 24.5], [0, 25]], 40), M.black);
  cap.rotation.x = -0.3;
  return g;
}

function fir(scale) {
  const g = new T.Group();
  add(g, new T.CylinderGeometry(0.035, 0.045, 0.16, 16), M.bark, 0, 0.06);
  for (const [y, r, h] of [[0.27, 0.25, 0.32], [0.46, 0.2, 0.28], [0.63, 0.145, 0.25]]) {
    // Волнистый край у веток и у снежной шапки
    const cone = (radius, height, material, py) => {
      const geometry = new T.ConeGeometry(radius, height, 72, 6);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const low = 0.5 - p.getY(i) / height;
        const wave = Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 8) * low ** 3;
        p.setXYZ(i, p.getX(i) * (1 + wave * 0.07), p.getY(i) + wave * 0.016, p.getZ(i) * (1 + wave * 0.07));
      }
      geometry.computeVertexNormals();
      add(g, geometry, material, 0, py);
    };
    cone(r, h, M.fir, y);
    cone(r * 0.74, h * 0.72, M.snow, y + h * 0.16);
  }
  g.scale.setScalar(scale);
  return g;
}

// --- Текстуры ---

function texture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Ночное небо на внутренней стороне шара
const sky = () => texture(2048, 1024, (c, w, h) => {
  const grad = c.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, '#0b1c3d'], [0.35, '#173564'], [0.56, '#4a7ba8'], [0.68, '#a3c3dc'], [1, '#c3d9ec']]) grad.addColorStop(at, color);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  const [mx, my, mz] = MOON;
  const moon = [w * (Math.atan2(mz, -mx) / (Math.PI * 2) + 1), h * (Math.acos(my / Math.hypot(...MOON)) / Math.PI)];
  const glow = c.createRadialGradient(...moon, 30, ...moon, 130);
  glow.addColorStop(0, 'rgba(253,241,207,.5)');
  glow.addColorStop(1, 'rgba(253,241,207,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  // Холмы: целое число волн, чтобы края текстуры сошлись
  for (const [y, amp, k, color] of [[0.62, 0.028, 5, '#7aa6c8'], [0.655, 0.02, 7, '#9dc0db']]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (y - amp * Math.sin((x / w) * Math.PI * 2 * k + k)));
    c.lineTo(w, h);
    c.fill();
  }
});

const label = () => texture(1024, 400, (c, w, h) => {
  c.fillStyle = '#ffdf9a';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = "italic 138px Georgia, 'Noto Serif', serif";
  INSCRIPTION.forEach((line, i) => c.fillText(line, w / 2, h * (0.28 + i * 0.42), w - 40));
});

// Комната, которая отражается в стекле и латуни: тёмная, с окном и лампой
function room(renderer) {
  const scene = new T.Scene();
  const glow = (color, power) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.BackSide });
  scene.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), glow('#75685a', 0.6)));
  const panel = (w, h, x, y, z, color, power) => {
    const m = glow(color, power);
    m.side = 2; // обе стороны
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, 0.1), m);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  for (const dx of [-1.15, 1.15]) for (const dy of [-1.4, 1.4]) panel(2, 2.5, -7 + dx, 6 + dy, 7 + dx, '#fff4dd', 13);
  panel(1.2, 6, 10, 2, 3, '#ffd9a0', 6);
  panel(7, 7, 0, 14, -2, '#dcecff', 2.5);
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.01).texture;
  pmrem.dispose();
  return env;
}

// --- Сборка ---

export function createScene(canvas, snow) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new T.Scene();
  scene.environment = room(renderer);
  scene.environmentIntensity = 0.55;
  scene.add(new T.HemisphereLight('#eef2ff', '#b9bfcc', 0.95));
  const sun = new T.DirectionalLight('#fff0d8', 2.4);
  sun.position.set(-2.2, 3.4, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 9 });
  sun.shadow.normalBias = 0.015;
  scene.add(sun);

  const camera = new T.PerspectiveCamera(28, 0.8, 0.1, 30);
  camera.position.set(0, 1.15, 6.3);
  camera.lookAt(0, -0.37, 0);

  // wobble качается вокруг низа подставки, tilt наклоняется вокруг середины, globe вращается вокруг своей оси
  const wobble = new T.Group();
  wobble.position.y = -1.5;
  const tilt = new T.Group();
  tilt.position.y = 1.25;
  const globe = new T.Group();
  globe.position.y = 0.25;
  wobble.add(tilt);
  tilt.add(globe);
  scene.add(wobble);

  const plain = (geometry, material) => {
    const mesh = new T.Mesh(geometry, material);
    globe.add(mesh);
    return mesh;
  };

  plain(new T.SphereGeometry(0.995, 64, 40), new T.MeshBasicMaterial({ map: sky(), side: T.BackSide, toneMapped: false }));

  ball(globe, new T.MeshBasicMaterial({ color: '#fdf1cf', toneMapped: false }), 0.085, ...MOON).castShadow = false;

  // Сугроб, его край уходит под подставку
  const hill = [];
  for (let r = 0.75; r > 0; r -= 0.05) hill.push([r, groundY(r, 0)]);
  add(globe, lathe([[0.62, -0.77], [0.7, -0.7], ...hill, [0, groundY(0, 0)]], 64), M.snow);

  for (const [x, z, s] of [[-0.52, -0.16, 0.86], [0.53, -0.2, 0.7], [-0.24, -0.54, 0.62], [0.26, -0.56, 0.52]]) {
    const tree = fir(s);
    tree.position.set(x, groundY(x, z) - 0.01, z);
    tree.rotation.y = x * 5;
    globe.add(tree);
  }

  for (const [figure, x, z, turn] of [[bearded(), 0.15, 0.12, -0.12], [kerchief(), -0.15, 0.17, 0.14]]) {
    figure.scale.setScalar(1 / 150);
    figure.position.set(x, groundY(x, z), z);
    figure.rotation.y = turn;
    globe.add(figure);
  }

  // Подставка
  const body = [[0.93, -1.42], [0.9, -1.3], [0.84, -1.12], [0.78, -0.95], [0.75, -0.8]];
  const bodyMesh = plain(lathe(body, 96), M.wood);
  plain(lathe([[0.7, -0.84], [0.79, -0.84], [0.805, -0.8], [0.8, -0.75], [0.77, -0.705], [0.71, -0.69], [0.67, -0.7]], 96), M.brass);
  plain(lathe([[0, -1.5], [0.97, -1.5], [0.995, -1.47], [0.985, -1.42], [0.95, -1.38], [0.9, -1.375]], 96), M.brass);
  bodyMesh.receiveShadow = false;
  const text = lathe(body.map(([r, y]) => [r + 0.006, y]), 48, -0.72, 1.44);
  plain(text, new T.MeshStandardMaterial({ map: label(), transparent: true, roughness: 0.4, metalness: 0.2 }));

  // Снег: точки, освещённые как шарики
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(snow.pos, 3));
  geometry.setAttribute('size', new T.BufferAttribute(snow.size, 1));
  const points = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { scale: { value: 1 } },
    vertexShader: `
      attribute float size;
      uniform float scale;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = max(1.5, size * scale / -p.z);
      }`,
    fragmentShader: `
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float light = dot(vec3(p.x, -p.y, sqrt(1.0 - d)), normalize(vec3(-0.5, 0.8, 0.7)));
        gl_FragColor = vec4(mix(vec3(0.48, 0.63, 0.8), vec3(1.0), smoothstep(-0.3, 0.6, light)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  globe.add(points);

  // Стекло: чёрный материал со сложением оставляет только отражения и блик по краю
  // ponytail: без преломления, оно удваивает отрисовку; нужен реализм — MeshPhysicalMaterial.transmission
  const glass = new T.Mesh(
    new T.SphereGeometry(1, 96, 64),
    new T.MeshStandardMaterial({ color: '#000', roughness: 0.03, envMapIntensity: 1.5, blending: T.AdditiveBlending, transparent: true, depthWrite: false }),
  );
  glass.position.y = 0.25;
  tilt.add(glass);

  const force = new T.Vector3();
  const turn = new T.Quaternion();

  return {
    globe,
    tilt,
    wobble,
    // Сила в осях экрана → в осях повёрнутого шара
    toGlobe: (x, y, z) => force.set(x, y, z).applyQuaternion(globe.getWorldQuaternion(turn).invert()),
    resize(w, h) {
      const dpr = Math.min(devicePixelRatio, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      points.material.uniforms.scale.value = (h * dpr) / Math.tan((camera.fov * Math.PI) / 360);
    },
    render(turned) {
      geometry.attributes.position.needsUpdate = true;
      if (turned) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    },
  };
}
