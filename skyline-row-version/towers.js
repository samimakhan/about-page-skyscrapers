// Every model is in metres, standing on y = 0. Add a tower: write a function here and name it in TOWERS.
window.makeTowers = (THREE) => {

const water = { time: { value: 6 }, scale: { value: 1000 } }; // the fountain's clock, and pixels per metre at one metre away
const night = { value: 0 }; // 0 by day, 1 after dark; shared by every lit material

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide, ...o });

/** A facade with floor bands by day and scattered lit windows at night, drawn in the shader so it needs no textures. */
function facade(color, { cell = [5, 8], lit = 0.42, glow = '#ffd9a0', bars = 0, stone = false, ...o } = {}) {
  const m = mat(color, o);
  m.customProgramCacheKey = () => [cell, lit, bars, stone].join(); // each pattern is its own shader
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.uniforms.uGlow = { value: new THREE.Color(glow) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uNight; uniform vec3 uGlow;')
      .replace('#include <emissivemap_fragment>', `
        vec3 fn = normalize(cross(dFdx(vP), dFdy(vP)));
        float wall = 1.0 - smoothstep(0.5, 0.8, abs(fn.y));
        vec2 tangent = normalize(vec2(-fn.z, fn.x) + 1e-5);
        vec2 g = vec2(dot(vP.xz, tangent), vP.y) / vec2(${cell[0].toFixed(1)}, ${cell[1].toFixed(1)});
        vec2 id = floor(g), f = fract(g);
        float fine = 1.0 - smoothstep(0.25, 0.7, max(fwidth(vP.y) / ${cell[1].toFixed(1)}, 0.0));
        float pane = step(${stone ? '0.30' : '0.14'}, f.x) * step(f.x, ${stone ? '0.70' : '0.86'}) * step(0.22, f.y) * step(f.y, 0.82);
        float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
        ${stone ? 'diffuseColor.rgb *= mix(1.0, 0.38, pane * wall * fine);' : 'diffuseColor.rgb *= mix(1.0, mix(0.72, 1.08, step(0.22, f.y)), wall * fine);'}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93), ${bars.toFixed(2)} * wall * fine * (1.0 - step(0.08, f.x) * step(0.08, f.y)));
        totalEmissiveRadiance += uGlow * wall * uNight * mix(${(lit * 0.45).toFixed(2)}, pane * step(r, ${lit.toFixed(2)}) * (0.6 + r), fine);`);
  };
  return m;
}

