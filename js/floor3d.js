// Full-screen, original, stylized 3D maps of each dungeon floor, built in code from the wiki's
// descriptions of each floor's layout. Rooms are clickable: tap one to fly to it, then "Enter"
// to walk into a small diorama of that room. Nothing here copies maps or art from the books or wiki.
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const WORDS = {
  orange: 0xff8a3a, grey: 0x7a7f8a, gray: 0x7a7f8a, green: 0x4f9a4f, red: 0xc83a3a, white: 0xe6e6e0, rust: 0xb0552a, blue: 0x3a6ac8,
  gold: 0xe8b53a, golden: 0xe8b53a, black: 0x1a1a22, purple: 0x8a4ac8, violet: 0x8a4ac8, brown: 0x7a5230, teal: 0x2f9a96, pink: 0xe07ab0,
  yellow: 0xe8d040, silver: 0xb8c0cc, crimson: 0xb8203a, sand: 0xd8c08a, cyan: 0x40d0e0, navy: 0x1a2a5a, ivory: 0xf0e8d0, copper: 0xc07a40,
  ember: 0xff6a2a, lava: 0xff5a1a, neon: 0x60ffb0, steel: 0x8a96a8, bone: 0xe8dcc0, sky: 0x8ac8f0, jungle: 0x2f7a3a, mud: 0x6a5032, blood: 0x8a1a1a,
};
function colorFrom(words, i, fallback) {
  const w = (words[i] || "").toLowerCase();
  for (const k of Object.keys(WORDS)) if (w.includes(k)) return WORDS[k];
  return fallback;
}

const KIND_COLOR = { "safe room": 0x50ff9a, "boss room": 0xff4a4a, settlement: 0xffc04a, "guild hall": 0x5ab0ff, shop: 0xffe14a, club: 0xff5ad8, landmark: 0xb48aff, stairwell: 0x4affff, arena: 0xff8a3a, other: 0xd0d0d0 };
export const kindColor = k => KIND_COLOR[k] ?? KIND_COLOR.other;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, flatShading: true, ...o });
const glow = (color, intensity = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
function box(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
function cyl(rt, rb, h, m, seg = 12) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); }
function at(o, x, y, z) { o.position.set(x, y, z); return o; }

function instanced(geo, m, transforms) {
  const im = new THREE.InstancedMesh(geo, m, transforms.length);
  const o = new THREE.Object3D();
  transforms.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(t[6] || 0, t[7] || 0, t[8] || 0); o.scale.set(t[3], t[4], t[5]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  return im;
}

function stars(n, r, color = 0xffffff) {
  const g = new THREE.BufferGeometry(), pos = [];
  const rnd = rng(7);
  for (let i = 0; i < n; i++) { const u = rnd() * Math.PI * 2, v = Math.acos(rnd() * 2 - 1); pos.push(Math.sin(v) * Math.cos(u) * r, Math.abs(Math.cos(v)) * r * 0.9 + 10, Math.sin(v) * Math.sin(u) * r); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.6, sizeAttenuation: true }));
}

function house(r, wall, roof) {
  const g = new THREE.Group();
  const w = 1.2 + r() * 1.2, d = 1.2 + r() * 1.2, h = 1 + r() * 1.4;
  g.add(at(box(w, h, d, std(wall)), 0, h / 2, 0));
  const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 1 + r(), 4), std(roof));
  rf.rotation.y = Math.PI / 4; rf.position.y = h + 0.5; g.add(rf);
  return g;
}

// ---------------- floor generators ----------------
// Each returns { group, spots: [THREE.Vector3], sky, fog, ground }
const GEN = {};

GEN.maze = (f, r, n2) => {
  const g = new THREE.Group(), spots = [];
  const c1 = colorFrom(f.colors, 1, n2 ? 0xd8d4cc : 0x6a6a70), c2 = colorFrom(f.colors, 2, 0x4f9a4f), c0 = colorFrom(f.colors, 0, 0xff8a3a);
  const N = 6, B = 14, C = 4, size = N * B + (N + 1) * C;
  const ground = box(size, 0.4, size, std(0x2a2a30)); ground.position.y = -0.2; g.add(ground);
  const quadCols = [c2, 0x6a5a8a, 0x8a6a4a, 0x4a7a8a].map(c => new THREE.Color(c).lerp(new THREE.Color(0x222228), 0.55));
  const walls = [], torches = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -size / 2 + C + i * (B + C), z0 = -size / 2 + C + j * (B + C), cx = x0 + B / 2, cz = z0 + B / 2;
    const q = (i < N / 2 ? 0 : 1) + (j < N / 2 ? 0 : 2);
    const pad = box(B, 0.1, B, std(quadCols[q].getHex())); pad.position.set(cx, 0.05, cz); g.add(pad);
    const h = n2 ? 2.4 : 3;
    walls.push([cx, h / 2, z0, B, h, 0.6], [cx, h / 2, z0 + B, B, h, 0.6], [x0, h / 2, cz, 0.6, h, B], [x0 + B, h / 2, cz, 0.6, h, B]);
    for (let k = 0; k < 4; k++) { const vert = r() < 0.5, len = 3 + r() * 6; walls.push([x0 + 2 + r() * (B - 4), h / 2, z0 + 2 + r() * (B - 4), vert ? 0.5 : len, h * 0.9, vert ? len : 0.5]); }
    torches.push([x0 - C / 2, 2, cz, 0.3, 0.6, 0.3], [cx, 2, z0 - C / 2, 0.3, 0.6, 0.3]);
    spots.push(new THREE.Vector3(cx, 0, cz));
  }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(c1), walls));
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), glow(c0, 2), torches));
  // pick spread-out spots
  const order = spots.map((s, i) => [s, (i * 7) % spots.length]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  return { group: g, spots: order, fog: n2 ? 0x2a2a30 : 0x1a1510, sky: n2 ? 0x1a1a22 : 0x120e0a, radius: size / 2 };
};

