// Detailed, stand-alone 3D maps of each featured room. Every room has its own scene description
// (scenes.js): open air or walls, cave, tent, station platform, rail car and so on, with its own
// ground, sky, light and set pieces from props.js. All of it is original low-poly work built in code.
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { makeProp, std, glow, glass, rng, hash } from "./props.js";
import { sceneFor } from "./scenes.js";
import { createWalker, makeStick } from "./walk.js";
import { makeFigure, figureEye } from "./figures.js";
import { detailize } from "./surface.js";
export { makeStick };

// ---------- textures ----------
export function canvasTex(kind, c1, c2, seed, reps = 1) {
  const S = 128, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d"), r = rng(seed);
  const col = (c, v) => "#" + new THREE.Color(c).multiplyScalar(v).getHexString();
  g.fillStyle = col(c1, 1); g.fillRect(0, 0, S, S);
  const speck = (n, a, b, sz = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = col(r() < 0.5 ? a : b, 0.75 + r() * 0.5); g.fillRect(r() * S, r() * S, 1 + r() * sz, 1 + r() * sz); } };
  if (["stone", "tile", "marble", "cobble", "brick"].includes(kind)) {
    const n = kind === "tile" ? 8 : kind === "cobble" ? 10 : kind === "brick" ? 8 : 4, s = S / n;
    if (kind === "cobble") { g.fillStyle = col(c2, 0.5); g.fillRect(0, 0, S, S); }
    for (let y = 0; y < n; y++) for (let x = -1; x < n + 1; x++) {
      const off = (kind === "stone" || kind === "brick") && y % 2 ? s / 2 : 0, w = kind === "brick" ? s * 2 : s;
      g.fillStyle = col(kind === "tile" ? ((x + y) % 2 ? c1 : c2) : (r() < 0.5 ? c1 : c2), 0.85 + r() * 0.3);
      if (kind === "cobble") { g.beginPath(); g.ellipse(x * s + s / 2, y * s + s / 2, s * 0.44, s * 0.38, r(), 0, Math.PI * 2); g.fill(); }
      else g.fillRect(x * w + off + 1, y * s + 1, w - 2, s - 2);
    }
    if (kind === "marble") for (let i = 0; i < 12; i++) { g.strokeStyle = col(c2, 0.7); g.beginPath(); g.moveTo(r() * S, r() * S); for (let k = 0; k < 4; k++) g.lineTo(r() * S, r() * S); g.stroke(); }
  } else if (kind === "planks" || kind === "slats") {
    const n = kind === "slats" ? 12 : 8;
    for (let y = 0; y < n; y++) { g.fillStyle = col(y % 2 ? c1 : c2, 0.8 + r() * 0.35); g.fillRect(0, y * S / n, S, S / n - (kind === "slats" ? 3 : 1)); g.fillStyle = col(c2, 0.45); g.fillRect(Math.floor(r() * S), y * S / n, 2, S / n); }
  } else if (kind === "metal" || kind === "grate") {
    for (let i = 0; i < S; i += 8) { g.fillStyle = col(c2, 0.7); g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); }
    speck(200, c1, c2, 1);
  } else if (kind === "carpet" || kind === "stage") {
    for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 16) { g.fillStyle = col(((x + y) / 16) % 2 ? c1 : c2, 0.9 + r() * 0.15); g.fillRect(x, y, 16, 16); }
  } else if (kind === "asphalt" || kind === "concrete" || kind === "ballast") {
    speck(kind === "ballast" ? 2000 : 900, c1, c2, kind === "ballast" ? 3 : 2);
    if (kind === "concrete") for (let i = 0; i < 6; i++) { g.fillStyle = col(c2, 0.6); g.fillRect(0, i * S / 6, S, 1); }
  } else { // sand, grass, dirt, moss, seabed, flesh, glass
    speck(1600, c1, c2, kind === "grass" || kind === "moss" ? 1 : 3);
    if (kind === "grass" || kind === "moss") for (let i = 0; i < 300; i++) { g.fillStyle = col(c2, 1.2); g.fillRect(r() * S, r() * S, 1, 3); }
    if (kind === "sand") for (let i = 0; i < 10; i++) { g.strokeStyle = col(c2, 1.1); g.beginPath(); const y = r() * S; g.moveTo(0, y); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin(x * 0.1 + i) * 4); g.stroke(); }
    if (kind === "glass") for (let i = 0; i <= S; i += 32) { g.fillStyle = col(0xd8c8ff, 1); g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); }
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * S, r() * S, 1, 1); }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(reps, reps); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const GROUND = {
  stone: [0x5a5a62, 0x46464e], tile: [0xc8c0b0, 0x9a9488], planks: [0x6a4428, 0x5a3820], slats: [0x7a5030, 0x5a3820], marble: [0xe0dcd4, 0xb8b0a4],
  cobble: [0x7a7468, 0x5a5650], dirt: [0x5a4430, 0x4a3828], sand: [0xd8c08a, 0xc0a470], grass: [0x4a7a3a, 0x3a6a30], moss: [0x4a5a3a, 0x3a4a30],
  concrete: [0x8a8a88, 0x7a7a78], asphalt: [0x3a3a3e, 0x2e2e32], metal: [0x4a4a52, 0x3a3a42], carpet: [0x8a1a2a, 0x7a1424], ballast: [0x5a5650, 0x3a3834],
  seabed: [0x4a6a6a, 0x3a5a5a], glass: [0x3a2a5a, 0x2a1a4a], flesh: [0x8a3a3a, 0x6a2a2a], stage: [0x1a1a24, 0x2a2a34], split: [0x4a7a3a, 0x3a6a30],
};