/** Skin a stack of outlines: levels are [y, [[x, z], ...]], each with the same number of points. */
function loft(levels) {
  const v = [], n = levels[0][1].length;
  const put = (l, i) => v.push(l[1][i % n][0], l[0], l[1][i % n][1]);
  for (let k = 0; k + 1 < levels.length; k++) for (let i = 0; i < n; i++) {
    const a = levels[k], b = levels[k + 1];
    put(a, i); put(b, i); put(a, i + 1); put(a, i + 1); put(b, i); put(b, i + 1);
  }
  const top = levels.at(-1), cx = top[1].reduce((s, p) => s + p[0], 0) / n, cz = top[1].reduce((s, p) => s + p[1], 0) / n;
  for (let i = 0; i < n; i++) { put(top, i); v.push(cx, top[0], cz); put(top, i + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
function mergeGeometries(list) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const all = new Float32Array(list.reduce((n, q) => n + q.attributes[name].array.length, 0));
    let at = 0; for (const q of list) { all.set(q.attributes[name].array, at); at += q.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return g;
}
const turn = ([x, z], a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
const ring = (r, n = 24, a = 0) => Array.from({ length: n }, (_, i) => turn([r, 0], a + (i / n) * Math.PI * 2));
/** [bottom, top, radius at bottom, radius at top] drums on one axis. */
const drums = (list, n) => mergeGeometries(list.map(([y0, y1, r0, r1 = r0]) => loft([[y0, ring(r0, n)], [y1, ring(r1, n)]])));
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48);

function build(parts) {
  const g = new THREE.Group();
  for (const [geo, m] of parts) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}

/** Three wings round a core. The 27 setbacks climb in a spiral, one wing at a time, as on the real tower. */
function burjKhalifa() {
  const wing = (reach, half, a) => {
    const p = [[0, -half]];
    for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + (i / 8) * Math.PI; p.push([reach - half + Math.cos(t) * half, Math.sin(t) * half]); }
    p.push([0, half]);
    return p.map((q) => turn(q, a));
  };
  const wings = [], ledges = [];
  for (let k = 0; k < 3; k++) {
    let y = 0;
    for (let j = 0; j < 9; j++) {
      const a = (k * 2 * Math.PI) / 3 + Math.PI / 2, reach = 70 - j * 6, half = 12.5 - j * 0.45, top = 92 + (j * 3 + k) * 19.3;
      wings.push(loft([[y, wing(reach, half, a)], [top, wing(reach, half, a)]]));
      ledges.push(loft([[top, wing(reach + 0.6, half + 0.6, a)], [top + 2.5, wing(reach + 0.6, half + 0.6, a)]]));
      y = top;
    }
  }
  const glass = facade('#9cc3e2', { metalness: 0.2, roughness: 0.32 }), steel = mat('#e3e9ee', { metalness: 0.5, roughness: 0.35 });
  return build([
    [mergeGeometries(wings), glass],
    [drums([[0, 612, 16], [612, 652, 11.5], [652, 690, 8.5]], 12), glass],
    [mergeGeometries(ledges), steel],
    [drums([[690, 732, 5.5, 5], [732, 772, 3.4, 3], [772, 828, 2, 0.5]], 12), steel],
    [drums([[0, 9, 92, 88]], 48), mat('#d9d3c6')],
  ]);
}

/** A three-legged concrete shaft that narrows in a curve, the pod, the SkyPod and the mast. */
function cnTower() {
  const shaft = (y) => {
    const t = 1 - y / 340, reach = 10.5 + 23 * Math.pow(t, 2.2), half = 2.6 + 2.2 * t, core = 7 + 2 * t, p = [];
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
      for (const q of [[core, -half], [reach, -half], [reach, half], [core, half]]) p.push(turn(q, a));
      p.push(turn([core * 0.9, 0], a + Math.PI / 3));
    }
    return p;
  };
  const levels = Array.from({ length: 18 }, (_, i) => [i * 20, shaft(i * 20)]);
  const lifts = [0, 1, 2].map((k) => {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2 + Math.PI / 3;
    const strip = (r) => [[r - 3, -1.8], [r, -1.8], [r, 1.8], [r - 3, 1.8]].map((q) => turn(q, a));
    return loft([[8, strip(9.6)], [332, strip(8)]]);
  });
  const concrete = mat('#cfcac0', { roughness: 0.9 }), white = mat('#f2f3f1', { roughness: 0.5 });
  const red = mat('#c8362f', { emissive: '#ff3b2e', emissiveIntensity: 0 });
  red.onBeforeRender = () => { red.emissiveIntensity = night.value * 1.6; };
  return build([
    [loft(levels), concrete],
    [mergeGeometries(lifts), facade('#4a5b6b', { cell: [6, 12], lit: 0.8, roughness: 0.3 })],
    [lathe([[6, 328], [14, 330], [19.5, 334], [21, 338.5], [19.5, 343]]), white],
    [lathe([[19.5, 343], [22.5, 345], [23, 353], [21.5, 355]]), facade('#3f5263', { cell: [4, 5], lit: 0.85, metalness: 0.4, roughness: 0.25 })],
    [lathe([[21.6, 354.8], [23.2, 355], [23.2, 357.4], [20, 357.6]]), red],
    [lathe([[20, 357.5], [18.5, 361], [13, 365], [6, 368]]), white],
    [drums([[366, 443, 6, 4.8]], 12), concrete],
    [lathe([[4.5, 440], [8, 444], [8.6, 449], [7, 454], [3, 457]]), white],
    [drums([[455, 490, 3, 2.8], [490, 522, 2.2, 2], [522, 553.3, 1.4, 0.5]], 10), white],
  ]);
}

/** Two towers on an eight-pointed star plan with rounded infills, joined by the skybridge at about 170 m. */
function petronas() {
  const star = (r, cx) => {
    const p = [];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, b = a + Math.PI / 8;
      p.push([cx + r * Math.cos(a), r * Math.sin(a)]);
      for (let i = -2; i <= 2; i++) { const q = b + i * 0.65; p.push([cx + r * (0.73 * Math.cos(b) + 0.17 * Math.cos(q)), r * (0.73 * Math.sin(b) + 0.17 * Math.sin(q))]); }
    }
    return p;
  };
  const shift = (g, x, z) => g.translate(x, 0, z);
  const walls = [], ledges = [], tops = [];
  for (const x of [-50, 50]) {
    for (const [y0, y1, r] of [[0, 240, 24], [240, 292, 21.5], [292, 330, 18], [330, 356, 14], [356, 376, 9.5]]) {
      walls.push(loft([[y0, star(r, x)], [y1, star(r, x)]]));
      ledges.push(loft([[y1, star(r + 0.8, x)], [y1 + 2.5, star(r + 0.8, x)]]));
    }
    walls.push(shift(drums([[0, 176, 12]], 20), x * 1.12, -30)); // the shorter round annex behind each tower
    ledges.push(shift(drums([[176, 179, 12.8]], 20), x * 1.12, -30));
    tops.push(shift(drums([[378, 394, 5, 3.6], [394, 418, 2.4, 2], [418, 423, 3.4], [423, 452, 1.4, 0.4]], 12), x, 0));
  }
  const steel = mat('#eef2f4', { metalness: 0.35, roughness: 0.3 });
  const leg = (s) => {
    const from = new THREE.Vector3(s * 29, 118, 0), to = new THREE.Vector3(s * 2, 169, 0), d = to.clone().sub(from);
    return new THREE.CylinderGeometry(1.2, 1.2, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(s * 15.5, 143.5, 0);
  };
  return build([
    [mergeGeometries(walls), facade('#c2ccd3', { cell: [5, 8], lit: 0.55, glow: '#ffe9c4', metalness: 0.25, roughness: 0.3 })],
    [mergeGeometries(ledges), steel], [mergeGeometries(tops), steel],
    [new THREE.BoxGeometry(58, 9, 6).translate(0, 173, 0), facade('#aebac3', { cell: [4, 4.5], lit: 0.9 })],
    [leg(-1), steel], [leg(1), steel],
    [new THREE.BoxGeometry(150, 20, 62).translate(0, 10, -18), facade('#d9d5cc', { cell: [8, 10], lit: 0.5 })],
  ]);
}

/** Rogers Centre, the stadium at the CN Tower's foot. Scenery only. */
function stadium() {
  return build([
    [drums([[0, 34, 100, 98]], 48), facade('#d8d6cf', { cell: [9, 11], lit: 0.35 })],
    [lathe(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI / 2; return [97 * Math.cos(t), 34 + 50 * Math.sin(t)]; })), mat('#f4f5f3', { roughness: 0.6 })],
    ...[-34, 0, 34].map((x) => {
      const pts = Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI, r = Math.sqrt(97 * 97 - x * x); return new THREE.Vector3(x, 34 + 50 * Math.sin(t) * (r / 97), r * Math.cos(t)); });
      return [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 1.3, 5), mat('#b9bfc4')];
    }),
  ]);
}

