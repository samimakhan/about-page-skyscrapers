// The scene, camera and photo panel. The words and photos are in places.js, the 3D models in towers.js.
(async () => {
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js');
const { TOWERS, night, water, stadium } = window.makeTowers(THREE);

const root = document.getElementById('skyline');
const canvas = root.querySelector('canvas'), nav = root.querySelector('nav'), panel = root.querySelector('aside');
const places = window.PLACES.filter((p) => TOWERS[p.id]);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const editing = ['', 'localhost', '127.0.0.1'].includes(location.hostname); // photo slots show only on your own computer
const testTime = new URLSearchParams(location.search).get('t');
const now = () => (testTime ? new Date(testTime) : new Date());

// ------------------------------------------------------------ scene
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 50, 9000);
const hemi = new THREE.HemisphereLight('#dcebff', '#b9ae9d', 1), sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 2;
Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 900, bottom: -500, near: 100, far: 3600 });
sun.target.position.set(0, 200, 0);
scene.add(hemi, sun, sun.target);

const EDGE = 655, MIDDLE = 42; // half the length of the base and where its centre is, in metres
function slab(shape, depth, y, color, o, x = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o }));
  m.position.set(x, y, 0); m.receiveShadow = true; scene.add(m);
}
function rounded(w, d, r) {
  const s = new THREE.Shape();
  s.absarc(w - r, d - r, r, 0, Math.PI / 2); s.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI);
  s.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5); s.absarc(w - r, -d + r, r, Math.PI * 1.5, Math.PI * 2);
  return s;
}
slab(rounded(EDGE, 165, 60), 30, -30, '#ece9e2', {}, MIDDLE);
const lake = new THREE.Shape(new THREE.SplineCurve([[75, -120], [130, -98], [200, -112], [270, -100], [340, -112], [352, -138], [280, -150], [200, -140], [120, -152], [75, -120]].map((p) => new THREE.Vector2(...p))).getPoints(80));
slab(lake, 1, 0.2, '#3fa3c6', { roughness: 0.25, metalness: 0.1 });
const dome = stadium(); dome.position.set(-282, 0, -25); scene.add(dome);

const spots = [];
for (let i = 0; i < 1600 && spots.length < 130; i++) { // a repeatable scatter of trees, clear of the buildings and the water
  const r = (n) => { const v = Math.sin(i * n) * 43758.5; return v - Math.floor(v); };
  const x = MIDDLE - 630 + r(12.99) * 1260, z = -140 + r(78.23) * 280;
  if (Math.hypot(x + 282, z + 25) < 112 || Math.hypot(x + 130, z - 10) < 42 || Math.hypot(x - 35, z - 55) < 68 || Math.hypot(x - 215, z) < 104
    || Math.hypot(x - 600, z) < 92 || (x > 350 && x < 450 && z > -65) || (x > 60 && x < 370 && z > 88) || (x > -625 && x < -385 && z > -100)) continue;
  spots.push([x, z, 0.7 + r(3.7) * 0.7]);
}
const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(7, 1), new THREE.MeshStandardMaterial({ color: '#6f9468', roughness: 1 }), spots.length);
spots.forEach(([x, z, s], i) => trees.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 6 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.2, s))));
trees.castShadow = true; scene.add(trees);

const targets = [];
for (const p of places) {
  const t = TOWERS[p.id], g = t.make();
  g.position.set(t.x, 0, t.z); scene.add(g);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(t.top, t.r, p.height, 12), new THREE.MeshBasicMaterial());
  hit.position.set(t.x, p.height / 2, t.z); hit.visible = false; hit.userData.id = p.id; hit.updateMatrixWorld(); targets.push(hit);
}

// ------------------------------------------------------------ light, from the sun's height in degrees
const SKY = [ // sun height, top of sky, horizon, sunlight, sun strength, fill strength
  [-12, '#0c1533', '#34406f', '#8ea6e8', 0.7, 0.55],
  [-3, '#33457f', '#e39a86', '#ffb08a', 0.9, 0.8],
  [5, '#6c9fd2', '#f7d3ae', '#ffd2a0', 2.9, 0.95],
  [28, '#5ba6e0', '#d9ecf5', '#fff4e2', 3.3, 1.2],
];
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
function light(h) {
  let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], t = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  root.style.background = `linear-gradient(#${mix(a[1], b[1], t).getHexString()}, #${mix(a[2], b[2], t).getHexString()} 88%)`;
  sun.color.copy(mix(a[3], b[3], t)); sun.intensity = a[4] + (b[4] - a[4]) * t; hemi.intensity = a[5] + (b[5] - a[5]) * t;
  const e = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(Math.abs(h), 16, 55)), az = 0.95;
  sun.position.set(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(1900).add(sun.target.position);
  night.value = 1 - THREE.MathUtils.smoothstep(h, -5, 3);
  root.toggleAttribute('data-dark', h < -1);
}
function sunHeight({ lat, lon }, d) {
  const rad = Math.PI / 180, n = d / 864e5 - 10957.5, L = (280.46 + 0.9856474 * n) * rad, g = (357.528 + 0.9856003 * n) * rad;
  const l = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, tilt = 23.439 * rad;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(tilt) * Math.sin(l));
  const hour = (280.46062 + 360.98564737 * n + lon) * rad - ra;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(hour)) / rad;
}

