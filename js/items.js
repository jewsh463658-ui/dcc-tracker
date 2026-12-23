// Original pixel-art item pictures (96x96) and animated loot boxes (SVG + CSS).
// Every picture is a generic object drawn from the item's type and the colours named in its
// description. Nothing is traced from book covers, fan art or any official artwork.

const N = 96;
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex([r, g, b]) { return "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const OUT = "#120a1a";

class Grid {
  constructor() { this.p = new Array(N * N).fill(null); }
  dot(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < N && y < N && c) this.p[y * N + x] = c; }
  get(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.p[y * N + x]; }
  shade(c, l, x, y) { const t = l + (BAYER[y & 3][x & 3] / 16 - .5) * .25; return t > .55 ? mix(c, "#fff8e0", .42) : t > .2 ? mix(c, "#fff8e0", .16) : t > -.2 ? c : t > -.55 ? mix(c, "#140a20", .32) : mix(c, "#140a20", .58); }
  ell(cx, cy, rx, ry, c, flat) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry, d = nx * nx + ny * ny;
      if (d <= 1) this.dot(x, y, flat ? c : this.shade(c, -(nx * .6 + ny * .75) - (d > .8 ? .2 : 0), x, y));
    }
  }
  rect(x0, y0, w, h, c, flat) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++)
      this.dot(x, y, flat ? c : this.shade(c, .45 - (x - x0) / w * .8 - (y - y0) / h * .35, x, y));
  }
  poly(pts, c, flat) {
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    const xs = pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (let y = y0; y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y + .5) !== (yj > y + .5) && x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) this.dot(x, y, flat ? c : this.shade(c, .4 - (x - x0) / (x1 - x0 + 1) * .8 - (y - y0) / (y1 - y0 + 1) * .3, x, y));
    }
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.dot(x + a - (t >> 1), y + b - (t >> 1), c); }
  }
  outline() {
    const add = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!this.get(x, y) && (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1))) add.push([x, y]);
    for (const [x, y] of add) this.dot(x, y, OUT);
  }
}

// colour words in an item's description, mapped to a palette
const COLOURS = [["gold", "#e8b53a"], ["silver", "#c8ccd6"], ["copper", "#c8743a"], ["bronze", "#b0703a"], ["brass", "#c8a24a"], ["amethyst", "#9a5ad0"], ["purple", "#8a4ac8"],
  ["red", "#c83a3a"], ["crimson", "#a8203a"], ["blue", "#3a6ac8"], ["green", "#4a9a4a"], ["black", "#2a2430"], ["dark", "#3a3044"], ["white", "#ece8e0"], ["pink", "#e88ab0"],
  ["orange", "#e8803a"], ["yellow", "#e8d04a"], ["grey", "#8a8a96"], ["gray", "#8a8a96"], ["brown", "#7a5030"], ["leather", "#7a5030"], ["wicker", "#c8a060"], ["wood", "#8a5a30"],
  ["glass", "#bfe6f0"], ["crystal", "#bfe6f0"], ["steel", "#a8b0bc"], ["metal", "#a0a8b4"], ["iron", "#7a808a"], ["troll", "#7a8a70"], ["bone", "#e8dcc0"], ["glow", "#9af0ff"]];
function colourOf(text, fallback) { const t = (text || "").toLowerCase(); for (const [w, c] of COLOURS) if (new RegExp("\\b" + w).test(t)) return c; return fallback; }
const RARITY = { common: "#9aa0aa", uncommon: "#5ac85a", rare: "#4a8ae8", epic: "#a85ae8", legendary: "#ff9a3a", celestial: "#b48aff", unique: "#ff5a8a", platinum: "#cfe6f0", gold: "#e8b53a", silver: "#c8ccd6", bronze: "#b0703a" };
export function rarityColour(r) { const t = (r || "").toLowerCase(); for (const k in RARITY) if (t.includes(k)) return RARITY[k]; return "#7a6f96"; }

