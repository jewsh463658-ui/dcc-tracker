// Original 128x128 pixel-art badges, generated from a character's kind, species, role and name.
// Every badge is built from generic parts (body type, palette, gear) picked by keywords and a
// name-seeded random generator. Nothing here is traced from, or meant to depict, any specific
// character's look from the books, covers or fan art.

const S = 128, K = 2; // drawn in a 64-unit space, rasterised at 128x128 for finer curves, shading and detail
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex([r, g, b]) { return "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
// five tones per material: highlight, light, base, shade, deep shade
function mat(base, tex) { return { b: base, l: mix(base, "#fff6d8", 0.16), h: mix(base, "#fff6d8", 0.38), s: mix(base, "#1a1030", 0.3), d: mix(base, "#120a20", 0.58), tex }; }
const tone = (m, l, X, Y) => {
  const t = l + (BAYER[Y & 3][X & 3] / 16 - 0.5) * 0.22;
  return t > 0.62 ? m.h : t > 0.3 ? (m.l || m.b) : t > -0.18 ? m.b : t > -0.55 ? m.s : m.d;
};

class Px {
  constructor() { this.p = new Array(S * S).fill(null); this.t = new Array(S * S).fill(null); }
  dot(X, Y, c, tex) { if (X >= 0 && Y >= 0 && X < S && Y < S && c) { const i = (Y | 0) * S + (X | 0); this.p[i] = c; this.t[i] = tex || null; } }
  set(x, y, c, tex) { const X = Math.round(x * K), Y = Math.round(y * K); for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) this.dot(X + i, Y + j, c, tex); }
  get(x, y) { return (x < 0 || y < 0 || x >= S || y >= S) ? null : this.p[y * S + x]; }
  // shaded ellipse, light from the upper left, dithered between five tones
  ell(cx, cy, rx, ry, m, flat) {
    for (let Y = Math.floor((cy - ry) * K); Y <= Math.ceil((cy + ry) * K); Y++)
      for (let X = Math.floor((cx - rx) * K); X <= Math.ceil((cx + rx) * K); X++) {
        const nx = ((X + 0.5) / K - cx) / rx, ny = ((Y + 0.5) / K - cy) / ry, d = nx * nx + ny * ny;
        if (d > 1) continue;
        if (flat) { this.dot(X, Y, m.b, m.tex); continue; }
        const l = -(nx * 0.55 + ny * 0.8) - (d > 0.82 ? 0.25 : 0);
        this.dot(X, Y, tone(m, l, X, Y), m.tex);
      }
  }
  rect(x, y, w, h, m, flat) {
    const X0 = Math.round(x * K), Y0 = Math.round(y * K), W = Math.round(w * K), H = Math.round(h * K);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let c = m.b;
      if (!flat) {
        const l = 0.35 - (i / W) * 0.75 - (j / H) * 0.25;
        c = tone(m, l, X0 + i, Y0 + j);
        if (i === 0 || j === 0) c = m.h; if (i >= W - 2 || j >= H - 1) c = m.s; if (i === W - 1 && j === H - 1) c = m.d;
      }
      this.dot(X0 + i, Y0 + j, c, m.tex);
    }
  }
  tri(ax, ay, bx, by, cx, cy, c, tex) {
    [ax, ay, bx, by, cx, cy] = [ax, ay, bx, by, cx, cy].map(v => v * K);
    const minx = Math.floor(Math.min(ax, bx, cx)), maxx = Math.ceil(Math.max(ax, bx, cx));
    const miny = Math.floor(Math.min(ay, by, cy)), maxy = Math.ceil(Math.max(ay, by, cy));
    const e = (x0, y0, x1, y1, x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = e(bx, by, cx, cy, px, py), w1 = e(cx, cy, ax, ay, px, py), w2 = e(ax, ay, bx, by, px, py);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) this.dot(x, y, c, tex);
    }
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const T = Math.max(1, Math.round(t * 1.6));
    const X0 = x0 * K, Y0 = y0 * K, X1 = x1 * K, Y1 = y1 * K;
    const n = Math.ceil(Math.max(Math.abs(X1 - X0), Math.abs(Y1 - Y0)) * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const x = X0 + (X1 - X0) * i / n, y = Y0 + (Y1 - Y0) * i / n;
      for (let a = 0; a < T; a++) for (let b = 0; b < T; b++) this.dot(Math.round(x + a - (T >> 1)), Math.round(y + b - (T >> 1)), c);
    }
  }
  // fine surface detail at full resolution: fur strokes, scales, cloth weave
  texture(r) {
    for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
      const i = Y * S + X, t = this.t[i], c = this.p[i];
      if (!t || !c) continue;
      const n = (hash(X + "," + Y) & 1023) / 1023;
      if (t === "fur" && n < 0.16) this.p[i] = mix(c, n < 0.07 ? "#fff6e0" : "#160c18", 0.22);
      if (t === "scale" && ((X + ((Y >> 2) & 1) * 2) % 4 === 0) && (Y % 4 === 0)) this.p[i] = mix(c, "#0c0814", 0.3);
      if (t === "scale" && ((X + ((Y >> 2) & 1) * 2) % 4 === 1) && (Y % 4 === 1)) this.p[i] = mix(c, "#fffbe8", 0.18);
      if (t === "cloth" && (X + Y) % 6 === 0 && n < 0.5) this.p[i] = mix(c, "#0c0814", 0.12);
      if (t === "hair" && X % 3 === 0 && n < 0.6) this.p[i] = mix(c, "#0c0814", 0.18);
      if (t === "rock" && n < 0.12) this.p[i] = mix(c, "#0c0814", 0.35);
    }
  }
  outline(col) {
    const add = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1)) add.push([x, y]);
    }
    for (const [x, y] of add) this.dot(x, y, col);
  }
  // soft rim light on the right edge of the figure
  rim(col) {
    for (let y = 0; y < S; y++) for (let x = 1; x < S - 1; x++) {
      const c = this.get(x, y);
      if (c && !this.get(x + 1, y) && this.get(x - 1, y)) this.p[y * S + x] = mix(c, col, 0.35);
    }
  }
}

