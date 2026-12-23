// Floor builders: one original, stylized model per dungeon floor, laid out from the wiki's written
// descriptions (where things sit and how they connect). Everything is built from simple shapes in
// code; no maps, art or characters are copied. Each builder returns
// { group, spots (one per featured room, in order), fog, sky, radius, anim: [fn(t, dt)] }.
import * as THREE from "three";
import { makeProp, std, glow, glass, rng } from "./props.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const pick = (r, a) => a[Math.floor(r() * a.length)];

// Instanced shapes: list items are [x, y, z, sx, sy, sz, rx, ry, rz, colour?]
function inst(geo, mat, list) {
  if (!list.length) return new THREE.Group();
  const coloured = list.some(t => t[9] !== undefined);
  const m = coloured ? mat.clone() : mat; if (coloured) m.color.set(0xffffff);
  const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(t[6] || 0, t[7] || 0, t[8] || 0); o.scale.set(t[3], t[4], t[5]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (coloured) { c.set(t[9] ?? mat.color.getHex()); im.setColorAt(i, c); } });
  return im;
}
const BOX = new THREE.BoxGeometry(1, 1, 1), CONE6 = new THREE.ConeGeometry(1, 1, 6), BALL = new THREE.IcosahedronGeometry(1, 0), CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8), HEMI = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);

// A set piece from props.js, scaled down to map size.
function prop(g, type, opts, x, y, z, s = 1, ry = 0, r = rng(1), anim = []) {
  const p = makeProp(type, opts || {}, r, anim); if (!p) return null;
  const lights = []; p.traverse(o => { if (o.isLight) lights.push(o); }); lights.forEach(l => l.parent.remove(l)); // map pieces glow without real lights, to stay quick
  p.scale.multiplyScalar(s); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p;
}
// A flat ribbon that follows a curve (roads, rivers, tracks).
function ribbon(curve, width, segs, mat, yOff = 0, yFn) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = curve.getPointAt(t), tan = curve.getTangentAt(t), side = V(-tan.z, 0, tan.x).normalize().multiplyScalar(width / 2);
    for (const s of [-1, 1]) { const q = p.clone().addScaledVector(side, s); pos.push(q.x, (yFn ? yFn(q.x, q.z) : q.y) + yOff, q.z); uv.push(s < 0 ? 0 : 1, t * segs / 4); }
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.material.side = THREE.DoubleSide; return m;
}
// Moving things along a curve: a short train of boxes.
function trainOn(g, anim, curve, { cars = 4, len = 2.6, col = 0xc83a3a, speed = 0.02, off = 0, y = 0.6, w = 1.1, h = 1.1, win = 0xfff0c0 } = {}) {
  const tl = curve.getLength(), parts = [];
  for (let k = 0; k < cars; k++) { const c = new THREE.Group(); c.add(box(w, h, len, std(col))); c.add(at(box(w + 0.04, h * 0.3, len * 0.8, glow(win, 0.8)), 0, h * 0.15, 0)); g.add(c); parts.push(c); }
  anim.push(t => { parts.forEach((c, k) => { const u = (((t * speed + off) - k * (len + 0.3) / tl) % 1 + 1) % 1, p = curve.getPointAt(u); c.position.set(p.x, p.y + y, p.z); c.lookAt(curve.getPointAt((u + 0.001) % 1).add(V(0, y, 0))); }); });
}
function signGlow(g, x, y, z, col, w = 2, ry = 0) { g.add(at(box(w, 0.6, 0.1, glow(col, 1.6)), x, y, z, ry)); }


// Street-level clutter, split into chunks so far-off chunks are skipped while drawing. Clutter
// casts no shadows and is not solid, so walking stays quick.
function chunked(g, geo, mat, list, size = 32) {
  const groups = new Map();
  for (const t of list) { const k = Math.floor(t[0] / size) + "," + Math.floor(t[2] / size); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  for (const l of groups.values()) { const im = inst(geo, mat, l); im.userData.noCollide = true; im.userData.noShadow = true; if (im.computeBoundingSphere) im.computeBoundingSphere(); g.add(im); }
}
function scatter(n, r, sample) { const out = []; for (let i = 0, tries = 0; i < n && tries < n * 4; tries++) { const p = sample(r); if (p) { out.push(p); i++; } } return out; }
const PEB = new THREE.DodecahedronGeometry(1, 0), TUFT = new THREE.ConeGeometry(1, 1, 4), DISC = new THREE.CylinderGeometry(1, 1, 1, 10), BLADE = new THREE.PlaneGeometry(1, 1);
function lampPosts(g, pts, h = 3, col = 0xffd08a) {
  const poles = [], heads = [];
  for (const p of pts) { poles.push([p.x, p.y + h / 2, p.z, 0.08, h, 0.08]); heads.push([p.x, p.y + h + 0.15, p.z, 0.28, 0.3, 0.28]); }
  chunked(g, CYL8, std(0x2a2a2e), poles); chunked(g, BOX, glow(col, 2), heads);
}

export const GEN = {};

// ======================= Floors 1 and 2: the grid of squares =======================
// The wiki: equal squares in a vast grid, with wide torch-lit passageways around each one. Every
// square holds four neighborhoods, each with its own monsters and boss, and a borough boss chamber
// with stairs. Inside, the neighborhoods are mazes of halls and dead ends. Safe rooms are restaurants.
GEN.maze = (f, r, n2) => {
  const g = new THREE.Group(), anim = [];
  const N = 4, B = 30, C = 5, size = N * B + (N + 1) * C, cell = 3;
  const corrC = n2 ? 0xd8d4cc : 0x3e3e44, wallC = n2 ? 0xc0bab0 : 0x6a6a72, h = n2 ? 2.6 : 3.2;
  g.add(at(box(size, 0.4, size, std(corrC)), 0, -0.2, 0));
  // corridor flagstones
  const flags = []; for (let i = 0; i < 400; i++) { const x = (r() - .5) * size, z = (r() - .5) * size; flags.push([x, 0.02, z, 1 + r() * 2, 0.03, 1 + r() * 2, 0, r() * 3, 0, new THREE.Color(corrC).multiplyScalar(0.8 + r() * 0.3).getHex()]); }
  g.add(inst(BOX, std(corrC), flags));
  const tints = n2 ? [0xe8e0d0, 0xd8e0e8, 0xe8d8d8, 0xe0e8d8] : [0x3e5a3e, 0x4e4466, 0x5e4a36, 0x365a66];
  const walls = [], pads = [], torches = [], posts = [], lichen = [], cracks = [], bossPads = [], restaurants = [], restrooms = [];
  const slots = { boss: [], borough: [], safe: [], guild: [], cellC: [], corridor: [] };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -size / 2 + C + i * (B + C), z0 = -size / 2 + C + j * (B + C);
    // four neighborhoods, each with its own floor tint
    for (let q = 0; q < 4; q++) { const a = q % 2, b = q >> 1; pads.push([x0 + a * 15 + 7.5, 0.06, z0 + b * 15 + 7.5, 15, 0.1, 15, 0, 0, 0, new THREE.Color(pick(r, tints)).multiplyScalar(0.85 + r() * 0.3).getHex()]); }
    // the maze: a 10x10 grid of cells, carved separately in each neighborhood
    const Q = (cx, cz) => (cx >= 5 ? 1 : 0) + (cz >= 5 ? 2 : 0), open = new Set(), seen = new Set(), E = (cx, cz, d) => `${cx},${cz},${d}`;
    for (let q = 0; q < 4; q++) {
      const sx = (q % 2) * 5, sz = (q >> 1) * 5, stack = [[sx + 2, sz + 2]]; seen.add(`${sx + 2},${sz + 2}`);
      while (stack.length) {
        const [cx, cz] = stack[stack.length - 1];
        const nb = [[1, 0, "e"], [-1, 0, "w"], [0, 1, "s"], [0, -1, "n"]].map(([dx, dz, d]) => [cx + dx, cz + dz, d]).filter(([nx, nz]) => nx >= 0 && nz >= 0 && nx < 10 && nz < 10 && Q(nx, nz) === q && !seen.has(`${nx},${nz}`));
        if (!nb.length) { stack.pop(); continue; }
        const [nx, nz, d] = nb[Math.floor(r() * nb.length)];
        if (d === "e") open.add(E(cx, cz, "e")); if (d === "w") open.add(E(nx, nz, "e")); if (d === "s") open.add(E(cx, cz, "s")); if (d === "n") open.add(E(nx, nz, "s"));
        seen.add(`${nx},${nz}`); stack.push([nx, nz]);
      }
    }
    // doors between neighborhoods, a few loops, and the open borough chamber in the middle
    for (const z of [1 + Math.floor(r() * 3), 6 + Math.floor(r() * 3)]) open.add(E(4, z, "e"));
    for (const x of [1 + Math.floor(r() * 3), 6 + Math.floor(r() * 3)]) open.add(E(x, 4, "s"));
    for (let k = 0; k < 8; k++) open.add(E(Math.floor(r() * 9), Math.floor(r() * 10), r() < 0.5 ? "e" : "s"));
    for (const [cx, cz] of [[4, 4], [4, 5], [3, 4], [3, 5], [5, 4], [5, 5], [4, 3], [5, 3], [4, 6], [5, 6]]) { open.add(E(cx, cz, "e")); open.add(E(cx, cz, "s")); }
    // each neighborhood's own boss chamber: a 2x2 room near its outer corner
    for (let q = 0; q < 4; q++) {
      const bx = (q % 2) ? 7 : 1, bz = (q >> 1) ? 7 : 1;
      open.add(E(bx, bz, "e")); open.add(E(bx, bz, "s")); open.add(E(bx + 1, bz, "s")); open.add(E(bx, bz + 1, "e"));
      const px = x0 + (bx + 1) * cell, pz = z0 + (bz + 1) * cell;
      bossPads.push([px, 0.13, pz, 5.6, 0.04, 5.6, 0, 0, 0]); slots.boss.push(V(px, 0.2, pz));
    }
    for (let cx = 0; cx < 10; cx++) for (let cz = 0; cz < 10; cz++) {
      if (cx < 9 && !open.has(E(cx, cz, "e"))) walls.push([x0 + (cx + 1) * cell, h / 2, z0 + cz * cell + 1.5, 0.45, h, cell + 0.45]);
      if (cz < 9 && !open.has(E(cx, cz, "s"))) walls.push([x0 + cx * cell + 1.5, h / 2, z0 + (cz + 1) * cell, cell + 0.45, h, 0.45]);
      if (r() < 0.04) slots.cellC.push(V(x0 + cx * cell + 1.5, 0.2, z0 + cz * cell + 1.5));
    }
    // the square's outer walls, with a gate on every side
    const H2 = h + 0.6;
    for (const [x, z, w, d] of [[x0 + 6.5, z0, 13, 0.7], [x0 + 23.5, z0, 13, 0.7], [x0 + 6.5, z0 + B, 13, 0.7], [x0 + 23.5, z0 + B, 13, 0.7], [x0, z0 + 6.5, 0.7, 13], [x0, z0 + 23.5, 0.7, 13], [x0 + B, z0 + 6.5, 0.7, 13], [x0 + B, z0 + 23.5, 0.7, 13]]) walls.push([x, H2 / 2, z, w, H2, d]);
    // torches line the passageways; lichen and cracks mark the side halls
    for (let k = 2; k < B; k += 4) { torches.push([x0 + k, h * 0.8, z0 - 0.45, 0.25, 0.5, 0.25], [x0 - 0.45, h * 0.8, z0 + k, 0.25, 0.5, 0.25]); }
    for (let k = 0; k < 14; k++) { const t = walls[walls.length - 1 - Math.floor(r() * 60)]; if (!t) continue; (n2 ? cracks : lichen).push([t[0] + (r() - .5) * 0.6, 0.6 + r() * (h - 1), t[2] + (r() - .5) * 0.6, n2 ? 0.08 : 0.5, n2 ? 1 + r() : 0.3, n2 ? 0.6 : 0.5]); }
    // the borough chamber with its stairwell
    slots.borough.push(V(x0 + 15, 0.2, z0 + 15));
    // restaurants (safe rooms), restrooms and guild halls in the passageways
    const ix = x0 - C / 2, iz = z0 - C / 2;
    if ((i + j) % 2 === 0) { restaurants.push([ix + C / 2 + 15, iz]); slots.safe.push(V(ix + C / 2 + 15, 0.2, iz)); }
    else if (r() < 0.6) restrooms.push([ix, iz + C / 2 + 15]);
    if ((i * 3 + j) % 5 === 1) slots.guild.push(V(ix, 0.2, iz));
    slots.corridor.push(V(ix, 0.2, iz + 8));
  }
  g.add(inst(BOX, std(0xffffff), pads));
  g.add(inst(BOX, std(wallC), walls));
  g.add(inst(BOX, glow(0xff8a3a, 2.2), torches));
  if (lichen.length) g.add(inst(BOX, glow(0x6aff8a, 0.9), lichen));
  if (cracks.length) g.add(inst(BOX, std(0x4a4640), cracks));
  g.add(inst(BOX, std(n2 ? 0x8a6a5a : 0x4a2420), bossPads));
  for (const p of slots.boss) prop(g, "brazier", {}, p.x, 0, p.z, 0.45, 0, r, anim);
  // borough chambers: a sunken red floor, braziers and the glowing stairs
  for (const p of slots.borough) { g.add(at(cyl(5, 5, 0.12, std(0x5a2a24), 24), p.x, 0.1, p.z)); prop(g, "spiralstairs", { h: 4, glow: 0x4affff }, p.x + 3, 0, p.z - 3, 0.5, 0, r, anim); for (const s of [-1, 1]) prop(g, "brazier", {}, p.x + s * 4, 0, p.z + 4, 0.6, 0, r, anim); }
  for (const [x, z] of restaurants) { g.add(at(box(6, 3.2, 3, std(0xe8dcc0)), x, 1.6, z)); g.add(at(box(6.2, 0.4, 3.2, std(pick(r, [0xc83a3a, 0x3a6a8a, 0xe8b53a, 0x4f8a4f]))), x, 3.3, z)); signGlow(g, x, 3.9, z + 1.4, 0xffd04a, 3); g.add(at(box(5, 1, 0.1, glow(0xfff0c0, 0.7)), x, 1.6, z + 1.55)); }
  for (const [x, z] of restrooms) { g.add(at(box(2, 2.4, 2, std(0x4a6a9a)), x, 1.2, z)); signGlow(g, x, 2.7, z + 1.05, 0x8ad8ff, 1); }
  for (const p of slots.guild) prop(g, "tower", { h: 7, c: 0x7a7a8a, roofc: 0x2a4a8a }, p.x, 0, p.z, 0.6, 0, r, anim);
  // the production trailer sits beyond the dungeon's edge; the game-show set is off the floor too
  const edge = V(size / 2 + 14, 0, size / 2 - 20);
  g.add(at(box(40, 0.3, 60, std(0x1a1a1e)), size / 2 + 22, -0.15, 0));
  if (n2) { prop(g, "stage", { w: 10, curtain: 0x1a1a2a }, edge.x, 0, edge.z, 0.8, -Math.PI / 2, r, anim); prop(g, "spotlight", { c: 0xff3ab0 }, edge.x - 4, 0, edge.z + 4, 0.8, 0, r, anim); }
  else prop(g, "trailer", {}, edge.x, 0, edge.z, 0.8, 0.4, r, anim);
  const named = n2
    ? [[/Krakaren/, () => slots.boss[5]], [/Kobold/, () => slots.borough[6]], [/Stairwell/, () => slots.borough[9]], [/Death Watch/, () => edge], [/Meadow Lark/, () => slots.corridor[2]], [/storm-shelter/, () => slots.safe[1]], [/guild room/, () => slots.guild[0]], [/Pet reward/, () => slots.cellC[3]]]
    : [[/Hoarder/, () => slots.boss[1]], [/Juicer/, () => slots.boss[6]], [/Ball of Swine/, () => slots.borough[5]], [/Production Trailer/, () => edge], [/Tally/, () => slots.safe[0]], [/Ambush/, () => slots.safe[3]], [/Tutorial Guild/, () => slots.guild[0]], [/Training guild/, () => slots.guild[1] || slots.corridor[5]], [/Goblin workshop/, () => slots.cellC[2]]];
  // clutter on the passageway floors and in the maze halls: bones, rubble, puddles, crates and webs
  const onFloor = () => { const x = (r() - .5) * size, z = (r() - .5) * size; return [x, z]; };
  chunked(g, PEB, std(n2 ? 0xb8b0a0 : 0x5a5650), scatter(1400, r, () => { const [x, z] = onFloor(); const s = 0.08 + r() * 0.25; return [x, s * 0.5, z, s, s * 0.7, s, r(), r(), r()]; }));
  chunked(g, BOX, std(0xe8e0c8), scatter(500, r, () => { const [x, z] = onFloor(); return [x, 0.05, z, 0.5 + r() * 0.3, 0.06, 0.08, 0, r() * 3, 0]; }));
  chunked(g, BALL, std(0xe8e0c8), scatter(120, r, () => { const [x, z] = onFloor(); return [x, 0.14, z, 0.14, 0.16, 0.16, 0, r() * 3, 0]; }));
  chunked(g, DISC, std(n2 ? 0x8a9aa8 : 0x1a2430, { roughness: 0.1, metalness: 0.4 }), scatter(160, r, () => { const [x, z] = onFloor(); const s = 0.4 + r() * 1.2; return [x, 0.03, z, s, 0.02, s * (0.6 + r() * 0.4)]; }));
  chunked(g, BOX, std(0x7a5a3a), scatter(220, r, () => { const [x, z] = onFloor(); const s = 0.4 + r() * 0.5; return [x, s / 2, z, s, s, s, 0, r() * 3, 0]; }));
  chunked(g, CYL8, std(0x5a3a22), scatter(140, r, () => { const [x, z] = onFloor(); return [x, 0.45, z, 0.32, 0.9, 0.32]; }));
  chunked(g, new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0xe8e8f0, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), walls.filter(() => r() < 0.06).map(w => [w[0], h - 0.3, w[2], 0.6, 0.6, 0.05, 0, r() * 3, 0]));
  return { group: g, spots: placeRooms(f, named, [...slots.cellC, ...slots.corridor]), fog: n2 ? 0x2a2a30 : 0x1a1510, sky: n2 ? 0x1a1a22 : 0x120e0a, radius: size / 2, anim };
};