GEN.city = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const R = 70;
  const slat = std(0x5a3a22); const ground = cyl(R, R, 0.6, slat, 48); ground.position.y = -0.3; g.add(ground);
  const cracks = [];
  for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = r() * R * 0.95; cracks.push([Math.cos(a) * d, 0.05, Math.sin(a) * d, 4 + r() * 8, 0.1, 0.3, 0, r() * 3, 0]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), glow(0xff5a1a, 1.6), cracks));
  const ruins = [];
  for (let i = 0; i < 380; i++) { const a = r() * Math.PI * 2, d = 8 + r() * (R - 10); const h = 1 + r() * r() * 9; ruins.push([Math.cos(a) * d, h / 2, Math.sin(a) * d, 1 + r() * 3, h, 1 + r() * 3, 0, r() * 3, (r() - .5) * 0.2]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0x5f5a5a), ruins));
  const nV = Math.max(f.rooms.length, 10);
  for (let v = 0; v < nV; v++) {
    const a = v / nV * Math.PI * 2 + r() * 0.3, d = 18 + (v % 3) * 15 + r() * 6, cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    const plat = cyl(6, 6.3, 0.5, std(0x8a6a4a), 16); plat.position.set(cx, 0.25, cz); g.add(plat);
    for (let k = 0; k < 6; k++) { const hh = house(r, 0xc8b08a, pick3(r, [0x8a2a2a, 0x2a4a8a, 0x4a6a2a])); const aa = k / 6 * Math.PI * 2; hh.position.set(cx + Math.cos(aa) * 3.6, 0.5, cz + Math.sin(aa) * 3.6); hh.rotation.y = -aa; g.add(hh); }
    spots.push(new THREE.Vector3(cx, 0.5, cz));
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); sun.position.set(-60, 55, -90); g.add(sun);
  return { group: g, spots, fog: 0x3a1410, sky: 0x1a0810, radius: R };
};
function pick3(r, a) { return a[Math.floor(r() * a.length)]; }

GEN.tangle = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const cols = [0xd83a3a, 0x3a7ad8, 0x3ad87a, 0xe8d03a, 0xa03ad8, 0xff8a2a, 0x3ad8d8, 0xe8e8e8];
  const curves = [];
  for (let i = 0; i < 9; i++) {
    const pts = []; let p = new THREE.Vector3((r() - .5) * 60, (r() - .5) * 30 + 10, (r() - .5) * 60);
    for (let k = 0; k < 9; k++) { pts.push(p.clone()); p.add(new THREE.Vector3((r() - .5) * 40, (r() - .5) * 18, (r() - .5) * 40)).clampLength(0, 55); }
    const c = new THREE.CatmullRomCurve3(pts); curves.push(c);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 160, 0.7, 6, false), glow(cols[i % cols.length], 0.55)));
    for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, pp = c.getPointAt(t); const st = box(2.6, 0.3, 2.6, std(0x3a3a44)); st.position.copy(pp).add(new THREE.Vector3(0, -0.9, 0)); g.add(st); }
  }
  for (let i = 0; i < f.rooms.length; i++) { const c = curves[i % curves.length]; spots.push(c.getPointAt(((i * 0.37) % 0.8) + 0.1).add(new THREE.Vector3(0, -0.75, 0))); }
  const abyss = new THREE.Mesh(new THREE.TorusGeometry(10, 1.6, 10, 40), glow(0xff3a10, 2)); abyss.rotation.x = Math.PI / 2; abyss.position.y = -25; g.add(abyss);
  const pit = new THREE.Mesh(new THREE.CircleGeometry(9, 32), glow(0xff6a20, 1.2)); pit.rotation.x = -Math.PI / 2; pit.position.y = -25.5; g.add(pit);
  return { group: g, spots, fog: 0x0a0a12, sky: 0x05050a, radius: 60 };
};