// ---------- palettes ----------
const SKIN_UNUSED = ["#f1c7a3", "#e0a77f", "#c98a62", "#a26a45", "#7a4b2f", "#5a3522", "#f6d9bf"];
const HAIR = ["#2a1b14", "#4b2e1d", "#7a4a26", "#b07a3a", "#d9b25f", "#e8e0d0", "#8c2f22", "#3a3f52", "#5b2a6e"];
const CLOTH = ["#3f6fb5", "#b5493f", "#4f8f4a", "#7d4fa8", "#c08a2f", "#2f8a8a", "#8a2f5b", "#5c5f6e", "#a86a3a", "#2f4f8a", "#6e8a2f", "#b53f7d"];
const FUR = ["#d98c3a", "#8e8e96", "#2d2a30", "#7a5236", "#e9dcc4", "#b5652c", "#5f5a55", "#c9a37a"];
const SCALE = ["#4f9a4f", "#3f7aa8", "#8a6a3a", "#6a8a3a", "#a84f3f", "#3f8a7a", "#7a5aa8", "#9a8a3a"];
const ALIEN = ["#7fc6b4", "#a98fd6", "#d68fb8", "#8fb0d6", "#c6c27f", "#7fd68f", "#d6a17f", "#6fa0a0"];
const METAL = "#9aa4b4", WOOD = "#7a4f2c", GOLD = "#e8b53a", DARK = "#1b1424";

const BG = {
  crawler: ["#1d3557", "#457b9d"], npc: ["#1f3d2b", "#3f7a52"], alien: ["#2e1f4d", "#6a4fa0"], showrunner: ["#4d1f45", "#a04f8c"],
  god: ["#4d3a10", "#c2962f"], boss: ["#4d1414", "#a83a2f"], pet: ["#123d3d", "#2f8a86"], "game guide": ["#4d2a10", "#c0702f"],
  other: ["#262b36", "#5a6378"],
};

// ---------- keyword classification ----------
function classify(c) {
  const sp = ((c.look && c.look.species) || c.species || "").toLowerCase().replace(/\([^)]*\)/g, " ").split(/,| later | then /)[0].replace(/\?/g, " "), role = (c.role || "").toLowerCase(), kind = c.kind || "other";
  const t = sp + " " + role;
  const rx = w => new RegExp("(^|[^a-z])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (w === "ai" ? "($|[^a-z])" : ""));
  const has = (...w) => w.some(x => rx(x).test(t));
  const sph = (...w) => w.some(x => rx(x).test(sp));
  let body;
  if (sph("tigran", "tiger", "dog soldier", "shepherd", "gnoll", "hyena", "crocodilian", "lizardfolk")) body = "beastfolk";
  else if (sph("nullian", "grey alien")) body = "alien";
  else if (sph("saccathian", "squid")) body = "octo";
  else if (sph("gondii", "hooded")) body = "humanoid";
  else if (sph("ai", "system voice", "gps", "a primal") && !sph("naiad", "kua")) body = "ai";
  else if (sph("hydra")) body = "hydra";
  else if (sph("spider")) body = "spider";
  else if (sph("cat girl")) body = "humanoid";
  else if (sph("cat")) body = "cat";
  else if (sph("dog", "puppy", "rottweiler", "dachshund", "fox", "pterolykos")) body = "dog";
  else if (sph("raptor", "dinosaur", "mongoliensis")) body = "raptor";
  else if (sph("goat", "caprid")) body = "goat";
  else if (sph("crab")) body = "crab";
  else if (sph("seal")) body = "seal";
  else if (sph("snake", "serpent")) body = "snake";
  else if (sph("naga")) body = "naga";
  else if (sph("kuma")) body = "bear";
  else if (sph("goose", "skyfowl", "turkey", "bird", "fowl")) body = "bird";
  else if (sph("mantis", "centipede", "insect", "swarm", "grixist", "caterpillar")) body = "bug";
  else if (sph("krakaren", "octo", "shark", "tentacle", "squid")) body = "octo";
  else if (sph("ooze", "slime")) body = "slime";
  else if (sph("elemental", "spirit", "flame", "fire")) body = "wisp";
  else if (sph("rock", "igneous", "golem", "stone")) body = "golem";
  else if (sph("head")) body = "head";
  else if (sph("mimic") && !sph("shadow")) body = "mimic";
  else if (sph("pig", "swine", "boar")) body = "pig";
  else if (sph("bear", "ursine", "kuma")) body = "bear";
  else if (sph("gerbil", "rat", "rodent", "mouse")) body = "rodent";
  else if (sph("tortoise", "turtle")) body = "turtle";
  else if (sph("kangaroo")) body = "kangaroo";
  else if (sph("vine", "plant", "tree")) body = "plant";
  else if (sph("ghost", "residual", "wraith")) body = "ghost";
  else if (sph("kua-tin", "fish")) body = "fishfolk";
  else if (sph("demon", "devil", "sheol")) body = "demon";
  else if (kind === "boss" && !sph("human", "elf", "orc", "gnome", "dwarf", "clown", "goblin", "mage")) body = "monster";
  else if (kind === "pet") body = "dog";
  else if ((kind === "alien" || kind === "showrunner") && !sph("human", "elf", "orc", "dwarf", "gnome", "former crawler", "caprid", "goat")) body = "alien";
  else body = "humanoid";

  let race = "human";
  if (sph("goblin", "hobgoblin")) race = "goblin";
  else if (sph("orc", "bugbear", "gnoll", "taur")) race = "orc";
  else if (sph("elf", "naiad")) race = "elf";
  else if (sph("dwarf")) race = "dwarf";
  else if (sph("gnome")) race = "gnome";
  else if (sph("vampire")) race = "vampire";
  else if (sph("undead", "zombie", "soul leech")) race = "undead";
  else if (sph("cyclops")) race = "cyclops";
  else if (sph("sprite", "fairy", "pixie")) race = "fairy";
  else if (sph("butterfly")) race = "butterfly";
  else if (sph("cyborg", "robot")) race = "cyborg";
  else if (sph("frost", "ice")) race = "frost";
  else if (sph("doppelganger", "changeling", "shadow")) race = "shade";
  else if (sph("clown")) race = "clown";
  else if (sph("orisha", "god", "goddess", "demigod") || kind === "god") race = "divine";

  let gear = "none";
  if (has("wizard", "mage", "caster", "magic", "witch", "sorcer", "warlock", "psychic", "santero", "diva", "priest", "cleric", "nun", "acolyte", "monk")) gear = "staff";
  else if (has("archer", "bow", "hunter", "ranger")) gear = "bow";
  else if (has("assassin", "rogue", "thief", "spy", "killer", "infiltrator")) gear = "dagger";
  else if (has("bomb", "engineer", "mechanic", "crafter", "sapper", "builder", "garage", "driver", "anarchist", "provocateur")) gear = "wrench";
  else if (has("host", "announcer", "producer", "talk show", "showrunner", "singer", "performer", "dancer", "bard")) gear = "mic";
  else if (has("lawyer", "liaison", "agent", "manager", "executive", "pr ", "handler", "representative", "ambassador", "admin", "mayor", "magistrate", "staff")) gear = "clipboard";
  else if (has("tank", "warrior", "fighter", "soldier", "knight", "guard", "brawler", "mercenary", "warlord", "general", "commander", "war ")) gear = "sword";
  else if (kind === "crawler") gear = "sword";

  let hat = "none";
  if (race === "divine") hat = "halo";
  else if (has("queen", "king", "emperor", "empress", "princess", "prince", "royal", "tsarina", "sultan")) hat = "circlet";
  else if (gear === "staff" && has("wizard", "mage", "witch", "warlock", "sorcer")) hat = "pointy";
  else if (gear === "sword" && has("knight", "guard", "soldier", "tank", "commander")) hat = "helm";
  else if (gear === "dagger" || sph("gondii", "hooded")) hat = "hood";
  return { body, race, gear, hat, kind: BG[kind] ? kind : "other" };
}