/** Centre Block with the Peace Tower in front and the round Library of Parliament behind, under green copper roofs. */
function parliamentHill() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const rect = (w, d, x, z) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  const roof = (w, d, h, x, y, z, inset) => loft([[y, rect(w, d, x, z)], [y + h, rect(Math.max(w - inset * 2, 0.4), Math.max(d - inset * 2, 0.4), x, z)]]);
  const arch = (w, h, x, y, z, turnBy = 0) => { // a pointed gothic opening, set just proud of a wall
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w * 0.8);
    s.quadraticCurveTo(w / 2, h - w * 0.2, 0, h); s.quadraticCurveTo(-w / 2, h - w * 0.2, -w / 2, h - w * 0.8);
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).translate(x, y, z).rotateY(turnBy);
  };
  const sand = '#d3b98d', Z = -30;
  const walls = facade(sand, { cell: [3.6, 5.6], lit: 0.6, stone: true, roughness: 0.9 }), trim = mat('#e2cfaa', { roughness: 0.9 });
  const copper = mat('#6da18c', { roughness: 0.7 }), dark = mat('#3b3a3a'), glow = mat('#4a4438', { emissive: '#ffcf85', emissiveIntensity: 0 });
  glow.onBeforeRender = () => { glow.emissiveIntensity = night.value * 0.9; };
  const face = mat('#fbf8ee', { emissive: '#fff1cf', emissiveIntensity: 0 });
  face.onBeforeRender = () => { face.emissiveIntensity = night.value * 0.8; };
  const parts = [[box(144, 22, 28, 0, 0, Z), walls], [box(145, 1, 29, 0, 21.6, Z), trim], [roof(144, 28, 9, 0, 22.5, Z, 8), copper]];
  for (const s of [-1, 1]) for (const [x, w, h] of [[63, 20, 27], [31, 13, 26]]) { // the pavilions that step forward
    parts.push([box(w, h, 35, s * x, 0, Z), walls], [box(w + 1, 1, 36, s * x, h - 0.4, Z), trim], [roof(w, 35, 14, s * x, h + 0.5, Z, w * 0.36), copper]);
    for (const c of [-1, 1]) parts.push([drums([[0, h + 3, 1.3], [h + 3, h + 9, 1.5, 0.1]], 8).translate(s * x + (c * w) / 2, 0, Z + 17.5), trim]);
  }
  for (const x of [-49, -42, -21, -14, 14, 21, 42, 49]) parts.push([box(3.4, 4.5, 4, x, 22.4, Z + 12), trim], [roof(4.2, 4.6, 4, x, 26.9, Z + 12, 2.1), copper]); // dormers
  parts.push([box(26, 24, 8, 0, 0, Z + 15), walls], [roof(26, 8, 6, 0, 24, Z + 15, 3.6), copper]);

  // the Peace Tower: shaft, belfry, clock, steep roof, flag
  const T = Z + 22, half = 5.8;
  parts.push([box(11.6, 44, 11.6, 0, 0, T), facade(sand, { cell: [3.87, 11], lit: 0.35, stone: true, roughness: 0.9 })], [box(11.6, 26, 11.6, 0, 44, T), mat(sand, { roughness: 0.9 })]);
  for (const y of [15, 43.4, 59.6, 69.4]) parts.push([box(12.9, 1.1, 12.9, 0, y, T), trim]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push([drums([[0, 71, 1.5, 1.25], [71, 77, 1.4, 0.1]], 8).translate(a * half, 0, T + b * half), trim]);
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2, put = (g, m) => parts.push([g.rotateY(a).translate(0, 0, T), m]);
    for (const x of [-2.1, 2.1]) put(arch(2.7, 13, x, 45.6, half), glow);
    put(new THREE.CylinderGeometry(3.3, 3.3, 0.5, 32).rotateX(Math.PI / 2).translate(0, 65, half + 0.1), dark);
    put(new THREE.CylinderGeometry(2.9, 2.9, 0.5, 32).rotateX(Math.PI / 2).translate(0, 65, half + 0.25), face);
    put(box(0.3, 2.4, 0.2, 0, 65, half + 0.6), dark); put(box(1.8, 0.35, 0.2, 0.8, 64.8, half + 0.6), dark);
    put(loft([[70.5, rect(4, 2, 0, half - 1)], [76, rect(0.2, 0.2, 0, half - 1.6)]]), copper);
  }
  parts.push([loft([[70.5, rect(11.6, 11.6, 0, T)], [82, rect(3.4, 3.4, 0, T)], [85, rect(2.2, 2.2, 0, T)]]), copper]);
  parts.push([arch(6, 11, 0, 0.5, T + half), glow], [drums([[85, 92.2, 0.18]], 6).translate(0, 0, T), trim]);
  for (const [x, w, c] of [[1.05, 1.5, '#d52b1e'], [3.3, 3, '#ffffff'], [5.55, 1.5, '#d52b1e'], [3.3, 1.3, '#d52b1e']]) parts.push([box(w, c === '#d52b1e' && w === 1.3 ? 1.5 : 3, w === 1.3 ? 0.3 : 0.15, x, w === 1.3 ? 89.6 : 88.9, T), mat(c)]);

  // the library, a sixteen-sided drum ringed by buttresses
  const L = Z - 36, turnRing = (g) => g.translate(0, 0, L);
  parts.push([turnRing(drums([[0, 13, 19]], 16)), walls], [turnRing(drums([[13, 19, 19, 13]], 16)), copper], [turnRing(drums([[19, 28, 13]], 16)), walls], [turnRing(drums([[28, 41, 13.6, 3]], 16)), copper], [turnRing(drums([[41, 45, 2.2], [45, 52, 2.6, 0.1]], 8)), copper]);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; parts.push([drums([[0, 18, 1, 0.8], [18, 22, 0.9, 0.05]], 6).translate(Math.cos(a) * 19.4, 0, L + Math.sin(a) * 19.4), trim]); }
  parts.push([box(10, 14, 16, 0, 0, Z - 18), walls]);

  // the lawn, its paths and the Centennial Flame
  const path = mat('#d8d0c2'), lawn = mat('#8fb06f', { roughness: 1 });
  parts.push([box(170, 0.5, 118, 0, 0, 52), path]);
  for (const s of [-1, 1]) parts.push([box(74, 0.6, 96, s * 44, 0.1, 58), lawn]);
  const flame = mat('#ffb347', { emissive: '#ff8a1f', emissiveIntensity: 1.2 });
  parts.push([drums([[0, 1.4, 4]], 12).translate(0, 0, 88), trim], [lathe([[0, 1.4], [0.9, 2], [0.7, 3], [0, 4.6]]).translate(0, 0, 88), flame]);
  return build(parts);
}