// Put each room at its named spot, or at the next free generic spot.
function placeRooms(f, named, spare) {
  let k = 0;
  return f.rooms.map((rm, i) => {
    for (const [re, fn] of named) if (re.test(rm.name)) { const v = fn(); if (v) return v.clone(); }
    const v = spare[k++ % spare.length] || V(i * 6, 0, 0); return v.clone();
  });
}

// ======================= Floor 3: the Over City =======================
// A ruined city under a nebula sky and a red sun: moss-covered brick ruins, overgrown parks and fog,
// with faux-medieval villages on wooden-slat streets behind walls, and the roaming circus.
GEN.city = (f, r) => {
  const g = new THREE.Group(), anim = [], R = 85;
  g.add(at(cyl(R, R, 0.6, std(0x3a4236), 64), 0, -0.3, 0));
  const villages = [{ x: 28, z: -22, R: 15, big: true }, { x: -38, z: 28, R: 8 }, { x: 42, z: 36, R: 8 }, { x: -46, z: -34, R: 7 }, { x: 6, z: 56, R: 7 }, { x: -8, z: -60, R: 7 }];
  const parks = [{ x: -58, z: 4, R: 11 }, { x: -20, z: 10, R: 8 }, { x: 58, z: -2, R: 9 }, { x: 22, z: 26, R: 7 }];
  const inV = (x, z, pad = 2) => villages.some(v => Math.hypot(x - v.x, z - v.z) < v.R + pad) || parks.some(p => Math.hypot(x - p.x, z - p.z) < p.R + 1) || Math.hypot(x + 8, z - 4) < 6;
  // ruins on a rough street grid
  const bricks = [], moss = [], rubble = [];
  for (let x = -R; x < R; x += 6) for (let z = -R; z < R; z += 6) {
    if (Math.hypot(x, z) > R - 4 || inV(x, z) || r() < 0.18) continue;
    const bx = x + (r() - .5) * 1.5, bz = z + (r() - .5) * 1.5, w = 2.5 + r() * 2.2, d = 2.5 + r() * 2.2, hh = 1 + r() * r() * 11;
    bricks.push([bx, hh / 2, bz, w, hh, d, 0, (r() - .5) * 0.2, r() < 0.15 ? (r() - .5) * 0.3 : 0, new THREE.Color(pick(r, [0x7a5a4a, 0x6a5048, 0x5a4a44, 0x7a6a5a])).multiplyScalar(0.8 + r() * 0.3).getHex()]);
    moss.push([bx, hh + 0.08, bz, w * 1.02, 0.18, d * 1.02]);
    if (r() < 0.5) rubble.push([bx + (r() - .5) * 4, 0.3, bz + (r() - .5) * 4, 0.6 + r(), 0.5, 0.6 + r(), r(), r(), r()]);
  }
  g.add(inst(BOX, std(0x7a5a4a), bricks)); g.add(inst(BOX, std(0x4a6a32), moss)); g.add(inst(BALL, std(0x6a5a50), rubble));
  // overgrown parks
  const trees = [], trunks = [];
  for (const p of parks) { g.add(at(cyl(p.R, p.R, 0.12, std(0x3a5a2a), 24), p.x, 0.06, p.z)); for (let k = 0; k < p.R * 3; k++) { const a = r() * Math.PI * 2, d = r() * p.R * 0.9, s = 0.8 + r() * 1.2; trees.push([p.x + Math.cos(a) * d, 1.6 * s + 0.6, p.z + Math.sin(a) * d, 1.2 * s, 2 * s, 1.2 * s]); trunks.push([p.x + Math.cos(a) * d, 0.6, p.z + Math.sin(a) * d, 0.25, 1.2, 0.25]); } }
  g.add(inst(BALL, std(0x2f5a2a), trees)); g.add(inst(BOX, std(0x4a3420), trunks));
  // villages: wooden slat streets, log walls, houses with coloured roofs, and gate signposts
  const walls = [], bodies = [], roofs = [], slats = [];
  for (const v of villages) {
    g.add(at(cyl(v.R, v.R, 0.2, std(0x6a4a2c), 32), v.x, 0.1, v.z));
    for (let k = -v.R; k < v.R; k += 0.8) slats.push([v.x + k, 0.22, v.z, 0.5, 0.04, v.R * 1.6]);
    const posts = Math.floor(v.R * 5);
    for (let k = 0; k < posts; k++) { const a = k / posts * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.18) continue; walls.push([v.x + Math.cos(a) * v.R, 1.3, v.z + Math.sin(a) * v.R, 0.5, 2.6, 0.5]); }
    const nh = v.big ? 26 : 9;
    for (let k = 0; k < nh; k++) { const a = r() * Math.PI * 2, d = 3 + r() * (v.R - 5), w = 1.6 + r() * 1.4, hh = 1.6 + r() * 1.6, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; bodies.push([x, hh / 2, z, w, hh, w, 0, a, 0, pick(r, [0xd8c8a8, 0xc8b08a, 0xe0d0b0])]); roofs.push([x, hh + 0.7, z, w * 0.85, 1.4, w * 0.85, 0, Math.PI / 4 + a, 0, pick(r, [0x8a2a2a, 0x2a4a8a, 0x4a6a2a, 0x6a3a6a])]); }
    signGlow(g, v.x, 2.4, v.z + v.R + 1.2, 0x6affff, 2);
    g.add(at(new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), std(0x8a6a9a)), v.x + 2, 0.5, v.z + v.R + 1.5));
  }
  g.add(inst(BOX, std(0x5a3a22), walls)); g.add(inst(BOX, std(0xd8c8a8), bodies)); g.add(inst(new THREE.ConeGeometry(0.8, 1, 4), std(0x8a2a2a), roofs)); g.add(inst(BOX, std(0x7a5232), slats));
  // the big settlement: towers, a fountain square, a club and the guard depot
  const S = villages[0];
  prop(g, "tower", { h: 11, c: 0xc8b08a, roofc: 0x2a4a6a }, S.x - 6, 0, S.z - 7, 0.7, 0, r, anim);
  prop(g, "tower", { h: 9, c: 0xc8b08a }, S.x + 8, 0, S.z - 8, 0.7, 0, r, anim);
  prop(g, "fountain", {}, S.x, 0.2, S.z, 0.6, 0, r, anim);
  prop(g, "castle", { w: 10, c: 0x8a7a68, roofc: 0x2a4a6a }, S.x + 9, 0.2, S.z + 7, 0.45, 0, r, anim);
  g.add(at(box(4, 3, 4, std(0x2a1a2e)), S.x - 8, 1.7, S.z + 6)); signGlow(g, S.x - 8, 3.5, S.z + 8.05, 0xff3ab0, 3.5); signGlow(g, S.x - 8, 2.8, S.z + 8.05, 0xffd03a, 2.5);
  // the game guide's golden hall with its red carpet, where the floor starts
  g.add(at(box(3.4, 3, 12, std(0xd8b04a, { metalness: 0.5, roughness: 0.3 })), -8, 1.5, 4)); g.add(at(box(1.2, 0.05, 12, std(0xb8203a)), -8, 0.05, 4)); g.add(at(box(3, 0.1, 11.6, glow(0x3a3aa8, 0.6)), -8, 3.05, 4));
  // the circus with its tent and wagons, out in the ruins
  const circus = V(-30, 0, -6);
  prop(g, "tent", { r: 9, h: 9, c: 0x9a1a2a, c2: 0xe8dcc0 }, circus.x, 0, circus.z, 0.55, 0, r, anim);
  for (let k = 0; k < 4; k++) prop(g, "wagon", { c: pick(r, [0x4a2a5a, 0x2a4a3a, 0x6a3a1a]) }, circus.x + Math.cos(k * 1.6) * 8, 0, circus.z + Math.sin(k * 1.6) * 8, 0.5, k, r, anim);
  // a camp in a park and a crystal lair in the ruins
  prop(g, "tent", { r: 4, h: 5, c: 0x2a2a5a, c2: 0x4a8a9a }, parks[0].x, 0.1, parks[0].z, 0.5, 0, r, anim);
  const remex = V(30, 0, 52); prop(g, "crystal", { c: 0xd04aff, s: 1.2, y: 2 }, remex.x, 0, remex.z, 0.8, 0, r, anim);
  // the red sun and nebula
  const sun = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false })); sun.position.set(-70, 60, -110); g.add(sun);
  for (let k = 0; k < 6; k++) { const n = new THREE.Mesh(new THREE.SphereGeometry(30 + k * 6, 12, 8), new THREE.MeshBasicMaterial({ color: pick(r, [0x6a1a6a, 0x3a1a8a, 0x8a1a3a]), transparent: true, opacity: 0.07, fog: false, depthWrite: false })); n.position.set((k - 3) * 40, 90, -120); g.add(n); }
  const named = [[/entry hall/, () => V(-8, 0.2, 10.5)], [/Belly-Rubbed/, () => V(villages[1].x, 0.2, villages[1].z)], [/Grimaldi/, () => circus], [/Signet/, () => V(parks[0].x + 3, 0.2, parks[0].z + 3)],
    [/Skyfowl/, () => V(S.x, 0.2, S.z)], [/Narwhal/, () => V(S.x + 7, 0.2, S.z - 1)], [/Desperado/, () => V(S.x - 8, 0.2, S.z + 6)], [/Silk Road/, () => V(S.x - 4, 0.2, S.z - 9)], [/Magistrate/, () => V(S.x - 9, 0.2, S.z - 2)],
    [/Swordsmen/, () => V(S.x + 9, 0.2, S.z + 7)], [/Remex/, () => remex], [/Park stairwell/, () => V(parks[1].x, 0.2, parks[1].z)]];
  // clutter: weeds and grass between the ruins, rubble, barrels and crates in the villages, lamps on their streets
  const inCity = () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (R - 3); return [Math.cos(a) * d, Math.sin(a) * d]; };
  chunked(g, TUFT, std(0x4a7a32), scatter(5000, r, () => { const [x, z] = inCity(); const s = 0.15 + r() * 0.35; return [x, s / 2, z, s * 0.6, s, s * 0.6, 0, r() * 3, 0, pick(r, [0x3a6a2a, 0x4a7a32, 0x5a7a3a, 0x6a6a30])]; }));
  chunked(g, PEB, std(0x6a5a50), scatter(1600, r, () => { const [x, z] = inCity(); const s = 0.1 + r() * 0.4; return [x, s * 0.4, z, s, s * 0.6, s, r(), r(), r()]; }));
  chunked(g, BOX, std(0x4a6a2a), bricks.filter(() => r() < 0.5).map(b => [b[0] + b[3] / 2 + 0.03, b[4] * 0.45, b[2], 0.06, b[4] * 0.8, b[5] * 0.4]));
  const vthings = []; for (const v of villages) for (let k = 0; k < v.R * 1.5; k++) { const a = r() * Math.PI * 2, d = r() * (v.R - 1.5); vthings.push([v.x + Math.cos(a) * d, 0.22, v.z + Math.sin(a) * d]); }
  chunked(g, CYL8, std(0x6a4426), vthings.filter((_, i) => i % 2).map(p => [p[0], p[1] + 0.45, p[2], 0.35, 0.9, 0.35]));
  chunked(g, BOX, std(0x8a6a3a), vthings.filter((_, i) => !(i % 2)).map(p => [p[0], p[1] + 0.3, p[2], 0.6, 0.6, 0.6, 0, r() * 3, 0]));
  lampPosts(g, villages.flatMap(v => Array.from({ length: Math.floor(v.R * 0.8) }, (_, k) => { const a = k / Math.floor(v.R * 0.8) * Math.PI * 2; return V(v.x + Math.cos(a) * (v.R - 1.2), 0.2, v.z + Math.sin(a) * (v.R - 1.2)); })), 2.6, 0xffb060);
  return { group: g, spots: placeRooms(f, named, villages.map(v => V(v.x, 0.2, v.z))), fog: 0x2a1420, sky: 0x140818, radius: R, anim };
};