// ---------- body drawers ----------
function eyes(p, x, y, gap, col = DARK, glow) {
  for (const ex of gap === 0 ? [x] : [x, x + gap]) {
    const X = Math.round(ex * K), Y = Math.round(y * K);
    if (glow) {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.dot(X + i, Y + j, (i === 0 || i === 3) && (j === 0 || j === 3) ? col : glow);
      p.dot(X + 1, Y + 1, "#ffffff"); continue;
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.dot(X + i, Y + j, j === 0 ? mix(col === DARK ? "#3a2a2a" : col, DARK, 0.4) : "#f4f0ea");
    for (let j = 1; j < 4; j++) for (let i = 1; i < 3; i++) p.dot(X + i, Y + j, col);
    p.dot(X + 2, Y + 2, DARK); p.dot(X + 1, Y + 1, "#ffffff");
  }
}

function drawGear(p, g, r) {
  const cloth = mat(pick(r, CLOTH));
  if (g.gear === "staff") { p.line(48, 18, 48, 58, WOOD, 2); p.ell(48, 15, 3.5, 3.5, mat(pick(r, ["#5fd3ff", "#ff7ad9", "#9dff6a", "#ffcf4a"]))); }
  if (g.gear === "sword") { p.line(49, 24, 49, 46, METAL, 2); p.line(46, 46, 52, 46, GOLD, 1); p.line(49, 47, 49, 51, WOOD, 2); p.set(49, 23, "#ffffff"); }
  if (g.gear === "bow") { for (let a = -1.2; a <= 1.2; a += 0.05) p.set(46 + Math.cos(a) * 6, 38 + Math.sin(a) * 12, WOOD); p.line(46, 26, 46, 50, "#e6e0d0", 1); }
  if (g.gear === "dagger") { p.line(48, 36, 48, 45, METAL, 1); p.line(46, 45, 50, 45, GOLD); p.line(48, 46, 48, 48, WOOD); }
  if (g.gear === "wrench") { p.line(48, 34, 48, 50, METAL, 2); p.ell(48, 33, 3, 3, mat(METAL)); p.set(48, 31, null); p.set(48, 32, null); }
  if (g.gear === "mic") { p.line(47, 38, 47, 47, "#3a3a44", 2); p.ell(47, 35, 2.6, 3, mat("#c8ccd6")); }
  if (g.gear === "clipboard") { p.rect(44, 36, 9, 12, mat("#a5743f")); p.rect(45, 38, 7, 9, mat("#f2efe6"), true); p.line(46, 40, 50, 40, "#888"); p.line(46, 42, 50, 42, "#888"); p.line(46, 44, 49, 44, "#888"); }
  return cloth;
}

const NEUTRAL_SKIN = "#c4966f"; // used when the books don't describe a human's skin tone
function humanoid(p, g, r, c) {
  const L = g.look || {};
  let skin = NEUTRAL_SKIN, hair = pick(r, HAIR);
  if ("hair" in L) hair = L.hair;
  if (g.race === "goblin") skin = pick(r, ["#7fae4a", "#9abc5a", "#6a9a3a"]);
  if (g.race === "orc") skin = pick(r, ["#6f8a4a", "#8a7a4a", "#5f7a5a", "#9a6a4a"]);
  if (g.race === "undead") skin = pick(r, ["#a3b09a", "#8f9c8a"]);
  if (g.race === "vampire") skin = "#e8e2ea";
  if (g.race === "frost") skin = "#cfe6f5";
  if (g.race === "shade") skin = pick(r, ["#6b6f8a", "#5a5a72", "#7a6a8a"]);
  if (g.race === "clown") skin = "#f4f1ec";
  if (g.race === "divine") skin = pick(r, ["#f3d9a4", "#c99868", "#8fd0e0", "#e6b8d6", "#b8e0a8"]);
  if (g.race === "fairy") skin = pick(r, ["#f0c8d8", "#c8e0f0", "#d8f0c8"]);
  if (g.race === "butterfly") skin = "#8a8496"; // stone-grey: a race look, not a skin tone
  if (L.skin) skin = L.skin;
  if (L.fur) skin = L.fur;
  // wings (fairies and butterfly folk) sit behind the body
  if (g.race === "fairy" || g.race === "butterfly") {
    const w = mat(L.wings || pick(r, ["#ff9ad0", "#9ad8ff", "#ffcf6a", "#b48aff"]));
    p.ell(18, 26, 10, 13, w); p.ell(46, 26, 10, 13, w); p.ell(20, 44, 7, 8, w); p.ell(44, 44, 7, 8, w);
    for (const [x, y] of [[16, 22], [48, 22], [20, 44], [44, 44]]) p.ell(x, y, 3, 3.5, mat(mix(w.b, "#ffffff", 0.45)), true);
  }
  const S_ = mat(skin, L.fur ? "fur" : g.race === "lizard" ? "scale" : null), H = mat(hair || "#000000", "hair"), cl = mat(pick(r, CLOTH), "cloth"), pants = mat(pick(r, ["#3a3f52", "#4a3a2a", "#2a3a4a", "#5a4a3a", "#3a4a3a"]), "cloth");
  const robe = g.gear === "staff" || g.race === "divine" || r() < 0.15;
  const small = g.race === "gnome" || g.race === "dwarf";
  const oy = small ? 6 : 0;
  // cape for vampires and royals
  if (g.race === "vampire" || g.hat === "circlet") { const cape = mat(pick(r, ["#6a1426", "#2a2050", "#1a1a24", "#6a4a14"])); p.tri(18, 30 + oy, 46, 30 + oy, 52, 60, cape.s); p.tri(18, 30 + oy, 12, 60, 52, 60, cape.d); }
  // legs
  if (!robe) { p.rect(24, 46 + oy * 0.6, 7, 12 - oy * 0.6, pants); p.rect(33, 46 + oy * 0.6, 7, 12 - oy * 0.6, pants); p.rect(23, 56, 8, 4, mat("#3a2618")); p.rect(33, 56, 8, 4, mat("#3a2618")); }
  // torso
  if (robe) { for (let y = 30 + oy; y < 60; y++) { const w = 8 + (y - 30 - oy) * 0.32; p.line(32 - w, y, 32 + w, y, y < 34 + oy ? cl.h : (y > 55 ? cl.s : cl.b)); } p.line(32, 34 + oy, 32, 59, cl.s); }
  else p.rect(22, 30 + oy, 20, 17, cl);
  p.rect(23, 44 + oy, 18, 2, mat(pick(r, ["#5a3a1a", "#2a2a2a", GOLD])), true); // belt
  // arms
  p.rect(16, 31 + oy, 6, 14, cl); p.rect(42, 31 + oy, 6, 14, cl);
  p.ell(19, 46 + oy, 3, 3, S_); p.ell(45, 46 + oy, 3, 3, S_);
  // head
  const hy = 19 + oy;
  if (g.race === "elf") { p.tri(20, hy - 2, 24, hy + 2, 25, hy - 0, S_.b); p.tri(44, hy - 2, 40, hy + 2, 39, hy, S_.b); }
  if (g.race === "goblin") { p.tri(14, hy - 3, 24, hy, 24, hy + 4, S_.b); p.tri(50, hy - 3, 40, hy, 40, hy + 4, S_.b); }
  p.ell(32, hy, 10, 11, S_);
  if (g.race === "cyclops") { p.ell(32, hy - 1, 3.5, 3, mat("#ffffff"), true); p.ell(32, hy - 1, 1.8, 1.8, mat(DARK), true); p.set(31, hy - 2, "#fff"); }
  else if (g.race === "shade") eyes(p, 27, hy - 1, 8, "#e8f0ff", "#9fd8ff");
  else if (g.race === "vampire") eyes(p, 27, hy - 1, 8, "#a01020", "#ff4050");
  else if (L.eyeNote && /coal|glow/.test(L.eyeNote)) eyes(p, 27, hy - 1, 8, "#401000", L.eyes);
  else eyes(p, 27, hy - 1, 8, L.eyes || pick(r, ["#4a3020", "#2a4a6a", "#3a5a2a", "#5a4020", "#202020"]));
  if (g.race === "clown") { p.ell(32, hy + 3, 2, 2, mat("#d02a2a")); p.line(28, hy + 6, 36, hy + 6, "#d02a2a"); }
  else p.line(30, hy + 5, 34, hy + 5, mix(skin, DARK, 0.5));
  if (g.race === "orc") { p.set(29, hy + 6, "#fff"); p.set(35, hy + 6, "#fff"); }
  if (g.race === "cyborg") { p.rect(34, hy - 4, 7, 6, mat(METAL)); p.set(37, hy - 1, "#ff3030"); p.set(38, hy - 1, "#ff3030"); }
  // hair
  const hn = (L.hairNote || "").toLowerCase();
  const rs = rng(hash("hair#" + (c && c.name || ""))); // same hairstyle for a character in every book
  let style = g.hat === "hood" ? "hood" : pick(rs, ["short", "long", "bun", "spiky", "side", "short"]);
  if (style !== "hood") {
    if (!hair || /bald/.test(hn)) style = "bald";
    else if (/bun/.test(hn)) style = "bun"; else if (/long/.test(hn)) style = "long"; else if (/short|crop/.test(hn)) style = "short";
  }
  if (style === "hood") { const hood = mat(mix(cl.b, DARK, 0.25)); for (let y = hy - 12; y < hy + 10; y++) for (let x = 20; x < 45; x++) { const nx = (x - 32) / 12.5, ny = (y - hy + 1) / 12; if (nx * nx + ny * ny <= 1 && !((x - 32) ** 2 / 64 + (y - hy - 1) ** 2 / 72 <= 1)) p.set(x, y, nx < -0.3 ? hood.h : nx > 0.4 ? hood.s : hood.b); } }
  else if (style !== "bald") {
    p.ell(32, hy - 6, 10.5, 6, H);
    if (style === "long") { p.rect(21, hy - 4, 4, 16, H); p.rect(39, hy - 4, 4, 16, H); }
    if (style === "bun") p.ell(32, hy - 13, 4, 3.5, H);
    if (style === "spiky") for (let i = 0; i < 5; i++) p.tri(23 + i * 4.5, hy - 8, 27 + i * 4.5, hy - 8, 25 + i * 4.5, hy - 15, H.b);
    if (style === "side") p.tri(22, hy - 9, 42, hy - 9, 22, hy + 2, H.b);
    if (L.streak) { p.line(28, hy - 11, 26, hy - 2, L.streak, 1.4); }
  }
  if (g.race === "dwarf" || (g.race === "human" && hair && !L.skinNote && r() < 0.18)) { const B = mat(hair); p.tri(23, hy + 3, 41, hy + 3, 32, hy + 15, B.b); p.ell(32, hy + 6, 8, 5, B); p.line(30, hy + 5, 34, hy + 5, B.d); }
  // headgear
  if (g.hat === "halo") for (let a = 0; a < Math.PI * 2; a += 0.08) p.set(32 + Math.cos(a) * 9, hy - 15 + Math.sin(a) * 2.5, GOLD);
  if (g.hat === "pointy") { const w = mat(pick(r, CLOTH)); p.tri(20, hy - 6, 44, hy - 6, 34, hy - 26, w.b); p.rect(18, hy - 7, 28, 3, w); p.set(34, hy - 25, GOLD); }
  if (g.hat === "helm") { const hm = mat(METAL); p.ell(32, hy - 5, 11, 8, hm); p.rect(21, hy - 5, 22, 3, hm); p.line(32, hy - 13, 32, hy - 3, mix(METAL, DARK, .3)); }
  if (g.hat === "circlet") { p.line(23, hy - 7, 41, hy - 7, GOLD); p.set(32, hy - 8, "#5fd3ff"); }
  if (g.race === "gnome") { const w = mat(pick(r, ["#b5493f", "#3f6fb5", "#4f8f4a"])); p.tri(21, hy - 6, 43, hy - 6, 30, hy - 24, w.b); }
  if (g.race === "divine") { for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 8; p.set(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, mix(GOLD, "#ffffff", r())); } }
  drawGear(p, g, r);
}