/** The granite galleries, the glass Great Hall and library, and Louise Bourgeois's spider, Maman, on the plaza. */
function nationalGallery() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const crystals = [];
  const crystal = (x, z, k) => { // stacked octagons of glass with a ring of small peaks, k = size
    const oct = (r) => ring(r * k, 8, Math.PI / 8);
    const put = (levels, dx = 0, dz = 0) => crystals.push(loft(levels.map(([y, o]) => [y * k, o])).translate(x + dx, 0, z + dz));
    put([[0, oct(19)], [25, oct(19)]]);
    put([[25, oct(15)], [32, oct(11)]]);
    put([[32, oct(11)], [35, oct(11)], [44, oct(0.3)]]);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; put([[25, ring(5.6 * k, 4, a + Math.PI / 4)], [32, ring(0.2, 4, a + Math.PI / 4)]], Math.cos(a) * 14 * k, Math.sin(a) * 14 * k); }
  };
  crystal(48, 8, 1); crystal(-78, 2, 0.6);
  // the long glazed ramp that leads visitors up to the Great Hall
  const gable = new THREE.Shape([[-6, 0], [6, 0], [6, 11], [0, 17], [-6, 11]].map((p) => new THREE.Vector2(...p)));
  crystals.push(new THREE.ExtrudeGeometry(gable, { depth: 98, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-66, 0, 20));
  const granite = mat('#d9c3b4', { roughness: 0.9 });
  const glass = facade('#8fc4d6', { cell: [2.6, 2.6], lit: 0.95, bars: 0.8, glow: '#ffe2ad', metalness: 0.2, roughness: 0.2 });
  const parts = [
    [box(196, 15, 58, 0, 0, -34), granite], [box(128, 9, 38, -14, 15, -38), granite], [box(196.6, 1.2, 58.6, 0, 11, -34), mat('#b79f90')],
    ...Array.from({ length: 13 }, (_, n) => [box(1.8, 12, 1.8, -65 + n * 7.6, 0, 27.4), granite]),
    ...crystals.map((g) => [g, glass]),
    [drums([[0, 0.5, 21]], 40).translate(80, 0, 52), mat('#cfc8bd')],
  ];
  const g = build(parts);
  for (const c of crystals) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(c, 12), new THREE.LineBasicMaterial({ color: '#f4f8f9' })));
  const spider = maman(); spider.position.set(80, 0.5, 52); g.add(spider);
  return g;
}