// ---------- sky ----------
const SKY = {
  underground: [0x0a0808, 0x14100c], void: [0x06040c, 0x1a0e2a], stars: [0x06061a, 0x12122a], nebula: [0x120624, 0x3a1030], night: [0x060a18, 0x142030],
  day: [0x4a8ad8, 0xbfe0f0], dusk: [0x2a2a5a, 0xe89a6a], jungle: [0x3a6a6a, 0xa8c8a0], fog: [0x6a7070, 0x9aa0a0], storm: [0x141822, 0x3a4050], water: [0x02182a, 0x0a4a6a], dome: [0x5a9ad8, 0xe8e0c8],
};
export function skyDome(kind, scene, anim, R) {
  const cols = SKY[kind] || SKY.underground;
  const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128;
  const g = cv.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#" + new THREE.Color(cols[0]).getHexString()); gr.addColorStop(1, "#" + new THREE.Color(cols[1]).getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const skyM = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })); skyM.userData.noCollide = true; scene.add(skyM);
  const r = rng(R | 0);
  if (["stars", "nebula", "night", "void", "storm"].includes(kind)) {
    const n = 800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, b = Math.acos(r() * 0.95), rr = R * 0.95; pos.set([Math.cos(a) * Math.sin(b) * rr, Math.cos(b) * rr, Math.sin(a) * Math.sin(b) * rr], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: kind === "void" ? 0xb48aff : 0xffffff, size: 1.4, sizeAttenuation: false, fog: false })));
  }
  if (kind === "nebula") { // the third floor's red sun and nebula sky
    const sun = new THREE.Mesh(new THREE.SphereGeometry(R * 0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3a1a, fog: false })); sun.position.set(-R * 0.5, R * 0.35, -R * 0.6); scene.add(sun);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(R * (0.15 + i * 0.03), 12, 8), new THREE.MeshBasicMaterial({ color: [0x6a1a6a, 0x3a1a8a, 0x8a1a3a][i % 3], transparent: true, opacity: 0.08, fog: false, depthWrite: false })); c.position.set((i - 2) * R * 0.3, R * 0.6, -R * 0.5); scene.add(c); }
  }
  if (kind === "day" || kind === "dome" || kind === "jungle") {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(R * 0.04, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff4c8, fog: false })); sun.position.set(R * 0.4, R * 0.6, -R * 0.5); scene.add(sun);
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
    for (let i = 0; i < 10; i++) { const cl = new THREE.Group(); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(R * 0.03, 8, 6), cm); p.position.set(k * R * 0.025, (r() - .5) * R * 0.01, (r() - .5) * R * 0.02); cl.add(p); } const a = r() * Math.PI * 2; cl.position.set(Math.cos(a) * R * 0.7, R * (0.3 + r() * 0.3), Math.sin(a) * R * 0.7); scene.add(cl); const x0 = cl.position.x; anim.push(t => { cl.position.x = x0 + Math.sin(t * 0.02 + i) * R * 0.1; }); }
  }
  if (kind === "dome") { // the fifth floor's bubbles have a glass sky
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.6, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass(0xaad8ff, 0.1)));
    const rm = new THREE.MeshStandardMaterial({ color: 0xc8d8e8, metalness: 0.6, roughness: 0.3 });
    for (let i = 0; i < 8; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(R * 0.6, 0.15, 4, 40, Math.PI), rm); rib.rotation.y = i / 8 * Math.PI; scene.add(rib); }
  }
  if (kind === "storm") { const flash = new THREE.AmbientLight(0xa8c8ff, 0); scene.add(flash); anim.push(t => { flash.intensity = Math.sin(t * 2.3) > 0.93 ? 2 : 0; }); }
  if (kind === "water") { const bm = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5 }); for (let i = 0; i < 30; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.15 + r() * 0.2, 6, 5), bm); const x = (r() - .5) * R * 0.4, z = (r() - .5) * R * 0.4, o = r() * 20; scene.add(b); anim.push(t => b.position.set(x + Math.sin(t + o) * 0.4, (t * 1.5 + o) % 20, z)); } }
}