function beastfolk(p, g, r, c) {
  const sp = ((g.look && g.look.species) || g.species || "").toLowerCase();
  const croc = /crocodil|lizard/.test(sp), tiger = /tigran|tiger/.test(sp);
  const fur = (g.look && (g.look.fur || g.look.skin)) || (croc ? "#5f7a52" : pick(r, ["#8a6a4a", "#a0784a", "#6a5a4a"]));
  humanoid(p, { ...g, race: croc ? "lizard" : "human", look: { ...(g.look || {}), skin: fur, hair: null } }, r, c);
  const f = mat(fur, croc ? "scale" : "fur"), hy = 19;
  p.ell(32, hy, 10, 10, f);
  if (croc) { p.rect(18, hy + 1, 16, 7, f); p.line(18, hy + 5, 32, hy + 5, mix(fur, DARK, .55)); for (let x = 19; x < 31; x += 2) p.set(x, hy + 6, "#f0ead8"); eyes(p, 30, hy - 5, 6, "#c8a020"); }
  else {
    p.tri(22, hy - 4, 25, hy - 16, 29, hy - 6, f.b, f.tex); p.tri(35, hy - 6, 39, hy - 16, 42, hy - 4, f.b, f.tex);
    p.ell(23, hy + 4, 7, 5, f); p.ell(23, hy + 6, 5, 3, mat(mix(fur, "#fff6e8", 0.5))); p.set(17, hy + 3, DARK);
    eyes(p, 26, hy - 2, 8, tiger ? "#c8a020" : "#5a3a1a");
    if (tiger) for (let i = 0; i < 4; i++) p.line(27 + i * 3, hy - 9, 26 + i * 3, hy - 5, "#1a1210", 1);
    if (/shepherd|dog soldier/.test(sp)) p.ell(32, hy - 3, 7, 5, mat(mix(fur, "#140c08", 0.6)));
  }
}

