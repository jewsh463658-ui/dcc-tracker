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
  // whole words only (with plurals), so "car" doesn't match "Carl's"
  const has = (...w) => w.some(x => new RegExp("(^|[^a-z])" + x + "(s|es)?($|[^a-z])").test(t));
  const ty = (g.type || "").toLowerCase();
  if (/headwear|hat/.test(ty)) return /crown|tiara/i.test(g.name) ? "crown" : "hat";
  if (/vehicle/.test(ty)) return "vehicle";
  if (has("patch")) return "patch";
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
  patch(g, c) { g.ell(48, 50, 34, 30, c); g.ell(48, 50, 28, 24, mix(c, "#ffffff", .2)); for (let a = 0; a < Math.PI * 2; a += .16) g.dot(48 + Math.cos(a) * 31, 50 + Math.sin(a) * 27, "#f4ecd8"); g.poly([[48, 32], [62, 50], [48, 68], [34, 50]], mix(c, "#140a20", .35)); g.ell(48, 50, 5, 5, "#e8b53a"); },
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

// Box shapes. Most boxes are original treasure chests styled by tier. Where the books describe a box's look
// (clockwork Legendary boxes, a goblin box of silver scraps, a footlocker-sized pet box, and boxes shaped like a
// skull, a turkey, a goat's head or a snake's head) the box gets its own original drawing of that object.
// Each shape has a "body" and a "lid" part, so every box opens the same way.
export function boxShape(box) {
  const n = (box.name || "").toLowerCase(), look = (box.look || "").toLowerCase(), k = tierKey(box.tier);
  if (/skull/.test(look) || n.startsWith("predator box")) return "skull";
  if (/turkey/.test(look) || n.startsWith("gobble")) return "turkey";
  if (/goat/.test(look) || n.startsWith("prepotente box")) return "goat";
  if (/cobra|snake/.test(look)) return "snake";
  if (n.startsWith("goblin box")) return "scrap";
  if (n.startsWith("pet box") && k === "bronze") return "footlocker";
  if (k === "legendary") return "clockwork";
  return "chest";
}