GEN.bubbles = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const ground = box(200, 0.4, 200, std(0x2a2620)); ground.position.y = -0.2; g.add(ground);
  const quadC = [0x5a8a3a, 0x2a6ab0, 0xb8d8f0, 0x6a4a2a];
  function bubble(x, z, R, main) {
    for (let q = 0; q < 4; q++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.4, 24, 1, false, q * Math.PI / 2, Math.PI / 2), std(quadC[q]));
      seg.position.set(x, 0.2, z); g.add(seg);
      const a = q * Math.PI / 2 + Math.PI / 4, cx = x + Math.sin(a) * R * 0.55, cz = z + Math.cos(a) * R * 0.55;
      const keep = new THREE.Group();
      const ks = Math.min(R, 12);
      keep.add(at(box(ks * .18, ks * .22, ks * .18, std(0x9a9a9a)), 0, ks * .11, 0));
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) keep.add(at(cyl(ks * .04, ks * .04, ks * .3, std(0x8a8a8a)), dx * ks * .09, ks * .15, dz * ks * .09));
      if (main) keep.position.set(x + Math.sin(a) * R * 0.8, 0.4, z + Math.cos(a) * R * 0.8);
      if (!main) keep.position.set(cx, 0.4, cz); g.add(keep);
      if (main) spots.push(new THREE.Vector3(cx, 0.4, cz));
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide }));
    dome.position.set(x, 0.2, z); g.add(dome);
  }
  bubble(0, 0, 26, true);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, d = 50 + (i % 3) * 18; const x = Math.cos(a) * d, z = Math.sin(a) * d; bubble(x, z, 7 + r() * 5, false); if (spots.length < f.rooms.length + 4 && i % 2 === 0) spots.push(new THREE.Vector3(x, 0.4, z)); }
  // extra spots inside the main bubble
  for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2; spots.splice(4 + i, 0, new THREE.Vector3(Math.cos(a) * 12, 0.4, Math.sin(a) * 12)); }
  return { group: g, spots, fog: 0x1a2230, sky: 0x0a1018, radius: 90 };
};

function terrainHeight(x, z) { return Math.sin(x * 0.07) * 2.2 + Math.cos(z * 0.05) * 2.5 + Math.sin((x + z) * 0.11) * 1.2; }

GEN.jungle = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const geo = new THREE.PlaneGeometry(160, 160, 80, 80); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, terrainHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, std(colorFrom(f.colors, 0, 0x2f6a2f))));
  const river = new THREE.CatmullRomCurve3([[-80, 0, -20], [-40, 0, 5], [0, 0, -10], [40, 0, 15], [80, 0, 0]].map(a => new THREE.Vector3(...a)));
  const rv = new THREE.Mesh(new THREE.TubeGeometry(river, 120, 3.2, 6), std(0x2a6ab0, { transparent: true, opacity: 0.85 })); rv.scale.y = 0.15; rv.position.y = 0.5; g.add(rv);
  const trees = [], trunks = [];
  for (let i = 0; i < 700; i++) { const x = (r() - .5) * 150, z = (r() - .5) * 150; if (Math.abs(z - (Math.sin(x / 25) * 12)) < 6) continue; const s = 1 + r() * 2, y = terrainHeight(x, z); trees.push([x, y + 2 * s, z, s, s * 1.6, s]); trunks.push([x, y + 0.6 * s, z, .3 * s, 1.2 * s, .3 * s]); }
  g.add(instanced(new THREE.ConeGeometry(1.2, 2.6, 6), std(0x2a5a2a), trees));
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0x5a3a22), trunks));
  const ruins = []; for (let i = 0; i < 90; i++) { const x = (r() - .5) * 140, z = (r() - .5) * 140, h = 1 + r() * 5; ruins.push([x, terrainHeight(x, z) + h / 2, z, 1 + r() * 3, h, 1 + r() * 3, 0, r() * 3, 0]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0x8a8a7a), ruins));
  for (let i = 0; i < f.rooms.length; i++) { const a = i / f.rooms.length * Math.PI * 2 + 0.4, d = 20 + (i % 3) * 16; const x = Math.cos(a) * d, z = Math.sin(a) * d; spots.push(new THREE.Vector3(x, terrainHeight(x, z), z)); }
  return { group: g, spots, fog: 0x1a2a1a, sky: 0x0a140a, radius: 80 };
};

GEN.race7 = (f, r) => {
  const g = new THREE.Group(), spots = [];
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, R = 32;
    const seg = box(7.4, 0.8, 6, std(i % 2 ? 0x6a3ab0 : 0x3a2a6a));
    seg.position.set(Math.cos(a) * R, (r() - .5) * 8, Math.sin(a) * R); seg.rotation.set((r() - .5) * 0.8, -a, (r() - .5) * 0.8); g.add(seg);
    const mz = box(3, 1.6, 0.3, std(0xa08ad8)); mz.position.copy(seg.position).add(new THREE.Vector3(0, 1.2, 0)); mz.rotation.copy(seg.rotation); g.add(mz);
    if (i % Math.floor(28 / Math.max(1, f.rooms.length)) === 0) spots.push(seg.position.clone().add(new THREE.Vector3(0, 0.5, 0)));
  }
  const shards = []; for (let i = 0; i < 120; i++) shards.push([(r() - .5) * 90, (r() - .5) * 40, (r() - .5) * 90, r() * 2, r() * 2, r() * 2, r() * 3, r() * 3, r() * 3]);
  g.add(instanced(new THREE.TetrahedronGeometry(1), glow(0xb48aff, 0.6), shards));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x6affff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })); g.add(shaft);
  for (let i = 0; i < 12; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.12, 6, 24), glow(0x6affff, 1.2)); ring.rotation.x = Math.PI / 2; ring.position.y = -25 + i * 4.5; g.add(ring); }
  return { group: g, spots, fog: 0x140a20, sky: 0x0a0514, radius: 50 };
};