// ---------- light presets ----------
const LIGHT = {
  warm: [0xffe8c8, 0x2a1a10, 0.6, 0xffc890, 1.4, 0xff9a4a], bright: [0xffffff, 0x4a4a4a, 0.9, 0xffffff, 1.6, 0xfff0d8],
  cold: [0xdfe8ff, 0x2a2a38, 0.75, 0xe0ecff, 1.3, 0x8ab0ff], red: [0xffa898, 0x3a1810, 0.85, 0xffa080, 1.6, 0xff4a2a],
  green: [0xc8ffc0, 0x1a2a10, 0.85, 0xc8ffb0, 1.5, 0x6aff4a], teal: [0xc0fff4, 0x102a2a, 0.85, 0xb0fff0, 1.5, 0x3ad8c8],
  purple: [0xe0c8ff, 0x201428, 0.8, 0xd8c0ff, 1.4, 0xb48aff], orange: [0xffd8a8, 0x2a1a10, 0.8, 0xffb878, 1.5, 0xff7a2a],
  torch: [0xffe0b8, 0x2a1a10, 0.75, 0xffc890, 1.3, 0xff8a3a], club: [0xffb8e8, 0x2a2440, 0.95, 0xe8d0ff, 1.2, 0xff3ab0],
  show: [0xffffff, 0x1a1a2a, 0.5, 0xffffff, 0.9, 0x6ab0ff], night: [0xa8b8e8, 0x141420, 0.75, 0xb8c8ff, 1.0, 0x6a8aff],
  day: [0xdfefff, 0x6a5a3a, 1.0, 0xfff4d8, 2.2, 0xffffff], dusk: [0xffc8a8, 0x2a1a2a, 0.7, 0xffa870, 1.6, 0xff8a6a],
  fog: [0xd8e0e0, 0x4a4a4a, 0.9, 0xe8f0f0, 1.0, 0xd8e0e0], underwater: [0x6ad8ff, 0x02121a, 0.7, 0x8ae8ff, 1.0, 0x3ab0e8],
  storm: [0xa8b8d0, 0x202028, 0.75, 0xc8d8f0, 1.1, 0x6a8aff],
};
const FOG = { day: 0xbfd8e8, dome: 0xe0d8c0, jungle: 0x8aa890, dusk: 0x6a4a5a, fog: 0x9aa0a0, water: 0x0a3a5a, nebula: 0x2a1028, night: 0x101828, storm: 0x2a3040, void: 0x0c0818, stars: 0x0a0a1a };
const OPEN = new Set(["none", "palisade", "wallring"]);
const shadowed = p => { p.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return p; };