function kindOf(g) {
  const t = (g.type + " " + g.name).toLowerCase();
  const has = (...w) => w.some(x => t.includes(x));
  if (has("vehicle", "chopper", "bike", "biplane", "car", "tank", "train")) return "vehicle";
  if (has("tattoo")) return "tattoo";
  if (has("potion", "elixir", "brew")) return "potion";
  if (has("scroll")) return "scroll";
  if (has("book", "tome", "cookbook", "spellbook", "manual")) return "book";
  if (has("bomb", "explosive", "dynamite", "grenade", "jug")) return "bomb";
  if (has("ring")) return "ring";
  if (has("necklace", "amulet", "talisman", "pendant", "collar")) return "amulet";
  if (has("crown", "tiara")) return "crown";
  if (has("hat", "helm", "cap", "kerchief", "mask", "headwear", "goggles")) return "hat";
  if (has("gauntlet", "glove", "bracer", "buckler", "shield")) return "gauntlet";
  if (has("xistera", "scoop", "sling")) return "scoop";
  if (has("shuriken", "star")) return "shuriken";
  if (has("sword", "blade", "knife", "dagger", "axe", "pick", "baton", "club", "cudgel", "poker", "weapon", "spear", "hammer")) return "blade";
  if (has("bow", "crossbow", "gun", "rifle", "pistol", "launcher")) return "ranged";
  if (has("boxers", "shorts", "pants", "trousers")) return "shorts";
  if (has("kneepad", "boot", "shoe", "anklet", "sandal")) return "boots";
  if (has("cloak", "cape", "robe")) return "cloak";
  if (has("shirt", "jacket", "armor", "armour", "vest", "jerkin", "coat", "rattle")) return "shirt";
  if (has("biscuit", "treat", "food", "vegetable", "candy", "snack")) return "food";
  if (has("kit", "brush", "case", "tape", "box", "cabinet")) return "kit";
  if (has("key", "card", "coin", "token")) return "token";
  return "orb";
}