GEN.ghosts = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const ground = box(160, 0.3, 160, std(0x10182a)); g.add(ground);
  const bld = [];
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { if (r() < 0.25) continue; const h = 2 + r() * r() * 22; bld.push([i * 10 + (r() - .5) * 3, h / 2, j * 10 + (r() - .5) * 3, 4 + r() * 4, h, 4 + r() * 4]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8ad8ff, emissive: 0x2a6a9a, emissiveIntensity: 0.6, transparent: true, opacity: 0.35 }), bld));
  const cards = new THREE.Group(); cards.name = "spin";
  for (let i = 0; i < 14; i++) { const c = box(3, 4.4, 0.1, glow(pick3(r, [0xffd04a, 0xff6ad8, 0x6affd0, 0xffffff]), 0.5)); const a = i / 14 * Math.PI * 2; c.position.set(Math.cos(a) * 45, 18 + r() * 10, Math.sin(a) * 45); c.rotation.y = -a; cards.add(c); }
  g.add(cards);
  for (let i = 0; i < f.rooms.length; i++) { const a = i / f.rooms.length * Math.PI * 2, d = 18 + (i % 2) * 22; spots.push(new THREE.Vector3(Math.cos(a) * d, 0.2, Math.sin(a) * d)); }
  return { group: g, spots, fog: 0x0c1424, sky: 0x060a14, radius: 80 };
};

GEN.wheel = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const facCols = [0xc83a3a, 0x3a6ac8, 0x4f9a4f, 0xe8b53a, 0x8a4ac8, 0xff8a3a, 0x2f9a96, 0xe07ab0, 0x9a9a9a];
  for (let i = 0; i < 9; i++) {
    const w = new THREE.Mesh(new THREE.RingGeometry(24, 90, 16, 1, i * Math.PI * 2 / 9, Math.PI * 2 / 9), std(new THREE.Color(facCols[i]).lerp(new THREE.Color(0x3a3020), 0.6).getHex(), { side: THREE.DoubleSide }));
    w.rotation.x = -Math.PI / 2; g.add(w);
    const a = (i + 0.5) * Math.PI * 2 / 9;
    const banner = cyl(0.15, 0.15, 8, std(0x3a2a1a)); banner.position.set(Math.sin(a) * 60, 4, Math.cos(a) * 60); g.add(banner);
    const flag = box(3, 2, 0.1, glow(facCols[i], 0.7)); flag.position.set(Math.sin(a) * 60 + 1.5, 7, Math.cos(a) * 60); g.add(flag);
    const fort = box(6, 4, 6, std(0x7a7a7a)); fort.position.set(Math.sin(a) * 70, 2, Math.cos(a) * 70); g.add(fort);
  }
  for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9; const tr = box(0.8, 0.5, 62, std(0x2a1a10)); tr.position.set(Math.sin(a) * 57, 0.1, Math.cos(a) * 57); tr.rotation.y = a; g.add(tr); }
  // Larracos: an inverted funnel of terraces stepping down to the castle
  const hole = new THREE.Mesh(new THREE.RingGeometry(23.5, 90, 48, 1), std(0x3a3020, { side: THREE.DoubleSide })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.02;
  for (let ring = 0; ring < 10; ring++) {
    const ro = 24 - ring * 2.2, ri = ro - 2.2, y = -ring * 1.7;
    const terr = new THREE.Mesh(new THREE.RingGeometry(Math.max(ri, 0.1), ro, 40, 1), std(ring % 2 ? 0x9a8a72 : 0x7a6a56, { side: THREE.DoubleSide })); terr.rotation.x = -Math.PI / 2; terr.position.y = y; g.add(terr);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(ri, ri, 1.7, 40, 1, true), std(0x5a4a3a, { side: THREE.DoubleSide })); wall.position.y = y - 0.85; g.add(wall);
    const homes = []; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2 + ring; homes.push([Math.cos(a) * (ri + 1.1), y + 0.5, Math.sin(a) * (ri + 1.1), 0.9, 1, 0.9, 0, -a, 0]); }
    g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0xc8b08a), homes));
  }
  const falls = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 17), new THREE.MeshBasicMaterial({ color: 0x8ad0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); falls.position.set(0, -8.5, -13); falls.rotation.x = -0.45; g.add(falls);
  const castle = new THREE.Group(); castle.add(at(box(5, 5, 5, std(0xaaa090)), 0, 2.5, 0)); for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) castle.add(at(cyl(1, 1, 8, std(0x9a9080)), x, 4, z));
  castle.position.y = -17; g.add(castle);
  const trees = []; for (let i = 0; i < 400; i++) { const a = r() * Math.PI * 2, d = 78 + r() * 12; trees.push([Math.sin(a) * d, 2, Math.cos(a) * d, 1.4, 2.4, 1.4]); }
  g.add(instanced(new THREE.ConeGeometry(1, 2, 6), std(0x2a5a2a), trees));
  spots.push(new THREE.Vector3(0, -17, 0));
  for (let i = 1; i < f.rooms.length; i++) { const a = (i + 0.5) * Math.PI * 2 / 9, d = i < 3 ? 28 + i * 4 : 45 + (i % 3) * 9; spots.push(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d)); }
  return { group: g, spots, fog: 0x2a2018, sky: 0x140f0a, radius: 95 };
};