export function buildRoom(room, floor, idx) {
  const seed = hash(room.name + floor.number + ":" + idx), r = rng(seed);
  const spec = sceneFor(room, floor.number) || fallbackSpec(room);
  const W = spec.w ?? 30, D = spec.d ?? 26, H = spec.h ?? 8, open = OPEN.has(spec.shell);
  const scene = new THREE.Scene(), anim = [];
  const skyKind = spec.sky ?? (open ? "day" : "underground");
  const fogC = spec.fog ?? FOG[skyKind] ?? 0x0c0a08, M = Math.max(W, D);
  scene.background = new THREE.Color(fogC);
  scene.fog = new THREE.Fog(fogC, M * (open ? 1.2 : 1.6), M * (open ? 3.2 : 4));
  skyDome(skyKind, scene, anim, M * 2.8);

  // lights
  const L = LIGHT[spec.light] || LIGHT.warm;
  scene.add(new THREE.HemisphereLight(L[0], L[1], L[2]));
  const key = new THREE.DirectionalLight(L[3], L[4]); key.position.set(W * 0.5, H * 2 + 18, D * 0.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = sc.bottom = -M * 0.75; sc.right = sc.top = M * 0.75; sc.far = 220; key.shadow.bias = -0.0005;
  scene.add(key);
  const fill = new THREE.PointLight(L[5], 1.4, M * 1.4, 1.2); fill.position.set(0, H * 0.8, 0); scene.add(fill);
  if (spec.light === "club") { const disco = new THREE.PointLight(0xff3ab0, 3, 34, 1.2); disco.position.set(0, 6, 0); scene.add(disco); anim.push(t => disco.color.setHSL((t * 0.15) % 1, 0.9, 0.55)); }

  // ground
  const gk = spec.ground ?? "stone", gc = spec.gc ?? GROUND[gk] ?? GROUND.stone;
  if (gk === "sky" || gk === "void") { /* nothing underfoot: the scene floats */ }
  else if (gk === "water") {
    scene.add(makeProp("water", { w: M * 2.4, d: M * 2.4, c: 0x2a5a6a }, r, anim));
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(M * 2.4, M * 2.4), std(0x2a3a2a)); bed.rotation.x = -Math.PI / 2; bed.position.y = -1.2; scene.add(bed);
  } else {
    const mat = new THREE.MeshStandardMaterial({ map: canvasTex(gk, gc[0], gc[1], seed, Math.max(2, Math.round((open ? M * 2.4 : M) / 6))), roughness: gk === "marble" || gk === "tile" || gk === "glass" ? 0.4 : 0.95, metalness: gk === "metal" || gk === "glass" ? 0.4 : 0 });
    const round = spec.shell === "ring" || spec.shell === "pit";
    const geo = open ? new THREE.CircleGeometry(M * 1.2, 48) : round ? new THREE.CircleGeometry(M / 2 + (spec.shell === "pit" ? 7 : 6), 48) : new THREE.PlaneGeometry(W, D);
    if (open) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i)); }
    const gnd = new THREE.Mesh(geo, mat); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; scene.add(gnd);
    if (gk === "split") { const beach = new THREE.Mesh(new THREE.PlaneGeometry(6, M * 2.4), std(0xe8d8a8)); beach.rotation.x = -Math.PI / 2; beach.position.set(-2, 0.02, 0); scene.add(beach); }
    if (open && ["sand", "grass", "dirt", "moss", "seabed", "cobble", "split"].includes(gk)) { // low hills on the horizon
      const hm = std(new THREE.Color(gc[1]).multiplyScalar(0.85).getHex());
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + r(), d = M * (0.85 + r() * 0.3); const hill = new THREE.Mesh(new THREE.SphereGeometry(6 + r() * 8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm); hill.scale.y = 0.35 + r() * 0.4; hill.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); hill.receiveShadow = true; scene.add(hill); }
    }
  }

  buildShell(scene, spec, W, D, H, r, anim, seed);

  // set pieces
  for (const [type, x, z, opts, ry] of spec.i || []) {
    const p = makeProp(type, opts || {}, r, anim); if (!p) continue;
    p.position.set(x, 0, z); if (ry) p.rotation.y = ry; scene.add(shadowed(p));
  }
  // scattered pieces keep to the edges so the middle stays clear
  for (const [type, n, spread, opts] of spec.s || []) {
    for (let k = 0; k < n; k++) {
      let x, z, tries = 0;
      do { const a = r() * Math.PI * 2, d = (open ? M * 0.5 : spread * 0.5) * (0.8 + r() * 0.5); x = Math.cos(a) * d * (open ? 1 : W / M); z = Math.sin(a) * d * (open ? 1 : D / M); tries++; } while (!open && (Math.abs(x) > W / 2 - 1.5 || Math.abs(z) > D / 2 - 1.5) && tries < 20);
      const p = makeProp(type, { ...(opts || {}) }, r, anim); if (!p) continue;
      p.position.set(x, 0, z); p.rotation.y = r() * Math.PI * 2; scene.add(shadowed(p));
    }
  }
  // drifting motes
  const dn = 160, dp = new Float32Array(dn * 3); for (let i = 0; i < dn; i++) dp.set([(r() - .5) * W, r() * H, (r() - .5) * D], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: skyKind === "water" ? 0xbfe8ff : 0xffe8c8, size: 0.05, transparent: true, opacity: 0.35, depthWrite: false })); scene.add(dust);
  anim.push(t => { dust.rotation.y = t * 0.01; dust.position.y = Math.sin(t * 0.3) * 0.3; });

  detailize(scene, { scale: 1.1 });
  return { scene, anim, size: M, height: H, open, theme: spec.shell, W, D };
}