const DRAW = {
  ring(g, c) { for (let a = 0; a < Math.PI * 2; a += .02) { g.ell(48 + Math.cos(a) * 20, 54 + Math.sin(a) * 12, 4.2, 4.2, c); } g.ell(48, 36, 10, 9, "#7ad0ff"); g.ell(45, 33, 3, 3, "#ffffff", true); },
  amulet(g, c) { for (let a = 0.3; a < Math.PI - .3; a += .03) g.ell(48 + Math.cos(a) * 30, 14 + Math.sin(a) * 34, 1.6, 1.6, "#c8ccd6", true); g.ell(48, 64, 15, 17, c); g.ell(48, 64, 8, 9, mix(c, "#ffffff", .3)); g.ell(44, 59, 3, 3, "#ffffff", true); },
  crown(g, c) { g.rect(22, 52, 52, 18, c); for (let i = 0; i < 5; i++) g.poly([[22 + i * 13, 53], [28.5 + i * 13, 26], [35 + i * 13, 53]], c); for (let i = 0; i < 3; i++) g.ell(32 + i * 16, 61, 4, 4, ["#e83a5a", "#3a8ae8", "#3ad08a"][i]); },
  hat(g, c) { g.ell(48, 64, 34, 9, mix(c, "#140a20", .2)); g.ell(48, 48, 22, 22, c); g.rect(26, 50, 44, 14, c); g.rect(26, 56, 44, 4, mix(c, "#ffffff", .35), true); },
  gauntlet(g, c) { g.rect(30, 50, 36, 34, c); for (let i = 0; i < 4; i++) g.rect(30 + i * 9, 22 + (i === 0 ? 10 : 0), 8, 30, mix(c, "#ffffff", .08 * i)); g.ell(48, 64, 6, 6, "#e8b53a"); for (let i = 0; i < 4; i++) g.poly([[32 + i * 9, 50], [35 + i * 9, 42], [38 + i * 9, 50]], "#d8dce4"); },
  scoop(g, c) { for (let a = -1.1; a < 1.3; a += .02) g.ell(54 + Math.cos(a) * 26, 46 + Math.sin(a) * 30, 5, 5, c); g.rect(14, 70, 34, 10, "#7a5030"); for (let i = 0; i < 5; i++) g.line(40 + i * 5, 26, 72, 40 + i * 6, mix(c, "#140a20", .35)); },
  shuriken(g, c) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; g.poly([[48, 48], [48 + Math.cos(a - .35) * 14, 48 + Math.sin(a - .35) * 14], [48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38], [48 + Math.cos(a + .35) * 14, 48 + Math.sin(a + .35) * 14]], c); } g.ell(48, 48, 6, 6, "#2a2430"); },
  blade(g, c) { g.poly([[44, 10], [52, 10], [54, 60], [42, 60]], c === "#e8b53a" ? "#c8ccd6" : c); g.line(48, 14, 48, 58, "#ffffff"); g.rect(30, 60, 36, 6, "#e8b53a"); g.rect(44, 66, 8, 20, "#7a5030"); g.ell(48, 88, 6, 5, "#e8b53a"); },
  ranged(g, c) { g.rect(14, 40, 62, 12, c); g.rect(60, 50, 12, 26, "#7a5030"); g.rect(22, 52, 8, 10, c); g.rect(76, 42, 8, 8, "#2a2430"); },
  shorts(g, c) { g.poly([[18, 26], [78, 26], [84, 76], [54, 76], [48, 50], [42, 76], [12, 76]], c); g.rect(18, 26, 60, 9, mix(c, "#140a20", .2)); g.line(48, 35, 48, 50, mix(c, "#140a20", .4)); },
  boots(g, c) { g.rect(24, 16, 22, 52, c); g.poly([[24, 66], [46, 66], [72, 74], [74, 84], [24, 84]], c); g.ell(35, 40, 9, 9, mix(c, "#ffffff", .25)); for (let i = 0; i < 3; i++) g.poly([[30 + i * 5, 34], [32.5 + i * 5, 26], [35 + i * 5, 34]], "#d8dce4"); },
  cloak(g, c) { g.poly([[38, 10], [58, 10], [82, 86], [14, 86]], c); g.poly([[38, 10], [58, 10], [52, 30], [44, 30]], mix(c, "#140a20", .35)); g.ell(48, 14, 6, 5, "#e8b53a"); for (let i = 0; i < 4; i++) g.line(26 + i * 14, 40, 22 + i * 16, 84, mix(c, "#140a20", .3)); },
  shirt(g, c) { g.poly([[30, 14], [66, 14], [88, 32], [78, 44], [70, 38], [70, 86], [26, 86], [26, 38], [18, 44], [8, 32]], c); g.poly([[40, 14], [56, 14], [48, 26]], mix(c, "#140a20", .4)); for (let y = 46; y < 84; y += 8) g.line(28, y, 68, y + 2, mix(c, "#140a20", .18)); },
  tattoo(g, c) { g.ell(48, 50, 34, 30, "#c4966f"); for (let a = 0; a < Math.PI * 2; a += .05) g.dot(48 + Math.cos(a) * 18, 50 + Math.sin(a) * 15, c); g.poly([[48, 36], [58, 50], [48, 64], [38, 50]], c, true); g.ell(48, 50, 4, 4, "#c4966f", true); },
  potion(g, c) { g.ell(48, 60, 24, 24, "#bfe6f0"); g.ell(48, 64, 20, 18, c); g.rect(40, 18, 16, 22, "#bfe6f0"); g.rect(38, 12, 20, 8, "#8a5a30"); g.ell(40, 56, 4, 6, "#ffffff", true); },
  scroll(g, c) { g.rect(22, 24, 52, 48, "#efe2c0"); g.ell(22, 48, 7, 26, "#d8c8a0"); g.ell(74, 48, 7, 26, "#d8c8a0"); for (let y = 34; y < 66; y += 7) g.line(32, y, 62, y, "#8a7a5a"); g.ell(48, 72, 6, 6, c === "#e8b53a" ? "#c83a3a" : c); },
  book(g, c) { g.rect(18, 14, 60, 72, c); g.rect(70, 18, 6, 64, "#efe2c0", true); g.rect(30, 30, 30, 18, mix(c, "#ffffff", .3)); g.line(18, 14, 18, 86, mix(c, "#140a20", .5), 2); g.ell(45, 64, 6, 6, "#e8b53a"); },
  bomb(g, c) { g.ell(48, 56, 28, 28, c === "#e8b53a" ? "#3a3440" : c); g.rect(40, 20, 16, 10, "#7a808a"); g.line(52, 20, 64, 8, "#c8a060", 2); g.ell(66, 7, 4, 4, "#ffd04a"); g.ell(38, 46, 6, 6, "#ffffff", true); },
  vehicle(g, c) { g.poly([[12, 54], [30, 36], [66, 36], [84, 54], [84, 66], [12, 66]], c); g.ell(28, 70, 11, 11, "#2a2430"); g.ell(68, 70, 11, 11, "#2a2430"); g.ell(28, 70, 4, 4, "#a0a8b4"); g.ell(68, 70, 4, 4, "#a0a8b4"); g.rect(38, 40, 18, 12, "#bfe6f0"); },
  food(g, c) { g.ell(48, 54, 30, 18, c === "#e8b53a" ? "#c8904a" : c); for (let i = 0; i < 6; i++) g.ell(30 + i * 7, 50 + (i % 2) * 6, 2, 2, mix(c, "#140a20", .4), true); },
  kit(g, c) { g.rect(16, 34, 64, 44, c); g.rect(16, 30, 64, 10, mix(c, "#ffffff", .25)); g.rect(40, 20, 16, 12, mix(c, "#140a20", .3)); g.rect(44, 46, 8, 8, "#e8b53a"); },
  token(g, c) { g.ell(48, 50, 28, 28, c); g.ell(48, 50, 20, 20, mix(c, "#ffffff", .25)); g.poly([[48, 36], [56, 52], [40, 52]], mix(c, "#140a20", .3)); },
  orb(g, c) { g.ell(48, 48, 30, 30, c); g.ell(38, 38, 8, 8, "#ffffff", true); },
};