// ======================= Floor 4: the Iron Tangle =======================
// Stations joined by many coloured subway lines; trainyards; a demon-driven steam train on a
// figure-eight loop; a two-car monorail; and Abyss Station, reached only by the named trains.
GEN.tangle = (f, r) => {
  const g = new THREE.Group(), anim = [];
  const st = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + r() * 0.3, d = 22 + (i % 3) * 14 + r() * 6; st.push(V(Math.cos(a) * d, -4 + (i % 4) * 7 + r() * 3, Math.sin(a) * d)); }
  // station platforms with pillars, roof, coloured stripe and glowing sign
  const plat = [], pil = [], roofs = [];
  st.forEach((p, i) => { plat.push([p.x, p.y - 0.4, p.z, 9, 0.6, 4.5]); roofs.push([p.x, p.y + 3.3, p.z, 9.4, 0.3, 4.9]); for (const dx of [-3.8, 0, 3.8]) pil.push([p.x + dx, p.y + 1.4, p.z - 1.6, 0.35, 3.4, 0.35]); });
  g.add(inst(BOX, std(0x8a8478), plat)); g.add(inst(BOX, std(0x5a5a66), roofs)); g.add(inst(BOX, std(0x6a6a74), pil));
  const LINES = [[0xd83a3a, [0, 3, 6, 9, 12, 15]], [0xff8a2a, [1, 4, 7, 10, 13]], [0xe8d03a, [2, 5, 8, 11, 14]], [0x4a3ab0, [0, 5, 10, 15]], [0x3ad87a, [1, 6, 11, 2]], [0x3a7ad8, [3, 8, 13, 4]], [0x3ad8d8, [7, 12, 1, 14]]];
  LINES.forEach(([col, ids], li) => {
    const pts = ids.map(k => st[k].clone().add(V(0, -1.2, 2.6)));
    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.3);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.28, 5, true), glow(col, 0.7)));
    const sup = []; for (let k = 0; k < 24; k++) { const p = curve.getPointAt(k / 24); sup.push([p.x, (p.y - 30) / 2, p.z, 0.25, Math.max(0.1, p.y + 30), 0.25]); }
    g.add(inst(BOX, std(0x3a3a40), sup));
    trainOn(g, anim, curve, { cars: 5, col, speed: 0.012 + li * 0.002, off: li * 0.13, y: 0.6, w: 1.2, h: 1.2 });
    ids.forEach(k => signGlow(g, st[k].x, st[k].y + 2.6, st[k].z - 2.2, col, 1.6));
  });
  // Abyss Station: a burning pit far below, with a platform hanging over it
  const abyss = V(0, -30, 0);
  { const lava = at(new THREE.Mesh(new THREE.CircleGeometry(12, 40), glow(0xff5a1a, 1.4)), abyss.x, abyss.y - 0.5, abyss.z); lava.rotation.x = -Math.PI / 2; g.add(lava); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(12, 1.8, 8, 40), std(0x2a1a14)); rim.rotation.x = Math.PI / 2; rim.position.copy(abyss); g.add(rim);
  g.add(at(box(10, 0.6, 5, std(0x3a2a2a)), 0, abyss.y + 4, 0)); prop(g, "portal", { c: 0xff5a1a }, 0, abyss.y + 4.3, -1.5, 0.6, 0, r, anim);
  const emb = new THREE.BufferGeometry(), ep = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) ep.set([(r() - .5) * 20, abyss.y + r() * 25, (r() - .5) * 20], i * 3); emb.setAttribute("position", new THREE.BufferAttribute(ep, 3));
  const embers = new THREE.Points(emb, new THREE.PointsMaterial({ color: 0xff8a3a, size: 0.35 })); g.add(embers); anim.push((t) => { embers.position.y = (t * 3) % 8; embers.rotation.y = t * 0.1; });
  // the Nightmare Express: a black steam train on a figure-eight loop around the abyss
  const eight = new THREE.Curve(); eight.getPoint = (u) => { const a = u * Math.PI * 2; return V(Math.sin(a) * 30, -16 + Math.sin(a * 2) * 2, Math.sin(a) * Math.cos(a) * 22); };
  const eightC = new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, k) => eight.getPoint(k / 64)), true);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(eightC, 240, 0.35, 5, true), std(0x2a2a2a)));
  trainOn(g, anim, eightC, { cars: 9, col: 0x141418, speed: 0.01, y: 0.8, w: 1.4, h: 1.5, win: 0xff3a1a });
  // the Dismemberment Limited: a sleek two-car monorail on one straight beam
  const mono = new THREE.CatmullRomCurve3([V(-70, 30, -30), V(0, 32, -10), V(70, 30, 10)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(mono, 60, 0.5, 6), std(0xb8c0cc, { metalness: 0.6, roughness: 0.3 })));
  const mc = []; for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 3.6, 4, 10), std(0xe8e8f0, { metalness: 0.5, roughness: 0.25 })); c.rotation.z = Math.PI / 2; const w = new THREE.Group(); w.add(c); g.add(w); mc.push(w); }
  anim.push(t => { const u = (Math.sin(t * 0.15) + 1) / 2 * 0.9 + 0.05; mc.forEach((w, k) => { const p = mono.getPointAt(Math.min(0.99, u + k * 0.03)); w.position.set(p.x, p.y + 1.3, p.z); w.lookAt(mono.getPointAt(Math.min(1, u + k * 0.03 + 0.01)).add(V(0, 1.3, 0))); w.rotateY(Math.PI / 2); }); });
  // trainyards at the edge: rows of rails and parked cars
  const yard = V(-72, -6, 30), rails = [], parked = [];
  g.add(at(box(30, 0.4, 22, std(0x4a4640)), yard.x, yard.y - 0.2, yard.z));
  for (let k = 0; k < 7; k++) { rails.push([yard.x, yard.y + 0.05, yard.z - 9 + k * 3, 28, 0.1, 0.15], [yard.x, yard.y + 0.05, yard.z - 8.2 + k * 3, 28, 0.1, 0.15]); if (r() < 0.7) parked.push([yard.x - 8 + r() * 16, yard.y + 0.9, yard.z - 8.6 + k * 3, 6, 1.6, 1.3, 0, 0, 0, pick(r, [0x3a5a7a, 0x7a6a3a, 0x3a7a5a, 0x7a3a3a])]); }
  g.add(inst(BOX, std(0x8a8a90), rails)); g.add(inst(BOX, std(0xffffff), parked));
  // the terminus at the far end, with its portal
  const term = st[9].clone();
  prop(g, "portal", { c: 0x6affff }, term.x + 5, term.y, term.z, 0.7, 0, r, anim);
  // the rock walls of the exit-only caverns beside some stations
  const rocks = []; for (const k of [2, 7, 12]) for (let n = 0; n < 8; n++) rocks.push([st[k].x + (r() - .5) * 8, st[k].y - 2 + r() * 2, st[k].z - 4 - r() * 3, 1.5 + r() * 2, 1.5 + r() * 2, 1.5 + r() * 2, r(), r(), r()]);
  g.add(inst(BALL, std(0x3a3436), rocks));
  // the dark below
  g.add(at(box(200, 0.4, 200, std(0x0e0e12)), 0, -40, 0));
  const named = [[/Red Line/, () => st[6].clone().add(V(0, 0, 2.6))], [/Station 83/, () => st[3]], [/Station 116/, () => st[11]], [/Desperado/, () => st[1]], [/Dismemberment/, () => mono.getPointAt(0.5)], [/Nightmare/, () => eight.getPoint(0.25)],
    [/Abyss/, () => abyss.clone().add(V(0, 4.3, 0))], [/Trainyard/, () => yard.clone()], [/Station 60/, () => st[5]], [/Station 75/, () => st[15]], [/Terminus/, () => term], [/Station 36/, () => st[13]]];
  // clutter on the platforms: benches, lights, bins and a yellow edge line
  const benches = [], edge = [], lamps = [], bins = [];
  st.forEach(p => { for (const dx of [-2, 2]) benches.push([p.x + dx, p.y + 0.3, p.z - 0.8, 1.6, 0.12, 0.45]); edge.push([p.x, p.y - 0.08, p.z + 2.05, 9, 0.04, 0.3]); lamps.push(V(p.x - 4, p.y - 0.1, p.z - 1.9), V(p.x + 4, p.y - 0.1, p.z - 1.9)); bins.push([p.x + 3, p.y + 0.35, p.z - 1.8, 0.25, 0.7, 0.25]); });
  chunked(g, BOX, std(0x6a4a2a), benches, 400); chunked(g, BOX, std(0xe8d040), edge, 400); chunked(g, CYL8, std(0x3a5a3a), bins, 400); lampPosts(g, lamps, 2.6, 0xdfe8ff);
  return { group: g, spots: placeRooms(f, named, st), fog: 0x0a0a12, sky: 0x05050a, radius: 70, anim };
};