// ------------------------------------------------------------ camera
const REST_LIGHT = 14;
let W = 1, H = 1, open = null, raf = 0, last = 0;
const cur = {}, goal = {};
let pan = 100, perPx = 1; // on narrow screens the skyline is wider than the page: pan is the spot in the middle, in metres
const swiping = () => W < 1000;
const limit = (x) => { const m = Math.max(EDGE + 20 - (W * perPx) / 2, 0); return THREE.MathUtils.clamp(x, MIDDLE - m, MIDDLE + m); };
function aim() {
  const small = W <= 760, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // the part of the screen the subject should fill: centre offset and size, in pixels
  let box, mid, halfW, halfH, pitch = 0.13;
  if (open) {
    const t = TOWERS[open.id];
    box = small ? { x: 0, y: -H * 0.25, w: W, h: H * 0.47 } : { x: -200, y: 0, w: W - 400, h: H * 0.94 };
    const v = { x: 0, y: open.height * 0.48, z: 0, halfH: open.height * 0.56, halfW: 120, pitch, ...t.view };
    mid = [t.x + v.x, v.y, t.z + v.z]; ({ halfH, halfW, pitch } = v);
  } else {
    box = swiping() ? { x: 0, y: H * 0.07, w: W, h: H * 0.66 } : { x: Math.min(W * 0.1, 150), y: -H * 0.01, w: W * 0.8, h: H * 0.9 };
    mid = [MIDDLE, 375, 0]; halfH = 485; halfW = swiping() ? 1 : EDGE + 20;
  }
  const dist = Math.max((halfH * H) / (box.h * tan), (halfW * H) / (box.w * tan));
  if (!open && swiping()) { perPx = (2 * dist * tan) / H; pan = mid[0] = limit(pan); }
  Object.assign(goal, { pitch, x: mid[0], y: mid[1], z: mid[2], dist, ox: box.x, oy: box.y, h: open ? sunHeight(open, now()) : REST_LIGHT });
}
let onScreen = true, settled = true, shadowAt = null;
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(t) {
  raf = 0;
  const flows = onScreen && !still.matches;
  if (settled && flows && t - last < 30) { raf = requestAnimationFrame(frame); return; } // only the water is moving: half speed is plenty
  if (flows) water.time.value += Math.min(t - last, 100) / 1000;
  const k = still.matches ? 1 : 1 - Math.exp(-Math.min(t - last, 400) / 260); last = t;
  let moving = false;
  for (const key in goal) {
    const d = goal[key] - (cur[key] ?? goal[key]), eps = key === 'yaw' || key === 'pitch' ? 0.0005 : 0.05;
    if (Math.abs(d) > eps) { cur[key] += d * k; moving = true; } else cur[key] = goal[key];
  }
  draw(); settled = !moving;
  if (moving || flows) raf = requestAnimationFrame(frame);
}
function draw() {
  const { pitch } = cur;
  camera.position.set(cur.x + Math.sin(cur.yaw) * Math.cos(pitch) * cur.dist, cur.y + Math.sin(pitch) * cur.dist, cur.z + Math.cos(cur.yaw) * Math.cos(pitch) * cur.dist);
  camera.lookAt(cur.x, cur.y, cur.z);
  camera.setViewOffset(W, H, -cur.ox, -cur.oy, W, H);
  camera.updateMatrixWorld();
  light(cur.h);
  if (shadowAt !== cur.h) { renderer.shadowMap.needsUpdate = true; shadowAt = cur.h; } // shadows change only with the sun
  renderer.render(scene, camera);
  const c = Math.cos(cur.yaw), s = Math.sin(cur.yaw);
  for (const b of nav.children) { // names sit under each tower, just past the edge of the base nearest the camera
    const t = TOWERS[b.dataset.id], v = new THREE.Vector3(t.x + s * 175, -34, c * 180).project(camera);
    const half = b.offsetWidth / 2, at = (v.x * 0.5 + 0.5) * W, x = swiping() ? at : THREE.MathUtils.clamp(at, half + 4, W - half - 4);
    b.style.transform = `translate(${x - half}px, ${Math.min((0.5 - v.y * 0.5) * H + 4, H - b.offsetHeight - 6)}px)`;
  }
}
function resize() {
  W = root.clientWidth; H = root.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
  water.scale.value = (H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  camera.aspect = W / H; aim(); Object.assign(cur, goal); draw(); wake();
}

// ------------------------------------------------------------ the photo panel
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const session = {}; // photos tried out with the picker; they last until the page is reloaded
function figure({ src, alt, caption }) { return el('figure', {}, el('img', { src, alt: alt || caption || '' }), caption && el('figcaption', {}, caption)); }
function fill(p) {
  const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', timeZone: p.tz }).format(now());
  const next = places[(places.indexOf(p) + 1) % places.length], shots = [...(p.photos ?? []), ...(session[p.id] ?? [])];
  const close = el('button', { className: 'close', type: 'button', onclick: () => choose(null) });
  close.setAttribute('aria-label', 'Close');
  close.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg>';
  const photos = el('div', { className: 'photos' }, ...shots.map(figure));
  if (!shots.length && editing) {
    const input = el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: () => {
      session[p.id] = [...input.files].map((f) => ({ src: URL.createObjectURL(f), alt: `Photo from ${p.city}` })); if (input.files.length) fill(p);
    } });
    photos.append(el('label', { className: 'add' }, input, el('b', {}, 'Try a photo here'), el('small', {}, 'Stays on your computer. Add it to places.js to keep it.')));
  } else if (!shots.length) photos.append(el('p', { className: 'meta' }, 'Photos coming soon.'));
  panel.replaceChildren(...[close, el('h3', {}, p.name), el('p', { className: 'meta' }, `${p.city}. ${p.detail || `${p.height} m tall`}${p.visited ? `. Visited ${p.visited}` : ''}`),
    el('p', { className: 'meta' }, `It's ${time} there now, and the light matches.`), p.note && el('p', {}, p.note), photos,
    next !== p && el('button', { className: 'other', type: 'button', onclick: () => choose(next) }, `Go to ${next.name}`)].filter(Boolean));
  panel.setAttribute('aria-label', p.name); panel.scrollTop = 0;
}
function choose(p) {
  const before = open; open = p;
  if (before) pan = TOWERS[before.id].x;
  root.toggleAttribute('data-open', !!p); panel.hidden = !p; goal.yaw = 0;
  if (p) { fill(p); panel.focus({ preventScroll: true }); }
  else if (before) nav.querySelector(`[data-id="${before.id}"]`).focus({ preventScroll: true });
  aim(); wake();
}

