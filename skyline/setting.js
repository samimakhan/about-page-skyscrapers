// The imagined city around the landmarks: the square you stand in, the bay, the avenue, and plain buildings that fill the gaps.
// The viewer stands at x = 0, z = 0 looking along -z. "Depth" is metres away from the viewer.
window.makeSetting = (THREE, { facade, loft, mat, night, merge }) => {
const city = new THREE.Group();
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // repeatable, so the city is the same on every visit
const between = (a, b) => a + rnd() * (b - a);
const add = (geo, m, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; city.add(o); return o; };
/** A flat patch on the ground from [x, depth] corners. */
const patch = (pts, y, color, o) => add(new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)))).rotateX(-Math.PI / 2).translate(0, y, 0), mat(color, { roughness: 1, ...o }), false);
const block = (x, y, depth, w, h, d) => loft([y, y + h].map((l) => [l, [[x - w / 2, -depth - d / 2], [x + w / 2, -depth - d / 2], [x + w / 2, -depth + d / 2], [x - w / 2, -depth + d / 2]]]));

// ---------------------------------------------------------------- ground
patch([[-4500, 0], [4500, 0], [4500, 5000], [-4500, 5000]], -0.3, '#c9c6bb');
patch([[-160, 20], [150, 20], [150, 312], [-160, 312]], -0.1, '#ded6c8'); // the square
patch([[-48, 336], [54, 336], [120, 700], [132, 1270], [-250, 1270], [-165, 620], [-95, 540]], 0, '#4f9fbe', { roughness: 0.4 }); // the bay
patch([[52, 200], [70, 200], [206, 735], [184, 735]], 0.02, '#7b7f85'); // the avenue
const lines = [];
for (let x = -156; x <= 150; x += 9) lines.push(block(x, -0.09, 166, 0.22, 0.04, 290));
for (let d = 27; d < 312; d += 9) lines.push(block(-5, -0.09, d, 306, 0.04, 0.22));
add(merge(lines), mat('#c4bbab', { roughness: 1 }), false);
const dashes = [];
for (let i = 0; i < 34; i++) { const t = i / 34; dashes.push(block(61 + 134 * t, 0.03, 204 + 528 * t, 0.7, 0.05, 7)); }
add(merge(dashes), mat('#f3e6b5'), false);
const rail = [block(3, 0, 333, 104, 0.5, 1.6), block(3, 1.3, 333, 104, 0.25, 0.8)];
for (let x = -48; x <= 54; x += 3) rail.push(block(x, 0.5, 333, 0.5, 0.8, 0.5));
add(merge(rail), mat('#efe8da'));

// ---------------------------------------------------------------- plain buildings, paler with distance
const skins = [['#d9d2c5', [4, 5.5]], ['#c3ccd2', [5, 6.5]], ['#d6c1ae', [3.6, 5]], ['#b9c0c0', [6, 5]]].map(([c, cell]) => ({ m: facade(c, { cell, lit: 0.3, stone: true, roughness: 0.9 }), list: [] }));
// from and to are bearings: metres sideways for each metre of depth, so they read as places across the picture
const row = (n, near, far, from, to, low, high, wide) => {
  for (let i = 0; i < n; i++) {
    const d = between(near, far), x = (from + ((i + rnd()) / n) * (to - from)) * d, h = low + (high - low) * rnd() ** 1.6, w = between(...wide), s = skins[Math.floor(rnd() * skins.length)].list;
    s.push(block(x, 0, d, w, h, between(...wide)));
    if (rnd() < 0.55) s.push(block(x + between(-0.1, 0.1) * w, h, d, w * between(0.35, 0.7), h * between(0.06, 0.2), w * 0.5));
  }
};
row(100, 1950, 2600, -1.4, 1.4, 90, 330, [45, 95]);
row(62, 1640, 1850, -1.3, 1.3, 60, 200, [40, 85]);
row(40, 700, 1250, -1.3, -0.215, 45, 170, [30, 60]);
row(44, 880, 1120, 0.2, 1.3, 40, 150, [30, 60]);
row(16, 1290, 1370, -0.17, 0.19, 14, 50, [22, 40]);
row(16, 330, 620, -1.3, -0.6, 25, 75, [22, 38]);
row(17, 330, 600, 0.5, 1.3, 25, 80, [22, 38]);
row(6, 420, 520, 0.31, 0.5, 24, 46, [20, 30]);
for (const s of skins) add(merge(s.list), s.m);

// ---------------------------------------------------------------- trees and lamps
const spin = new THREE.Quaternion(), put = (mesh, i, x, y, d, sx, sy = sx, turn = 0) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, -d), spin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(sx, sy, sx)));
const many = (geo, color, n, o) => { const m = new THREE.InstancedMesh(geo, mat(color, { roughness: 1, ...o }), n); m.castShadow = true; m.frustumCulled = false; city.add(m); return m; };
const spots = [];
for (let d = 120; d < 310; d += 24) spots.push([-0.62 * 120 - d * 0.42, d, between(0.8, 1.1)], [Math.max(d * 0.47, 104), d + 6, between(0.75, 1.05)]);
for (let i = 0; i < 10; i++) spots.push([-232 + i * 5 + between(-3, 3), 440 + between(-60, 40), between(0.9, 1.3)]);
for (let i = 0; i < 26; i++) { const t = i / 26; spots.push([(i % 2 ? 84 : 44) + 136 * t, 300 + 420 * t, between(0.8, 1.1)]); }
for (let i = 0; i < 46; i++) spots.push([between(-240, 215), between(1274, 1286), between(1.2, 1.9)]);
const crowns = many(new THREE.IcosahedronGeometry(3.6, 2), '#7c9f68', spots.length), trunks = many(new THREE.CylinderGeometry(0.28, 0.4, 5, 6), '#75604c', spots.length);
spots.forEach(([x, d, s], i) => { put(crowns, i, x, 7.2 * s, d, s, s * 1.15, i); put(trunks, i, x, 2.5 * s, d, s); });

