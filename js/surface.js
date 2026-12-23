// Surface detail for the 3D maps: small greyscale textures drawn in code (brick, stone, planks,
// grass and so on), mapped by world position so they never stretch on scaled boxes, and multiplied
// with each shape's own colour. Everything is generated here; no image files are used.
import * as THREE from "three";

const cache = {};
function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
export function detailTex(kind) {
  if (cache[kind]) return cache[kind];
  const S = 256, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d"), r = rnd(kind.length * 977 + kind.charCodeAt(0));
  const grey = v => { const c = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${c},${c},${c})`; };
  const noise = (n, lo, hi, sz = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = grey(lo + r() * (hi - lo)); g.fillRect(r() * S, r() * S, 1 + r() * sz, 1 + r() * sz); } };
  g.fillStyle = grey(0.92); g.fillRect(0, 0, S, S);
  if (kind === "brick" || kind === "block") {
    const bh = kind === "block" ? 32 : 16, bw = kind === "block" ? 64 : 40;
    g.fillStyle = grey(0.55); g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += bh) for (let x = -bw; x < S + bw; x += bw) { const off = (y / bh) % 2 ? bw / 2 : 0; g.fillStyle = grey(0.82 + r() * 0.2); g.fillRect(x + off + 2, y + 2, bw - 4, bh - 4); }
    noise(2500, 0.6, 1, 2);
    if (kind === "block") for (let i = 0; i < 6; i++) { g.strokeStyle = grey(0.45); g.beginPath(); let x = r() * S, y = r() * S; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 30; y += r() * 20; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === "stone" || kind === "cobble") {
    const n = kind === "cobble" ? 10 : 5, s = S / n; g.fillStyle = grey(0.5); g.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = grey(0.78 + r() * 0.22); if (kind === "cobble") { g.beginPath(); g.ellipse(x * s + s / 2, y * s + s / 2, s * 0.44, s * 0.4, r() * 3, 0, Math.PI * 2); g.fill(); } else g.fillRect(x * s + 2 + (y % 2) * s / 3, y * s + 2, s - 4, s - 4); }
    noise(3000, 0.55, 1, 2);
  } else if (kind === "planks") {
    for (let y = 0; y < S; y += 21) { g.fillStyle = grey(0.78 + r() * 0.2); g.fillRect(0, y, S, 19); g.fillStyle = grey(0.5); g.fillRect(Math.floor(r() * S), y, 2, 19); for (let k = 0; k < 8; k++) { g.fillStyle = grey(0.7 + r() * 0.1); g.fillRect(0, y + r() * 19, S, 1); } }
  } else if (kind === "grass" || kind === "moss") {
    noise(9000, 0.6, 1.0, 1); for (let i = 0; i < 1800; i++) { g.fillStyle = grey(0.7 + r() * 0.35); g.fillRect(r() * S, r() * S, 1, 2 + r() * 4); }
  } else if (kind === "sand") {
    noise(6000, 0.82, 1, 1); for (let i = 0; i < 14; i++) { g.strokeStyle = grey(0.8); g.lineWidth = 2; g.beginPath(); const y = r() * S; for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x * 0.06 + i) * 6); g.stroke(); }
  } else if (kind === "dirt" || kind === "rock") {
    noise(7000, 0.55, 1, 3); for (let i = 0; i < 80; i++) { g.fillStyle = grey(0.5 + r() * 0.2); g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 4, 0, 7); g.fill(); }
  } else if (kind === "metal") {
    g.fillStyle = grey(0.85); g.fillRect(0, 0, S, S); for (let i = 0; i <= S; i += 64) { g.fillStyle = grey(0.5); g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); } for (let x = 8; x < S; x += 64) for (let y = 8; y < S; y += 64) { g.fillStyle = grey(0.6); for (const [dx, dy] of [[0, 0], [48, 0], [0, 48], [48, 48]]) g.fillRect(x + dx, y + dy, 3, 3); } noise(1500, 0.75, 1, 1);
  } else if (kind === "concrete" || kind === "asphalt") {
    noise(10000, kind === "asphalt" ? 0.55 : 0.75, 1, 1); if (kind === "concrete") for (let i = 0; i <= S; i += 128) { g.fillStyle = grey(0.6); g.fillRect(0, i, S, 1); g.fillRect(i, 0, 1, S); }
  } else if (kind === "tile") {
    for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { g.fillStyle = grey(0.86 + r() * 0.12); g.fillRect(x + 1, y + 1, 30, 30); } g.fillStyle = grey(0.6);
  } else if (kind === "bark") {
    for (let x = 0; x < S; x += 3) { g.fillStyle = grey(0.6 + r() * 0.4); g.fillRect(x, 0, 2, S); }
  } else if (kind === "leaves") {
    noise(5000, 0.55, 1, 4);
  } else noise(3000, 0.8, 1, 2); // fine grain for everything else
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return (cache[kind] = t);
}

// World-space ("triplanar") mapping, so a texture keeps its size on boxes of any scale.
export function triplanar(mat, kind, scale = 0.5) {
  if (mat.userData.tri) return mat;
  mat.map = detailTex(kind); mat.userData.tri = true;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTri = { value: scale };
    sh.vertexShader = "varying vec3 vTriP; varying vec3 vTriN;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 triW = vec4(transformed, 1.0); vec3 triN = normal;
      #ifdef USE_INSTANCING
        triW = instanceMatrix * triW; triN = mat3(instanceMatrix) * triN;
      #endif
      triW = modelMatrix * triW; vTriP = triW.xyz; vTriN = normalize(mat3(modelMatrix) * triN);`);
    sh.fragmentShader = "uniform float uTri; varying vec3 vTriP; varying vec3 vTriN;\n" + sh.fragmentShader.replace("#include <map_fragment>", `
      vec3 triB = pow(abs(normalize(vTriN)), vec3(4.0)); triB /= (triB.x + triB.y + triB.z);
      vec4 triC = texture2D(map, vTriP.zy * uTri) * triB.x + texture2D(map, vTriP.xz * uTri) * triB.y + texture2D(map, vTriP.xy * uTri) * triB.z;
      diffuseColor *= triC;`);
  };
  mat.customProgramCacheKey = () => "tri" + kind + scale;
  mat.needsUpdate = true;
  return mat;
}

// Give every plain solid surface in a group a texture: the one it asks for with userData.tex,
// or one guessed from its colour, or a fine grain.
export function detailize(root, { scale = 0.5 } = {}) {
  const seen = new Set();
  root.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh)) return;
    for (const m of [].concat(o.material)) {
      if (!m || seen.has(m) || !m.isMeshStandardMaterial || m.map || m.transparent) continue; seen.add(m);
      if (m.emissive && m.emissiveIntensity > 0.2 && m.emissive.getHex() !== 0) continue;
      const kind = m.userData.tex || guess(m.color);
      triplanar(m, kind, m.userData.texScale ?? scale);
    }
  });
}
function guess(c) {
  const hsl = {}; c.getHSL(hsl);
  if (hsl.s > 0.25 && hsl.h > 0.2 && hsl.h < 0.45) return "grass";
  if (hsl.s > 0.2 && hsl.h > 0.05 && hsl.h < 0.12 && hsl.l < 0.4) return "planks";
  if (hsl.s > 0.3 && hsl.h > 0.1 && hsl.h < 0.16 && hsl.l > 0.5) return "sand";
  return "grain";
}