// ------------------------------------------------------------ input
let pressing = false; // a tap also focuses the button, and must not slide it from under the finger
addEventListener('pointerup', () => { pressing = false; });
addEventListener('pointercancel', () => { pressing = false; });
for (const p of places) {
  const b = el('button', { type: 'button', onclick: () => choose(p) }, el('b', {}, p.name), el('span', {}, p.city));
  b.dataset.id = p.id; nav.append(b);
  b.addEventListener('pointerdown', () => { pressing = true; });
  b.addEventListener('focus', () => { if (swiping() && !open && !pressing) { pan = TOWERS[p.id].x; aim(); wake(); } }); // tabbing brings it into view
}
const ray = new THREE.Raycaster();
function under(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
  const id = ray.intersectObjects(targets)[0]?.object.userData.id;
  return places.find((p) => p.id === id);
}
let grab = null;
canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, yaw: goal.yaw, pan, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (grab) {
    const dx = e.clientX - grab.x; if (Math.abs(dx) > 5) grab.moved = true;
    if (grab.moved) { canvas.classList.add('drag');
      if (swiping() && !open) { pan = grab.pan - dx * perPx; aim(); wake(); return; }
      const y = grab.yaw - dx * 0.006; goal.yaw = open ? y : THREE.MathUtils.clamp(y, -0.7, 0.7); wake(); }
    return;
  }
  const p = under(e); canvas.classList.toggle('over', !!p);
  for (const b of nav.children) b.classList.toggle('over', b.dataset.id === p?.id);
});
canvas.addEventListener('pointerup', (e) => { const click = grab && !grab.moved; grab = null; canvas.classList.remove('drag'); if (click) { const p = under(e); if (p && p !== open) choose(p); } });
canvas.addEventListener('pointercancel', () => { grab = null; canvas.classList.remove('drag'); });
root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) choose(null); });

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping;
} catch { // no 3D on this device: the names and photos still work
  renderer = { render() {}, setSize() {}, setPixelRatio() {}, getPixelRatio: () => 1, shadowMap: {} };
}
goal.yaw = 0;
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(root); // rests when scrolled away
new ResizeObserver(resize).observe(root);
document.fonts?.ready.then(resize);
})().catch((e) => {
  console.error(e);
  document.querySelector('#skyline header p').textContent = "The 3D view couldn't load. Check your connection and reload the page.";
});