const cache = new Map();
export function itemSprite(gear) {
  const key = gear.name + "|" + gear.type;
  if (cache.has(key)) return cache.get(key);
  const kind = kindOf(gear), base = colourOf(gear.looks, colourOf(gear.name, ["#8a7aa8", "#7a8aa8", "#a88a6a"][hash(gear.name) % 3]));
  const g = new Grid();
  (DRAW[kind] || DRAW.orb)(g, base, rng(hash(gear.name)));
  g.outline();
  const glow = rarityColour(gear.rarity);
  const cv = document.createElement("canvas"); cv.width = cv.height = N;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; let c = g.p[i];
    if (!c) { const d = Math.hypot(x - 48, y - 50) / 60, b = BAYER[y & 3][x & 3] / 16; c = d + b * .15 < .55 ? mix("#1a1426", glow, .22) : d + b * .15 < .8 ? mix("#1a1426", glow, .1) : "#120e1c"; }
    img.data.set([...hex2rgb(c), 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const res = { url: cv.toDataURL(), kind }; cache.set(key, res); return res;
}

// ---------- loot boxes ----------
export const TIER_STYLE = {
  bronze: { a: "#b0703a", b: "#6a3a1a", trim: "#d8a070" }, silver: { a: "#c8ccd6", b: "#6a7080", trim: "#ffffff" },
  gold: { a: "#f0c040", b: "#8a5a10", trim: "#fff0a0" }, platinum: { a: "#dff0f8", b: "#7a9aa8", trim: "#ffffff" },
  legendary: { a: "#c87a2a", b: "#4a2a10", trim: "#f0d070" }, celestial: { a: "#8a5ae8", b: "#2a1a5a", trim: "#ffe8ff" },
  other: { a: "#7a6a9a", b: "#3a2a4a", trim: "#c8b8e8" },
};
export function tierKey(t) { const s = (t || "").toLowerCase(); for (const k of ["celestial", "legendary", "platinum", "gold", "silver", "bronze"]) if (s.includes(k)) return k; return "other"; }

// an original treasure-chest drawing; the emblem and studs are picked from the box name
export function boxSVG(box, size = 120) {
  const k = tierKey(box.tier), st = TIER_STYLE[k], r = rng(hash(box.name + box.tier)), id = "bx" + (hash(box.name + box.tier + box.how) % 1e8);
  const emblems = [
    `<polygon points="60,52 66,64 60,76 54,64" fill="${st.trim}"/>`,
    `<circle cx="60" cy="64" r="8" fill="none" stroke="${st.trim}" stroke-width="3"/><circle cx="60" cy="64" r="3" fill="${st.trim}"/>`,
    `<path d="M60 54 L63 61 L71 62 L65 67 L67 75 L60 71 L53 75 L55 67 L49 62 L57 61 Z" fill="${st.trim}"/>`,
    `<rect x="53" y="57" width="14" height="14" rx="3" fill="none" stroke="${st.trim}" stroke-width="3"/>`,
  ];
  const emblem = emblems[Math.floor(r() * emblems.length)];
  const gears = k === "legendary" ? `<g class="cogs"><circle cx="30" cy="66" r="7" fill="none" stroke="${st.trim}" stroke-width="3" stroke-dasharray="3 2"/><circle cx="90" cy="66" r="7" fill="none" stroke="${st.trim}" stroke-width="3" stroke-dasharray="3 2"/></g>` : "";
  const aura = k === "celestial" ? `<g class="orbit"><circle cx="60" cy="58" r="50" fill="none" stroke="${st.trim}" stroke-opacity=".35" stroke-dasharray="2 9" stroke-width="2"/></g>` : "";
  return `<svg class="box-svg tier-${k}" viewBox="0 0 120 110" width="${size}" height="${size * 110 / 120}" aria-hidden="true" shape-rendering="crispEdges">
    <defs><linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${st.a}"/><stop offset="1" stop-color="${st.b}"/></linearGradient>
    <radialGradient id="${id}g"><stop offset="0" stop-color="${st.trim}" stop-opacity=".9"/><stop offset="1" stop-color="${st.trim}" stop-opacity="0"/></radialGradient></defs>
    ${aura}
    <ellipse class="glow" cx="60" cy="58" rx="56" ry="48" fill="url(#${id}g)"/>
    <ellipse cx="60" cy="100" rx="40" ry="6" fill="#000" opacity=".45"/>
    <g class="body"><rect x="18" y="50" width="84" height="46" rx="4" fill="url(#${id}a)" stroke="#120a1a" stroke-width="3"/>
      <rect x="18" y="50" width="84" height="7" fill="${st.trim}" opacity=".35"/>
      <rect x="24" y="50" width="8" height="46" fill="${st.trim}" opacity=".5"/><rect x="88" y="50" width="8" height="46" fill="${st.trim}" opacity=".5"/>
      ${emblem}${gears}</g>
    <g class="lid"><path d="M18 50 L18 34 Q60 10 102 34 L102 50 Z" fill="url(#${id}a)" stroke="#120a1a" stroke-width="3"/>
      <path d="M24 34 Q60 16 96 34" fill="none" stroke="${st.trim}" stroke-width="3" opacity=".6"/>
      <rect x="54" y="42" width="12" height="12" rx="2" fill="${st.trim}" stroke="#120a1a" stroke-width="2"/></g>
    <g class="burst">${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="60" cy="46" r="${2 + (i % 3)}" fill="${i % 2 ? st.trim : st.a}" style="--dx:${(Math.cos(a) * 46).toFixed(1)}px;--dy:${(Math.sin(a) * 40 - 14).toFixed(1)}px"/>`; }).join("")}</g>
  </svg>`;
}