// ---------- shells ----------
function buildShell(scene, spec, W, D, H, r, anim, seed) {
  const wc = spec.wall ?? 0x6a6a72, dark = k => new THREE.Color(wc).multiplyScalar(k).getHex();
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const brick = () => new THREE.MeshStandardMaterial({ map: canvasTex("brick", wc, dark(0.75), seed + 1, 3), roughness: 0.95 });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  switch (spec.shell) {
    case "walls": case "station": case "ruinwalls": {
      const m = brick(), t = 0.6;
      if (spec.shell === "ruinwalls") { // broken walls open to the sky
        for (let x = -W / 2; x < W / 2; x += 2) { const h = H * (0.3 + r() * 0.7); add(box(2, h, t, m), x + 1, h / 2, -D / 2); }
        for (const s of [-1, 1]) for (let z = -D / 2; z < D / 2; z += 2) { if (r() < 0.25) continue; const h = H * (0.15 + r() * 0.6); add(box(t, h, 2, m), s * W / 2, h / 2, z + 1); }
        break;
      }
      add(box(W, H, t, m), 0, H / 2, -D / 2);
      add(box(t, H, D, m), -W / 2, H / 2, 0); add(box(t, H * 0.45, D, m), W / 2, H * 0.225, 0); // the near side is cut low so the room can be seen
      add(box(W + t, 0.4, 0.5, std(dark(0.6))), 0, 0.2, -D / 2 + 0.5);
      for (let x = -W / 2 + 4; x < W / 2 - 2; x += 6) add(box(0.8, H, 0.5, std(dark(0.8))), x, H / 2, -D / 2 + 0.5);
      if (spec.beams) for (let x = -W / 2 + 3; x < W / 2; x += 5) add(box(0.3, 0.4, D, std(0x3a2414)), x, H - 0.2, 0);
      // a moulding along the top of the walls
      add(box(W, 0.5, 0.8, std(dark(0.65))), 0, H - 0.25, -D / 2 + 0.4); add(box(0.8, 0.5, D, std(dark(0.65))), -W / 2 + 0.4, H - 0.25, 0);
      if (spec.banners) for (const x of [-W / 4, W / 4]) add(box(2, 5, 0.1, std(0x2a3a6a)), x, H - 3.2, -D / 2 + 0.4);
      if (spec.shell === "station") { // platform edge, track pit, line stripe and signs
        const line = spec.line ?? 0xc83a3a;
        add(box(W, 0.3, 0.3, glow(line, 1)), 0, 2.2, -D / 2 + 0.4);
        add(box(W, 0.06, 0.4, std(0xe8d040)), 0, 0.03, D / 2 - 4.3);
        const pit = box(W, 0.1, 4, std(0x1a1a1e)); add(pit, 0, -1.1, D / 2 - 2);
        add(box(W, 1.1, 0.2, std(0x5a5a5a)), 0, -0.55, D / 2 - 4);
        const rails = makeProp("rails", { l: W }, r, []); rails.rotation.y = Math.PI / 2; rails.position.set(0, -1.05, D / 2 - 2); scene.add(rails);
        for (let x = -W / 2 + 3; x < W / 2; x += 8) add(box(2.6, 0.7, 0.1, glow(line, 0.6)), x, 4.5, -D / 2 + 0.4);
      }
      break;
    }
    case "tunnel": { // a long arched hall, drawn as a cut-away
      const m = brick(); m.side = THREE.BackSide;
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, D, 28, 1, true, Math.PI / 2, Math.PI), m);
      vault.rotation.x = Math.PI / 2; vault.scale.z = H / (W / 2); add(vault, 0, 0, 0);
      add(box(W, H, 0.6, brick()), 0, H / 2, -D / 2);
      for (let z = -D / 2 + 3; z < D / 2; z += 5) { const rib = new THREE.Mesh(new THREE.TorusGeometry(W / 2 - 0.1, 0.25, 4, 20, Math.PI), std(dark(0.6), { side: THREE.BackSide })); rib.scale.y = H / (W / 2); add(rib, 0, 0, z); }
      break;
    }
    case "cave": { // rough rock walls with a half ceiling and stalactites
      const m = std(wc);
      for (let i = 0; i < 46; i++) {
        const a = Math.PI + Math.PI * (0.02 + 0.96 * (i / 45)), rx = W / 2 * (0.95 + r() * 0.12), rz = D / 2 * (0.95 + r() * 0.12), s = 2 + r() * 3.5;
        add(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), m), Math.cos(a) * rx, s * 0.6 + r() * H * 0.5, Math.sin(a) * rz, r() * 3);
        if (r() < 0.6) add(new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.8, 0), m), Math.cos(a) * rx * 0.96, s * 0.4, Math.sin(a) * rz * 0.96, r() * 3);
      }
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -D / 2 + 2 + i * (D / 6); const sz = 2 + r() * 2.5; add(new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), m), s * (W / 2 + 0.5), sz * 0.5, z); }
      for (let i = 0; i < 18; i++) { const st = new THREE.Mesh(new THREE.ConeGeometry(0.4 + r() * 0.5, 2 + r() * 3, 6), m); st.rotation.x = Math.PI; add(st, (r() - .5) * W * 0.9, H - 0.5 - r(), -D / 2 + r() * D * 0.45); }
      for (let i = 0; i < 14; i++) { const x = (r() - .5) * W * 0.9, z = (r() - .5) * D * 0.9; if (Math.hypot(x, z) < 9) continue; add(new THREE.Mesh(new THREE.ConeGeometry(0.3 + r() * 0.4, 1 + r() * 2, 6), m), x, 0.6, z); }
      const ceil = new THREE.Mesh(new THREE.SphereGeometry(M2(W, D), 20, 10, Math.PI, Math.PI, 0, Math.PI / 2), std(dark(0.7), { side: THREE.BackSide }));
      ceil.scale.set(W / 2 / M2(W, D), (H + 1) / M2(W, D), D / 2 / M2(W, D)); add(ceil, 0, 0, 0);
      break;
    }
    case "railcar": { // the inside of a subway car, roof left off
      const c = wc;
      add(box(W, 0.3, D, std(0x5a5a62)), 0, 0.15, 0);
      for (const s of [-1, 1]) {
        add(box(0.3, s < 0 ? H : H * 0.5, D, std(c)), s * W / 2, (s < 0 ? H : H * 0.5) / 2, 0);
        for (let z = -D / 2 + 2; z < D / 2 - 1; z += 3) { if (s < 0) add(box(0.32, 1.1, 1.8, glass(0x8ad0ff, 0.5)), s * W / 2, H * 0.62, z); add(box(1, 0.5, 2.4, std(0x3a5a8a)), s * (W / 2 - 0.7), 0.7, z); }
      }
      add(box(W, H, 0.3, std(c)), 0, H / 2, -D / 2);
      for (let z = -D / 2 + 3; z < D / 2; z += 4) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, H, 6), std(0xb8c0cc, { metalness: 0.7, roughness: 0.3 })), 0, H / 2, z); add(box(0.6, 0.1, 2, glow(0xfff0c0, 1.2)), 0, H - 0.1, z); }
      break;
    }
    case "pit": { // a sunken fighting pit with stepped earth seating
      for (let k = 0; k < 4; k++) {
        const R0 = W / 2 + k * 1.6, h = 1.2 + k * 1.1;
        add(new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, h, 40, 1, true, Math.PI * 0.85, Math.PI * 1.3), std(wc, { side: THREE.DoubleSide })), 0, h / 2, 0);
        const step = new THREE.Mesh(new THREE.RingGeometry(R0, R0 + 1.6, 40, 1, Math.PI * 0.85 - Math.PI / 2, Math.PI * 1.3), std(dark(1.15), { side: THREE.DoubleSide })); step.rotation.x = -Math.PI / 2; step.rotation.z = 0; add(step, 0, h, 0);
      }
      break;
    }
    case "ring": { // a round arena wall with tiers of seats behind it
      const m = brick(); m.side = THREE.DoubleSide;
      add(new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, H, 48, 1, true, Math.PI * 0.8, Math.PI * 1.4), m), 0, H / 2, 0);
      for (let k = 0; k < 4; k++) { // stepped seating: a riser and a tread per row
        const R0 = W / 2 + k * 1.4, y = H + k * 0.8;
        add(new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 0.8, 48, 1, true, Math.PI * 0.8, Math.PI * 1.4), std(0x6a5a4a, { side: THREE.DoubleSide })), 0, y + 0.4, 0);
        const tread = new THREE.Mesh(new THREE.RingGeometry(R0, R0 + 1.4, 48, 1, Math.PI * 0.8 - Math.PI / 2, Math.PI * 1.4), std(0x8a7a68, { side: THREE.DoubleSide })); tread.rotation.x = -Math.PI / 2; add(tread, 0, y + 0.8, 0);
      }
      break;
    }
    case "wallring": { // a walled town: stone ring with towers and a gap for the gate
      const m = brick(), R = Math.max(W, D) / 2;
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * Math.PI * 2; if (i === 7) continue;
        add(box(R * 2 * Math.PI / 28 + 0.3, 4, 1, m), Math.cos(a) * R, 2, Math.sin(a) * R, -a + Math.PI / 2);
        if (i % 4 === 1) { const t = makeProp("tower", { h: 7, r: 1.3, c: wc, roofc: 0x8a5a3a }, r, anim); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); scene.add(shadowed(t)); }
      }
      break;
    }
    case "palisade": { // a ring of sharpened logs with a gap for the way in
      const R = Math.max(W, D) / 2;
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (i === 4) continue; const p = makeProp("palisade", { l: R * 2 * Math.PI / 16 + 0.4 }, r, anim); p.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); p.rotation.y = -a + Math.PI / 2; scene.add(shadowed(p)); }
      break;
    }
    case "glass": { // a glowing glass pod
      const gm = glass(0xc8a8ff, 0.14), edge = glow(0xb48aff, 1.4);
      add(box(W, H, 0.1, gm), 0, H / 2, -D / 2); add(box(0.1, H, D, gm), -W / 2, H / 2, 0); add(box(0.1, H, D, gm), W / 2, H / 2, 0);
      for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) add(box(0.15, H, 0.15, edge), x, H / 2, z);
      add(box(W, 0.15, 0.15, edge), 0, H, -D / 2); add(box(W, 0.15, 0.15, edge), 0, H, D / 2); add(box(0.15, 0.15, D, edge), -W / 2, H, 0); add(box(0.15, 0.15, D, edge), W / 2, H, 0);
      break;
    }
    default: break; // open air
  }
}
const M2 = (W, D) => Math.max(W, D) / 2;