// ======================= Floor 5: the Bubbles =======================
// An egg-carton plain of glass domes, each holding its own little land, split into four quadrants
// that each have a castle. One desert bubble stacks its towns on top of a tall necropolis tower.
GEN.bubbles = (f, r) => {
  const g = new THREE.Group(), anim = [], N = 12, S = 12, half = N * S / 2;
  const carton = (x, z) => 1.4 * (2 - Math.cos(2 * Math.PI * (x - 6) / S) - Math.cos(2 * Math.PI * (z - 6) / S));
  const geo = new THREE.PlaneGeometry(N * S + 12, N * S + 12, 120, 120); geo.rotateX(-Math.PI / 2);
  const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, carton(pa.getX(i), pa.getZ(i)) - 0.3);
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, std(0x3a3430)));
  const BIOME = { desert: 0xd8c08a, forest: 0x3a7a3a, sea: 0x2a6ab0, snow: 0xe8f0f8, lava: 0x8a2a1a, swamp: 0x4a5a2a, plains: 0x8aa04a };
  const named = {}, special = { "2,2": "castle", "9,2": "castle", "2,9": "castle", "9,9": "castle", "4,3": "hump", "5,3": "oasis", "6,4": "bactrian", "3,5": "pandinus", "7,6": "sandcastle", "8,4": "wasteland", "4,8": "akula", "6,8": "necropolis", "5,6": "club", "7,9": "palace" };
  const discs = [], domes = [], trees = [], dunes = [], peaks = [], huts = [], waters = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -half + 6 + i * S, z = -half + 6 + j * S, sp = special[`${i},${j}`];
    let biome = sp && ["hump", "oasis", "bactrian", "pandinus", "sandcastle", "necropolis"].includes(sp) ? "desert" : sp === "akula" ? "sea" : pick(r, Object.keys(BIOME));
    if (sp === "castle") biome = "plains";
    discs.push([x, 0.08, z, 5.2, 0.12, 5.2, 0, 0, 0, BIOME[biome]]);
    domes.push([x, 0.1, z, 5.4, 5.4, 5.4]);
    if (!sp) for (let k = 0; k < 5; k++) { const a = r() * Math.PI * 2, d = r() * 3.8, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (biome === "forest" || biome === "swamp") trees.push([px, 1, pz, 0.6, 1.8, 0.6, 0, 0, 0, biome === "swamp" ? 0x5a6a3a : 0x2a5a2a]);
      else if (biome === "desert") dunes.push([px, 0.1, pz, 1.2, 0.5, 0.9]);
      else if (biome === "snow") peaks.push([px, 0.9, pz, 0.9, 1.8, 0.9, 0, 0, 0, 0xf4f8ff]);
      else if (biome === "lava") peaks.push([px, 0.7, pz, 0.8, 1.4, 0.8, 0, 0, 0, 0x3a2420]);
      else if (biome === "plains") huts.push([px, 0.5, pz, 0.8, 0.8, 0.8, 0, a, 0]);
    }
    if (biome === "lava") waters.push([x, 0.16, z, 2, 0.04, 2, 0, 0, 0, 0xff5a1a]);
    if (sp) named[sp] = V(x, 0.2, z);
  }
  g.add(inst(new THREE.CylinderGeometry(1, 1, 1, 24), std(0xffffff), discs));
  const domeM = new THREE.MeshStandardMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
  g.add(inst(HEMI, domeM, domes));
  g.add(inst(CONE6, std(0xffffff), trees)); g.add(inst(HEMI, std(0xc8a870), dunes)); g.add(inst(CONE6, std(0xffffff), peaks)); g.add(inst(BOX, std(0x8a6a4a), huts)); g.add(inst(new THREE.CylinderGeometry(1, 1, 1, 16), glow(0xff5a1a, 1.2), waters));
  // dome frames: a ring at each base
  const rings = domes.map(d => [d[0], 0.2, d[2], 5.4, 5.4, 5.4, Math.PI / 2, 0, 0]); g.add(inst(new THREE.TorusGeometry(1, 0.03, 4, 24), std(0xc8d8e8, { metalness: 0.6 }), rings));
  // the four quadrant castles
  for (const k of ["2,2", "9,2", "2,9", "9,9"]) { const [i, j] = k.split(",").map(Number); prop(g, "castle", { w: 12, c: 0x9a9a9a, roofc: pick(r, [0x8a2a2a, 0x2a4a8a, 0x4a6a2a, 0x6a3a6a]) }, -half + 6 + i * S, 0.15, -half + 6 + j * S, 0.28, 0, r, anim); }
  const q = (n) => named[n];
  prop(g, "tower", { h: 6, c: 0xd8c09a, roofc: 0xc87a3a }, q("hump").x, 0.15, q("hump").z, 0.5, 0, r, anim);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.add(at(box(1.6, 0.8, 0.3, std(0xc8b08a)), q("hump").x + Math.cos(a) * 3.4, 0.5, q("hump").z + Math.sin(a) * 3.4, -a + Math.PI / 2)); }
  prop(g, "palm", {}, q("oasis").x, 0.15, q("oasis").z, 0.4, 0, r, anim); g.add(at(cyl(1.4, 1.4, 0.06, glow(0x3ab0c8, 0.4), 16), q("oasis").x + 1, 0.2, q("oasis").z));
  for (let k = 0; k < 5; k++) prop(g, "smoke", { h: 3 }, q("bactrian").x + (r() - .5) * 5, 0.1, q("bactrian").z + (r() - .5) * 5, 0.4, 0, r, anim);
  prop(g, "pyramid", { r: 7, h: 8, c: 0xb8906a }, q("pandinus").x, 0.15, q("pandinus").z, 0.35, 0, r, anim);
  prop(g, "sandcastle", { w: 18 }, q("sandcastle").x, 0.15, q("sandcastle").z, 0.22, 0, r, anim);
  const ship = prop(g, "airship", { r: 7, c: 0x8a8a6a, y: 0 }, q("wasteland").x, 9, q("wasteland").z, 0.35, 0, r, anim); anim.push(t => { if (ship) ship.position.y = 9 + Math.sin(t * 0.6) * 0.6; });
  prop(g, "submarine", { c: 0x4a5a62 }, q("akula").x, 0.4, q("akula").z, 0.22, 0.5, r, anim);
  prop(g, "tower", { h: 18, c: 0xb89a6a, roofc: 0xd8c09a }, q("necropolis").x, 0.15, q("necropolis").z, 0.45, 0, r, anim);
  g.add(at(box(4, 2.6, 3, std(0x2a1a10)), q("club").x, 1.4, q("club").z)); signGlow(g, q("club").x, 3, q("club").z + 1.55, 0xffa03a, 3);
  prop(g, "castle", { w: 10, c: 0xe8d0e0, roofc: 0xc85aa8 }, q("palace").x, 0.15, q("palace").z, 0.25, 0, r, anim);
  const spots = placeRooms(f, [[/Hump Town/, () => q("hump")], [/Oasis/, () => q("oasis")], [/Wasteland/, () => q("wasteland").clone().setY(0.2)], [/Bactrian/, () => q("bactrian")], [/Desperado/, () => q("club")], [/Sandcastle/, () => q("sandcastle")], [/Pandinus/, () => q("pandinus")], [/Akula/, () => q("akula")], [/Necropolis/, () => q("necropolis")], [/Saferoom/, () => q("palace")]], Object.values(named));
  // clutter inside the domes: grass, pebbles and small huts, and lights along the carton ridges
  chunked(g, TUFT, std(0x6a8a3a), scatter(3500, r, () => { const d = discs[Math.floor(r() * discs.length)]; const c = d[9]; if (c !== BIOME.forest && c !== BIOME.plains && c !== BIOME.swamp) return null; const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * 5; const s = 0.12 + r() * 0.3; return [d[0] + Math.cos(a) * dd, 0.14 + s / 2, d[2] + Math.sin(a) * dd, s * 0.5, s, s * 0.5, 0, 0, 0, c === BIOME.swamp ? 0x6a7a3a : 0x5a8a3a]; }));
  chunked(g, PEB, std(0xb8a070), scatter(1500, r, () => { const d = discs[Math.floor(r() * discs.length)]; if (d[9] !== BIOME.desert && d[9] !== BIOME.snow) return null; const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * 5, s = 0.08 + r() * 0.2; return [d[0] + Math.cos(a) * dd, 0.16, d[2] + Math.sin(a) * dd, s, s * 0.6, s, r(), r(), r(), d[9] === BIOME.snow ? 0xe8f0f8 : 0xc8a870]; }));
  const ridge = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) ridge.push(V(-half + i * S, carton(-half + i * S, -half + j * S) - 0.3, -half + j * S));
  lampPosts(g, ridge, 1.6, 0xbfe8ff);
  return { group: g, spots, fog: 0x1a2230, sky: 0x0a1018, radius: half, anim };
};