GEN.race10 = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const ground = box(200, 0.4, 200, std(0x4a3a2a)); ground.position.y = -0.2; g.add(ground);
  const pts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const d = 50 + Math.sin(i * 2.3) * 22; pts.push(new THREE.Vector3(Math.cos(a) * d, Math.max(0, Math.sin(i * 1.7) * 8), Math.sin(a) * d)); }
  const track = new THREE.CatmullRomCurve3(pts, true);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(track, 300, 3.2, 8, true), std(0x2a2a2e)); tube.scale.y = 0.25; g.add(tube);
  const stripes = []; for (let i = 0; i < 120; i++) { const p = track.getPointAt(i / 120); stripes.push([p.x, p.y * 0.25 + 0.85, p.z, 0.6, 0.1, 0.6]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), glow(0xffe14a, 0.8), stripes));
  for (let i = 0; i < 7; i++) { const t = i / 7, p = track.getPointAt(t), tan = track.getTangentAt(t); const arch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 6, 16, Math.PI), glow(i === 0 ? 0xffffff : 0xff5ad8, 1)); arch.position.set(p.x, p.y * .25 + 0.6, p.z); arch.lookAt(arch.position.clone().add(tan)); g.add(arch); }
  const apt = box(14, 34, 14, std(0x8a7a8a)); apt.position.set(0, 17, 0); g.add(apt);
  const win = []; for (let y = 2; y < 33; y += 3) for (let k = -1; k <= 1; k++) win.push([k * 4, y, 7.05, 1.6, 1.6, 0.1], [7.05, y, k * 4, 0.1, 1.6, 1.6]);
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), glow(0xffd88a, 0.9), win));
  for (let i = 0; i < f.rooms.length; i++) { const p = track.getPointAt((i + 0.3) / f.rooms.length); spots.push(new THREE.Vector3(p.x * 1.18, 0, p.z * 1.18)); }
  return { group: g, spots, fog: 0x2a1a14, sky: 0x140a08, radius: 90 };
};

GEN.parade = (f, r) => {
  const g = new THREE.Group(), spots = [];
  const road = box(16, 0.3, 140, std(0x3a3a40)); road.position.z = -10; g.add(road);
  const side = box(80, 0.2, 150, std(0x5a4a3a)); side.position.set(0, -0.2, -10); g.add(side);
  const bld = []; for (let z = -75; z < 60; z += 6) for (const s of [-1, 1]) { const h = 4 + r() * 12; bld.push([s * (14 + r() * 4), h / 2, z, 5, h, 5]); }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0x7a6a8a), bld));
  const floats = new THREE.Group(); floats.name = "floats";
  for (let i = 0; i < 9; i++) { const fl = new THREE.Group(); fl.add(at(box(5, 1.2, 8, std(pick3(r, [0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x8a4ac8, 0x2f9a96]))), 0, 1, 0)); fl.add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 0), glow(pick3(r, [0xff5ad8, 0x6affd0, 0xffd04a]), 0.8)), 0, 3.4, 0)); fl.position.set(0, 0, -70 + i * 14); floats.add(fl); }
  g.add(floats);
  const arena = new THREE.Group(); for (let k = 0; k < 5; k++) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(20 + k * 2, 20 + k * 2, 2 + k * 1.6, 40, 1, true), std(0xb8a888, { side: THREE.DoubleSide })); ring.position.y = (2 + k * 1.6) / 2; arena.add(ring); }
  arena.add(at(cyl(18, 18, 0.3, std(0xd8c08a), 40), 0, 0.15, 0)); arena.position.set(0, 0, 80); g.add(arena);
  for (let i = 0; i < f.rooms.length; i++) spots.push(i === f.rooms.length - 1 ? new THREE.Vector3(0, 0.3, 80) : new THREE.Vector3((i % 2 ? 1 : -1) * 6.5, 0.3, -60 + i * (120 / f.rooms.length)));
  return { group: g, spots, fog: 0x24141c, sky: 0x12080e, radius: 95 };
};

const FLOOR_GEN = { 1: g => GEN.maze(g.f, g.r, false), 2: g => GEN.maze(g.f, g.r, true), 3: g => GEN.city(g.f, g.r), 4: g => GEN.tangle(g.f, g.r), 5: g => GEN.bubbles(g.f, g.r), 6: g => GEN.jungle(g.f, g.r), 7: g => GEN.race7(g.f, g.r), 8: g => GEN.ghosts(g.f, g.r), 9: g => GEN.wheel(g.f, g.r), 10: g => GEN.race10(g.f, g.r), 11: g => GEN.parade(g.f, g.r) };