function cat(p, g, r) {
  const f = mat((g.look && g.look.fur) || pick(r, FUR), "fur"), belly = mat(mix(f.b, "#fff8ec", 0.55));
  for (let a = 0; a < 1.6; a += 0.04) p.ell(46 + Math.cos(a + 3.6) * -8, 46 - Math.sin(a) * 14, 2.2, 2.2, f, true);
  p.ell(33, 46, 13, 10, f); p.ell(33, 49, 7, 6, belly);
  p.rect(24, 52, 5, 8, f); p.rect(37, 52, 5, 8, f);
  p.ell(30, 28, 11, 10, f);
  p.tri(20, 22, 25, 10, 29, 21, f.b); p.tri(31, 21, 35, 10, 40, 22, f.b); p.tri(23, 19, 25, 14, 27, 20, "#f0a0b0"); p.tri(33, 20, 35, 14, 37, 19, "#f0a0b0");
  if (r() < 0.5) for (let i = 0; i < 3; i++) p.line(26 + i * 4, 37, 27 + i * 4, 44, f.s);
  eyes(p, 25, 26, 8, pick(r, ["#3a9a4a", "#c0a020", "#3a7ac0", "#b05a20"]));
  p.tri(29, 31, 31, 31, 30, 33, "#e07080");
  p.line(18, 31, 24, 32, "#fff"); p.line(36, 32, 42, 31, "#fff");
}

function dog(p, g, r) {
  const f = mat((g.look && g.look.fur) || pick(r, FUR), "fur"), sp = (g.species || "");
  p.ell(34, 44, 15, 9, f); p.rect(22, 48, 5, 11, f); p.rect(41, 48, 5, 11, f);
  p.line(48, 40, 56, 32, f.b, 3);
  p.ell(22, 32, 10, 9, f); p.ell(14, 35, 6, 4.5, f); p.set(9, 34, DARK); p.set(9, 35, DARK);
  p.tri(22, 24, 28, 20, 29, 30, f.s); p.tri(16, 25, 19, 20, 22, 27, f.s);
  eyes(p, 17, 30, 6, DARK);
  p.line(10, 38, 16, 38, mix(f.b, DARK, .5));
}

function raptor(p, g, r) {
  const sc = mat(pick(r, SCALE), "scale"), bel = mat(mix(sc.b, "#f0e8c8", 0.5));
  for (let i = 0; i < 18; i++) p.ell(40 + i * 1.1, 44 - i * 0.7, 4 - i * 0.18, 3.2 - i * 0.15, sc, true);
  p.ell(32, 42, 11, 9, sc); p.ell(30, 45, 6, 5, bel);
  p.rect(26, 48, 4, 10, sc); p.rect(34, 48, 4, 10, sc); p.line(24, 58, 30, 58, sc.d, 2); p.line(32, 58, 38, 58, sc.d, 2);
  p.line(24, 34, 20, 24, sc.b, 4);
  p.ell(18, 20, 8, 6, sc); p.ell(11, 22, 5, 3.5, sc);
  p.line(7, 24, 15, 24, DARK); for (let i = 8; i < 15; i += 2) p.set(i, 23, "#fff");
  eyes(p, 17, 17, 0, "#e0c020"); p.line(22, 34, 18, 38, sc.s, 2);
  for (let i = 0; i < 6; i++) p.tri(24 + i * 3, 33 - i * 0.4, 27 + i * 3, 33 - i * 0.4, 25.5 + i * 3, 30 - i * 0.4, sc.s);
}

function goat(p, g, r) {
  const f = mat(pick(r, ["#e8e2d4", "#8a6a4a", "#4a3a30", "#b8a890", "#d4c4a0"]));
  p.ell(36, 42, 14, 9, f); for (const x of [26, 31, 40, 45]) p.rect(x, 48, 4, 11, f);
  p.ell(20, 30, 8, 9, f); p.ell(15, 35, 5, 4, f);
  const h = mat("#c8b89a"); for (let a = 0; a < 2.4; a += 0.08) p.ell(24 + Math.cos(a) * 7, 22 - Math.sin(a) * 7, 1.6, 1.6, h, true);
  eyes(p, 16, 28, 6, DARK, "#e0c040"); p.tri(13, 39, 18, 39, 15, 46, f.s);
}

function crab(p, g, r) {
  const c = mat(pick(r, ["#d0502a", "#c03a3a", "#a86a2a", "#5a8ad0"]));
  for (let i = 0; i < 3; i++) { p.line(18, 40 + i * 4, 8, 48 + i * 4, c.s, 2); p.line(46, 40 + i * 4, 56, 48 + i * 4, c.s, 2); }
  p.ell(32, 40, 15, 10, c);
  p.ell(12, 26, 6, 5, c); p.ell(52, 26, 6, 5, c); p.line(18, 34, 14, 30, c.b, 3); p.line(46, 34, 50, 30, c.b, 3);
  p.line(28, 31, 27, 25, c.d); p.line(36, 31, 37, 25, c.d); eyes(p, 26, 23, 10, DARK);
}