// ======================= Floor 6: the Hunting Grounds =======================
// A jungle-swallowed ruin, wider east to west than north to south, crossed by one long river,
// with the walled city of Zockau in the north and the white cube of the High Elf Castle in the southeast.
const riverZ = x => Math.sin(x / 26) * 16 + Math.sin(x / 9) * 3 + 4;
function jungleH(x, z) { const base = Math.sin(x * 0.07) * 2.2 + Math.cos(z * 0.05) * 2.5 + Math.sin((x + z) * 0.11) * 1.2; return base - 4 * Math.exp(-((z - riverZ(x)) ** 2) / 30) + (z < -38 ? (-38 - z) * 0.15 : 0); }
GEN.jungle = (f, r) => {
  const g = new THREE.Group(), anim = [], W = 180, D = 135;
  const geo = new THREE.PlaneGeometry(W, D, 120, 90); geo.rotateX(-Math.PI / 2);
  const pa = geo.attributes.position, cols = []; const c = new THREE.Color();
  for (let i = 0; i < pa.count; i++) { const y = jungleH(pa.getX(i), pa.getZ(i)); pa.setY(i, y); c.set(y < -1.5 ? 0x5a5030 : 0x2f6a2f).multiplyScalar(0.85 + Math.sin(i) * 0.08); cols.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })));
  const river = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, k) => { const x = -W / 2 + k * W / 29; return V(x, 0, riverZ(x)); }));
  const water = ribbon(river, 6, 200, std(0x2a6ab0, { transparent: true, opacity: 0.85, roughness: 0.2 }), 0, (x, z) => jungleH(x, riverZ(x)) + 1.6); g.add(water);
  // the canopy: tall round crowns and palms, thinning near the river and the towns
  const crowns = [], trunks = [], palms = [];
  for (let i = 0; i < 1100; i++) {
    const x = (r() - .5) * (W - 6), z = (r() - .5) * (D - 6);
    if (Math.abs(z - riverZ(x)) < 5 || Math.hypot(x, z + 48) < 16 || Math.hypot(x - 58, z - 42) < 13) continue;
    const y = jungleH(x, z), s = 0.8 + r() * 1.4;
    if (r() < 0.8) { crowns.push([x, y + 3.2 * s, z, 1.6 * s, 1.2 * s, 1.6 * s, 0, r() * 3, 0, pick(r, [0x2a5a2a, 0x2f6a2a, 0x3a7a32, 0x24502a])]); trunks.push([x, y + 1.2 * s, z, 0.25 * s, 2.6 * s, 0.25 * s]); }
    else palms.push([x, y + 2, z, 0.9, 0.4, 0.9, 0, r() * 3, 0]);
  }
  g.add(inst(BALL, std(0xffffff), crowns)); g.add(inst(BOX, std(0x5a3a22), trunks)); g.add(inst(new THREE.ConeGeometry(2, 1, 6), std(0x3a8a3a), palms));
  // the old ruin under the jungle: broken stone blocks and stepped temples
  const blocks = []; for (let i = 0; i < 160; i++) { const x = (r() - .5) * W * 0.9, z = (r() - .5) * D * 0.9, hh = 0.8 + r() * 4; if (Math.abs(z - riverZ(x)) < 4) continue; blocks.push([x, jungleH(x, z) + hh / 2, z, 1 + r() * 3, hh, 1 + r() * 3, 0, r() * 3, 0]); }
  g.add(inst(BOX, std(0x8a8a7a), blocks));
  for (let k = 0; k < 4; k++) { const x = -60 + k * 38 + r() * 8, z = -20 + (k % 2) * 45; prop(g, "pyramid", { r: 7, h: 8, c: 0x7a7a5a }, x, jungleH(x, z), z, 0.5, 0, r, anim); }
  // Zockau, a walled city on high ground in the north
  const zk = V(0, jungleH(0, -48), -48);
  g.add(at(cyl(13, 14, 1.2, std(0x8a8470), 28), zk.x, zk.y + 0.4, zk.z));
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.2) continue; g.add(at(box(3.6, 3, 0.8, std(0x9a9480)), zk.x + Math.cos(a) * 13, zk.y + 2.4, zk.z + Math.sin(a) * 13, -a + Math.PI / 2)); }
  prop(g, "tower", { h: 14, c: 0x9a9480, roofc: 0x3a5a3a }, zk.x, zk.y + 1, zk.z - 2, 0.7, 0, r, anim);
  const zh = []; for (let k = 0; k < 30; k++) { const a = r() * Math.PI * 2, d = 4 + r() * 7; zh.push([zk.x + Math.cos(a) * d, zk.y + 2, zk.z + Math.sin(a) * d, 1.6, 2, 1.6, 0, a, 0]); } g.add(inst(BOX, std(0xa8a088), zh));
  // the Sugar Cube, a huge white cube in the southeast
  const cube = V(58, jungleH(58, 42), 42);
  g.add(at(box(14, 14, 14, std(0xf4f2ee, { roughness: 0.4 })), cube.x, cube.y + 7, cube.z));
  g.add(at(box(14.2, 0.3, 14.2, glow(0xffd8a0, 0.5)), cube.x, cube.y + 0.15, cube.z));
  // other places from the floor's story
  const placeAt = (x, z) => V(x, jungleH(x, z) + 0.2, z);
  const mongo = placeAt(-55, -25), fort = placeAt(-20, riverZ(-20)), alu = placeAt(30, -24), drya = placeAt(-62, 38), prep = placeAt(18, 36), church = placeAt(-35, 52), club = placeAt(45, -10);
  for (let k = 0; k < 6; k++) prop(g, "mushroom", { s: 2.4, c: 0x8a3ac8 }, mongo.x + Math.cos(k) * 6, mongo.y, mongo.z + Math.sin(k) * 6, 0.6, 0, r, anim);
  prop(g, "house", { w: 6, d: 5, h: 4, c: 0x7a5a3a, roof: 0x4a3a2a }, mongo.x, mongo.y, mongo.z, 0.5, 0, r, anim);
  prop(g, "castle", { w: 14, c: 0x8ab0b0, roofc: 0x2a6a7a }, fort.x, fort.y - 1, fort.z, 0.4, 0, r, anim);
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; prop(g, "palisade", { l: 3.2 }, alu.x + Math.cos(a) * 7, alu.y, alu.z + Math.sin(a) * 7, 0.6, -a + Math.PI / 2, r, anim); }
  prop(g, "tree", { s: 3, c: 0x4a8a3a }, drya.x, drya.y, drya.z, 1, 0, r, anim);
  for (let k = 0; k < 3; k++) prop(g, "smoke", { h: 6 }, prep.x + (r() - .5) * 6, prep.y, prep.z + (r() - .5) * 6, 0.6, 0, r, anim);
  prop(g, "brokenpillar", {}, church.x - 2, church.y, church.z, 0.8, 0, r, anim); g.add(at(box(6, 4, 9, std(0x9a9488)), church.x, church.y + 2, church.z)); g.add(at(box(5.6, 0.2, 8.6, std(0x2a5a2a)), church.x, church.y + 4.1, church.z));
  g.add(at(box(5, 3, 4, std(0x2a2418)), club.x, club.y + 1.5, club.z)); signGlow(g, club.x, club.y + 3.4, club.z + 2.05, 0xffa03a, 3.5);
  const named = [[/Zockau/, () => zk.clone().add(V(0, 1, 4))], [/Desperado/, () => club], [/dryad/, () => drya], [/Mongo/, () => mongo], [/Fort Freedom/, () => fort], [/Alucarda/, () => alu], [/Prepotente/, () => prep], [/church/, () => church], [/Sugar Cube/, () => cube.clone().add(V(-9, 0, 9))], [/Ballroom/, () => cube.clone().add(V(9, 0, 9))]];
  // undergrowth: ferns, grass, fallen logs and rocks across the jungle floor
  const onLand = () => { const x = (r() - .5) * (W - 4), z = (r() - .5) * (D - 4); if (Math.abs(z - riverZ(x)) < 3.5) return null; return [x, jungleH(x, z), z]; };
  chunked(g, TUFT, std(0x2f6a2a), scatter(9000, r, () => { const p = onLand(); if (!p) return null; const s = 0.3 + r() * 0.7; return [p[0], p[1] + s * 0.4, p[2], s * 0.9, s, s * 0.9, 0, r() * 3, 0, pick(r, [0x2a5a24, 0x3a7a2a, 0x24502a, 0x4a8a32])]; }));
  chunked(g, CYL8, std(0x4a3420), scatter(260, r, () => { const p = onLand(); if (!p) return null; return [p[0], p[1] + 0.25, p[2], 0.25, 2 + r() * 3, 0.25, Math.PI / 2, r() * 3, 0]; }));
  chunked(g, PEB, std(0x7a7a6a), scatter(900, r, () => { const p = onLand(); if (!p) return null; const s = 0.2 + r() * 0.8; return [p[0], p[1] + s * 0.3, p[2], s, s * 0.7, s, r(), r(), r()]; }));
  chunked(g, BLADE, std(0x6a9a3a, { side: THREE.DoubleSide }), scatter(1200, r, () => { const x = (r() - .5) * W, z = riverZ(x) + (r() < 0.5 ? -1 : 1) * (2.6 + r() * 1.5); return [x, jungleH(x, riverZ(x)) + 2.1, z, 0.12, 0.9 + r() * 0.6, 1, 0, r() * 3, 0]; }));
  return { group: g, spots: placeRooms(f, named, [mongo, fort, alu]), fog: 0x1a2a1a, sky: 0x0a140a, radius: 90, anim };
};

// ======================= Floor 7: the Great Race =======================
// Glass pods stacked in a corkscrew around a shaft of glowing portals, then a tangle of tubes; at the
// end of the race the level shatters from the back.
GEN.race7 = (f, r) => {
  const g = new THREE.Group(), anim = [], pods = [], frames = [], links = [];
  const P = []; for (let k = 0; k < 44; k++) { const a = k * 0.42, y = -22 + k * 1.05, R = 16 + Math.sin(k * 0.5) * 1.5; P.push(V(Math.cos(a) * R, y, Math.sin(a) * R)); }
  P.forEach((p, k) => { const a = k * 0.42; pods.push([p.x, p.y, p.z, 5, 2.8, 3.6, 0, -a, 0]); frames.push([p.x, p.y - 1.4, p.z, 5.1, 0.12, 3.7, 0, -a, 0], [p.x, p.y + 1.4, p.z, 5.1, 0.12, 3.7, 0, -a, 0]); if (k) { const q = P[k - 1], m = p.clone().add(q).multiplyScalar(0.5), d = p.distanceTo(q); links.push([m.x, m.y, m.z, 0.8, d, 0.8, 0, 0, 0]); } });
  g.add(inst(BOX, new THREE.MeshStandardMaterial({ color: 0xc8a8ff, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false }), pods));
  g.add(inst(BOX, glow(0xb48aff, 1.2), frames));
  // linking tubes between pods
  const tube = new THREE.CatmullRomCurve3(P); g.add(new THREE.Mesh(new THREE.TubeGeometry(tube, 300, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0x8a6aff, transparent: true, opacity: 0.35, depthWrite: false })));
  // a walkway through the pods, so the corkscrew can be walked from bottom to top
  g.add(ribbon(tube, 1.8, 400, glow(0x4a2a8a, 0.35), -1.34));
  // glass side rails along the walkway
  for (const side of [-1, 1]) { const pos = [], idx = []; for (let i = 0; i <= 400; i++) { const t = i / 400, p = tube.getPointAt(t), tan = tube.getTangentAt(t), n = V(-tan.z, 0, tan.x).normalize().multiplyScalar(0.95 * side); for (const hh of [-1.34, -0.2]) pos.push(p.x + n.x, p.y + hh, p.z + n.z); if (i < 400) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const rail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc8a8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })); rail.userData.solid = true; g.add(rail); }
  g.add(at(cyl(3, 3, 0.3, glow(0x2a6a7a, 0.4), 24), 0, 4.65, 0)); g.add(at(cyl(4, 4, 0.3, glow(0x4a2a8a, 0.4), 24), 38, 2.65, 0));
  // little racers moving through the corkscrew
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glow(pick(r, [0xff6a6a, 0x6aff8a, 0xffd04a, 0x6ad8ff]), 1.5)); g.add(m); const off = r(); anim.push(t => { const u = (t * 0.01 + off) % 1; m.position.copy(tube.getPointAt(u)); }); }
  // the central shaft with its rings of portals
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 70, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x6affff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })));
  for (let i = 0; i < 14; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.15, 6, 28), glow(0x6affff, 1.4)); ring.rotation.x = Math.PI / 2; ring.position.y = -26 + i * 4.6; g.add(ring); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 6, 16), glow(0x6affff, 2)); const a = k * Math.PI / 2 + i; p.position.set(Math.cos(a) * 3.6, -24 + i * 4.6, Math.sin(a) * 3.6); p.lookAt(0, p.position.y, 0); g.add(p); } }
  // then the tubes that branch out past the top
  const tubes = []; for (let k = 0; k < 5; k++) { const pts = [P[43].clone()]; let p = P[43].clone(); for (let n = 0; n < 6; n++) { p = p.clone().add(V((r() - .5) * 20, 3 + r() * 4, (r() - .5) * 20)); pts.push(p); } const c = new THREE.CatmullRomCurve3(pts); tubes.push(c); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 80, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0xb48aff, transparent: true, opacity: 0.3, depthWrite: false }))); }
  // the shattered rear wall: drifting shards
  const shards = []; for (let i = 0; i < 160; i++) shards.push([30 + r() * 25, (r() - .2) * 40, (r() - .5) * 50, 0.5 + r() * 2, 0.5 + r() * 2, 0.1, r() * 3, r() * 3, r() * 3]);
  const sh = inst(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0xd8c8ff, emissive: 0x6a4aaa, emissiveIntensity: 0.6, transparent: true, opacity: 0.7 }), shards); g.add(sh); anim.push(t => { sh.rotation.y = Math.sin(t * 0.1) * 0.05; sh.position.x = Math.sin(t * 0.2) * 1.5; });
  const named = [[/Pole Position/, () => P[1]], [/Central exit/, () => V(0, 6, 0)], [/Maze/, () => P[18]], [/Node pit-stop/, () => P[30]], [/Shattered/, () => V(38, 4, 0)]];
  return { group: g, spots: placeRooms(f, named, P.filter((_, k) => k % 8 === 4)).map(v => v.clone().add(V(0, -1.2, 0))), fog: 0x140a20, sky: 0x0a0514, radius: 50, anim };
};

