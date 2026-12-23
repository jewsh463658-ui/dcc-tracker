// Detailed, stand-alone 3D maps of each featured room. Each room is an original diorama built in
// code from the room's kind (safe room, boss room, club...), words in its description (train,
// church, stage, garage...) and its floor's look. Nothing is copied from the books, covers or wiki.
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const KIND_COLOR = { "safe room": 0x50ff9a, "boss room": 0xff4a4a, settlement: 0xffc04a, "guild hall": 0x5ab0ff, shop: 0xffe14a, club: 0xff5ad8, landmark: 0xb48aff, stairwell: 0x4affff, arena: 0xff8a3a, other: 0xd0d0d0 };

// floor looks: wall, floor and accent styles per dungeon floor
const LOOK = {
  1: { wall: 0x6a6a72, floor: "stone", floorC: [0x4a4a52, 0x3a3a42], light: 0xff9a3a, fog: 0x120e0a },
  2: { wall: 0xd8d4cc, floor: "tile", floorC: [0xcfcac0, 0xb8b2a6], light: 0xffb070, fog: 0x1a1a20 },
  3: { wall: 0x8a5a3a, floor: "planks", floorC: [0x6a4428, 0x5a3820], light: 0xff6a3a, fog: 0x1a0a08 },
  4: { wall: 0x5a6070, floor: "grate", floorC: [0x3a3e48, 0x2a2e36], light: 0x9ad0ff, fog: 0x08080e },
  5: { wall: 0xc8a878, floor: "stone", floorC: [0xb89a6a, 0xa08458], light: 0xffd08a, fog: 0x1a1610 },
  6: { wall: 0x5a6a52, floor: "stone", floorC: [0x4a5a42, 0x3a4a34], light: 0xffc06a, fog: 0x0e140c },
  7: { wall: 0x5a4a8a, floor: "tile", floorC: [0x4a3a7a, 0x3a2a6a], light: 0xb48aff, fog: 0x0c0818 },
  8: { wall: 0x6a9ac0, floor: "tile", floorC: [0x2a4a6a, 0x223a58], light: 0x8ad8ff, fog: 0x060c16, ghost: true },
  9: { wall: 0x8a8478, floor: "stone", floorC: [0x6a6458, 0x5a5448], light: 0xffa04a, fog: 0x100c08 },
  10: { wall: 0x7a7a80, floor: "concrete", floorC: [0x5a5a60, 0x4e4e54], light: 0xfff0c0, fog: 0x0e0c0a },
  11: { wall: 0x8a5a7a, floor: "planks", floorC: [0x7a5a3a, 0x6a4a2a], light: 0xff8ad8, fog: 0x120810 },
};