function maman() {
  const bronze = mat('#3b332e', { metalness: 0.5, roughness: 0.45 }), parts = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.floor(i / 2) * Math.PI) / 2 + (i % 2 ? 0.42 : -0.42) + Math.PI / 4;
    const at = (r, y) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.5, 6.6), at(2.2, 8.6), at(3.6, 9.1), at(4.6, 6.4), at(4.9, 3), at(5.5, 0)]), 28, 0.2, 6), bronze]);
  }
  const ball = (rx, ry, rz, x, y, z) => new THREE.SphereGeometry(1, 20, 14).scale(rx, ry, rz).translate(x, y, z);
  parts.push([ball(1.25, 1.05, 1.5, 0, 7.3, -0.9), bronze], [ball(0.75, 0.65, 0.8, 0, 6.8, 1), bronze], [ball(0.85, 1.05, 0.85, 0, 5.4, -0.5), bronze]);
  for (const [x, y] of [[-0.35, 5.2], [0.35, 5.3], [0, 4.8], [0, 5.7]]) parts.push([ball(0.3, 0.3, 0.3, x, y, 0.2), mat('#f3f0ea')]); // her marble eggs
  return build(parts);
}

/** The jet is a few thousand drops, each following its own arc in the shader. The base is shaped like an incense burner. */
function kingFahdFountain() {
  const g = build([
    [drums([[0, 1.4, 56]], 64), mat('#3fa3c6', { roughness: 0.25, metalness: 0.1 })],
    [lathe([[10, 0], [10, 3], [5, 7], [4, 13], [8.5, 21], [9.5, 26], [7.5, 27], [1.5, 25]]), mat('#dcc48f', { roughness: 0.5 })],
  ]);
  const n = 5200, seed = new Float32Array(n * 3);
  for (let i = 0; i < seed.length; i++) { const v = Math.sin((i + 1) * 91.345) * 47453.5453; seed[i] = v - Math.floor(v); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const drops = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: water.time, uScale: water.scale, uNight: night },
    vertexShader: `uniform float uTime, uScale; varying float vA;
      void main() {
        float p = fract(position.x + uTime / 13.0), up = min(p / 0.42, 1.0), fall = max((p - 0.42) / 0.58, 0.0);
        float top = 26.0 + 234.0 * (0.8 + 0.2 * position.y), a = position.z * 6.2832, e = fract(position.y * 57.0);
        float y = p < 0.42 ? mix(24.0, top, 1.0 - (1.0 - up) * (1.0 - up)) : mix(top, 20.0, fall * fall);
        float r = sqrt(e) * (1.0 + 5.0 * up * up + 13.0 * fall);
        vec4 mv = modelViewMatrix * vec4(cos(a) * r + 24.0 * fall * fall + 3.0 * up * up, y, sin(a) * r, 1.0);
        vA = p < 0.42 ? 0.62 : 0.3 * (1.0 - fall) * (1.0 - fall);
        gl_PointSize = max((2.6 + 2.6 * up + 7.0 * fall) * uScale / -mv.z, 1.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uNight; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(mix(vec3(1.0), vec3(1.0, 0.93, 0.8), uNight), vA * (1.0 - smoothstep(0.2, 1.0, d)));
      }`,
  }));
  drops.frustumCulled = false; g.add(drops);
  return g;
}