// ======================= Floor 8: Ghosts of Earth =======================
// One of 293 round replicas of real places, about 99 km across from a big starting building, full of
// ghosts replaying their last days, with two sealed stairwell vestibules. Other replicas float nearby.
GEN.ghosts = (f, r) => {
  const g = new THREE.Group(), anim = [], R = 62;
  g.add(at(cyl(R, R - 2, 3, std(0x2a3442), 64), 0, -1.5, 0));
  // the sea along the north edge and a sea wall
  const sea = new THREE.Mesh(new THREE.CircleGeometry(R, 64, Math.PI * 0.15, Math.PI * 0.7), std(0x1a4a7a, { roughness: 0.2, metalness: 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.y = 0.05; sea.scale.y = -1; g.add(sea);
  const ghostM = new THREE.MeshStandardMaterial({ color: 0x8ad8ff, emissive: 0x2a6a9a, emissiveIntensity: 0.6, transparent: true, opacity: 0.4 });
  const bld = [], streets = [];
  for (let x = -R; x < R; x += 7) for (let z = -R; z < R; z += 7) { if (Math.hypot(x, z) > R - 4 || z < -22 + Math.abs(x) * 0.2 - 10 && z < -18 || Math.hypot(x, z) < 9 || r() < 0.15) continue; const hh = 2 + r() * r() * 12; bld.push([x + (r() - .5), hh / 2, z + (r() - .5), 4 + r() * 2, hh, 4 + r() * 2]); }
  for (let k = -R; k < R; k += 7) { const c = k + 3.5, L = 2 * Math.sqrt(Math.max(0, R * R - c * c)) - 2; if (L > 0) { streets.push([c, 0.03, 0, 1, 0.04, L]); streets.push([0, 0.03, c, L, 0.04, 1]); } }
  g.add(inst(BOX, ghostM, bld)); g.add(inst(BOX, std(0x3a4a5a), streets));
  // the starting building, the tall tower and the church
  prop(g, "apartments", { h: 26, w: 9, c: 0xd8d0c0 }, 0, 0, 0, 0.6, 0, r, anim);
  const church = V(-14, 0.2, -6); prop(g, "tower", { h: 12, c: 0xe8dcc0, roofc: 0x8a6a4a }, church.x, 0, church.z, 0.6, 0, r, anim);
  // the cemetery town, the gods' club and temple, the arena
  const cem = V(24, 0.2, 26), gs = []; for (let k = 0; k < 60; k++) gs.push([cem.x + (r() - .5) * 14, 0.5, cem.z + (r() - .5) * 10, 0.5, 1, 0.2, 0, (r() - .5) * 0.3, 0]); g.add(inst(BOX, std(0x8a8a8a), gs));
  prop(g, "mausoleum", {}, cem.x, 0, cem.z - 5, 0.6, 0, r, anim);
  const temple = V(-28, 0.2, 22); for (let k = 0; k < 8; k++) g.add(at(cyl(0.5, 0.5, 6, std(0xe8e0d0), 10), temple.x + (k % 4 - 1.5) * 2.4, 3, temple.z + (k < 4 ? -3 : 3))); g.add(at(box(10, 0.6, 8, std(0xd8ccb0)), temple.x, 6.3, temple.z)); g.add(at(box(10, 0.4, 8, std(0xd8ccb0)), temple.x, 0.2, temple.z));
  const club = V(10, 0.2, -14); g.add(at(box(5, 3, 4, std(0x14182a)), club.x, 1.5, club.z)); signGlow(g, club.x, 3.4, club.z + 2.05, 0x3ab0ff, 3.5);
  const strip = V(-6, 0.2, 14); g.add(at(box(4, 2.6, 4, std(0x3a1a2a)), strip.x, 1.3, strip.z)); signGlow(g, strip.x, 3, strip.z + 2.05, 0xff3ab0, 3);
  const spider = V(36, 0.2, -4); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.add(at(new THREE.Mesh(new THREE.DodecahedronGeometry(2, 0), std(0x2a2428)), spider.x + Math.cos(a) * 5, 1, spider.z + Math.sin(a) * 5)); }
  prop(g, "web", { r: 5 }, spider.x, 0, spider.z - 4, 0.8, 0, r, anim);
  // two sealed stairwell vestibules
  const vest = [V(-44, 0.2, 30), V(44, 0.2, 34)];
  for (const v of vest) { g.add(at(new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x6a6a7a)), v.x, 0, v.z)); const lock = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.2, 6, 20), glow(0xffd04a, 1.6)); lock.position.set(v.x, 1.8, v.z + 2.4); g.add(lock); }
  // ghosts drifting through the streets
  const ghosts = []; for (let k = 0; k < 40; k++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.8, 3, 8), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6ab0ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.55 })); const a = r() * Math.PI * 2, d = 8 + r() * (R - 12), o = r() * 10; g.add(m); ghosts.push(m); anim.push(t => { m.position.set(Math.cos(a + t * 0.02) * d, 1 + Math.sin(t + o) * 0.3, Math.sin(a + t * 0.02) * d); }); }
  // the Phase Two region beside it (a chunk of Iowa farmland dropped on island keys) and other replicas in the void
  const p2 = V(118, 0, 40);
  g.add(at(cyl(30, 28, 3, std(0x2a3442), 48), p2.x, -1.5, p2.z));
  { const keys = at(new THREE.Mesh(new THREE.CircleGeometry(30, 48, -Math.PI / 2, Math.PI), std(0x3ab0c8, { roughness: 0.2 })), p2.x, 0.05, p2.z); keys.rotation.x = -Math.PI / 2; g.add(keys); }
  const fields = []; for (let k = 0; k < 16; k++) fields.push([p2.x - 4 - (k % 4) * 5.5, 0.06, p2.z - 9 + Math.floor(k / 4) * 5.5, 5, 0.06, 5, 0, 0, 0, pick(r, [0x6a8a3a, 0x8aa04a, 0xb8a050])]); g.add(inst(BOX, std(0xffffff), fields));
  for (let k = 0; k < 5; k++) prop(g, "palm", {}, p2.x + 6 + r() * 10, 0, p2.z - 12 + k * 6, 0.4, 0, r, anim);
  const trailer = V(p2.x - 12, 0.2, p2.z + 14); prop(g, "trailer", {}, trailer.x, 0, trailer.z, 0.5, 0.3, r, anim);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + 0.6, d = 170 + r() * 50; const o = cyl(14 + r() * 10, 12, 2, std(0x2a3442), 32); o.position.set(Math.cos(a) * d, -10 + r() * 30, Math.sin(a) * d); g.add(o); const b = box(3, 4 + r() * 8, 3, ghostM); b.position.set(o.position.x, o.position.y + 3, o.position.z); g.add(b); }
  const named = [[/Havana starting/, () => V(0, 0.2, 7)], [/Mock Battle/, () => V(6, 0.2, 4)], [/Ghommid/, () => cem], [/Emberus/, () => temple], [/Desperado/, () => club], [/Penis/, () => strip], [/Shi Maria/, () => spider], [/Monroe/, () => p2.clone().add(V(0, 0.2, 0))], [/Father/, () => trailer], [/church and FOCSA/, () => church]];
  // street level: lamp posts, parked cars and benches along the ghost city's streets
  const lp = [], cars = [], bn = [];
  for (let x = -R; x < R; x += 7) for (let z = -R; z < R; z += 14) { const c = x + 3.5; if (Math.hypot(c, z) > R - 6) continue; lp.push(V(c + 0.8, 0, z)); if (r() < 0.4) cars.push([c - 0.3, 0.45, z + 3, 0.8, 0.7, 1.9, 0, 0, 0, pick(r, [0x8a3a3a, 0x3a5a8a, 0xd8c040, 0x3a7a5a, 0xe0e0e0])]); if (r() < 0.3) bn.push([c + 0.9, 0.25, z + 5, 0.3, 0.1, 1.2]); }
  lampPosts(g, lp, 2.4, 0xbfe8ff); chunked(g, BOX, std(0xffffff), cars); chunked(g, BOX, std(0x5a4a3a), bn);
  return { group: g, spots: placeRooms(f, named, vest), fog: 0x0c1424, sky: 0x060a14, radius: 85, anim };
};