const posts = [];
for (const d of [84, 124, 170, 222, 280]) posts.push([-0.3 * d - 8, d], [0.2 * d + 14, d]);
const poles = many(new THREE.CylinderGeometry(0.09, 0.14, 5.4, 6), '#3d4650', posts.length), globes = many(new THREE.SphereGeometry(0.42, 14, 10), '#fffaf0', posts.length, { emissive: '#ffd798', emissiveIntensity: 0 });
globes.onBeforeRender = () => { globes.material.emissiveIntensity = 0.1 + night.value * 1.8; };
posts.forEach(([x, d], i) => { put(poles, i, x, 2.7, d, 1); put(globes, i, x, 5.7, d, 1); });

// ---------------------------------------------------------------- people, at their real size
const folk = [];
for (let i = 0; i < 13; i++) { // a loose front row, so the square feels lived in
  const d = between(52, 92), x = (-0.56 + i * 0.09 + between(-0.025, 0.025)) * d, turn = between(0, 6.28);
  folk.push([x, d, between(0.95, 1.06), turn]);
  if (i % 3 !== 1) folk.push([x + 0.95, d + 0.2, i % 2 ? 0.66 : 0.98, turn + 0.3]);
}
for (let i = 0; i < 105; i++) {
  const d = 50 + 240 * rnd() ** 1.35, x = between(-0.46, 0.34) * d, turn = between(0, 6.28);
  if (folk.some(([fx, fd]) => Math.min(fd, d) < 130 && Math.abs(fx / fd - x / d) < 0.022)) continue; // nobody stands right behind anybody else up close
  folk.push([x, d, between(0.94, 1.06), turn]);
  if (rnd() < 0.5) folk.push([x + between(0.8, 1.1), d + between(-0.4, 0.4), rnd() < 0.35 ? 0.66 : between(0.92, 1.04), turn + between(-0.4, 0.4)]);
}
const coats = ['#b5483c', '#2f5d86', '#d9a03f', '#4a6b57', '#7a5a86', '#2d3440', '#c9b79c', '#8a3f52', '#5d8aa0'], skin = ['#f0cdb0', '#d9a57e', '#b07a52', '#7c5237', '#583a28'], hair = ['#241b17', '#4a3225', '#8f6a42', '#b5483c', '#2f3b52', '#d8d2c8'];
const n = folk.length, white = '#ffffff';
const coat = many(new THREE.CylinderGeometry(0.17, 0.3, 0.8, 10), white, n), legL = many(new THREE.CylinderGeometry(0.085, 0.07, 0.8, 6).translate(-0.12, 0, 0.09), '#2b2f38', n), legR = many(new THREE.CylinderGeometry(0.085, 0.07, 0.8, 6).translate(0.12, 0, -0.09), '#2b2f38', n);
const armL = many(new THREE.CylinderGeometry(0.06, 0.055, 0.62, 6).rotateZ(-0.2).translate(-0.29, 0, 0), white, n), armR = many(new THREE.CylinderGeometry(0.06, 0.055, 0.62, 6).rotateZ(0.2).translate(0.29, 0, 0), white, n);
const head = many(new THREE.SphereGeometry(0.13, 12, 10), white, n), hat = many(new THREE.SphereGeometry(0.15, 12, 8, 0, 6.3, 0, 1.7), white, n);
const shade = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).translate(0.75, 0, -0.1).scale(1.05, 1, 0.3), new THREE.MeshBasicMaterial({ color: '#3a3f55', transparent: true, opacity: 0.26, depthWrite: false }), n);
shade.frustumCulled = false; city.add(shade);
folk.forEach(([x, d, s, turn], i) => {
  put(coat, i, x, 1.08 * s, d, s, s, turn); put(legL, i, x, 0.4 * s, d, s, s, turn); put(legR, i, x, 0.4 * s, d, s, s, turn);
  put(armL, i, x, 1.12 * s, d, s, s, turn); put(armR, i, x, 1.12 * s, d, s, s, turn);
  put(head, i, x, 1.6 * s, d, s, s, turn); put(hat, i, x, 1.62 * s, d, s, s, turn); put(shade, i, x, 0.03, d, s);
  const c = new THREE.Color(coats[Math.floor(rnd() * coats.length)]);
  for (const m of [coat, armL, armR]) m.setColorAt(i, c);
  head.setColorAt(i, new THREE.Color(skin[Math.floor(rnd() * skin.length)])); hat.setColorAt(i, new THREE.Color(hair[Math.floor(rnd() * hair.length)]));
});
for (const m of [coat, legL, legR, armL, armR, head, hat]) m.castShadow = false; // too small for the shadow map; the soft patch at their feet stands in

return city;
};