// ---------------- room markers on the map ----------------
function roomMarker(room, i) {
  const col = kindColor(room.kind);
  const g = new THREE.Group(); g.userData.room = i;
  const base = cyl(2.6, 3, 0.5, std(0x2a2a34), 16); base.position.y = 0.25; g.add(base);
  const k = room.kind;
  if (k === "boss room" || k === "arena") { g.add(at(new THREE.Mesh(new THREE.TorusGeometry(2, 0.3, 6, 20), glow(col, 1)), 0, 0.6, 0)).children.at(-1).rotation.x = Math.PI / 2; for (let a = 0; a < 6; a++) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.6, 5), std(0xe8dcc0)), Math.cos(a) * 2, 1.2, Math.sin(a) * 2)); }
  else if (k === "safe room") { g.add(at(box(2.6, 1.8, 2.2, std(0x8a6a4a)), 0, 1.4, 0)); const rf = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.4, 4), std(0x3a7a4a)); rf.rotation.y = Math.PI / 4; rf.position.y = 3; g.add(rf); }
  else if (k === "settlement") { const r = rng(i + 3); for (let a = 0; a < 3; a++) { const h = house(r, 0xc8b08a, 0x8a2a2a); h.scale.setScalar(0.7); h.position.set(Math.cos(a * 2.1) * 1.4, 0.5, Math.sin(a * 2.1) * 1.4); g.add(h); } }
  else if (k === "guild hall") { g.add(at(cyl(1.2, 1.4, 4.5, std(0x6a6a7a), 8), 0, 2.7, 0)); g.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 8), std(0x2a4a8a)), 0, 5.7, 0)); g.add(at(box(0.1, 1.2, 0.8, glow(col, 0.8)), 1.3, 3.6, 0)); }
  else if (k === "shop") { g.add(at(box(2.8, 1.4, 1.6, std(0x8a6a3a)), 0, 1.2, 0)); g.add(at(box(3.2, 0.2, 2.2, glow(col, 0.5)), 0, 2.6, 0)); }
  else if (k === "club") { g.add(at(box(3, 2.4, 2.6, std(0x2a1a2a)), 0, 1.7, 0)); g.add(at(box(3.1, 0.25, 0.2, glow(col, 2)), 0, 2.6, 1.35)); }
  else if (k === "stairwell") { for (let s = 0; s < 10; s++) { const st = box(1.6, 0.25, 0.6, std(0x9aa4b4)); const a = s * 0.6; st.position.set(Math.cos(a) * 1.2, 0.6 + s * 0.3, Math.sin(a) * 1.2); st.rotation.y = -a; g.add(st); } g.add(at(cyl(0.8, 0.8, 0.1, glow(col, 1.5)), 0, 0.55, 0)); }
  else if (k === "landmark") { g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1, 5, 4), std(0x8a8aa0)), 0, 3, 0)); }
  else { g.add(at(box(1.6, 1.6, 1.6, std(0x7a5a3a)), 0, 1.3, 0)); }
  // beacon
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 14, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }));
  beam.position.y = 8; g.add(beam);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), glow(col, 1.6)); gem.position.y = 8; gem.name = "gem"; g.add(gem);
  // invisible, larger hit target for easy tapping
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 16, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 7; hit.userData.room = i; g.add(hit);
  g.traverse(o => o.userData.room = i);
  return g;
}