// ======================= Floor 9: Faction Wars =======================
// A giant wagon wheel: the inverted funnel city of Larracos at the hub (66 ring levels, a castle at
// the bottom and a waterfall dropping ring to ring), then plains, trenches, hills and deep forest cut
// into nine pie-slice territories, with the rocky-mountain castle of King's Point.
GEN.wheel = (f, r) => {
  const g = new THREE.Group(), anim = [], SL = 9, TAU = Math.PI * 2;
  const facCols = [0xc85aa8, 0x3a6ac8, 0x4f9a4f, 0xe8b53a, 0x8a4ac8, 0xff8a3a, 0x2f9a96, 0xc83a3a, 0x9a9a9a];
  const band = (r0, r1, col, y = 0) => { for (let i = 0; i < SL; i++) { const w = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 18, 1, i * TAU / SL, TAU / SL), std(new THREE.Color(col).lerp(new THREE.Color(facCols[i]), 0.12).getHex(), { side: THREE.DoubleSide })); w.rotation.x = -Math.PI / 2; w.position.y = y; g.add(w); } };
  band(24, 46, 0x7a8a4a); band(46, 56, 0x5a4a32); band(56, 72, 0x5a7a3a); band(72, 96, 0x2a4a2a);
  // trenches: zig-zag cuts through the trench band
  const tr = []; for (let i = 0; i < 180; i++) { const a = i / 180 * TAU, d = 51 + Math.sin(i * 1.3) * 3; tr.push([Math.cos(a) * d, 0.1, Math.sin(a) * d, 2.2, 0.25, 0.7, 0, -a + (i % 2 ? 0.6 : -0.6), 0]); } g.add(inst(BOX, std(0x2a1e14), tr));
  // hills and forest
  const hills = []; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = 58 + r() * 12; hills.push([Math.cos(a) * d, 0, Math.sin(a) * d, 2 + r() * 3, 1 + r() * 2, 2 + r() * 3]); } g.add(inst(HEMI, std(0x4a6a32), hills));
  const trees = [], trunks = []; for (let i = 0; i < 700; i++) { const a = r() * TAU, d = 73 + r() * 22, s = 0.8 + r() * 0.9; trees.push([Math.cos(a) * d, 1.8 * s + 0.6, Math.sin(a) * d, 1.2 * s, 2.6 * s, 1.2 * s]); trunks.push([Math.cos(a) * d, 0.5, Math.sin(a) * d, 0.25, 1, 0.25]); }
  g.add(inst(CONE6, std(0x1f4a24), trees)); g.add(inst(BOX, std(0x4a3420), trunks));
  // slice borders and faction banners
  for (let i = 0; i < SL; i++) { const a = i * TAU / SL; g.add(at(box(0.6, 0.4, 72, std(0x2a1a10)), Math.cos(a) * 60, 0.2, Math.sin(a) * 60, -a + Math.PI / 2)); const b = (i + 0.5) * TAU / SL; g.add(at(cyl(0.15, 0.15, 8, std(0x3a2a1a)), Math.cos(b) * 44, 4, Math.sin(b) * 44)); g.add(at(box(3, 2, 0.1, glow(facCols[i], 0.7)), Math.cos(b) * 44 + 1.5, 7, Math.sin(b) * 44)); }
  // Larracos: ring terraces stepping down to the castle, homes on every ring, a waterfall
  for (let ring = 0; ring < 11; ring++) {
    const ro = 24 - ring * 2, ri = ro - 2, y = -ring * 1.8;
    const terr = new THREE.Mesh(new THREE.RingGeometry(Math.max(ri, 0.1), ro, 48, 1), std(ring % 2 ? 0x9a8a72 : 0x7a6a56, { side: THREE.DoubleSide })); terr.rotation.x = -Math.PI / 2; terr.position.y = y; g.add(terr);
    if (ri > 0.5) { const wall = new THREE.Mesh(new THREE.CylinderGeometry(ri, ri, 1.8, 48, 1, true), std(0x5a4a3a, { side: THREE.DoubleSide })); wall.position.y = y - 0.9; g.add(wall); }
    const homes = [], roofs = []; const n = Math.max(6, Math.floor(ro * 1.2)); for (let k = 0; k < n; k++) { const a = k / n * TAU + ring; homes.push([Math.cos(a) * (ri + 1), y + 0.45, Math.sin(a) * (ri + 1), 0.8, 0.9, 0.8, 0, -a, 0]); roofs.push([Math.cos(a) * (ri + 1), y + 1.1, Math.sin(a) * (ri + 1), 0.6, 0.5, 0.6, 0, -a + Math.PI / 4, 0]); }
    g.add(inst(BOX, std(0xc8b08a), homes)); g.add(inst(new THREE.ConeGeometry(1, 1, 4), std(0x8a3a2a), roofs));
  }
  const falls = []; for (let ring = 0; ring < 10; ring++) falls.push([0, -ring * 1.8 - 0.9, -(22 - ring * 2) + 0.05, 2, 1.8, 0.1]); g.add(inst(BOX, new THREE.MeshStandardMaterial({ color: 0x8ad0ff, emissive: 0x2a6a9a, emissiveIntensity: 0.4, transparent: true, opacity: 0.7 }), falls));
  g.add(at(cyl(4.1, 4.1, 0.4, std(0x7a6a56), 24), 0, -18.2, 0)); // the floor of the lowest ring
  const bottom = V(0, -18, 0); prop(g, "castle", { w: 12, c: 0xaaa090, roofc: 0x2a3a6a }, 0, bottom.y, 0, 0.35, 0, r, anim);
  const college = V(Math.cos(2) * 15, -4 * 1.8 + 0.2, Math.sin(2) * 15); prop(g, "tower", { h: 8, c: 0x6a6a7a, roofc: 0x6a4ab8 }, college.x, college.y, college.z, 0.5, 0, r, anim);
  // faction strongholds out in their territories, King's Point on its rocky mountain
  const sliceAt = (i, d) => { const b = (i + 0.5) * TAU / SL; return V(Math.cos(b) * d, 0.2, Math.sin(b) * d); };
  const fupa = sliceAt(0, 63), prism = sliceAt(3, 62), khepri = sliceAt(5, 62), madness = sliceAt(6, 62), reaver = sliceAt(7, 62), kings = sliceAt(8, 80), shanty = sliceAt(1, 30), nest = sliceAt(2, 40), flag = sliceAt(0, 55);
  prop(g, "castle", { w: 14, c: 0xc8a8c8, roofc: 0xc85aa8 }, fupa.x, 0, fupa.z, 0.45, 0, r, anim);
  prop(g, "castle", { w: 14, c: 0xc8d8f0, roofc: 0x6a8ac8 }, prism.x, 0, prism.z, 0.45, 0, r, anim); prop(g, "crystal", { c: 0x8ad8ff, s: 1, y: 3 }, prism.x + 4, 0, prism.z, 0.6, 0, r, anim);
  prop(g, "pyramid", { r: 7, h: 8, c: 0xd8c89a }, khepri.x, 0, khepri.z, 0.6, 0, r, anim);
  g.add(at(cyl(4, 4.5, 4, std(0xc8ccd0), 20), madness.x, 2, madness.z)); g.add(at(new THREE.Mesh(new THREE.SphereGeometry(4, 20, 10, 0, TAU, 0, Math.PI / 2), std(0xe8e8e8)), madness.x, 4, madness.z));
  prop(g, "castle", { w: 14, c: 0x6a6a72, roofc: 0x3a3a42 }, reaver.x, 0, reaver.z, 0.45, 0, r, anim); prop(g, "smoke", { h: 8, c: 0x3a3a3a }, reaver.x, 3, reaver.z, 0.8, 0, r, anim);
  const mtn = []; for (let k = 0; k < 9; k++) mtn.push([kings.x + (r() - .5) * 10, 0, kings.z + (r() - .5) * 10, 4 + r() * 3, 8 + r() * 6, 4 + r() * 3]); g.add(inst(CONE6, std(0x6a6460), mtn)); prop(g, "castle", { w: 10, c: 0x8a8478, roofc: 0x5a3a2a }, kings.x, 11, kings.z, 0.35, 0, r, anim);
  for (let k = 0; k < 8; k++) prop(g, "shack", {}, shanty.x + (r() - .5) * 10, 0, shanty.z + (r() - .5) * 10, 0.5, r() * 3, r, anim);
  prop(g, "lightningrod", { h: 16 }, nest.x, 0, nest.z, 0.7, 0, r, anim);
  const named = [[/Larracos castle/, () => bottom.clone().add(V(0, 0.1, 3.2))], [/Shanty/, () => shanty], [/FUPA/, () => fupa], [/Flag Room/, () => flag], [/College/, () => college], [/Nest/, () => nest], [/Prism/, () => prism], [/Khepri/, () => khepri], [/Madness/, () => madness], [/Reaver/, () => reaver]];
  // grass on the plains, sandbags along the trenches, rocks on the hills, camp tents in each territory
  const ring = (r0, r1) => { const a = r() * TAU, d = r0 + r() * (r1 - r0); return [Math.cos(a) * d, Math.sin(a) * d]; };
  chunked(g, TUFT, std(0x7a8a4a), scatter(7000, r, () => { const [x, z] = ring(25, 72); const s = 0.25 + r() * 0.45; return [x, s / 2, z, s * 0.5, s, s * 0.5, 0, r() * 3, 0, pick(r, [0x7a8a4a, 0x6a7a3a, 0x8a9a5a])]; }));
  chunked(g, BOX, std(0x8a7a5a), scatter(1500, r, () => { const i = Math.floor(r() * 180), a = i / 180 * TAU, d = 51 + Math.sin(i * 1.3) * 3 + (r() < 0.5 ? -0.6 : 0.6); return [Math.cos(a) * d + (r() - .5), 0.15, Math.sin(a) * d + (r() - .5), 0.5, 0.25, 0.3, 0, r() * 3, 0]; }));
  chunked(g, PEB, std(0x6a6458), scatter(800, r, () => { const [x, z] = ring(56, 72); const s = 0.3 + r() * 0.9; return [x, s * 0.3, z, s, s * 0.7, s, r(), r(), r()]; }));
  chunked(g, new THREE.ConeGeometry(1, 1, 4), std(0xd8d0b0), scatter(180, r, () => { const [x, z] = ring(30, 46); return [x, 0.6, z, 0.9, 1.2, 0.9, 0, r() * 3, 0, facCols[Math.floor((Math.atan2(z, x) + TAU) % TAU / (TAU / SL))]]; }));
  return { group: g, spots: placeRooms(f, named, [kings]), fog: 0x2a2018, sky: 0x140f0a, radius: 96, anim };
};

