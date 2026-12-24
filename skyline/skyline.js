// The scene, camera and photo panel. The words and photos are in places.js, the landmarks in towers.js, the city round them in setting.js.
(async () => {
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js');
const { TOWERS, EXTRAS, night, water, kit } = window.makeTowers(THREE);

const root = document.getElementById('skyline');
const canvas = root.querySelector('canvas'), nav = root.querySelector('nav'), panel = root.querySelector('aside');
const places = window.PLACES.filter((p) => TOWERS[p.id]);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const editing = ['', 'localhost', '127.0.0.1'].includes(location.hostname); // photo slots show only on your own computer
const testTime = new URLSearchParams(location.search).get('t');
const now = () => (testTime ? new Date(testTime) : new Date());

// ------------------------------------------------------------ scene
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), EYE = 10, NEAR = 12, FAR = 6000;
scene.fog = new THREE.Fog('#fff', 350, 5200); // distance softens the far buildings, as haze does
const hemi = new THREE.HemisphereLight('#dcebff', '#b9ae9d', 1), sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true; sun.shadow.mapSize.setScalar(innerWidth < 760 ? 2048 : 4096); sun.shadow.normalBias = 1.5;
Object.assign(sun.shadow.camera, { left: -1050, right: 1050, top: 1050, bottom: -900, near: 100, far: 4600 });
sun.target.position.set(60, 100, -850);
scene.add(hemi, sun, sun.target, window.makeSetting(THREE, kit));
for (const { make, x, depth, turn = 0 } of EXTRAS) { const g = make(); g.position.set(x, 0, -depth); g.rotation.y = turn; scene.add(g); }
const targets = [];
for (const p of places) {
  const t = TOWERS[p.id], g = t.make();
  g.position.set(t.x, 0, -t.depth); scene.add(g);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(t.top, t.r, p.height, 12), new THREE.MeshBasicMaterial());
  hit.position.set(t.x, p.height / 2, -t.depth); hit.userData.id = p.id; hit.updateMatrixWorld(); targets.push(hit);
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
  const horizon = H / 2 + cur.v * cur.zoom, haze = mix(a[2], b[2], t);
  root.style.background = `linear-gradient(#${mix(a[1], b[1], t).getHexString()} ${horizon - 0.62 * cur.zoom}px, #${haze.getHexString()} ${horizon}px)`;
  scene.fog.color.copy(haze);
  sun.color.copy(mix(a[3], b[3], t)); sun.intensity = a[4] + (b[4] - a[4]) * t; hemi.intensity = a[5] + (b[5] - a[5]) * t;
  const e = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(Math.abs(h), 20, 55)), az = 0.95;
  sun.position.set(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(2300).add(sun.target.position);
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
// You stand still in the square and look straight ahead, so walls stay upright as they do in a drawing. Opening a place
// zooms into that part of the picture. A spot in the picture is u, v: metres sideways and up from eye level, per metre of depth.
const REST_LIGHT = 14;
let W = 1, H = 1, open = null, raf = 0, last = 0, pan = 0.02; // pan: the bearing in the middle on screens too narrow for the whole city
const cur = {}, goal = { step: 0 }; // step: how far you have side-stepped, by dragging
const swiping = () => W < 1000;
const bearing = (p) => TOWERS[p.id].x / TOWERS[p.id].depth;
const REACH = 0.53; // the landmarks lie within this bearing either side
function aim() {
  if (open) {
    const t = TOWERS[open.id], small = W <= 760;
    const box = small ? { x: 0, y: -H * 0.25, w: W, h: H * 0.44 } : { x: -200, y: 0, w: W - 440, h: H * 0.88 };
    const low = (-EYE - open.height * 0.05) / t.depth, high = (open.height - EYE) / t.depth;
    const zoom = Math.min(box.h / (high - low), box.w / ((2 * t.halfW) / t.depth));
    Object.assign(goal, { zoom, u: (t.x + (t.shift || 0)) / t.depth - box.x / zoom, v: (low + high) / 2 + box.y / zoom, plane: t.depth, h: sunHeight(open, now()) });
  } else {
    const head = swiping() ? root.querySelector('header').offsetTop + root.querySelector('header').offsetHeight + 66 : 76, horizon = H * (swiping() ? 0.8 : 0.755);
    const zoom = Math.min((horizon - head) / 0.547, swiping() ? Infinity : W / (2 * REACH));
    const room = Math.max(REACH - W / 2 / zoom, 0); pan = THREE.MathUtils.clamp(pan, -room, room);
    Object.assign(goal, { zoom, u: swiping() ? pan : 0, v: (horizon - H / 2) / zoom, plane: 700, h: REST_LIGHT });
  }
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
    const d = goal[key] - cur[key], eps = key === 'u' || key === 'v' ? 0.00003 : key === 'zoom' ? 0.3 : 0.05;
    if (Math.abs(d) > eps) { cur[key] += d * k; moving = true; } else cur[key] = goal[key];
  }
  draw(); settled = !moving;
  if (moving || flows) raf = requestAnimationFrame(frame);
}
const tip = new THREE.Vector3();
function draw() {
  const { zoom, step } = cur, u = cur.u - step / cur.plane, a = W / 2 / zoom, b = H / 2 / zoom;
  camera.position.set(step, EYE, 0);
  camera.updateMatrixWorld();
  camera.projectionMatrix.makePerspective((u - a) * NEAR, (u + a) * NEAR, (cur.v + b) * NEAR, (cur.v - b) * NEAR, NEAR, FAR);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  water.scale.value = zoom * renderer.getPixelRatio();
  light(cur.h);
  if (shadowAt !== cur.h) { renderer.shadowMap.needsUpdate = true; shadowAt = cur.h; } // shadows change only with the sun
  renderer.render(scene, camera);
  for (const p of places) { // each name floats just above its landmark
    const t = TOWERS[p.id], l = tags[p.id];
    tip.set(t.x, p.height, -t.depth).project(camera);
    const x = (tip.x * 0.5 + 0.5) * W - l.w / 2;
    l.el.style.transform = `translate(${swiping() ? x : THREE.MathUtils.clamp(x, 4, W - l.w - 4)}px, ${Math.max((0.5 - tip.y * 0.5) * H - l.h - 8, 6)}px)`;
  }
}
function resize() {
  W = root.clientWidth; H = root.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
  for (const id in tags) { tags[id].w = tags[id].el.offsetWidth; tags[id].h = tags[id].el.offsetHeight; }
  aim(); Object.assign(cur, goal); draw(); wake();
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
  if (before) pan = bearing(before);
  root.toggleAttribute('data-open', !!p); panel.hidden = !p; goal.step = 0;
  if (p) { fill(p); panel.focus({ preventScroll: true }); }
  else if (before) nav.querySelector(`[data-id="${before.id}"]`).focus({ preventScroll: true });
  aim(); wake();
}