// ---------------- room interiors ----------------
function interior(room, floor, seed) {
  const r = rng(seed + 11), sc = new THREE.Scene(), col = kindColor(room.kind), k = room.kind;
  sc.background = new THREE.Color(0x07060a); sc.fog = new THREE.Fog(0x07060a, 30, 70);
  sc.add(new THREE.HemisphereLight(0xdde6ff, 0x2a1a10, 0.75));
  const pl = new THREE.PointLight(col, 60, 40, 1.6); pl.position.set(0, 9, 0); sc.add(pl);
  const key = new THREE.DirectionalLight(0xfff0dd, 1.1); key.position.set(8, 14, 6); sc.add(key);
  const floorC = colorFrom(floor.colors, 1, 0x4a4a50);
  const fl = box(24, 0.4, 24, std(new THREE.Color(floorC).lerp(new THREE.Color(0x222226), 0.5).getHex())); fl.position.y = -0.2; sc.add(fl);
  const tiles = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if ((i + j) % 2 === 0) tiles.push([i * 2.2, 0.02, j * 2.2, 2.1, 0.02, 2.1]);
  sc.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(new THREE.Color(floorC).lerp(new THREE.Color(0x111114), 0.3).getHex()), tiles));
  const wallM = std(colorFrom(floor.colors, 0, 0x6a6a70));
  sc.add(at(box(24, 9, 0.6, wallM), 0, 4.5, -12)); sc.add(at(box(0.6, 9, 24, wallM), -12, 4.5, 0)); sc.add(at(box(0.6, 9, 24, wallM), 12, 4.5, 0));
  for (let x = -9; x <= 9; x += 6) { sc.add(at(box(0.4, 0.8, 0.4, glow(0xff9a3a, 2)), x, 5.5, -11.5)); }
  const add = o => (sc.add(o), o);
  if (k === "safe room") {
    for (let i = 0; i < 4; i++) { const x = -6 + (i % 2) * 7, z = -3 + Math.floor(i / 2) * 6; add(at(cyl(1.4, 1.4, 0.2, std(0x7a5232), 12), x, 1.4, z)); add(at(cyl(0.2, 0.2, 1.4, std(0x5a3a22)), x, 0.7, z)); for (const d of [-2, 2]) add(at(box(0.8, 0.8, 0.8, std(0x6a4a2a)), x + d, 0.4, z)); }
    add(at(box(10, 2, 1.4, std(0x5a3a22)), 0, 1, -9)); for (let i = 0; i < 8; i++) add(at(cyl(0.2, 0.2, 0.6, glow(pick3(r, [0x6affd0, 0xff6a6a, 0xffd04a]), 0.8)), -4 + i * 1.1, 2.3, -9));
    for (const x of [-9, 9]) { add(at(box(2.4, 0.6, 4.5, std(0x8a6a4a)), x, 0.5, 7)); add(at(box(2.2, 0.3, 1, std(0xe8e0d0)), x, 0.95, 5.4)); }
  } else if (k === "boss room" || k === "arena") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.35, 8, 48), glow(col, 1.4)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; add(ring);
    for (let a = 0; a < 8; a++) { const p = add(at(cyl(0.7, 0.9, 7, std(0x5a5a62), 8), Math.cos(a / 8 * Math.PI * 2) * 10, 3.5, Math.sin(a / 8 * Math.PI * 2) * 10)); }
    add(at(box(4, 1, 3, std(0x3a3a42)), 0, 0.5, -9)); add(at(box(3, 5, 0.6, std(0x5a2a2a)), 0, 3.5, -10.2));
    for (const x of [-4, 4]) { add(at(cyl(0.6, 0.4, 1.2, std(0x3a3a3a)), x, 0.6, -7)); add(at(new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 6), glow(0xff5a1a, 2.4)), x, 1.8, -7)); }
    const bones = []; for (let i = 0; i < 30; i++) bones.push([(r() - .5) * 18, 0.1, (r() - .5) * 18, 0.2, 0.2, 0.8 + r(), 0, r() * 3, 0]);
    sc.add(instanced(new THREE.BoxGeometry(1, 1, 1), std(0xe8dcc0), bones));
  } else if (k === "settlement") {
    for (let i = 0; i < 7; i++) { const h = house(r, 0xc8b08a, pick3(r, [0x8a2a2a, 0x2a4a8a, 0x4a6a2a])); const a = i / 7 * Math.PI * 2; h.scale.setScalar(1.6); h.position.set(Math.cos(a) * 7.5, 0, Math.sin(a) * 7.5); h.rotation.y = -a + Math.PI / 2; add(h); }
    add(at(cyl(1.4, 1.6, 1, std(0x7a7a7a), 12), 0, 0.5, 0)); add(at(cyl(1.1, 1.1, 0.1, std(0x2a5ab0), 12), 0, 1.02, 0));
  } else if (k === "guild hall") {
    add(at(box(12, 1, 2.6, std(0x6a4a2a)), 0, 1, 0)); for (let i = -5; i <= 5; i += 2) for (const z of [-2, 2]) add(at(box(0.9, 1, 0.9, std(0x5a3a22)), i, 0.5, z));
    for (let x = -9; x <= 9; x += 6) add(at(box(2.4, 5, 0.1, glow(pick3(r, [0x3a6ac8, 0xc83a3a, 0xe8b53a]), 0.4)), x, 4.5, -11.6));
    for (const x of [-10.8, 10.8]) for (let z = -8; z <= 8; z += 4) add(at(box(1, 6, 3, std(0x5a3a22)), x, 3, z));
  } else if (k === "shop") {
    add(at(box(10, 1.6, 2, std(0x8a6a3a)), 0, 0.8, -4));
    for (const x of [-10.6, 10.6]) for (let y = 1; y < 7; y += 1.6) { add(at(box(1, 0.2, 18, std(0x5a3a22)), x, y, 0)); for (let z = -8; z <= 8; z += 1.4) add(at(cyl(0.25, 0.25, 0.7, glow(pick3(r, [0x6affd0, 0xff6a6a, 0xffd04a, 0xb48aff]), 0.9)), x, y + 0.45, z + r() * 0.3)); }
    for (let i = 0; i < 8; i++) add(at(box(1.4, 1.4, 1.4, std(0x7a5a3a)), (r() - .5) * 14, 0.7, 4 + r() * 5));
  } else if (k === "club") {
    add(at(box(12, 1.2, 5, std(0x2a1a2a)), 0, 0.6, -8.5));
    const disco = []; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) disco.push([i * 1.6, 0.06, j * 1.6 + 2, 1.5, 0.05, 1.5]);
    sc.add(instanced(new THREE.BoxGeometry(1, 1, 1), glow(col, 0.5), disco));
    for (const x of [-11.6, 11.6]) add(at(box(0.1, 0.3, 20, glow(pick3(r, [0x6affff, 0xff5ad8, 0xffe14a]), 2)), x, 6, 0));
    add(at(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), std(0xdde6ff, { metalness: 1, roughness: 0.1 })), 0, 7, 2)).name = "spin";
  } else if (k === "stairwell") {
    for (let s = 0; s < 26; s++) { const a = s * 0.45, st = box(4, 0.4, 1.4, std(0x9aa4b4)); st.position.set(Math.cos(a) * 4, 7 - s * 0.45, Math.sin(a) * 4); st.rotation.y = -a; add(st); }
    add(at(cyl(2.6, 2.6, 0.2, glow(col, 2), 24), 0, -4.5, 0)); add(at(cyl(5.6, 5.6, 0.4, std(0x2a2a30), 24), 0, -4.6, 0));
  } else if (k === "landmark") {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.4, 12, 4), std(0x8a8aa0)), 0, 6, -2));
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(3 + i, 0.15, 6, 32), glow(col, 1)); t.position.set(0, 4 + i * 2.5, -2); t.rotation.x = Math.PI / 2 + i * 0.3; t.name = "spin"; add(t); }
  } else {
    for (let i = 0; i < 14; i++) add(at(box(1.4, 1.4, 1.4, std(pick3(r, [0x7a5a3a, 0x6a4a2a, 0x5a5a62]))), (r() - .5) * 18, 0.7 + (r() < 0.3 ? 1.4 : 0), (r() - .5) * 18));
    add(at(box(3, 6, 0.4, std(0x5a3a22)), 0, 3, -11.6)); add(at(box(0.6, 0.6, 0.2, glow(col, 1.5)), 1, 3, -11.3));
  }
  return sc;
}