/** The Transamerica Pyramid, with the green Sentinel Building in front of it and Columbus Avenue running between them. */
function sanFrancisco() {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const half = (y) => 26.5 * (1 - y / 262), sq = (y) => [[-half(y), -half(y)], [half(y), -half(y)], [half(y), half(y)], [-half(y), half(y)]];
  const beam = (a, b, r) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    return new THREE.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  };
  const white = mat('#f6f3ea', { roughness: 0.8 }), panel = facade('#f6f3ea', { cell: [3.1, 4.3], lit: 0.45, stone: true, roughness: 0.8 });
  const beacon = mat('#ffffff', { emissive: '#fff3d6', emissiveIntensity: 0 });
  beacon.onBeforeRender = () => { beacon.emissiveIntensity = night.value * 1.8; };
  const parts = [
    [loft([[15, sq(15)], [198, sq(198)]]), panel],
    [box(34, 13, 34, 0, 0, 0), facade('#7f929c', { cell: [3, 6.5], lit: 0.8, roughness: 0.3 })],
    [box(25, 84, 7.5, 0, 114, 0), white], // the two wings that hold the lifts and stairs
    [loft([[198, sq(198)], [250, sq(250)]]), mat('#dfe4e6', { metalness: 0.35, roughness: 0.4 })],
    [loft([[250, sq(250)], [260, [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]]]]), beacon],
    [box(60, 0.8, 60, 0, 0, 0), mat('#d6d0c4')],
  ];
  for (let q = 0; q < 4; q++) for (let i = 0; i < 5; i++) { // the zigzag of legs the tower stands on
    const h = half(15) - 0.6, foot = half(0), step = (h * 2) / 5, x = -h + step * i, mid = ((x + step / 2) * foot) / h, a = (q * Math.PI) / 2;
    parts.push([beam([mid, 0, foot], [x, 15.5, h], 0.95).rotateY(a), white], [beam([mid, 0, foot], [x + step, 15.5, h], 0.95).rotateY(a), white]);
  }

  // the Sentinel Building: a wedge whose rounded nose faces the viewer
  const wedge = (grow) => {
    const p = [[-10 - grow, -17 - grow], [10 + grow, -17 - grow]];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; p.push([Math.cos(a) * (3.4 + grow), 13.5 + Math.sin(a) * (3.4 + grow)]); }
    return p;
  };
  const drum = (y0, y1, grow) => loft([[y0, wedge(grow)], [y1, wedge(grow)]]);
  const green = mat('#4f9a86', { roughness: 0.6 }), bays = facade('#58a48f', { cell: [1.7, 3.6], lit: 0.6, stone: true, roughness: 0.6 });
  const sentinel = build([
    [drum(0, 4.6, -0.3), facade('#5b4a3c', { cell: [2.4, 4.6], lit: 0.95 })], [drum(4.4, 5.4, 0.7), green],
    [drum(5.4, 26, 0), facade('#efe9d8', { cell: [2.2, 3.6], lit: 0.55, stone: true })],
    [drum(26, 27.6, 1.3), green], [drum(27.6, 28.8, 0.5), green],
    [drums([[5.4, 27, 4.3]], 14).translate(0, 0, 14), bays],
    [lathe([[4.9, 27], [4.9, 28.6], [4.2, 29], [4, 31], [2.9, 33.2], [1, 34.6], [0.5, 35], [0.25, 38], [0, 38.2]]).translate(0, 0, 14), green],
    ...[-1, 1].flatMap((s) => [-11, -3, 5].map((z) => [drums([[6.4, 24.6, 2]], 8).translate(s * (3.4 + ((13.5 - z) / 30.5) * 6.6), 0, z), bays])),
  ]);
  sentinel.position.set(-24, 0, 92); sentinel.rotation.y = 0.12;

  const road = [[box(17, 0.5, 148, 0, 0, 104), mat('#6b6f76')]];
  for (let z = 40; z < 176; z += 12) road.push([box(0.7, 0.6, 6, 0, 0, z), mat('#f1e3a8')]);
  const avenue = build(road); avenue.rotation.y = 0.06; avenue.position.x = -2;
  const g = build(parts); g.add(sentinel, avenue);
  return g;
}

// x, z: where it stands. r: how wide an area counts as clicking it, top: the same at the tip.
// view: what the camera frames up close, as an offset from x, z. Left out, it frames the whole height.
const TOWERS = {
  'parliament-hill': { make: parliamentHill, x: -510, z: 0, r: 86, top: 24, view: { x: 0, y: 43, z: -10, halfW: 78, halfH: 56, pitch: 0.15 } },
  // not on show: it takes the same spot as Parliament Hill, so list one or the other in places.js
  'national-gallery': { make: nationalGallery, x: -510, z: 0, r: 100, top: 90, view: { x: 62, y: 17, z: 30, halfW: 48, halfH: 36, pitch: 0.16 } },
  'cn-tower': { make: cnTower, x: -130, z: 10, r: 42, top: 19 },
  'king-fahd-fountain': { make: kingFahdFountain, x: 35, z: 55, r: 40, top: 30 },
  'burj-khalifa': { make: burjKhalifa, x: 215, z: 0, r: 78, top: 35 },
  'transamerica-pyramid': { make: sanFrancisco, x: 398, z: -25, r: 40, top: 14 },
  'petronas-towers': { make: petronas, x: 600, z: 0, r: 80, top: 64 },
};

return { TOWERS, night, water, stadium };
};