function seal(p, g, r) {
  const c = mat(pick(r, ["#7a7f8a", "#5a5a60", "#9a9488", "#4a5060"]));
  p.ell(34, 44, 19, 11, c); p.ell(22, 32, 10, 9, c); p.tri(48, 40, 60, 34, 58, 48, c.s); p.tri(30, 50, 22, 58, 36, 56, c.s);
  eyes(p, 17, 30, 7, DARK); p.set(20, 35, DARK); p.line(12, 35, 17, 35, "#ddd"); p.line(23, 35, 28, 35, "#ddd");
}

function spider(p, g, r) {
  const c = mat(pick(r, ["#3a2a3a", "#4a2a2a", "#2a2a4a", "#5a3a20"]));
  for (let i = 0; i < 4; i++) { const y = 30 + i * 5; p.line(26, y, 10, y - 8 + i * 4, c.s, 2); p.line(10, y - 8 + i * 4, 6, y + 6, c.s, 2); p.line(38, y, 54, y - 8 + i * 4, c.s, 2); p.line(54, y - 8 + i * 4, 58, y + 6, c.s, 2); }
  p.ell(32, 44, 12, 11, c); p.ell(32, 28, 8, 7, c);
  for (let i = 0; i < 4; i++) p.set(28 + i * 2.5, 26, "#ff3a3a"); for (let i = 0; i < 2; i++) p.set(30 + i * 4, 29, "#ff3a3a");
  p.line(26, 44, 38, 44, pick(r, ["#c03030", "#e0c040", "#40c0c0"]));
}

function snake(p, g, r) {
  const c = mat(pick(r, SCALE), "scale");
  for (let a = 0; a < 10; a += 0.12) { const rr = 18 - a * 1.3; p.ell(32 + Math.cos(a) * rr, 46 + Math.sin(a) * rr * 0.45, 4, 3.5, c, true); }
  p.line(32, 44, 26, 24, c.b, 6); p.ell(26, 20, 7, 5.5, c); eyes(p, 22, 18, 6, "#e0c020"); p.line(19, 23, 15, 26, "#e03040");
}

function naga(p, g, r) {
  const c = mat(pick(r, SCALE), "scale");
  for (let a = 0; a < 7; a += 0.12) { const rr = 16 - a * 1.5; p.ell(32 + Math.cos(a) * rr, 52 + Math.sin(a) * rr * 0.4, 4, 3.4, c, true); }
  const sub = new Px(); humanoid(sub, { ...g, gear: g.gear === "none" ? "staff" : g.gear }, r);
  for (let y = 0; y < 46 * K; y++) for (let x = 0; x < S; x++) { const v = sub.get(x, y); if (v) p.dot(x, y, v); }
}

function bird(p, g, r) {
  const c = mat((g.look && g.look.fur) || pick(r, ["#e8e4d8", "#8a6a3a", "#3a5a8a", "#b84a2a", "#5a5a5a"]), "fur");
  p.ell(34, 42, 14, 12, c); p.tri(40, 36, 60, 30, 50, 50, c.s); p.ell(24, 26, 8, 8, c);
  p.tri(14, 26, 19, 23, 19, 29, "#e0a020"); eyes(p, 23, 23, 0, DARK);
  p.line(30, 54, 30, 60, "#e0a020", 2); p.line(38, 54, 38, 60, "#e0a020", 2);
}

function bug(p, g, r) {
  const c = mat(pick(r, ["#5aa040", "#8ac040", "#a07a30", "#40806a", "#7a40a0"]));
  p.ell(36, 46, 7, 13, c); p.ell(32, 30, 5, 7, c); p.ell(30, 18, 6, 5, c);
  p.line(28, 26, 18, 18, c.s, 2); p.line(18, 18, 22, 32, c.s, 2); p.line(36, 26, 46, 18, c.s, 2); p.line(46, 18, 42, 32, c.s, 2);
  p.line(30, 38, 22, 58, c.s, 2); p.line(34, 40, 44, 58, c.s, 2);
  eyes(p, 26, 17, 6, "#202020", "#c0ff60"); p.line(28, 13, 24, 6, c.d); p.line(32, 13, 36, 6, c.d);
}

function octo(p, g, r) {
  const c = mat((g.look && g.look.skin) || pick(r, ["#a04a6a", "#6a4aa0", "#c06a3a", "#3a7a8a", "#8a3a3a"]), "scale");
  for (let i = 0; i < 6; i++) { let x = 14 + i * 7, y = 38; for (let k = 0; k < 20; k++) { x += Math.sin(k * 0.5 + i) * 0.9; y += 1; p.ell(x, y, 2.6 - k * 0.08, 2.4, c, true); } }
  p.ell(32, 26, 16, 15, c); eyes(p, 24, 26, 13, "#ffe060", "#ffffff");
  for (let i = 0; i < 6; i++) p.set(20 + i * 5, 36, c.h);
}

function slime(p, g, r) {
  const c = mat(pick(r, ["#7ad04a", "#d0c04a", "#4ab0d0", "#c04ad0", "#d07a4a"]));
  p.ell(32, 44, 20, 14, c); p.ell(32, 34, 13, 10, c); p.ell(25, 31, 3, 3, mat("#ffffff"), true); eyes(p, 26, 38, 9, DARK);
  for (let i = 0; i < 4; i++) p.ell(14 + i * 12, 58, 3, 2, c, true);
}

function wisp(p, g, r) {
  const c = mat(pick(r, ["#ff7a2a", "#ffb03a", "#6ad0ff", "#c46aff", "#ff4a4a"]));
  p.tri(14, 50, 50, 50, 32, 4, c.s); p.ell(32, 42, 17, 15, c); p.tri(20, 40, 44, 40, 32, 12, c.b); p.ell(32, 44, 9, 8, mat(mix(c.b, "#fff8d0", 0.6)));
  eyes(p, 26, 40, 9, DARK);
}

function golem(p, g, r) {
  const c = mat((g.look && g.look.skin) || pick(r, ["#8a7a6a", "#6a6a72", "#9a6a4a", "#5a4a4a", "#7a8a8a"]), "rock");
  p.rect(20, 26, 24, 22, c); p.rect(10, 28, 9, 18, c); p.rect(45, 28, 9, 18, c); p.rect(22, 48, 8, 12, c); p.rect(34, 48, 8, 12, c);
  p.rect(24, 10, 16, 15, c); eyes(p, 27, 16, 7, "#202020", (g.look && g.look.eyes) || pick(r, ["#ff8a2a", "#5ad0ff", "#a0ff5a"]));
  p.line(24, 34, 32, 30, c.d); p.line(36, 40, 42, 36, c.d);
}

