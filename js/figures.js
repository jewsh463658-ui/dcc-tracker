// Walking figures: small original low-poly people and creatures to walk as in street view.
// They are generic types (a crawler, a cat, a goblin and so on), not any character from the books.
import * as THREE from "three";

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
const B = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const C = (rt, rb, h, m, s = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);
const S = (r, m) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m);
const put = (g, o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };

export const FIGURES = [
  { id: "crawler", name: "Crawler", note: "A plain human in boots and a work jacket", swatch: "#7a5a3a", eyeK: 1 },
  { id: "cat", name: "Cat", note: "A grey tabby, low to the ground", swatch: "#8a8a8a", eyeK: 0.42 },
  { id: "goblin", name: "Goblin", note: "Short, green and ragged", swatch: "#4f8a3a", eyeK: 0.72 },
  { id: "knight", name: "Knight", note: "Plate armour and a helmet", swatch: "#a8b0b8", eyeK: 1.05 },
  { id: "mage", name: "Mage", note: "A hooded robe and a glowing staff", swatch: "#5a3a8a", eyeK: 1 },
  { id: "robot", name: "Robot", note: "A boxy metal walker", swatch: "#6a8aa8", eyeK: 1.1 },
];

// Builds a figure standing on y = 0, about `eye / 0.92` tall, facing -z. Returns the group with
// userData.animate(t, speed01) for a simple walk cycle.
export function makeFigure(id, eye) {
  const f = FIGURES.find(x => x.id === id) || FIGURES[0];
  const g = new THREE.Group(), legs = [], arms = [];
  const H = 1.75; // built at human size, then scaled
  const leg = (x, m, len = 0.82, w = 0.16) => { const p = new THREE.Group(); p.position.set(x, len, 0); put(p, B(w, len, w, m), 0, -len / 2, 0); g.add(p); legs.push(p); return p; };
  const arm = (x, m, y = 1.42, len = 0.62, w = 0.12) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, B(w, len, w, m), 0, -len / 2, 0); g.add(p); arms.push(p); return p; };
  if (f.id === "cat") {
    const fur = M(0x8a8a8a), dark = M(0x4a4a4e), pale = M(0xd8d4cc);
    put(g, B(0.34, 0.3, 0.75, fur), 0, 0.42, 0);
    for (let i = 0; i < 4; i++) put(g, B(0.36, 0.05, 0.08, dark), 0, 0.58, -0.25 + i * 0.16); // stripes
    put(g, B(0.32, 0.28, 0.3, fur), 0, 0.62, -0.45); put(g, B(0.16, 0.1, 0.1, pale), 0, 0.55, -0.62);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), fur); put(g, ear, s * 0.1, 0.82, -0.45); put(g, S(0.03, M(0x1a1a1a)), s * 0.08, 0.66, -0.61); }
    const tail = new THREE.Group(); tail.position.set(0, 0.5, 0.36); put(tail, C(0.04, 0.05, 0.6, fur, 6), 0, 0.28, 0.1).rotation.x = 0.5; g.add(tail);
    for (const [x, z] of [[-0.11, -0.28], [0.11, -0.28], [-0.11, 0.28], [0.11, 0.28]]) { const p = new THREE.Group(); p.position.set(x, 0.3, z); put(p, B(0.08, 0.3, 0.08, fur), 0, -0.15, 0); g.add(p); legs.push(p); }
    g.userData.animate = (t, v) => { legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * v); tail.rotation.z = Math.sin(t * 2) * 0.3; };
    g.scale.setScalar(eye / 0.66);
    return g;
  }
  let skin = 0xc4966f, torso = 0x7a5a3a, pants = 0x3a4a6a, boots = 0x2a1e14, head = null;
  if (f.id === "goblin") { skin = 0x5a8a3a; torso = 0x6a5a3a; pants = 0x4a3a2a; }
  if (f.id === "knight") { skin = 0xa8b0b8; torso = 0xa8b0b8; pants = 0x8a9098; boots = 0x6a7078; }
  if (f.id === "mage") { torso = 0x4a2a7a; pants = 0x4a2a7a; boots = 0x2a1a3a; }
  if (f.id === "robot") { skin = 0x6a8aa8; torso = 0x5a7a98; pants = 0x4a5a6a; boots = 0x3a3a44; }
  const metal = f.id === "knight" || f.id === "robot";
  const mT = M(torso, metal ? { metalness: 0.6, roughness: 0.35 } : {}), mP = M(pants, metal ? { metalness: 0.5, roughness: 0.4 } : {}), mS = M(skin, metal ? { metalness: 0.6, roughness: 0.35 } : {}), mB = M(boots);
  leg(-0.1, mP); leg(0.1, mP); legs.forEach(l => put(l, B(0.18, 0.12, 0.26, mB), 0, -0.78, -0.04));
  if (f.id === "mage") put(g, C(0.22, 0.36, 1.0, mT, 10), 0, 0.78, 0); // robe skirt
  put(g, B(0.42, 0.6, 0.24, mT), 0, 1.12, 0);
  if (f.id === "crawler") { put(g, B(0.44, 0.1, 0.26, M(0x5a3a22)), 0, 0.86, 0); put(g, B(0.08, 0.5, 0.02, M(0xd8d0c0)), 0, 1.14, -0.13); }
  arm(-0.27, mT); arm(0.27, mT); arms.forEach(a => put(a, B(0.11, 0.12, 0.11, mS), 0, -0.66, 0));
  head = put(g, f.id === "robot" ? B(0.3, 0.28, 0.28, mS) : B(0.26, 0.28, 0.26, mS), 0, 1.6, 0);
  const eyeM = f.id === "robot" ? new THREE.MeshStandardMaterial({ color: 0x6affff, emissive: 0x6affff, emissiveIntensity: 1.5 }) : M(0x1a1a1a);
  for (const s of [-1, 1]) put(g, B(0.05, 0.04, 0.02, eyeM), s * 0.06, 1.63, -0.135);
  if (f.id === "crawler") put(g, B(0.28, 0.08, 0.28, M(0x4a3020)), 0, 1.76, 0.01);
  if (f.id === "goblin") for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), mS); e.rotation.z = -s * 1.3; put(g, e, s * 0.2, 1.64, 0); }
  if (f.id === "knight") { put(g, B(0.3, 0.06, 0.3, mS), 0, 1.77, 0); put(g, B(0.2, 0.03, 0.02, M(0x1a1a1a)), 0, 1.62, -0.14); put(g, B(0.04, 0.16, 0.2, M(0xb83a3a)), 0, 1.86, 0); }
  if (f.id === "mage") { const hood = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 8), mT); put(g, hood, 0, 1.78, 0.02); const staff = new THREE.Group(); staff.position.set(0.36, 1.1, -0.1); put(staff, C(0.025, 0.025, 1.6, M(0x5a3a22), 6), 0, 0, 0); put(staff, S(0.07, new THREE.MeshStandardMaterial({ color: 0x8ad8ff, emissive: 0x8ad8ff, emissiveIntensity: 2 })), 0, 0.85, 0); g.add(staff); }
  if (f.id === "robot") { put(g, C(0.01, 0.01, 0.25, M(0x9a9a9a), 4), 0, 1.86, 0); put(g, S(0.035, eyeM), 0, 2.0, 0); }
  g.userData.animate = (t, v) => { legs.forEach((l, i) => l.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.7 * v); arms.forEach((a, i) => a.rotation.x = -Math.sin(t * 9 + i * Math.PI) * 0.6 * v); if (head) head.position.y = 1.6 + Math.abs(Math.sin(t * 9)) * 0.02 * v; };
  g.scale.setScalar(eye / (H * 0.92) * (1 / (f.eyeK || 1)) * (f.eyeK || 1));
  return g;
}
export const figureEye = (id, base) => base * ((FIGURES.find(x => x.id === id) || FIGURES[0]).eyeK || 1);