function chestParts(st, id, r, shape) {
  const emblems = [
    `<polygon points="60,58 66,70 60,82 54,70" fill="${st.trim}"/>`,
    `<circle cx="60" cy="70" r="8" fill="none" stroke="${st.trim}" stroke-width="3"/><circle cx="60" cy="70" r="3" fill="${st.trim}"/>`,
    `<path d="M60 60 L63 67 L71 68 L65 73 L67 81 L60 77 L53 81 L55 73 L49 68 L57 67 Z" fill="${st.trim}"/>`,
    `<rect x="53" y="63" width="14" height="14" rx="3" fill="none" stroke="${st.trim}" stroke-width="3"/>`,
  ];
  const big = shape === "clockwork", x0 = big ? 10 : 18, w = big ? 100 : 84;
  let deco = emblems[Math.floor(r() * emblems.length)];
  if (shape === "clockwork") deco = `<path d="M22 64 q10 -10 20 0 t20 0 t20 0 t20 0" fill="none" stroke="${st.trim}" stroke-width="2" opacity=".8"/><path d="M22 84 q10 -10 20 0 t20 0 t20 0 t20 0" fill="none" stroke="#e8e8f0" stroke-width="2" opacity=".6"/>
    <g class="cogs"><circle cx="26" cy="74" r="8" fill="none" stroke="${st.trim}" stroke-width="3" stroke-dasharray="3 2"/><circle cx="94" cy="74" r="8" fill="none" stroke="${st.trim}" stroke-width="3" stroke-dasharray="3 2"/><circle cx="60" cy="74" r="6" fill="none" stroke="#e8e8f0" stroke-width="3" stroke-dasharray="2 2"/></g>`;
  if (shape === "scrap") deco = `<path d="M18 62 L50 58 L52 96 L18 96 Z" fill="#9aa0ac" opacity=".55"/><path d="M70 60 L102 64 L102 96 L72 96 Z" fill="#b8bcc8" opacity=".5"/>
    ${[[24, 64], [44, 62], [76, 66], [96, 68], [24, 90], [96, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#e8ecf4"/>`).join("")}
    <g stroke="#2a2a34" stroke-width="2" fill="none" opacity=".8"><path d="M50 66 Q60 60 70 66 L68 80 Q60 86 52 80 Z"/><path d="M50 68 L42 62 L48 72"/><path d="M70 68 L78 62 L72 72"/><circle cx="56" cy="72" r="2"/><circle cx="64" cy="72" r="2"/></g>`;
  if (shape === "footlocker") deco = `<g fill="#1a120a" opacity=".55"><ellipse cx="60" cy="78" rx="8" ry="7"/><circle cx="50" cy="66" r="3.5"/><circle cx="57" cy="62" r="3.5"/><circle cx="64" cy="62" r="3.5"/><circle cx="71" cy="66" r="3.5"/></g>
    <rect x="${x0}" y="86" width="${w}" height="4" fill="#120a1a" opacity=".4"/>`;
  const lidTop = shape === "footlocker" ? `<path d="M${x0} 56 L${x0} 40 L${x0 + w} 40 L${x0 + w} 56 Z"` : `<path d="M${x0} 56 L${x0} ${big ? 36 : 40} Q60 ${big ? 8 : 16} ${x0 + w} ${big ? 36 : 40} L${x0 + w} 56 Z"`;
  return {
    body: `<rect x="${x0}" y="56" width="${w}" height="42" rx="4" fill="url(#${id}a)" stroke="#120a1a" stroke-width="3"/>
      <rect x="${x0}" y="56" width="${w}" height="6" fill="${st.trim}" opacity=".35"/>
      <rect x="${x0 + 6}" y="56" width="8" height="42" fill="${st.trim}" opacity=".45"/><rect x="${x0 + w - 14}" y="56" width="8" height="42" fill="${st.trim}" opacity=".45"/>${deco}`,
    lid: `${lidTop} fill="url(#${id}a)" stroke="#120a1a" stroke-width="3"/>
      <path d="M${x0 + 6} ${big ? 38 : 42} Q60 ${big ? 14 : 22} ${x0 + w - 6} ${big ? 38 : 42}" fill="none" stroke="${st.trim}" stroke-width="3" opacity=".6"/>
      <rect x="54" y="48" width="12" height="12" rx="2" fill="${st.trim}" stroke="#120a1a" stroke-width="2"/>`,
    hinge: `${x0}px 56px`,
  };
}

function shapedParts(shape, st, id) {
  const O = `stroke="#120a1a" stroke-width="3"`;
  if (shape === "skull") return {
    body: `<path d="M30 60 Q30 92 46 94 L46 100 L74 100 L74 94 Q90 92 90 60 Z" fill="#e8e2d0" ${O}/>
      <path d="M44 94 v6 M52 94 v6 M60 94 v6 M68 94 v6 M76 94 v6" stroke="#120a1a" stroke-width="2"/>
      <path d="M52 76 L60 66 L68 76 Z" fill="#1a1020"/>`,
    lid: `<path d="M24 62 Q22 22 60 18 Q98 22 96 62 Z" fill="#efe9d8" ${O}/>
      <path d="M30 34 Q12 22 8 4 Q24 14 40 24 Z" fill="#d8ccb0" ${O}/><path d="M90 34 Q108 22 112 4 Q96 14 80 24 Z" fill="#d8ccb0" ${O}/>
      <ellipse cx="44" cy="52" rx="10" ry="9" fill="#1a1020"/><ellipse cx="76" cy="52" rx="10" ry="9" fill="#1a1020"/>
      <circle class="eyeglow" cx="44" cy="52" r="4" fill="${st.trim}"/><circle class="eyeglow" cx="76" cy="52" r="4" fill="${st.trim}"/>`,
    hinge: "24px 62px", spin: true,
  };
  if (shape === "turkey") return {
    body: `<g>${[0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI * (0.95 + i * 0.185); return `<ellipse cx="${60 + Math.cos(a) * 30}" cy="${66 + Math.sin(a) * 30}" rx="9" ry="20" transform="rotate(${a * 180 / Math.PI + 90} ${60 + Math.cos(a) * 30} ${66 + Math.sin(a) * 30})" fill="${["#b8642a", "#e0a040", "#8a4a1a"][i % 3]}" ${O}/>`; }).join("")}</g>
      <ellipse cx="60" cy="80" rx="28" ry="20" fill="url(#${id}a)" ${O}/><path d="M50 98 v6 M70 98 v6" stroke="#e8a030" stroke-width="4"/>`,
    lid: `<ellipse cx="60" cy="66" rx="24" ry="10" fill="url(#${id}a)" ${O}/><circle cx="60" cy="50" r="12" fill="#9a7a5a" ${O}/>
      <path d="M58 52 L72 56 L58 58 Z" fill="#e8a030" stroke="#120a1a" stroke-width="2"/><path d="M58 58 q4 10 0 14" stroke="#c82a2a" stroke-width="4" fill="none"/><circle cx="56" cy="47" r="2.5" fill="#120a1a"/>`,
    hinge: "36px 66px",
  };
  if (shape === "goat") return {
    body: `<path d="M38 66 L82 66 L76 96 Q60 104 44 96 Z" fill="#d8cfbc" ${O}/>
      <ellipse cx="60" cy="92" rx="12" ry="7" fill="#b8ab94" ${O}/><circle cx="55" cy="91" r="1.8" fill="#120a1a"/><circle cx="65" cy="91" r="1.8" fill="#120a1a"/>
      <path d="M54 100 Q60 112 66 100" fill="#e8e2d6" ${O}/>`,
    lid: `<path d="M34 68 Q30 34 60 30 Q90 34 86 68 Z" fill="#e6ddc8" ${O}/>
      <path d="M44 38 Q26 22 34 6 Q40 20 52 32 Z" fill="${st.trim}" ${O}/><path d="M76 38 Q94 22 86 6 Q80 20 68 32 Z" fill="${st.trim}" ${O}/>
      <path d="M34 50 L14 44 L30 58 Z" fill="#d8cfbc" ${O}/><path d="M86 50 L106 44 L90 58 Z" fill="#d8cfbc" ${O}/>
      <rect x="44" y="52" width="10" height="6" rx="3" fill="#e8c040" stroke="#120a1a" stroke-width="2"/><rect x="66" y="52" width="10" height="6" rx="3" fill="#e8c040" stroke="#120a1a" stroke-width="2"/>
      <rect x="47" y="53" width="4" height="4" fill="#120a1a"/><rect x="69" y="53" width="4" height="4" fill="#120a1a"/>`,
    hinge: "34px 68px",
  };
  if (shape === "snake") return {
    body: `<path d="M14 72 Q14 100 60 100 Q106 100 106 72 Z" fill="#4f7a3a" ${O}/><path d="M24 74 Q60 92 96 74" fill="#e8d8a0" opacity=".9"/>
      <path d="M40 76 l4 10 l4 -9 M72 77 l4 9 l4 -10" fill="#f4f0e4" stroke="#120a1a" stroke-width="1.5"/>`,
    lid: `<path d="M6 74 Q10 24 60 20 Q110 24 114 74 Q60 80 6 74 Z" fill="#5f8a44" ${O}/>
      <path d="M20 40 Q60 26 100 40" fill="none" stroke="#3a5a2a" stroke-width="3"/><path d="M28 56 Q60 46 92 56" fill="none" stroke="#3a5a2a" stroke-width="3"/>
      <ellipse cx="34" cy="48" rx="8" ry="6" fill="#f0d040" ${O}/><ellipse cx="86" cy="48" rx="8" ry="6" fill="#f0d040" ${O}/><rect x="33" y="43" width="2.5" height="10" fill="#120a1a"/><rect x="85" y="43" width="2.5" height="10" fill="#120a1a"/>
      <path d="M40 74 l4 10 l4 -10 M72 74 l4 10 l4 -10" fill="#f4f0e4" stroke="#120a1a" stroke-width="1.5"/>`,
    hinge: "6px 74px",
  };
  return null;
}

export function boxSVG(box, size = 120) {
  const k = tierKey(box.tier), st = TIER_STYLE[k], r = rng(hash(box.name + box.tier)), id = "bx" + (hash(box.name + box.tier + (box.how || "")) % 1e8);
  const shape = boxShape(box);
  const parts = shapedParts(shape, st, id) || chestParts(st, id, r, shape);
  const aura = k === "celestial" ? `<g class="orbit"><circle cx="60" cy="60" r="54" fill="none" stroke="${st.trim}" stroke-opacity=".35" stroke-dasharray="2 9" stroke-width="2"/></g>` : "";
  const fireflies = shape === "skull" ? Array.from({ length: 12 }, (_, i) => `<circle class="ffly" cx="${20 + (i * 37) % 80}" cy="${30 + (i * 23) % 60}" r="1.8" fill="#fff8a0" style="--d:${(i % 5) * .3}s"/>`).join("") : "";
  return `<svg class="box-svg tier-${k} shape-${shape}${parts.spin ? " spinny" : ""}" viewBox="0 0 120 112" width="${size}" height="${Math.round(size * 112 / 120)}" aria-hidden="true">
    <defs><linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${st.a}"/><stop offset="1" stop-color="${st.b}"/></linearGradient>
    <radialGradient id="${id}g"><stop offset="0" stop-color="${st.trim}" stop-opacity=".9"/><stop offset="1" stop-color="${st.trim}" stop-opacity="0"/></radialGradient></defs>
    ${aura}
    <ellipse class="glow" cx="60" cy="62" rx="58" ry="50" fill="url(#${id}g)"/>
    <ellipse cx="60" cy="104" rx="42" ry="6" fill="#000" opacity=".45"/>
    <g class="whole"><g class="body">${parts.body}</g>
    <g class="lid" style="transform-origin:${parts.hinge}">${parts.lid}</g></g>
    <g class="burst">${fireflies}${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="60" cy="52" r="${2 + (i % 3)}" fill="${i % 2 ? st.trim : st.a}" style="--dx:${(Math.cos(a) * 46).toFixed(1)}px;--dy:${(Math.sin(a) * 40 - 14).toFixed(1)}px"/>`; }).join("")}</g>
  </svg>`;
}