function head(p, g, r) {
  const sk = mat(pick(r, ["#e8d0c0", "#c0a0d0", "#a0d0c0", "#e0b8a0"])), hair = mat(pick(r, HAIR));
  for (let i = 0; i < 10; i++) p.set(18 + r() * 28, 50 + r() * 10, mix(GOLD, "#ffffff", r()));
  p.ell(32, 32, 15, 17, sk); p.ell(32, 20, 16, 9, hair); p.rect(16, 20, 5, 22, hair); p.rect(43, 20, 5, 22, hair);
  eyes(p, 25, 32, 11, DARK); p.ell(32, 42, 4, 2, mat("#b03a4a"));
}

function mimic(p, g, r) {
  const w = mat(WOOD); p.rect(12, 30, 40, 26, w); p.rect(12, 16, 40, 12, w); p.line(12, 29, 51, 29, DARK, 2);
  for (let x = 14; x < 50; x += 4) { p.tri(x, 29, x + 3, 29, x + 1.5, 35, "#fff"); p.tri(x, 29, x + 3, 29, x + 1.5, 24, "#fff"); }
  p.rect(29, 34, 6, 6, mat(GOLD)); eyes(p, 22, 20, 18, "#ffe060", "#fff"); p.line(12, 42, 52, 42, mat(METAL).s);
}

function pig(p, g, r) {
  const c = mat(pick(r, ["#f0a8b0", "#c88a7a", "#6a4a3a", "#e8c0b0"]));
  p.ell(36, 42, 16, 11, c); for (const x of [25, 31, 41, 46]) p.rect(x, 48, 4, 10, c);
  p.ell(20, 34, 10, 9, c); p.ell(13, 37, 4.5, 3.5, mat(mix(c.b, "#a05060", .3))); p.set(12, 37, DARK); p.set(14, 37, DARK);
  p.tri(18, 26, 23, 22, 25, 30, c.s); eyes(p, 17, 32, 6, DARK);
}

function bear(p, g, r) {
  const c = mat((g.look && g.look.fur) || pick(r, ["#6a4a30", "#3a2a20", "#a07a50", "#e8e0d0"]), "fur");
  p.ell(32, 46, 16, 13, c); p.ell(32, 26, 11, 10, c); p.ell(23, 17, 4, 4, c); p.ell(41, 17, 4, 4, c);
  p.ell(32, 30, 5, 4, mat(mix(c.b, "#f0d8b0", .4))); p.set(32, 28, DARK); eyes(p, 27, 23, 9, DARK);
  p.ell(18, 48, 5, 7, c); p.ell(46, 48, 5, 7, c);
}

function rodent(p, g, r) {
  const c = mat(pick(r, ["#c8a070", "#8a7a6a", "#e8d8c0", "#a07050"]));
  p.ell(36, 44, 14, 12, c); p.ell(22, 32, 9, 8, c); p.ell(18, 23, 4, 4, mat("#f0b0b0")); p.ell(27, 22, 4, 4, mat("#f0b0b0"));
  eyes(p, 17, 30, 7, DARK); p.set(13, 34, "#e07080"); p.line(48, 52, 58, 56, "#e0a0a0", 1);
}

function turtle(p, g, r) {
  const s = mat(pick(r, ["#6a8a3a", "#4a6a4a", "#8a7a3a"])), sk = mat("#9ab06a");
  p.ell(18, 40, 7, 6, sk); p.rect(22, 48, 5, 8, sk); p.rect(40, 48, 5, 8, sk); p.ell(34, 42, 15, 11, s);
  for (let i = 0; i < 3; i++) p.ell(26 + i * 8, 40, 3, 3, mat(mix(s.b, "#e0d080", .3)), true); eyes(p, 14, 38, 0, DARK);
}

function kangaroo(p, g, r) {
  const c = mat(pick(r, ["#b07a4a", "#8a5a3a", "#a08a6a"]));
  p.line(40, 50, 58, 58, c.b, 4); p.ell(34, 42, 11, 13, c); p.ell(32, 46, 5, 6, mat(mix(c.b, "#f0d8b0", .4)));
  p.ell(28, 22, 7, 7, c); p.tri(24, 18, 26, 6, 29, 17, c.s); p.tri(30, 17, 33, 6, 34, 18, c.s); p.ell(22, 25, 4, 3, c);
  p.rect(28, 54, 10, 5, c); eyes(p, 24, 21, 6, DARK);
}

function plant(p, g, r) {
  const c = mat(pick(r, ["#3a8a3a", "#5a9a2a", "#2a7a5a"]));
  p.line(32, 60, 32, 24, c.s, 4); for (let i = 0; i < 6; i++) p.ell(i % 2 ? 40 : 24, 50 - i * 5, 6, 3, c);
  p.ell(32, 18, 12, 10, mat(pick(r, ["#c03a6a", "#e07a2a", "#a03ac0"]))); p.ell(32, 18, 6, 5, mat("#401020"));
  for (let x = 27; x < 38; x += 3) p.set(x, 14, "#fff");
}

function ghost(p, g, r) {
  const c = mat(pick(r, ["#d8e8f0", "#c8d0f0", "#e0d8f0", "#b8e0d8"]));
  p.ell(32, 26, 15, 15, c); p.rect(17, 26, 31, 24, c);
  for (let i = 0; i < 5; i++) p.ell(20 + i * 6, 50, 3.2, 4, c, true);
  p.ell(26, 26, 3, 4, mat(DARK), true); p.ell(38, 26, 3, 4, mat(DARK), true); p.ell(32, 36, 3, 2, mat(DARK), true);
}

function fishfolk(p, g, r) {
  const col = pick(r, ["#5aa0b0", "#4a8ac0", "#7ab08a", "#a08ac0"]);
  humanoid(p, { ...g, race: "human" }, r);
  const c = mat(col);
  p.ell(32, 19, 10, 11, c); p.tri(32, 6, 26, 12, 38, 12, c.s); p.tri(20, 18, 14, 14, 16, 24, c.s); p.tri(44, 18, 50, 14, 48, 24, c.s);
  p.ell(27, 18, 3, 3, mat("#fff"), true); p.ell(37, 18, 3, 3, mat("#fff"), true); p.set(27, 18, DARK); p.set(37, 18, DARK);
  p.line(28, 25, 36, 25, c.d);
}

function demon(p, g, r) {
  humanoid(p, { ...g, race: "human", hat: "none" }, r);
  const c = mat(pick(r, ["#b83a3a", "#8a2a4a", "#5a2a6a", "#c05a2a"]));
  p.ell(32, 19, 10, 11, c);
  p.tri(22, 12, 26, 10, 18, 0, "#e8dcc0"); p.tri(42, 12, 38, 10, 46, 0, "#e8dcc0");
  eyes(p, 27, 18, 8, "#202020", "#ffd040"); p.line(29, 25, 35, 25, DARK); p.set(30, 26, "#fff"); p.set(34, 26, "#fff");
}