// ======================= Floor 10: Don't Come in Last =======================
// Team garages around a tall apartment block with portals on its roof, pit-stop hubs, and seven
// themed race tracks looping out across the floor.
GEN.race10 = (f, r) => {
  const g = new THREE.Group(), anim = [], TAU = Math.PI * 2;
  g.add(at(cyl(96, 96, 0.4, std(0x4a3a2a), 64), 0, -0.2, 0));
  const apt = box(12, 32, 12, std(0x8a7a8a)); apt.position.set(0, 16, 0); g.add(apt);
  const win = []; for (let y = 2; y < 31; y += 3) for (let k = -1; k <= 1; k++) win.push([k * 3.5, y, 6.05, 1.4, 1.4, 0.1], [6.05, y, k * 3.5, 0.1, 1.4, 1.4], [k * 3.5, y, -6.05, 1.4, 1.4, 0.1], [-6.05, y, k * 3.5, 0.1, 1.4, 1.4]);
  g.add(inst(BOX, glow(0xffd88a, 0.9), win));
  for (let k = 0; k < 7; k++) { const p = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.18, 6, 16), glow(0x6affff, 1.6)); const a = k / 7 * TAU; p.position.set(Math.cos(a) * 3.8, 33.4, Math.sin(a) * 3.8); g.add(p); anim.push(t => { p.rotation.y = t + k; }); }
  // a ring of team garages with roll-up doors
  const gar = [], doors = []; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; gar.push([Math.cos(a) * 18, 2, Math.sin(a) * 18, 5, 4, 6, 0, -a, 0]); doors.push([Math.cos(a) * 15.4, 1.6, Math.sin(a) * 15.4, 0.1, 3, 4, 0, -a, 0, pick(r, [0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x4f9a4f, 0x8a4ac8])]); }
  g.add(inst(BOX, std(0x6a6a72), gar)); g.add(inst(BOX, std(0xffffff), doors));
  // seven themed tracks, each a petal loop out from a pit-stop hub
  const THEMES = [{ c: 0x3a3a44, deco: "cave" }, { c: 0x8a6a4a, deco: "canyon" }, { c: 0x7a5a3a, deco: "village" }, { c: 0x2a4a2a, deco: "jungle" }, { c: 0x3ab0e8, deco: "water" }, { c: 0x4a4448, deco: "factory" }, { c: 0x6a6a7a, deco: "city" }];
  const far = [], hubs = [];
  THEMES.forEach((th, i) => {
    const a = (i + 0.5) / 7 * TAU, span = 0.36;
    const pts = [V(Math.cos(a - span * 0.3) * 30, 0, Math.sin(a - span * 0.3) * 30)];
    for (let k = 0; k <= 8; k++) { const u = k / 8, ang = a - span + u * span * 2, d = 46 + Math.sin(u * Math.PI) * 42 + Math.sin(k * 2.1 + i) * 3; pts.push(V(Math.cos(ang) * d, 0, Math.sin(ang) * d)); }
    pts.push(V(Math.cos(a + span * 0.3) * 30, 0, Math.sin(a + span * 0.3) * 30));
    const curve = new THREE.CatmullRomCurve3(pts, true);
    g.add(ribbon(curve, 4, 160, std(0x2a2a2e), 0.08));
    const dash = []; for (let k = 0; k < 80; k++) { const p = curve.getPointAt(k / 80); dash.push([p.x, 0.12, p.z, 0.5, 0.04, 0.5]); } g.add(inst(BOX, glow(th.deco === "water" ? 0x6affff : 0xffe14a, 0.8), dash));
    const hub = V(Math.cos(a) * 30, 0.2, Math.sin(a) * 30); hubs.push(hub);
    g.add(at(cyl(4, 4, 0.3, std(0xd8d0c0), 20), hub.x, 0.15, hub.z)); g.add(at(box(3, 2.4, 3, std(0xe8e0d0)), hub.x, 1.2, hub.z)); signGlow(g, hub.x, 2.8, hub.z, 0xffd04a, 2.6, -a + Math.PI / 2);
    const fp = V(Math.cos(a) * 82, 0.2, Math.sin(a) * 82); far.push(fp);
    // decorate each track to its theme
    const D = []; const add = (type, n, s) => { for (let k = 0; k < n; k++) { const p = curve.getPointAt(0.25 + r() * 0.5); const off = V((r() - .5) * 14, 0, (r() - .5) * 14); D.push([type, p.x + off.x, p.z + off.z, s]); } };
    if (th.deco === "cave") { const rk = []; for (let k = 0; k < 40; k++) { const p = curve.getPointAt(0.2 + k / 40 * 0.6); for (const s of [-1, 1]) rk.push([p.x + s * 4 + (r() - .5), 2, p.z + s * 3 * (r() - .2), 2.5, 4, 2.5, r(), r(), r()]); } g.add(inst(BALL, std(0x3a3a3e), rk)); }
    if (th.deco === "canyon") { const rk = []; for (let k = 0; k < 30; k++) { const p = curve.getPointAt(0.2 + k / 30 * 0.6); for (const s of [-1, 1]) rk.push([p.x + s * 5, 3, p.z + s * 4, 3, 6, 3, 0, r(), 0]); } g.add(inst(BOX, std(0x9a6a4a), rk)); prop(g, "wall", { l: 12, h: 5, c: 0x8a6a4a }, fp.x, 0, fp.z, 0.6, -a, r, anim); }
    if (th.deco === "village") add("stall", 6, 0.5), add("house", 6, 0.5);
    if (th.deco === "jungle") { add("jungletree", 14, 0.6); prop(g, "pyramid", { r: 8, h: 9, c: 0x7a7a5a }, fp.x, 0, fp.z, 0.6, 0, r, anim); }
    if (th.deco === "water") { prop(g, "slide", { c: 0xff5a3a }, fp.x, 0, fp.z, 0.6, 0, r, anim); prop(g, "pool", { w: 12, d: 6 }, fp.x - 6, 0, fp.z, 0.6, 0, r, anim); add("palm", 8, 0.5); }
    if (th.deco === "factory") { prop(g, "furnace", {}, fp.x, 0, fp.z, 0.8, 0, r, anim); for (let k = 0; k < 4; k++) { const p = curve.getPointAt(0.3 + k * 0.1); g.add(at(cyl(0.8, 1, 10, std(0x5a4a44), 10), p.x + 5, 5, p.z + 5)); prop(g, "smoke", { h: 8 }, p.x + 5, 10, p.z + 5, 0.6, 0, r, anim); } }
    if (th.deco === "city") add("apartments", 5, 0.4);
    for (const [type, x, z, s] of D) prop(g, type, {}, x, 0, z, s, r() * 3, r, anim);
    trainOn(g, anim, curve, { cars: 1, len: 1.6, col: pick(r, [0xff3a3a, 0x3a8aff, 0xffd04a]), speed: 0.03 + i * 0.003, off: i * 0.2, y: 0.6, w: 1, h: 0.6, win: 0xffffff });
    trainOn(g, anim, curve, { cars: 1, len: 1.6, col: pick(r, [0x4aff6a, 0xff8a2a, 0xd04aff]), speed: 0.028 + i * 0.002, off: i * 0.2 + 0.4, y: 0.6, w: 1, h: 0.6, win: 0xffffff });
  });
  const named = [[/Team garage/, () => V(18, 0.2, 0)], [/Manatees/, () => far[0]], [/Prison Pocket/, () => far[1]], [/Hungry Eyes/, () => far[2]], [/Lollipop/, () => hubs[3]], [/Chicken/, () => hubs[5]], [/Upano/, () => far[3]], [/Water Park/, () => far[4]], [/Gasworks/, () => far[5]], [/L'Engle/, () => V(0, 0.2, 7)]];
  // trackside: cones, tyre stacks and crowd stands at the pit hubs
  const cones = [], tyres = [], stands = [];
  for (let k = 0; k < 1400; k++) { const a = r() * TAU, d = 30 + r() * 62; if (r() < 0.5) cones.push([Math.cos(a) * d, 0.25, Math.sin(a) * d, 0.18, 0.5, 0.18]); else tyres.push([Math.cos(a) * d, 0.2, Math.sin(a) * d, 0.35, 0.3 * (1 + Math.floor(r() * 3)), 0.35]); }
  hubs.forEach(h => { for (let k = 0; k < 3; k++) stands.push([h.x * 0.86 + (k - 1) * 3, 0.5 + k * 0.4, h.z * 0.86, 2.8, 0.4, 1, 0, Math.atan2(h.x, h.z), 0]); });
  chunked(g, CONE6, std(0xff7a1a), cones); chunked(g, CYL8, std(0x1a1a1a), tyres); chunked(g, BOX, std(0x8a8a9a), stands);
  const crowdDots = []; hubs.forEach(h => { for (let k = 0; k < 30; k++) crowdDots.push([h.x * 0.86 + (r() - .5) * 8, 1.2 + r() * 0.8, h.z * 0.86 + (r() - .5) * 1.5, 0.2, 0.45, 0.2, 0, 0, 0, pick(r, [0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x4f9a4f])]); });
  chunked(g, CYL8, std(0xffffff), crowdDots);
  return { group: g, spots: placeRooms(f, named, far), fog: 0x2a1a14, sky: 0x140a08, radius: 96, anim };
};

// ======================= Floor 11: A Parade of Horribles =======================
// A 3 km parade route: from the staging garages, along a yellow-brick road across a foggy plain lined
// with masked spectators, past the judging stands, into a huge arena with a white tree at its centre.
GEN.parade = (f, r) => {
  const g = new THREE.Group(), anim = [];
  g.add(at(box(110, 0.4, 200, std(0x4a5a3a)), 0, -0.2, 0));
  const tufts = []; for (let i = 0; i < 500; i++) tufts.push([(r() - .5) * 105, 0.2, (r() - .5) * 195, 0.6, 0.4, 0.6, 0, r() * 3, 0, pick(r, [0x4a6a3a, 0x5a7a40, 0x3a5a30])]); g.add(inst(CONE6, std(0xffffff), tufts));
  const road = new THREE.CatmullRomCurve3([V(0, 0, -82), V(-10, 0, -55), V(8, 0, -25), V(-6, 0, 5), V(6, 0, 35), V(0, 0, 62)]);
  g.add(ribbon(road, 6, 200, std(0xe8c83a), 0.1));
  const bricks = []; for (let k = 0; k < 300; k++) { const t = k / 300, p = road.getPointAt(t), tan = road.getTangentAt(t); for (const s of [-1, 1]) bricks.push([p.x - tan.z * 2.2 * s, 0.14, p.z + tan.x * 2.2 * s, 0.9, 0.06, 0.45, 0, Math.atan2(tan.x, tan.z), 0]); } g.add(inst(BOX, std(0xc8a020), bricks));
  // masked spectators lining the road
  const bodies = [], masks = [];
  for (let k = 0; k < 220; k++) { const t = 0.08 + k / 220 * 0.82, p = road.getPointAt(t), tan = road.getTangentAt(t), s = k % 2 ? 1 : -1, d = 4.5 + r() * 3; const x = p.x - tan.z * d * s, z = p.z + tan.x * d * s; bodies.push([x, 0.9, z, 0.45, 1.8, 0.45, 0, 0, 0, pick(r, [0x3a3a4a, 0x5a3a3a, 0x3a4a3a, 0x4a3a5a])]); masks.push([x + tan.z * 0.25 * s, 1.75, z - tan.x * 0.25 * s, 0.4, 0.45, 0.12, 0, Math.atan2(-tan.z * s, tan.x * s), 0]); }
  g.add(inst(CYL8, std(0xffffff), bodies)); g.add(inst(BOX, glow(0xf4f0e8, 0.3), masks));
  // the staging garages at the start
  const stage = V(0, 0.2, -88); g.add(at(box(34, 8, 12, std(0x5a5a62)), stage.x, 4, stage.z - 4)); const dr = []; for (let k = 0; k < 6; k++) dr.push([-14 + k * 5.6, 2.4, stage.z + 2.05, 4, 4.4, 0.1, 0, 0, 0, pick(r, [0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x8a4ac8])]); g.add(inst(BOX, std(0xffffff), dr));
  // floats rolling down the road
  for (let k = 0; k < 8; k++) { const fl = new THREE.Group(); fl.add(at(box(3, 1, 5, std(pick(r, [0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x8a4ac8, 0x2f9a96]))), 0, 0.8, 0)); fl.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), glow(pick(r, [0xff5ad8, 0x6affd0, 0xffd04a]), 0.8)), 0, 2.6, 0)); g.add(fl); const off = k / 8; anim.push(t => { const u = (t * 0.006 + off) % 0.95, p = road.getPointAt(u); fl.position.set(p.x, 0, p.z); fl.lookAt(road.getPointAt(Math.min(1, u + 0.01))); }); }
  // the judging stands
  const judge = road.getPointAt(0.62).add(V(10, 0, 0)); prop(g, "bleachers", { l: 16, rows: 4 }, judge.x + 3, 0, judge.z, 0.8, -Math.PI / 2, r, anim); prop(g, "flag", { c: 0xe8b53a }, judge.x, 0, judge.z - 7, 0.8, 0, r, anim); prop(g, "flag", { c: 0xe8b53a }, judge.x, 0, judge.z + 7, 0.8, 0, r, anim);
  // the arena with the white tree
  const arena = V(0, 0.2, 80);
  for (let k = 0; k < 5; k++) { const ringM = new THREE.Mesh(new THREE.CylinderGeometry(18 + k * 2, 18 + k * 2, 2 + k * 1.6, 48, 1, true, 0.35, Math.PI * 2 - 0.7), std(0xb8a888, { side: THREE.DoubleSide })); ringM.position.set(arena.x, (2 + k * 1.6) / 2, arena.z); ringM.rotation.y = Math.PI; g.add(ringM); }
  g.add(at(cyl(18, 18, 0.25, std(0x6a8a4a), 48), arena.x, 0.12, arena.z));
  prop(g, "whitetree", { s: 2.2 }, arena.x, 0, arena.z, 1, 0, r, anim);
  // a club in a cave mouth off to the side of the staging area
  const club = V(-34, 0.2, -70); for (let k = 0; k < 8; k++) g.add(at(new THREE.Mesh(new THREE.DodecahedronGeometry(3 + r() * 2, 0), std(0x5a2a2a)), club.x + (k - 3.5) * 2.6, 2, club.z - 4 - Math.abs(k - 3.5)));
  signGlow(g, club.x, 2.5, club.z - 1, 0x6affd0, 3.5);
  const named = [[/Staging/, () => stage], [/Yellow-Brick/, () => road.getPointAt(0.35).add(V(0, 0.2, 0))], [/Judging/, () => judge.clone().setY(0.2)], [/The Arena/, () => arena.clone().add(V(0, 0, 6))], [/Scolopendra/, () => club]];
  // fence posts and flags along the road, and fog-dimmed lamps
  const fence = [], flags = [], lamps11 = [];
  for (let k = 0; k < 400; k++) { const t = 0.06 + k / 400 * 0.86, p = road.getPointAt(t), tan = road.getTangentAt(t); for (const s of [-1, 1]) { fence.push([p.x - tan.z * 3.6 * s, 0.4, p.z + tan.x * 3.6 * s, 0.1, 0.8, 0.1]); if (k % 25 === 0) { lamps11.push(V(p.x - tan.z * 9 * s, 0, p.z + tan.x * 9 * s)); flags.push([p.x - tan.z * 3.7 * s, 1.6, p.z + tan.x * 3.7 * s, 0.05, 0.6, 0.9, 0, Math.atan2(tan.x, tan.z), 0, pick(r, [0xc83a3a, 0xe8b53a, 0x8a4ac8])]); } } }
  chunked(g, BOX, std(0x6a5a4a), fence); chunked(g, BOX, std(0xffffff), flags); lampPosts(g, lamps11, 3.2, 0xffe0a0);
  return { group: g, spots: placeRooms(f, named, [stage]), fog: 0x8a9090, sky: 0x5a6060, radius: 100, anim };
};

export const FLOOR_GEN = { 1: g => GEN.maze(g.f, g.r, false), 2: g => GEN.maze(g.f, g.r, true), 3: g => GEN.city(g.f, g.r), 4: g => GEN.tangle(g.f, g.r), 5: g => GEN.bubbles(g.f, g.r), 6: g => GEN.jungle(g.f, g.r), 7: g => GEN.race7(g.f, g.r), 8: g => GEN.ghosts(g.f, g.r), 9: g => GEN.wheel(g.f, g.r), 10: g => GEN.race10(g.f, g.r), 11: g => GEN.parade(g.f, g.r) };