function canvasTex(kind, c1, c2, seed) {
  const S = 64, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d"), r = rng(seed);
  const col = (c, v) => { const k = new THREE.Color(c).multiplyScalar(v); return "#" + k.getHexString(); };
  g.fillStyle = col(c1, 1); g.fillRect(0, 0, S, S);
  if (kind === "stone" || kind === "tile") {
    const n = kind === "tile" ? 4 : 2, s = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const off = kind === "stone" && y % 2 ? s / 2 : 0;
      g.fillStyle = col(r() < 0.5 ? c1 : c2, 0.85 + r() * 0.3); g.fillRect(x * s + off + 1, y * s + 1, s - 2, s - 2);
      g.fillStyle = col(c2, 0.55); g.fillRect(x * s + off, y * s, s, 1); g.fillRect(x * s + off, y * s, 1, s);
    }
  } else if (kind === "planks") {
    for (let y = 0; y < 8; y++) { g.fillStyle = col(y % 2 ? c1 : c2, 0.85 + r() * 0.3); g.fillRect(0, y * 8, S, 7); g.fillStyle = col(c2, 0.5); g.fillRect(Math.floor(r() * S), y * 8, 1, 7); }
  } else if (kind === "grate") {
    for (let i = 0; i < S; i += 4) { g.fillStyle = col(c2, 0.7); g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); }
  } else {
    for (let i = 0; i < 400; i++) { g.fillStyle = col(r() < 0.5 ? c1 : c2, 0.8 + r() * 0.4); g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.15})`; g.fillRect(r() * S, r() * S, 1, 1); }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, flatShading: true, ...o });
const glow = (color, i = 1.5) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.4 });

// pick a scene theme from words in the room's name and description
const THEMES = [
  ["train", /\b(train|station|rail|line|carriage|subway|locomotive|express|trainyard|car\b)/],
  ["throne", /\b(castle|throne|palace|keep|fort|fortress|citadel|ballroom|manor|court)\b/],
  ["temple", /\b(church|chapel|temple|shrine|cathedral|altar|monastery|abbey|god)/],
  ["stage", /\b(stage|show|studio|set|theater|theatre|cabaret|talk|broadcast|interview|trailer park)\b/],
  ["home", /\b(trailer|apartment|house|home|office|bedroom|kitchen|hotel|motel|building|depot|dormitor\w*|hq|headquarters|flag room|hallway|hall)\b/],
  ["water", /\b(pool|water|sea|river|submarine|lake|harbor|dock|flood|drowned|beach|naiad)\b/],
  ["garage", /\b(garage|truck|vehicle|race|pit|hangar|workshop|chopper|car park|food truck)\b/],
  ["cave", /\b(cave|tomb|necropolis|crypt|abyss|mine|tunnel|lair|nest|sewer|pit)\b/],
  ["wild", /\b(forest|jungle|camp|ruins|swamp|grove|garden|park|village|meadow)\b/],
  ["circus", /\b(circus|carnival|fair|parade|float)\b/],
];
function themeOf(room) { const t = (room.name + " " + room.desc).toLowerCase(); for (const [k, re] of THEMES) if (re.test(t)) return k; return null; }

export function buildRoom(room, floor, idx) {
  const seed = hash(room.name + floor.number + ":" + idx), r = rng(seed);
  const look = LOOK[floor.number] || LOOK[1], accent = KIND_COLOR[room.kind] ?? KIND_COLOR.other, theme = themeOf(room);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(look.fog); scene.fog = new THREE.Fog(look.fog, 45, 110);
  const anim = [], W = 34, D = 30, H = 13;
  const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const box = (w, h, d, m, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
  const cyl = (rt, rb, h, m, x, y, z, seg = 14) => add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
  const inst = (geo, m, list) => { const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(t[6] || 0, t[7] || 0, t[8] || 0); o.scale.set(t[3], t[4], t[5]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (t[9] !== undefined) { c.set(t[9]); im.setColorAt(i, c); } }); im.castShadow = im.receiveShadow = true; scene.add(im); return im; };
  const pick = a => a[Math.floor(r() * a.length)];

  // ---- lights ----
  scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x2a1a10, 0.55));
  const key = new THREE.DirectionalLight(0xfff0dd, 1.2); key.position.set(14, 26, 18); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 }); scene.add(key);
  const acc = new THREE.PointLight(accent, 50, 40, 1.5); acc.position.set(0, 9, 0); scene.add(acc);

  // ---- shell: floor, three walls (cut-away front), pillars, beams ----
  const tex = canvasTex(look.floor, look.floorC[0], look.floorC[1], seed); tex.repeat.set(W / 4, D / 4);
  const floorM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const fl = box(W + 2, 0.6, D + 2, floorM, 0, -0.3, 0); fl.castShadow = false;
  const wallMat = look.ghost ? new THREE.MeshStandardMaterial({ color: look.wall, emissive: 0x1a3a5a, transparent: true, opacity: 0.55, roughness: 0.4 }) : std(0xffffff);
  const bricks = [];
  const bw = 2, bh = 1;
  for (let y = 0; y < H; y += bh) {
    for (let x = -W / 2; x < W / 2; x += bw) { const off = (y / bh) % 2 ? bw / 2 : 0; const v = 0.82 + r() * 0.3; bricks.push([x + off + bw / 2 - (off ? bw / 2 : 0) + 0.0, y + bh / 2, -D / 2 - 0.5, bw - 0.08, bh - 0.08, 1 + r() * 0.15, 0, 0, 0, new THREE.Color(look.wall).multiplyScalar(v).getHex()]); }
    for (const sx of [-1, 1]) for (let z = -D / 2; z < D / 2; z += bw) { const off = (y / bh) % 2 ? bw / 2 : 0; const v = 0.82 + r() * 0.3; if (z + off >= D / 2) continue; bricks.push([sx * (W / 2 + 0.5), y + bh / 2, z + off + bw / 2, 1 + r() * 0.15, bh - 0.08, bw - 0.08, 0, 0, 0, new THREE.Color(look.wall).multiplyScalar(v).getHex()]); }
  }
  inst(new THREE.BoxGeometry(1, 1, 1), wallMat, bricks);
  const pil = std(new THREE.Color(look.wall).multiplyScalar(0.7).getHex());
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) { box(1.8, H + 0.6, 1.8, pil, x, H / 2, -D / 2); box(2.4, 0.8, 2.4, pil, x, 0.4, -D / 2); box(2.4, 0.8, 2.4, pil, x, H, -D / 2); }
  for (const sx of [-1, 1]) for (const z of [-D / 6, D / 6]) { box(1.8, H + 0.6, 1.8, pil, sx * W / 2, H / 2, z); }
  const beamM = std(0x4a3220);
  for (const z of [-D / 6, D / 6]) box(W + 2, 1, 1, beamM, 0, H + 0.4, z);
  box(W + 2, 0.8, 1.2, pil, 0, 0.4, D / 2 + 0.4); // front ledge
  // wall torches with flicker
  const flameGeo = new THREE.ConeGeometry(0.35, 0.9, 6);
  for (const [x, z, ry] of [[-W / 3, -D / 2 + 0.7, 0], [0, -D / 2 + 0.7, 0], [W / 3, -D / 2 + 0.7, 0], [-W / 2 + 0.7, 0, 1], [W / 2 - 0.7, 0, 1]]) {
    box(0.3, 1, 0.3, std(0x3a2a1a), x, 6.2, z);
    const f = add(new THREE.Mesh(flameGeo, glow(look.light, 2.5)), x, 7.1, z); f.castShadow = false;
    const l = new THREE.PointLight(look.light, 14, 14, 1.8); l.position.set(x, 7.4, z + (ry ? 0 : 0.6)); scene.add(l);
    anim.push(t => { const k = 0.85 + Math.sin(t * 9 + x * 3) * 0.08 + Math.sin(t * 23 + z) * 0.06; l.intensity = 14 * k; f.scale.set(1, k, 1); });
  }
  // rug / floor inlay in the room's colour
  const inlay = add(new THREE.Mesh(new THREE.RingGeometry(6.5, 7, 48), glow(accent, 0.5)), 0, 0.02, 0); inlay.rotation.x = -Math.PI / 2; inlay.castShadow = false;

  // ---- kind centrepieces ----
  const wood = std(0x7a4f2c), dwood = std(0x5a3a22), metal = std(0x9aa4b4, { metalness: 0.6, roughness: 0.4 }), cloth = c => std(c);
  const table = (x, z, rr = 1.6) => { cyl(rr, rr, 0.25, wood, x, 1.6, z); cyl(0.22, 0.4, 1.5, dwood, x, 0.75, z); for (let a = 0; a < 4; a++) { const ax = x + Math.cos(a * Math.PI / 2 + 0.4) * (rr + 0.9), az = z + Math.sin(a * Math.PI / 2 + 0.4) * (rr + 0.9); box(0.9, 0.15, 0.9, dwood, ax, 0.95, az); box(0.9, 1, 0.15, dwood, ax, 1.5, az + 0.38); for (const [dx, dz] of [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]]) box(0.1, 0.9, 0.1, dwood, ax + dx, 0.45, az + dz); } };
  const bottles = (x0, x1, y, z) => { const L = []; for (let x = x0; x < x1; x += 0.6) L.push([x, y, z, 1, 0.6 + r() * 0.6, 1, 0, 0, 0, pick([0x40a060, 0x8a3a2a, 0x3a6ac8, 0xd0a040, 0xb050c0])]); inst(new THREE.CylinderGeometry(0.16, 0.2, 1, 6), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 }), L); };
  const bed = (x, z) => { box(2.4, 0.7, 5, wood, x, 0.35, z); box(2.2, 0.4, 4.6, cloth(pick([0x6a2a3a, 0x2a4a6a, 0x3a5a3a])), x, 0.9, z + 0.1); box(2, 0.35, 1, cloth(0xe8e0d0), x, 1.2, z - 1.8); box(2.4, 2, 0.3, dwood, x, 1, z - 2.6); };
  const crate = (x, z, s = 1.4) => { const c = box(s, s, s, std(pick([0x7a5a3a, 0x6a4a2a, 0x8a6a40])), x, s / 2, z); c.rotation.y = r() * 0.6; return c; };
  const barrel = (x, z) => { cyl(0.8, 0.8, 1.8, std(0x6a4426), x, 0.9, z); cyl(0.85, 0.85, 0.15, metal, x, 0.4, z); cyl(0.85, 0.85, 0.15, metal, x, 1.4, z); };
  const shelf = (x, z, ry, n = 4) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 1.2), dwood); s.position.y = 0.6 + i * 1.5; g.add(s); for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9 + r() * 0.4, 0.9), std(pick([0x8a2a2a, 0x2a4a8a, 0x3a6a2a, 0x8a6a2a, 0x5a2a6a]))); b.position.set(-2.1 + k * 0.62, 1.2 + i * 1.5, 0); b.rotation.z = (r() - .5) * 0.2; g.add(b); } } for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, n * 1.5 + 0.4, 1.2), dwood); p.position.set(sx * 2.5, (n * 1.5) / 2, 0); g.add(p); } g.position.set(x, 0, z); g.rotation.y = ry; g.traverse(o => o.castShadow = true); scene.add(g); };
  const brazier = (x, z) => { cyl(0.9, 0.5, 1.4, std(0x3a3a3a, { metalness: .6 }), x, 0.7, z); const f = add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 7), glow(0xff5a1a, 2.6)), x, 2.3, z); f.castShadow = false; const l = new THREE.PointLight(0xff6a2a, 18, 16, 1.6); l.position.set(x, 3.5, z); scene.add(l); anim.push(t => { const k = 0.8 + Math.sin(t * 11 + x) * 0.12; l.intensity = 18 * k; f.scale.set(1, k, 1); }); };
  const bones = n => { const L = []; for (let i = 0; i < n; i++) L.push([(r() - .5) * (W - 6), 0.12, (r() - .5) * (D - 6), 0.22, 0.22, 0.8 + r() * 0.6, 0, r() * 3, 0]); inst(new THREE.BoxGeometry(1, 1, 1), std(0xe8dcc0), L); };
  const banner = (x, z, c, ry = 0) => { const b = box(2.4, 5, 0.12, cloth(c), x, 8, z); b.rotation.y = ry; const t = box(0.3, 0.3, 0.3, glow(0xffcf4a, 1), x, 8.5, z + (ry ? 0 : 0.1)); t.rotation.y = ry; box(3, 0.2, 0.2, metal, x, 10.6, z).rotation.y = ry; };

  const kind = room.kind;
  if (kind === "safe room") {
    box(12, 2.2, 1.6, wood, -2, 1.1, -10); box(12.6, 0.2, 2, dwood, -2, 2.3, -10);
    for (let i = 0; i < 5; i++) { cyl(0.45, 0.45, 0.2, std(0x8a2a2a), -6.5 + i * 2.2, 1.6, -8.4); cyl(0.12, 0.12, 1.5, metal, -6.5 + i * 2.2, 0.75, -8.4); }
    box(12, 0.15, 0.8, dwood, -2, 4.5, -14.3); box(12, 0.15, 0.8, dwood, -2, 6.3, -14.3); bottles(-7.6, 3.6, 4.9, -14.3); bottles(-7.6, 3.6, 6.7, -14.3);
    table(-8, 2); table(0, 4); table(8, 1);
    bed(13.5, 8); bed(10.2, 8); bed(13.5, -2);
    const fp = box(5, 5, 1.6, std(0x5a5a62), 13, 2.5, -13.6); box(3, 2.2, 0.6, std(0x111111), 13, 1.2, -12.8); brazier(13, -12.4);
    const rug = box(10, 0.06, 7, cloth(0x7a2a3a), 0, 0.05, 3); rug.castShadow = false;
  } else if (kind === "boss room") {
    const plat = cyl(9, 10, 1, std(0x3a3a44), 0, 0.5, -2, 40);
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.25, 8, 64), glow(accent, 1.6)), 0, 1.05, -2); ring.rotation.x = Math.PI / 2;
    const runes = []; for (let a = 0; a < 24; a++) { const ang = a / 24 * Math.PI * 2; runes.push([Math.cos(ang) * 7.2, 1.05, -2 + Math.sin(ang) * 7.2, 0.6, 0.05, 0.25, 0, -ang, 0]); }
    inst(new THREE.BoxGeometry(1, 1, 1), glow(accent, 2), runes);
    for (let a = 0; a < 6; a++) { const ang = a / 6 * Math.PI * 2; const x = Math.cos(ang) * 11, z = -2 + Math.sin(ang) * 11; if (z > 10) continue; cyl(0.9, 1.1, 10, std(0x5a5a62), x, 5, z, 8); box(2.4, 0.6, 2.4, std(0x4a4a52), x, 10.2, z); for (let k = 0; k < 2; k++) add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 4, 12), metal), x, 3 + k * 4, z).rotation.x = Math.PI / 2; }
    // a hulking, faceless statue behind the arena
    const st = new THREE.Group(); const sm = std(0x4a4a50);
    [[0, 3, 0, 4, 6, 2.5], [0, 7.5, 0, 2.6, 2.6, 2.4], [-3, 4.5, 0, 1.5, 5, 1.5], [3, 4.5, 0, 1.5, 5, 1.5], [-1.1, 0.2, 0, 1.4, 1.8, 1.6], [1.1, 0.2, 0, 1.4, 1.8, 1.6]].forEach(([x, y, z, w, h, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sm); m.position.set(x, y, z); m.castShadow = true; st.add(m); });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.1), glow(0xff3030, 3)); e.position.set(sx * 0.6, 7.8, 1.25); st.add(e); }
    st.position.set(0, 1, -12.5); if (theme !== "throne") scene.add(st);
    brazier(-7, 9); brazier(7, 9); brazier(-13, -11); brazier(13, -11);
    bones(60);
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); for (let k = 0; k < 8; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 5), metal); const a = k / 8 * Math.PI * 2; bar.position.set(Math.cos(a) * 1.2, 2, Math.sin(a) * 1.2); g.add(bar); } const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.2, 10), metal); top.position.y = 4; g.add(top); g.position.set(-14 + i * 2, 0, 10 - i * 4); scene.add(g); }
  } else if (kind === "settlement") {
    for (let i = 0; i < 6; i++) { const x = -14 + i * 5.6, z = -12; const h = 4 + r() * 3; box(4.6, h, 3, std(pick([0xc8b08a, 0xb89a72, 0xd8c8a0])), x, h / 2, z); const roof = add(new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.2, 4), std(pick([0x8a2a2a, 0x2a4a8a, 0x4a6a2a]))), x, h + 1.1, z); roof.rotation.y = Math.PI / 4; box(1.2, 2, 0.1, dwood, x, 1, z + 1.55); box(0.9, 0.9, 0.1, glow(0xffd88a, 0.9), x + 1.4, 2.6, z + 1.55); }
    for (let i = 0; i < 3; i++) { const x = -9 + i * 9, z = 4; box(4, 1.2, 2, wood, x, 0.6, z); for (const sx of [-1, 1]) cyl(0.12, 0.12, 4, dwood, x + sx * 1.8, 2, z - 0.8); const aw = box(4.6, 0.15, 2.6, cloth(pick([0xc83a3a, 0x3a6ac8, 0xe8b53a])), x, 4, z); aw.rotation.x = 0.2; for (let k = 0; k < 5; k++) add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 4), std(pick([0xd04a2a, 0x8ac04a, 0xe8c040]))), x - 1.4 + k * 0.7, 1.45, z); }
    cyl(1.8, 2, 1.4, std(0x7a7a7a), 0, 0.7, -3, 16); add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), std(0x2a5ab0, { roughness: .1 })), 0, 1.42, -3).rotation.x = -Math.PI / 2; for (const sx of [-1, 1]) cyl(0.12, 0.12, 3, dwood, sx * 1.6, 2.6, -3); box(3.6, 0.3, 0.3, dwood, 0, 4.1, -3);
    const lamps = []; for (let i = 0; i < 16; i++) lamps.push([-15 + i * 2, 7 + Math.sin(i / 15 * Math.PI) * -1.2, -4, 0.4, 0.4, 0.4, 0, 0, 0, pick([0xffd04a, 0xff6a6a, 0x6affd0])]);
    inst(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.9 }), lamps);
    barrel(12, 10); barrel(13.6, 9); crate(-13, 9); crate(-11.4, 10.2);
  } else if (kind === "guild hall") {
    box(16, 0.4, 3.6, wood, 0, 2, -2); for (const x of [-7, 7]) for (const z of [-3.4, -0.6]) box(0.4, 1.9, 0.4, dwood, x, 1, z);
    for (let i = -6; i <= 6; i += 2.4) for (const z of [-5, 1]) { box(1.1, 0.2, 1.1, dwood, i, 1.1, z); box(1.1, 1.4, 0.2, dwood, i, 1.9, z + (z < 0 ? -0.5 : 0.5)); }
    box(4, 0.3, 3, std(0xc8b088), 0, 2.35, -2); // map on the table
    for (const x of [-12, -4, 4, 12]) banner(x, -14.3, pick([0x3a6ac8, 0xc83a3a, 0xe8b53a, 0x4f9a4f]));
    shelf(-15.6, -6, Math.PI / 2); shelf(-15.6, 2, Math.PI / 2); shelf(15.6, -6, -Math.PI / 2);
    for (let i = 0; i < 3; i++) { const x = 9 + i * 2.5, z = 8; cyl(0.15, 0.15, 3, dwood, x, 1.5, z); cyl(0.6, 0.6, 1.8, cloth(0xc8a878), x, 3.2, z, 8); add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), cloth(0xc8a878)), x, 4.6, z); }
  } else if (kind === "shop") {
    box(12, 2, 2, wood, 0, 1, -5); box(12.6, 0.2, 2.4, dwood, 0, 2.1, -5);
    const reg = box(1.4, 1, 1, std(0xc8a040, { metalness: .7, roughness: .3 }), 3, 2.7, -5);
    shelf(-15.6, -6, Math.PI / 2, 5); shelf(-15.6, 2, Math.PI / 2, 5); shelf(15.6, -6, -Math.PI / 2, 5); shelf(15.6, 2, -Math.PI / 2, 5);
    const pots = []; for (let x = -5; x <= 5; x += 0.8) pots.push([x, 2.6, -5.4, 1, 1, 1, 0, 0, 0, pick([0x6affd0, 0xff6a6a, 0xffd04a, 0xb48aff, 0x6aa0ff])]);
    inst(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshStandardMaterial({ emissive: 0x444444, emissiveIntensity: 0.4, roughness: .2 }), pots);
    for (let i = 0; i < 10; i++) crate((r() - .5) * 22, 4 + r() * 8, 1 + r() * 0.8);
    barrel(12, 11); barrel(-12, 11);
    const sign = box(5, 1.6, 0.2, std(0x5a3a22), 0, 9, -14.6); box(4.2, 1, 0.1, glow(accent, 0.8), 0, 9, -14.45);
  } else if (kind === "club") {
    box(16, 1.4, 6, std(0x2a1a2a), 0, 0.7, -11); for (let i = 0; i < 6; i++) { const sp = add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 6, 12, 1, true), new THREE.MeshBasicMaterial({ color: pick([0xff5ad8, 0x6affff, 0xffe14a]), transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })), -7.5 + i * 3, 9, -10); sp.castShadow = false; anim.push(t => sp.rotation.z = Math.sin(t * 1.2 + i) * 0.35); }
    box(18, 0.4, 0.4, metal, 0, 12, -10);
    box(3, 1.6, 1.6, std(0x1a1a22), 0, 2.2, -9.5); box(2.6, 0.1, 1.2, glow(0x6affff, 1), 0, 3.05, -9.5);
    const tiles = []; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) tiles.push([i * 1.9, 0.06, j * 1.9 + 3, 1.8, 0.06, 1.8, 0, 0, 0, pick([0xff5ad8, 0x6affff, 0xffe14a, 0x8a4aff])]);
    const dance = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.6, roughness: .3 }), tiles);
    const cols = [0xff5ad8, 0x6affff, 0xffe14a, 0x8a4aff], c = new THREE.Color();
    anim.push(t => { if (Math.floor(t * 4) !== dance.userData.b) { dance.userData.b = Math.floor(t * 4); for (let i = 0; i < tiles.length; i++) { c.set(cols[(i + dance.userData.b) % 4]).multiplyScalar(0.4 + r() * 0.6); dance.setColorAt(i, c); } dance.instanceColor.needsUpdate = true; } });
    const ball = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), std(0xdde6ff, { metalness: 0.3, roughness: 0.15, emissive: 0x8a8aff, emissiveIntensity: 0.35 })), 0, 10, 3); anim.push(t => ball.rotation.y = t * 0.6);
    for (const sx of [-1, 1]) { box(1.6, 1, 8, cloth(0x6a1a3a), sx * 14.5, 0.5, 2); box(0.6, 2.4, 8, cloth(0x6a1a3a), sx * 15.6, 1.2, 2); box(0.15, 0.3, 26, glow(pick(cols), 2), sx * 16.4, 9, 0); }
    box(8, 2, 1.6, std(0x2a2030), 10, 1, -3); bottles(7, 13, 2.4, -3);
  } else if (kind === "stairwell") {
    const hole = add(new THREE.Mesh(new THREE.CircleGeometry(7.5, 40), glow(accent, 1.2)), 0, 0.03, 0); hole.rotation.x = -Math.PI / 2; hole.castShadow = false;
    const steps = []; for (let s = 0; s < 40; s++) { const a = s * 0.33; steps.push([Math.cos(a) * 5, 10 - s * 0.28, Math.sin(a) * 5, 4, 0.35, 1.5, 0, -a, 0]); }
    inst(new THREE.BoxGeometry(1, 1, 1), std(0x9aa4b4, { metalness: .4 }), steps);
    cyl(0.9, 0.9, 13, metal, 0, 5, 0, 12);
    const rail = []; for (let s = 0; s < 80; s++) { const a = s * 0.165; rail.push([Math.cos(a) * 7, 11 - s * 0.14 + 1, Math.sin(a) * 7, 0.12, 2, 0.12]); }
    inst(new THREE.BoxGeometry(1, 1, 1), metal, rail);
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.35, 8, 48), std(0x5a5a62)), 0, 0.2, 0); ring.rotation.x = Math.PI / 2;
    box(3.4, 1.2, 0.2, glow(0x6aff8a, 1.4), 0, 10, -14.5);
    const motes = []; for (let i = 0; i < 40; i++) motes.push([(r() - .5) * 12, r() * 10, (r() - .5) * 12, 0.12, 0.12, 0.12]);
    const mm = inst(new THREE.BoxGeometry(1, 1, 1), glow(accent, 2), motes); anim.push(t => mm.rotation.y = t * 0.3);
  } else if (kind === "arena") {
    for (let k = 0; k < 6; k++) { const ring = add(new THREE.Mesh(new THREE.CylinderGeometry(9 + k * 1.6, 9 + k * 1.6, 0.9 + k * 1.1, 48, 1, true, Math.PI * 0.15, Math.PI * 1.7), std(0xb8a888, { side: THREE.DoubleSide })), 0, (0.9 + k * 1.1) / 2, -1); ring.rotation.y = Math.PI; }
    const crowd = []; for (let k = 1; k < 6; k++) for (let i = 0; i < 40; i++) { const a = Math.PI * 1.15 + i / 40 * Math.PI * 1.7, rr = 9.8 + k * 1.6; if (Math.sin(a) > 0.3) continue; crowd.push([Math.cos(a) * rr, 1.4 + k * 1.1, -1 + Math.sin(a) * rr, 0.55, 0.9, 0.55, 0, 0, 0, pick([0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x4f9a4f, 0x8a4ac8, 0xe8e0d0])]); }
    const cm = inst(new THREE.BoxGeometry(1, 1, 1), std(0xffffff), crowd); anim.push(t => cm.position.y = Math.abs(Math.sin(t * 6)) * 0.08);
    const sand = add(new THREE.Mesh(new THREE.CircleGeometry(9, 40), std(0xd8c08a)), 0, 0.03, -1); sand.rotation.x = -Math.PI / 2;
    box(4, 5, 1, std(0x3a2a1a), 0, 2.5, 8.8); brazier(-5, 8); brazier(5, 8);
  } else if (kind === "landmark") {
    const ob = add(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.6, 13, 4), std(0x8a8aa0)), 0, 7.5, -3); ob.rotation.y = Math.PI / 4;
    cyl(4.5, 5, 1, std(0x6a6a7a), 0, 0.5, -3, 8);
    for (let i = 0; i < 3; i++) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(3.2 + i * 1.2, 0.16, 6, 40), glow(accent, 1.3)), 0, 5 + i * 3, -3); anim.push(tt => { t.rotation.x = Math.PI / 2 + Math.sin(tt * 0.6 + i) * 0.5; t.rotation.y = tt * (0.3 + i * 0.15); }); }
    for (const [x, z] of [[-10, 6], [10, 6], [-10, -10], [10, -10]]) { box(1.6, 1.2, 1.6, std(0x6a6a7a), x, 0.6, z); box(1, 3.4, 1, std(0x8a8a96), x, 2.9, z); add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), std(0x8a8a96)), x, 5, z); }
  } else if (!theme) {
    for (let i = 0; i < 14; i++) crate((r() - .5) * 24, (r() - .5) * 20, 1 + r());
    for (let i = 0; i < 5; i++) barrel((r() - .5) * 24, (r() - .5) * 20);
  }
  const centre = kind === "other";

  // ---- theme decor layered on top ----
  if (theme === "train") {
    const tx = centre ? 0 : 12.5;
    const tr = []; for (let z = -13; z <= 13; z += 1.6) tr.push([tx, 0.1, z, 3.4, 0.2, 0.5]);
    inst(new THREE.BoxGeometry(1, 1, 1), dwood, tr); for (const x of [tx - 1.3, tx + 1.3]) box(0.25, 0.3, 28, metal, x, 0.35, 0);
    const car = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 12), std(pick([0xc83a3a, 0x3a6ac8, 0x3a9a5a, 0xe8b53a]))); body.position.y = 2.4; car.add(body);
    for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 1.6), glow(0xffe8b0, 0.9)); w.position.set(sx * 1.82, 3, -4.2 + k * 2.8); car.add(w); }
    car.position.set(tx, 0, -4); car.traverse(o => o.castShadow = true); scene.add(car);
    if (centre) { const car2 = car.clone(); car2.position.z = 9; scene.add(car2); const plat = []; for (const sx of [-1, 1]) plat.push([sx * 7, 0.6, 0, 6, 1.2, 26]); inst(new THREE.BoxGeometry(1, 1, 1), std(0x8a8a90), plat); for (const sx of [-1, 1]) for (let z = -10; z <= 10; z += 5) { box(0.4, 0.8, 2.4, dwood, sx * 8, 1.6, z); } box(2.6, 1.2, 0.2, glow(0xffe14a, 1), -7, 5, -12); cyl(0.12, 0.12, 4, metal, -7, 3, -12); }
    else { box(1.2, 4, 1.2, metal, 9.5, 2, 6); box(2.6, 1.2, 0.2, glow(0xffe14a, 1), 9.5, 4.4, 6.6); }
  } else if (theme === "throne") {
    box(8, 1, 6, std(0x4a4a56), 0, 0.5, -12); box(6, 0.6, 4.5, std(0x5a5a66), 0, 1.3, -12.3);
    box(3, 1.2, 2.4, std(0xb88a2a, { metalness: .6, roughness: .3 }), 0, 2.2, -12.6); box(3, 5, 0.6, std(0xb88a2a, { metalness: .6, roughness: .3 }), 0, 4.5, -13.6); box(3.6, 0.5, 0.8, std(0x8a2a2a), 0, 7.2, -13.6);
    const carpet = box(3.6, 0.05, 20, cloth(0x8a1a2a), 0, 0.04, 1); carpet.castShadow = false;
    const ch = new THREE.Group(); const hoop = new THREE.Mesh(new THREE.TorusGeometry(2, 0.12, 6, 24), metal); hoop.rotation.x = Math.PI / 2; ch.add(hoop); for (let a = 0; a < 8; a++) { const cnd = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 5), glow(0xffd04a, 2)); cnd.position.set(Math.cos(a * Math.PI / 4) * 2, 0.3, Math.sin(a * Math.PI / 4) * 2); ch.add(cnd); } ch.position.set(0, 10, 0); scene.add(ch);
    banner(-6, -14.3, 0x8a1a2a); banner(6, -14.3, 0x8a1a2a);
  } else if (theme === "temple") {
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { box(6, 0.3, 1.4, wood, sx * 5, 1.1, 6 - i * 3.6); box(6, 1.4, 0.25, wood, sx * 5, 1.7, 6.6 - i * 3.6); }
    box(6, 2, 2.4, std(0xe8e0d0), 0, 1, -11); for (let i = 0; i < 9; i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6 + r() * 0.5, 6), glow(0xffe0a0, 1.6)), -2.5 + i * 0.6, 2.3, -11);
    for (const x of [-10, 0, 10]) { const win = box(3, 6, 0.15, new THREE.MeshStandardMaterial({ color: pick([0xff5a5a, 0x5a8aff, 0xffd04a, 0x6aff9a]), emissive: pick([0xff5a5a, 0x5a8aff, 0xffd04a, 0x6aff9a]), emissiveIntensity: 0.8, transparent: true, opacity: 0.85 }), x, 7.5, -14.45); win.castShadow = false; }
  } else if (theme === "stage") {
    box(14, 1.6, 6, std(0x3a2030), 0, 0.8, -11); const cur = std(0x8a1a2a); box(2.4, 11, 0.6, cur, -8, 5.5, -13.8); box(2.4, 11, 0.6, cur, 8, 5.5, -13.8); box(18, 1.6, 0.6, cur, 0, 11.4, -13.8);
    for (const sx of [-1, 1]) { box(1.4, 1.4, 2, std(0x2a2a2a), sx * 3, 3, 6); cyl(0.1, 0.1, 2.2, metal, sx * 3, 1.1, 6); box(0.5, 0.5, 0.6, glow(0x6affff, 1), sx * 3, 3, 4.8); }
    for (let i = 0; i < 3; i++) for (let k = -4; k <= 4; k++) box(1, 1, 1, cloth(0x3a2a4a), k * 1.5, 0.5 + i * 0.4, 10 - i * 1.6);
    box(4, 1.4, 1.6, std(0x5a3a5a), -2, 2.3, -10); box(1.6, 1.8, 1.6, cloth(0x6a4a8a), 3, 2.5, -10);
  } else if (theme === "home") {
    box(6, 1, 2.4, cloth(0x6a5a4a), -6, 0.5, 4); box(6, 1.8, 0.6, cloth(0x6a5a4a), -6, 1.4, 5.1); box(4, 2.4, 0.3, std(0x111111), -6, 3.8, -14.3); box(3.6, 2, 0.1, glow(0x6aa0ff, 0.6), -6, 3.8, -14.1);
    box(8, 2, 2, std(0xd8d0c0), 8, 1, -13); box(8, 0.2, 2.2, std(0x5a5a5a), 8, 2.1, -13); box(2, 4, 2, std(0xe8e8e8), 13, 2, -13);
  } else if (theme === "water") {
    const water = add(new THREE.Mesh(new THREE.PlaneGeometry(14, 10, 20, 14), new THREE.MeshStandardMaterial({ color: 0x2a6ab0, transparent: true, opacity: 0.8, roughness: 0.1, metalness: 0.2 })), 9, 0.12, 6); water.rotation.x = -Math.PI / 2; water.castShadow = false;
    const pos = water.geometry.attributes.position; anim.push(t => { for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 0.8 + t * 2) * 0.12 + Math.cos(pos.getY(i) * 0.9 + t * 1.6) * 0.1); pos.needsUpdate = true; });
    const dock = []; for (let x = 2; x < 9; x += 1) dock.push([x, 0.4, 2, 0.9, 0.2, 3]); inst(new THREE.BoxGeometry(1, 1, 1), wood, dock);
  } else if (theme === "garage") {
    const v = new THREE.Group(), bm = std(pick([0xc83a3a, 0x3a6ac8, 0xe8b53a, 0x3a9a5a]));
    [[0, 1.4, 0, 3.6, 1.4, 7], [0, 2.8, -0.8, 3.2, 1.4, 3.6]].forEach(([x, y, z, w, h, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bm); m.position.set(x, y, z); v.add(m); });
    for (const [x, z] of [[-1.8, -2.4], [1.8, -2.4], [-1.8, 2.4], [1.8, 2.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 12), std(0x1a1a1a)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.75, z); v.add(w); }
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1, 0.1), glow(0x8ad0ff, 0.5)); win.position.set(0, 2.9, 1); v.add(win);
    v.position.set(centre ? 0 : 2, 0, centre ? 2 : 11); v.rotation.y = centre ? -0.5 : Math.PI / 2; v.traverse(o => o.castShadow = true); scene.add(v);
    box(6, 4, 0.4, std(0x4a4a52), -12, 2, -14.2); for (let i = 0; i < 6; i++) box(0.2, 1.2, 0.2, metal, -14.5 + i, 3, -13.9);
    for (let i = 0; i < 4; i++) cyl(0.9, 0.9, 0.5, std(0x1a1a1a), -13, 0.25 + i * 0.5, 9);
  } else if (theme === "cave") {
    const rocks = []; for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 10 + r() * 6; rocks.push([Math.cos(a) * d, 0.6, Math.sin(a) * d * 0.8, 1 + r() * 2.4, 0.8 + r() * 2.6, 1 + r() * 2.4, r(), r() * 3, r()]); }
    inst(new THREE.DodecahedronGeometry(1, 0), std(0x5a5048), rocks);
    for (let i = 0; i < 2; i++) { box(2, 1.2, 4.4, std(0x7a7068), -6 + i * 12, 0.6, 7); box(2.2, 0.3, 4.6, std(0x8a8078), -6 + i * 12, 1.35, 7); }
    const cr = []; for (let i = 0; i < 18; i++) cr.push([(r() - .5) * 26, 0.6, (r() - .5) * 22, 0.4, 1.2 + r(), 0.4, r() * 0.4, r() * 3, r() * 0.4, pick([0x6affd0, 0xb48aff, 0x5ad0ff])]);
    inst(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ emissive: 0x6affd0, emissiveIntensity: 0.6, roughness: .2 }), cr);
  } else if (theme === "wild") {
    const tr = [], tk = []; for (let i = 0; i < 18; i++) { const x = (r() - .5) * 28, z = (r() - .5) * 24; if (Math.hypot(x, z) < 7) continue; const s = 0.8 + r(); tr.push([x, 3.2 * s, z, s * 1.6, s * 3, s * 1.6]); tk.push([x, 1 * s, z, 0.4 * s, 2 * s, 0.4 * s]); }
    inst(new THREE.ConeGeometry(1, 1.6, 7), std(0x2f6a2f), tr); inst(new THREE.BoxGeometry(1, 1, 1), dwood, tk);
    const grass = []; for (let i = 0; i < 160; i++) grass.push([(r() - .5) * 30, 0.2, (r() - .5) * 26, 0.12, 0.5 + r() * 0.5, 0.12, 0, r() * 3, (r() - .5) * 0.4]);
    inst(new THREE.BoxGeometry(1, 1, 1), std(0x4a8a3a), grass);
  } else if (theme === "circus") {
    const tent = add(new THREE.Mesh(new THREE.ConeGeometry(9, 6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xc83a3a, side: THREE.DoubleSide, flatShading: true })), 0, 13.5, 0); tent.castShadow = false;
    cyl(0.25, 0.25, 16, std(0xe8e0d0), 0, 8, 0);
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(6, 0.4, 8, 40), std(0xe8b53a)), 0, 0.4, 0); ring.rotation.x = Math.PI / 2;
  }

  // ---- floating dust / embers ----
  const pg = new THREE.BufferGeometry(), pp = []; for (let i = 0; i < 220; i++) pp.push((r() - .5) * W, r() * H, (r() - .5) * D);
  pg.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: look.light, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false })); scene.add(dust);
  anim.push(t => { const a = pg.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + 0.008; if (y > H) y = 0; a.setY(i, y); } a.needsUpdate = true; });

  return { scene, anim, theme, size: { W, D, H } };
}

export function openRoom(container, room, floor, idx) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  const { scene, anim, theme } = buildRoom(room, floor, idx);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = 4; controls.maxDistance = 70;
  controls.target.set(0, 2.5, -1);
  const homePos = () => { const far = camera.aspect < 0.8 ? 1.45 : 1; return new THREE.Vector3(20 * far, 19 * far, 26 * far); };
  let fly = null;
  const flyTo = (p, t, ms = 1200) => fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p, t1: t, s: performance.now(), ms };
  function resize() { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px"; camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 70 : 55; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  camera.position.copy(homePos()).multiplyScalar(1.8);
  flyTo(homePos(), new THREE.Vector3(0, 2.5, -1), 1600);
  renderer.domElement.addEventListener("pointerdown", () => fly = null);
  let raf; const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame); const t = clock.getElapsedTime();
    if (fly) { const k = Math.min(1, (performance.now() - fly.s) / fly.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (k >= 1) fly = null; }
    controls.update(); anim.forEach(f => f(t)); renderer.render(scene, camera);
  }
  frame();
  const views = [() => homePos(), () => new THREE.Vector3(0, 30, 0.1), () => new THREE.Vector3(-18, 6, 14), () => new THREE.Vector3(0, 5, 17)];
  let vi = 0;
  return {
    theme,
    zoom(f) { const d = camera.position.clone().sub(controls.target).multiplyScalar(f), len = d.length(); if (len < controls.minDistance || len > controls.maxDistance) return; camera.position.copy(controls.target).add(d); },
    home() { vi = 0; flyTo(homePos(), new THREE.Vector3(0, 2.5, -1)); },
    nextView() { vi = (vi + 1) % views.length; flyTo(views[vi](), new THREE.Vector3(0, vi === 3 ? 4 : 1.5, -2)); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); scene.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); }); renderer.dispose(); renderer.domElement.remove(); },
  };
}