function monster(p, g, r) {
  const c = mat(pick(r, ["#7a3a5a", "#4a6a3a", "#8a5a2a", "#3a4a7a", "#6a2a2a", "#5a5a5a"]));
  p.ell(32, 40, 21, 18, c); p.rect(16, 52, 8, 8, c); p.rect(40, 52, 8, 8, c);
  p.tri(14, 28, 20, 24, 10, 12, "#e8dcc0"); p.tri(50, 28, 44, 24, 54, 12, "#e8dcc0");
  eyes(p, 23, 32, 16, "#202020", pick(r, ["#ff4040", "#ffd040", "#60ff60"]));
  p.line(22, 46, 42, 46, DARK, 2); for (let x = 23; x < 42; x += 3) p.tri(x, 45, x + 2, 45, x + 1, 49, "#fff");
}

function alien(p, g, r) {
  const sk = mat((g.look && g.look.skin) || pick(r, ALIEN)), cl = mat(pick(r, CLOTH), "cloth");
  p.rect(24, 34, 16, 16, cl); p.rect(19, 35, 5, 12, cl); p.rect(40, 35, 5, 12, cl); p.rect(25, 50, 5, 9, cl); p.rect(34, 50, 5, 9, cl);
  if (g.kind === "showrunner" || g.gear === "clipboard") { p.tri(28, 34, 36, 34, 32, 44, "#f2efe6"); p.line(32, 36, 32, 44, "#a02a2a", 2); }
  p.ell(32, 20, 13, 13, sk);
  const style = Math.floor(r() * 4);
  if (style === 0) { p.line(26, 9, 22, 2, sk.d); p.line(38, 9, 42, 2, sk.d); p.ell(22, 2, 2, 2, mat("#ffe060")); p.ell(42, 2, 2, 2, mat("#ffe060")); }
  if (style === 1) for (let i = 0; i < 3; i++) p.ell(24 + i * 8, 9, 2.5, 2.5, sk.s ? mat(sk.s) : sk);
  if (style === 2) { p.tri(19, 16, 12, 8, 21, 22, sk.s); p.tri(45, 16, 52, 8, 43, 22, sk.s); }
  const eyesN = Math.floor(r() * 3) + 1;
  if (eyesN === 1) { p.ell(32, 19, 5, 4, mat("#ffffff"), true); p.ell(32, 19, 2.5, 2.5, mat(DARK), true); }
  else if (eyesN === 2) { p.ell(26, 19, 4, 3, mat(DARK), true); p.ell(38, 19, 4, 3, mat(DARK), true); p.set(25, 18, "#fff"); p.set(37, 18, "#fff"); }
  else for (let i = 0; i < 3; i++) { p.ell(24 + i * 8, 19, 2.5, 2.5, mat(DARK), true); p.set(24 + i * 8, 18, "#fff"); }
  p.line(28, 27, 36, 27, sk.d);
  if (g.gear !== "none") drawGear(p, g, r);
}

function ai(p, g, r) {
  const m = mat("#3a4258"); p.rect(12, 14, 40, 30, m); p.rect(15, 17, 34, 24, mat("#0a1a20"), true);
  const glow = pick(r, ["#40ffb0", "#40d0ff", "#ff60c0", "#ffd040"]);
  p.ell(25, 26, 3, 3, mat(glow), true); p.ell(39, 26, 3, 3, mat(glow), true); p.line(24, 34, 40, 34, glow);
  for (let y = 18; y < 41; y += 3) for (let x = 16; x < 49; x++) if (!p.get(x, y) || p.get(x, y) === "#0a1a20") p.set(x, y, "#0f2830");
  p.rect(28, 44, 8, 6, m); p.rect(20, 50, 24, 4, m);
}

function hydra(p, g, r) {
  const c = mat(pick(r, SCALE), "scale");
  p.ell(32, 48, 18, 10, c);
  for (const [dx, h] of [[-12, 28], [0, 34], [12, 28]]) { p.line(32 + dx * 0.5, 44, 32 + dx, 50 - h, c.b, 5); p.ell(32 + dx, 48 - h, 5.5, 4.5, c); eyes(p, 30 + dx, 46 - h, 3, "#202020", "#ffd040"); }
}

const DRAW = { humanoid, beastfolk, cat, dog, raptor, goat, crab, seal, spider, snake, naga, bird, bug, octo, slime, wisp, golem, head, mimic, pig, bear, rodent, turtle, kangaroo, plant, ghost, fishfolk, demon, monster, alien, ai, hydra };

function background(p, g, r) {
  const [a, b] = BG[g.kind];
  for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
    const d = Math.hypot(X / K - 32, Y / K - 28) / 44, bayer = BAYER[Y & 3][X & 3] / 16;
    p.dot(X, Y, d + bayer * 0.18 < 0.5 ? mix(b, "#ffffff", 0.06) : d + bayer * 0.18 < 0.66 ? b : (d + bayer * 0.18 < 0.86 ? mix(a, b, 0.35) : a));
  }
  // a few dust motes and the floor shadow
  for (let i = 0; i < 26; i++) p.dot(Math.floor(r() * S), Math.floor(r() * S * 0.8), mix(b, "#ffffff", 0.35));
  p.ell(32, 59, 18, 3.5, { b: mix(a, "#000", .45) }, true);
}

const cache = new Map();
// book: the book being viewed; c.look carries that book's colouring and race (see data/bookN.json)
export function spriteFor(c) {
  const key = [c.name, c.species, c.kind, c.role, JSON.stringify(c.look || {})].join("|");
  if (cache.has(key)) return cache.get(key);
  const g = classify(c); g.species = (c.look && c.look.species) || c.species; g.look = c.look || {};
  const r = rng(hash(c.name + "#" + g.species));
  const fig = new Px();
  (DRAW[g.body] || humanoid)(fig, g, r, c);
  fig.texture(r);
  fig.rim(BG[g.kind][1]);
  fig.outline("#140c1c");
  const out = new Px();
  background(out, g, r);
  for (let i = 0; i < S * S; i++) if (fig.p[i]) out.p[i] = fig.p[i];
  const cv = document.createElement("canvas"); cv.width = cv.height = S;
  const ctx = cv.getContext("2d"); const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const [rr, gg, bb] = hex2rgb(out.p[i] || "#000000"); img.data.set([rr, gg, bb, 255], i * 4); }
  ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}
export { classify };