// A plain scene for any room without a written description, varied by kind.
function fallbackSpec(room) {
  const k = room.kind, base = { shell: "walls", w: 26, d: 22, h: 7, ground: "stone", sky: "underground", light: "warm", i: [] };
  if (k === "boss room") return { ...base, shell: "cave", light: "red", i: [["dais", 0, -6, {}], ["runes", 0, 0, { r: 6 }], ["brazier", -6, -6, {}], ["brazier", 6, -6, {}], ["bones", 0, 4, { spread: 10 }]] };
  if (k === "safe room") return { ...base, ground: "tile", light: "bright", i: [["counter", 0, -6, {}], ["table", -4, 1, {}], ["table", 4, 1, {}], ["tv3", 0, -10.4, {}]] };
  if (k === "stairwell") return { ...base, light: "cold", i: [["stairs", 0, -3, {}]] };
  if (k === "settlement") return { ...base, shell: "none", ground: "dirt", sky: "day", light: "day", i: [["fountain", 0, 0, {}]], s: [["house", 10, 30, {}]] };
  return { ...base, i: [["crates", 6, 4, {}], ["torch", -10, -8, {}], ["torch", 10, -8, {}]] };
}

export function openRoom(container, room, floor, idx) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  const { scene, anim, size, height, open, theme, W, D } = buildRoom(room, floor, idx);
  let walker = null, onWalkState = null;
  const k = size / 30;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, size * 10);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = 3; controls.maxDistance = 80 * k;
  const target = new THREE.Vector3(0, Math.min(3, height * 0.3), -1);
  controls.target.copy(target);
  const homePos = () => { const far = camera.aspect < 0.8 ? 1.5 : 1; return new THREE.Vector3(19 * far * k, 17 * far * k, 25 * far * k); };
  let fly = null;
  const flyTo = (p, t, ms = 1200) => fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: p, t1: t, s: performance.now(), ms };
  function resize() { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h, false); renderer.domElement.style.width = w + "px"; renderer.domElement.style.height = h + "px"; camera.aspect = w / h; camera.fov = walker ? (camera.aspect < 0.8 ? 80 : 70) : camera.aspect < 0.8 ? 70 : 55; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  camera.position.copy(homePos()).multiplyScalar(1.8);
  flyTo(homePos(), target.clone(), 1600);
  renderer.domElement.addEventListener("pointerdown", () => fly = null);
  let raf; const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame); const t = clock.getElapsedTime();
    if (fly) { const q = Math.min(1, (performance.now() - fly.s) / fly.ms), e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (q >= 1) fly = null; }
    if (walker) walker.update(clock.getDelta ? Math.min(0.05, t - (frame.last ?? t)) : 0.016); else controls.update(); frame.last = t;
    for (const f of anim) f(t); renderer.render(scene, camera);
  }
  frame();
  const views = [() => homePos(), () => new THREE.Vector3(0, 34 * k, 0.1), () => new THREE.Vector3(-17 * k, 6, 13 * k), () => new THREE.Vector3(0, 4.5, 14 * k)];
  let vi = 0;
  return {
    theme: open ? "open" : theme,
    zoom(f) { const d = camera.position.clone().sub(controls.target).multiplyScalar(f), len = d.length(); if (len < controls.minDistance || len > controls.maxDistance) return; camera.position.copy(controls.target).add(d); },
    home() { vi = 0; flyTo(homePos(), target.clone()); },
    startWalk() { if (walker) return; fly = null; controls.enabled = false; camera.fov = camera.aspect < 0.8 ? 80 : 70; camera.updateProjectionMatrix(); const eye = figureEye("crawler", 1.6); walker = createWalker({ camera, dom: renderer.domElement, root: scene, start: new THREE.Vector3(0, 0.2, open ? M2(W, D) * 0.6 : D / 2 - 1.5), yaw: 0, eye, speed: 3.6, minY: -20, avatar: makeFigure("crawler", eye), onState: st => onWalkState && onWalkState(st) }); onWalkState && onWalkState({ flying: false, third: true }); },
    jump() { walker && walker.jump(); }, toggleFly() { walker && walker.toggleFly(); }, toggleView() { walker && walker.toggleView(); }, setFlyAxis(v) { walker && walker.setFlyAxis(v); }, onState(fn) { onWalkState = fn; },
    exitWalk() { if (!walker) return; walker.dispose(); walker = null; controls.enabled = true; resize(); camera.position.copy(homePos()); controls.target.copy(target); },
    setStick(x, y) { walker && walker.setStick(x, y); },
    get walking() { return !!walker; },
    nextView() { vi = (vi + 1) % views.length; flyTo(views[vi](), new THREE.Vector3(0, vi === 3 ? 3.5 : 1.5, -2)); },
    dispose() { if (walker) walker.dispose(); cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); scene.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); }); renderer.dispose(); renderer.domElement.remove(); },
  };
}