// ---------------- viewer ----------------
export function openFloor(container, floor, { onSelect } = {}) {
  const seed = floor.number * 1013;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const labels = document.createElement("div"); labels.className = "map-labels"; container.appendChild(labels);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 800);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = false;
  controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 4; controls.maxDistance = 220;

  // map scene
  const scene = new THREE.Scene();
  const gen = (FLOOR_GEN[floor.number] || (g => GEN.maze(g.f, g.r)))({ f: floor, r: rng(seed) });
  scene.background = new THREE.Color(gen.sky); scene.fog = new THREE.Fog(gen.fog, gen.radius * 1.1, gen.radius * 3.2);
  scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x302018, 0.9));
  const sun = new THREE.DirectionalLight(0xfff0dd, 1.6); sun.position.set(40, 80, 30); scene.add(sun);
  scene.add(gen.group); scene.add(stars(500, 260));
  const markers = floor.rooms.map((room, i) => { const m = roomMarker(room, i); const s = gen.spots[i % gen.spots.length]; m.position.copy(s); if (i >= gen.spots.length) m.position.x += 6; scene.add(m); return m; });

  const labelEls = floor.rooms.map((room, i) => {
    const el = document.createElement("button"); el.className = "map-label"; el.style.setProperty("--k", "#" + kindColor(room.kind).toString(16).padStart(6, "0"));
    el.textContent = room.name; el.addEventListener("click", e => { e.stopPropagation(); select(i); }); labels.appendChild(el); return el;
  });

  const home = { pos: new THREE.Vector3(gen.radius * 0.9, gen.radius * 0.85, gen.radius * 0.9), target: new THREE.Vector3(0, 0, 0) };
  camera.position.copy(home.pos); controls.target.copy(home.target);

  let mode = "map", current = -1, inside = null, fly = null;
  function flyTo(pos, target, ms = 1000) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, start: performance.now(), ms }; }
  function select(i, quick) {
    if (mode !== "map") exitRoom();
    current = (i + floor.rooms.length) % floor.rooms.length;
    const m = markers[current], t = m.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const far = camera.aspect < 0.8 ? 1.5 : 1;
    const dir = camera.position.clone().sub(controls.target).setY(0).normalize().multiplyScalar(18 * far);
    flyTo(t.clone().add(dir).add(new THREE.Vector3(0, 13 * far, 0)), t, quick ? 500 : 1100);
    labelEls.forEach((el, j) => el.classList.toggle("active", j === current));
    onSelect && onSelect(current, "map");
  }
  function overview() { if (mode !== "map") exitRoom(); current = -1; labelEls.forEach(el => el.classList.remove("active")); flyTo(home.pos.clone(), home.target.clone()); onSelect && onSelect(-1, "map"); }
  function enterRoom(i = current) {
    if (i < 0) return; current = i;
    inside = interior(floor.rooms[i], floor, seed + i);
    mode = "room"; labels.style.display = "none";
    controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 3; controls.maxDistance = 45;
    camera.position.set(0, 2.5, 14); controls.target.set(0, 2, 0);
    const far = camera.aspect < 0.8 ? 1.35 : 1;
    flyTo(new THREE.Vector3(11 * far, 11 * far, 16 * far), new THREE.Vector3(0, 1.5, -1), 1300);
    onSelect && onSelect(i, "room");
  }
  function exitRoom() {
    if (mode !== "room") return;
    mode = "map"; labels.style.display = ""; disposeScene(inside); inside = null;
    controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 4; controls.maxDistance = 220;
    const m = markers[current], t = m.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    camera.position.copy(t.clone().add(new THREE.Vector3(10, 12, 10))); controls.target.copy(t);
    onSelect && onSelect(current, "map");
  }

  // tap to select
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; fly = null; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (!down || mode !== "map") return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); if (moved > 8 || performance.now() - down.t > 500) return;
    const rect = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hits = ray.intersectObjects(markers, true);
    const h = hits.find(x => x.object.userData.room !== undefined); if (h) select(h.object.userData.room);
  });

  function resize() { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px"; camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 72 : 55; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  const v = new THREE.Vector3(); let raf, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (fly) { let k = Math.min(1, (now - fly.start) / fly.ms); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) fly = null; }
    controls.update();
    const sc = mode === "room" ? inside : scene;
    sc.traverse(o => { if (o.name === "gem") { o.rotation.y += dt * 1.5; o.position.y = 8 + Math.sin(now / 500 + o.parent.userData.room) * 0.4; } if (o.name === "spin") o.rotation.y += dt * 0.4; if (o.name === "floats") o.children.forEach(c => { c.position.z += dt * 3; if (c.position.z > 62) c.position.z = -72; }); });
    renderer.render(sc, camera);
    if (mode === "map") {
      const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
      markers.forEach((m, i) => { v.copy(m.position).add(new THREE.Vector3(0, 10, 0)).project(camera); const el = labelEls[i]; const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; el.style.display = vis ? "" : "none"; if (vis) el.style.transform = `translate(-50%,-100%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`; });
    }
  }
  raf = requestAnimationFrame(frame);

  function disposeScene(s) { if (!s) return; s.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); }
  return {
    select, overview, enterRoom, exitRoom,
    next: () => select(current + 1), prev: () => select(current - 1),
    get current() { return current; }, get mode() { return mode; },
    zoom(f) { const d = camera.position.clone().sub(controls.target); d.multiplyScalar(f); const len = d.length(); if (len < controls.minDistance || len > controls.maxDistance) return; camera.position.copy(controls.target).add(d); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); disposeScene(scene); disposeScene(inside); renderer.dispose(); renderer.domElement.remove(); labels.remove(); },
  };
}