// ------------------------------------------------------------ input
let pressing = false; // a tap also focuses the button, and must not slide it from under the finger
addEventListener('pointerup', () => { pressing = false; });
addEventListener('pointercancel', () => { pressing = false; });
const tags = {};
for (const p of places) {
  const b = el('button', { type: 'button', onclick: () => choose(p) }, el('b', {}, p.name), el('span', {}, p.city));
  b.dataset.id = p.id; nav.append(b); tags[p.id] = { el: b, w: 0, h: 0 };
  b.addEventListener('pointerdown', () => { pressing = true; });
  b.addEventListener('focus', () => { if (swiping() && !open && !pressing) { pan = bearing(p); aim(); wake(); } }); // tabbing brings it into view
}
const ray = new THREE.Raycaster();
function under(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
  const id = ray.intersectObjects(targets)[0]?.object.userData.id;
  return places.find((p) => p.id === id);
}
let grab = null;
canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, step: goal.step, pan, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (grab) {
    const dx = e.clientX - grab.x; if (Math.abs(dx) > 5) grab.moved = true;
    if (!grab.moved) return;
    canvas.classList.add('drag');
    if (swiping() && !open) { pan = grab.pan - dx / goal.zoom; aim(); } // slide along the skyline
    else goal.step = THREE.MathUtils.clamp(grab.step - dx * 0.12, -45, 45); // side-step, so near things pass in front of far ones
    wake(); return;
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
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(root); // rests when scrolled away
resize();
new ResizeObserver(resize).observe(root);
document.fonts?.ready.then(resize);
})().catch((e) => {
  console.error(e);
  document.querySelector('#skyline header p').textContent = "The 3D view couldn't load. Check your connection and reload the page.";
});
