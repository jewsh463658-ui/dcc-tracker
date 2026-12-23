// Full-screen, original, stylized 3D maps of each dungeon floor, built in code from the wiki's
// descriptions of each floor's layout. Rooms are clickable: tap one to fly to it, then "Enter"
// to walk into a small diorama of that room. Nothing here copies maps or art from the books or wiki.
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { GEN, FLOOR_GEN } from "./floorgen.js";
import { buildRoom } from "./room3d.js";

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
  if (/[?&]debug/.test(location.search)) window.__floorDebug = { camera, controls, scene };

  let mode = "map", current = -1, inside = null, insideAnim = [], fly = null; const genAnim = gen.anim || [];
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
    { const built = buildRoom(floor.rooms[i], floor, i); inside = built.scene; insideAnim = built.anim; }
    mode = "room"; labels.style.display = "none";
    controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 3; controls.maxDistance = 45;
    camera.position.set(0, 2.5, 14); controls.target.set(0, 2, 0);
    const far = camera.aspect < 0.8 ? 1.35 : 1;
    flyTo(new THREE.Vector3(11 * far, 11 * far, 16 * far), new THREE.Vector3(0, 1.5, -1), 1300);
    onSelect && onSelect(i, "room");
  }
  function exitRoom() {
    if (mode !== "room") return;
    mode = "map"; labels.style.display = ""; disposeScene(inside); inside = null; insideAnim = [];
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
    const sc = mode === "room" ? inside : scene, tt = now / 1000;
    for (const fn of (mode === "room" ? insideAnim : genAnim)) fn(tt, dt);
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
