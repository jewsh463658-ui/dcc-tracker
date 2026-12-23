import { spriteFor } from "./sprites.js";
import { itemSprite, boxSVG, tierKey, rarityColour } from "./items.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const app = $("#app"), modalRoot = $("#modal-root"), depthEl = $("#depth");

// ---------- local state (stays on this device) ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("dcc." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("dcc." + k, JSON.stringify(v)); } catch { } },
};
const unlocked = n => !!store.get("unlocked", {})[n];
function setUnlocked(n, v) { const u = store.get("unlocked", {}); if (v) u[n] = true; else delete u[n]; store.set("unlocked", u); }
const progress = n => store.get("progress", {})[n] ?? 0;
function setProgress(n, v) { const p = store.get("progress", {}); p[n] = v; store.set("progress", p); }

// ---------- data ----------
let INDEX = null; const BOOKS = {};
async function loadIndex() { if (!INDEX) INDEX = await (await fetch("data/books.json")).json(); return INDEX; }
async function loadBook(n) { if (!BOOKS[n]) BOOKS[n] = await (await fetch(`data/book${n}.json`)).json(); return BOOKS[n]; }

const HUES = { 1: 28, 2: 4, 3: 210, 4: 190, 5: 120, 6: 280, 7: 350, 8: 45 };

// Original cover-style tiles (no publisher artwork): title, number, colours and a generic emblem.
const EMBLEMS = {
  1: '<g fill="none" stroke="currentColor" stroke-width="4"><rect x="30" y="30" width="60" height="60"/><path d="M30 50h40M50 50v20M70 70h20M30 70h20M70 30v20"/></g>',
  2: '<path fill="currentColor" d="M60 22c10 18 26 26 26 46a26 26 0 0 1-52 0c0-12 8-18 12-28 2 8 6 12 10 12-2-12 0-20 4-30z"/>',
  3: '<g fill="none" stroke="currentColor" stroke-width="4"><path d="M44 96 54 24M76 96 66 24"/><path d="M42 84h36M45 68h30M48 52h24M51 38h18"/></g>',
  4: '<g fill="none" stroke="currentColor" stroke-width="4"><path d="M22 86a24 24 0 0 1 48 0z"/><path d="M58 86a20 20 0 0 1 40 0z"/><path d="M42 62a18 18 0 0 1 36 0"/><path d="M16 88h88"/></g>',
  5: '<path fill="currentColor" d="M20 52c14-10 28-8 40 0 12-8 26-10 40 0-2 18-14 26-26 24-6-1-10-6-14-6s-8 5-14 6C34 78 22 70 20 52zm16 6c4 4 12 4 14 0-4-4-10-4-14 0zm34 0c2 4 10 4 14 0-4-4-10-4-14 0z"/>',
  6: '<g fill="none" stroke="currentColor" stroke-width="4"><path d="M18 60c14-20 70-20 84 0-14 20-70 20-84 0z"/><circle cx="60" cy="60" r="10" fill="currentColor"/><path d="M30 40l-10-12M90 40l10-12M30 80l-10 12M90 80l10 12"/></g>',
  7: '<g fill="currentColor"><path d="M36 92V56h8v-8h8v8h16v-8h8v8h8v36H70V76H50v16z"/><path d="M60 24l4 16h-8z" /></g><path d="M28 30l64 64M92 30 28 94" stroke="currentColor" stroke-width="3" opacity=".5"/>',
  8: '<g fill="currentColor"><path d="M36 26v70h5V60c16-8 30 8 46 0V28c-16 8-30-8-46 0z" opacity=".95"/></g><g fill="#000" opacity=".35"><rect x="41" y="30" width="9" height="8"/><rect x="59" y="30" width="9" height="8"/><rect x="50" y="38" width="9" height="8"/><rect x="68" y="38" width="9" height="8"/><rect x="41" y="46" width="9" height="8"/><rect x="59" y="46" width="9" height="8"/></g>',
};
function wrapTitle(t, max = 13) { const words = t.split(" "), lines = []; let cur = ""; for (const w of words) { if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } lines.push(cur); return lines; }
function coverSVG(n, title) {
  const h = HUES[n], lines = wrapTitle(title);
  const ty = 172 - (lines.length - 1) * 9;
  return `<svg class="cover-svg" viewBox="0 0 120 180" aria-hidden="true">
    <defs><radialGradient id="cg${n}" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="hsl(${h} 90% 58%)"/><stop offset=".45" stop-color="hsl(${h} 70% 30%)"/><stop offset="1" stop-color="hsl(${h} 60% 9%)"/></radialGradient>
    <pattern id="cp${n}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#000" stroke-opacity=".18"/></pattern></defs>
    <rect width="120" height="180" fill="url(#cg${n})"/><rect width="120" height="180" fill="url(#cp${n})"/>
    <rect x="5" y="5" width="110" height="170" fill="none" stroke="hsl(${h} 90% 80%)" stroke-opacity=".5" stroke-width="1.5"/>
    <text x="60" y="20" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7" letter-spacing="1.5" fill="#fff" fill-opacity=".8">BOOK ${n}</text>
    <g transform="translate(0 12)" style="color:hsl(${h} 95% 85%)" opacity=".95">${EMBLEMS[n] || ""}</g>
    <text x="60" y="${ty - 18}" text-anchor="middle" font-family="ui-monospace,monospace" font-weight="900" font-size="30" fill="#fff" fill-opacity=".16">${n}</text>
    ${lines.map((l, i) => `<text x="60" y="${ty - 4 + i * 11 - (lines.length - 1) * 2}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="9.5" fill="#fff8e0">${esc(l.toUpperCase())}</text>`).join("")}
    <text x="60" y="174" text-anchor="middle" font-family="system-ui,sans-serif" font-size="5.5" letter-spacing="1.2" fill="#fff" fill-opacity=".7">MATT DINNIMAN</text>
  </svg>`;
}
const KIND_LABEL = { crawler: "Crawler", npc: "NPC", alien: "Alien", showrunner: "Showrunner", god: "God", boss: "Boss", pet: "Pet", "game guide": "Game guide", other: "Other" };
const TIERS = ["Celestial", "Legendary", "Platinum", "Gold", "Silver", "Bronze"];
const tierOf = reward => TIERS.find(t => (reward || "").includes(t)) || "Other";

function chapterLabel(toks) {
  if (!toks.length) return "Not listed in the wiki's chapter summaries";
  const nums = [], other = [];
  toks.forEach(t => /^\d+$/.test(t) ? nums.push(+t) : other.push(t));
  const parts = []; let i = 0;
  while (i < nums.length) { let j = i; while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++; parts.push(j > i ? `${nums[i]}–${nums[j]}` : `${nums[i]}`); i = j + 1; }
  const pro = other.filter(o => /prologue/i.test(o)), rest = other.filter(o => !/prologue/i.test(o));
  return [...pro, ...(parts.length ? [(parts.length === 1 && !parts[0].includes("–") ? "Chapter " : "Chapters ") + parts.join(", ")] : []), ...rest].join(" · ");
}

// ---------- background parallax + embers ----------
(function embers() {
  const host = $("#bg .embers"); let html = "";
  for (let i = 0; i < 26; i++) html += `<i style="left:${Math.random() * 100}%;animation-delay:${-Math.random() * 14}s;animation-duration:${9 + Math.random() * 9}s;--s:${1 + Math.random() * 2.5}px"></i>`;
  host.innerHTML = html;
})();
let scrollHandler = null;
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  document.documentElement.style.setProperty("--scroll", y);
  scrollHandler && scrollHandler(y);
}, { passive: true });

// ---------- modal ----------
function openModal(html, { onClose, cls = "" } = {}) {
  modalRoot.innerHTML = `<div class="modal-back"><div class="modal ${cls}" role="dialog" aria-modal="true">${html}<button class="modal-x" aria-label="Close">✕</button></div></div>`;
  const back = $(".modal-back", modalRoot);
  const close = () => { modalRoot.innerHTML = ""; document.removeEventListener("keydown", key); onClose && onClose(); };
  const key = e => e.key === "Escape" && close();
  back.addEventListener("click", e => { if (e.target === back) close(); });
  $(".modal-x", modalRoot).addEventListener("click", close);
  document.addEventListener("keydown", key);
  requestAnimationFrame(() => back.classList.add("in"));
  return { el: $(".modal", modalRoot), close };
}

function unlockDialog(b, then) {
  const prior = b.number > 1 ? (b.number === 2 ? " It also gives away how Book 1 ends." : ` It also gives away how Books 1–${b.number - 1} end.`) : "";
  const m = openModal(`
    <div class="lock-dialog">
      <div class="lock-icon">🔒</div>
      <h2>Spoiler lock: Book ${b.number}</h2>
      <p class="lock-title">${esc(b.title)}</p>
      <p>This book's page shows its full plot, every character's fate, all of its achievements and maps of its floors.${prior}</p>
      <label class="check"><input type="checkbox" id="agree"> <span>I agree to see spoilers for Book ${b.number}</span></label>
      <button class="btn primary" id="unlock" disabled>Unlock Book ${b.number}</button>
      <p class="fine">Your choice is saved only in this browser. You can lock the book again at any time.</p>
    </div>`, { cls: "narrow" });
  const box = $("#agree", m.el), btn = $("#unlock", m.el);
  box.addEventListener("change", () => btn.disabled = !box.checked);
  btn.addEventListener("click", () => { setUnlocked(b.number, true); m.close(); then && then(); });
}

// ---------- dashboard ----------
async function renderDashboard() {
  const idx = await loadIndex();
  document.title = "Crawler's Codex: a Dungeon Crawler Carl series tracker";
  const cards = idx.books.map(b => {
    const open = unlocked(b.number), pr = progress(b.number);
    return `
    <article class="book ${open ? "open" : "locked"}" data-n="${b.number}" style="--h:${HUES[b.number]}">
      <div class="book-inner" tabindex="0" role="button" aria-label="Book ${b.number}: ${esc(b.title)}${open ? "" : " (locked)"}">
        <div class="cover">
          <div class="cover-art">${coverSVG(b.number, b.title)}</div>
        </div>
        <div class="meta">
          <div class="kicker">Book ${b.number} · Floor${b.floors.length > 1 ? "s" : ""} ${b.floors.join(" & ")}</div>
          <h2>${esc(b.title)}</h2>
          ${open ? `
            <p class="floors">${b.floorNames.map(esc).join(" · ")}</p>
            <div class="stats"><span><b>${b.counts.characters}</b> characters</span><span><b>${b.counts.achievements}</b> achievements</span><span><b>${b.counts.rooms}</b> rooms</span></div>
            <div class="bar" title="Your progress"><i style="width:${pr}%"></i></div>
            <span class="cta">Open book ›</span>` : `
            <div class="locked-msg"><span class="lock">🔒</span> Spoilers locked<br><small>Tap to unlock</small></div>`}
        </div>
      </div>
    </article>`;
  }).join("");
  app.innerHTML = `
    <section class="hero">
      <div class="hero-inner">
        <div class="sys">[ SYSTEM MESSAGE ]</div>
        <h1>Crawler's Codex</h1>
        <p class="sub">A spoiler-locked companion to the <em>Dungeon Crawler Carl</em> books by Matt Dinniman: characters, achievements, summaries and 3D maps of every floor.</p>
        <p class="hint">Scroll to descend <span class="arrow">↓</span></p>
      </div>
    </section>
    <section class="shaft">${cards}</section>
    <footer class="foot">
      <p>Every book starts locked. Unlocking one doesn't unlock the others.</p>
      <button class="btn ghost" id="relock">Lock all books again</button>
      <p class="fine">Unofficial fan project, not affiliated with Matt Dinniman or his publishers. Summaries and notes are written in our own words from the
      <a href="https://dungeon-crawler-carl.fandom.com/" target="_blank" rel="noopener">Dungeon Crawler Carl Wiki</a> and Wikipedia.
      Character badges are original pixel art built from each character's species and role, not drawings of the characters.</p>
    </footer>`;
  $("#relock").addEventListener("click", () => { store.set("unlocked", {}); renderDashboard(); });
  app.querySelectorAll(".book").forEach(el => {
    const n = +el.dataset.n, b = idx.books.find(x => x.number === n);
    const go = () => unlocked(n) ? (location.hash = `#/book/${n}`) : unlockDialog(b, () => { location.hash = `#/book/${n}`; });
    el.querySelector(".book-inner").addEventListener("click", go);
    el.querySelector(".book-inner").addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go()));
  });
  const els = [...app.querySelectorAll(".book")];
  scrollHandler = () => {
    const vh = window.innerHeight; let active = null, best = 1e9;
    for (const el of els) {
      const r = el.getBoundingClientRect(), c = r.top + r.height / 2, d = (c - vh / 2) / vh;
      el.style.setProperty("--p", Math.max(-1.2, Math.min(1.2, d)).toFixed(3));
      if (Math.abs(d) < best) { best = Math.abs(d); active = el; }
    }
    depthEl.textContent = active && window.scrollY > vh * 0.3 ? `Descending · Book ${active.dataset.n}` : "";
  };
  scrollHandler(window.scrollY);
}

// ---------- book page ----------
async function renderBook(n, tab = "overview") {
  const b = await loadBook(n);
  if (!unlocked(n)) { location.replace("#/"); setTimeout(() => unlockDialog(b, () => { location.hash = `#/book/${n}`; }), 50); return; }
  scrollHandler = null; depthEl.textContent = `Book ${n}`;
  document.title = `${b.title} · Crawler's Codex`;
  const tabs = [["overview", "Summary"], ["characters", `Characters <small>${b.characters.length}</small>`], ["achievements", `Achievements <small>${b.achievements.length}</small>`], ["floors", `Floors <small>${b.floorMaps.length}</small>`], ["boxes", `Loot Boxes <small>${b.boxes.length}</small>`], ["gear", `Gear <small>${b.gear.length}</small>`]];
  app.innerHTML = `
    <section class="book-head" style="--h:${HUES[n]}">
      <a href="#/" class="back">‹ All books</a>
      <div class="bh-row">
        <div class="cover small"><div class="cover-art">${coverSVG(n, b.title)}</div></div>
        <div>
          <div class="kicker">Book ${n} · Floor${b.floors.length > 1 ? "s" : ""} ${b.floors.join(" & ")}</div>
          <h1>${esc(b.title)}</h1>
          <div class="pub">First published ${esc(b.published)} · <a href="${esc(b.wiki)}" target="_blank" rel="noopener">Wiki page</a></div>
        </div>
      </div>
      <nav class="tabs" role="tablist">${tabs.map(([k, l]) => `<a role="tab" href="#/book/${n}/${k}" class="${k === tab ? "on" : ""}">${l}</a>`).join("")}</nav>
    </section>
    <section class="panel" id="panel"></section>`;
  const panel = $("#panel");
  if (tab === "overview") overview(panel, b);
  else if (tab === "characters") characters(panel, b);
  else if (tab === "achievements") achievements(panel, b);
  else if (tab === "floors") floors(panel, b);
  else if (tab === "boxes") lootBoxes(panel, b);
  else if (tab === "gear") gearTab(panel, b);
  window.scrollTo({ top: 0 });
  if (pendingFind) {
    const q = pendingFind; pendingFind = null;
    const inp = panel.querySelector('input[type="search"]');
    if (inp) { inp.value = q; inp.dispatchEvent(new Event("input")); }
    else { const hit = [...panel.querySelectorAll(".lbox h3")].find(h => h.textContent === q); if (hit) { const card = hit.closest(".lbox"); card.classList.add("hit"); setTimeout(() => card.scrollIntoView({ block: "center" }), 80); } }
  }
  fitMore(panel);
  const onTab = app.querySelector(".tabs .on"); if (onTab) onTab.scrollIntoView({ inline: "center", block: "nearest" });
}

function overview(panel, b) {
  const n = b.number, total = b.chapterCount || 0, pr = progress(n);
  const ch = Math.round(pr / 100 * total);
  panel.innerHTML = `
    <div class="card summary"><h2>Summary</h2><p>${esc(b.summary)}</p></div>
    <div class="card tracker">
      <h2>Your progress</h2>
      <p class="muted">Set where you are in the book. The Characters tab can then hide anyone you haven't met yet.</p>
      <div class="prog-row"><input type="range" min="0" max="${total}" value="${ch}" id="prog" aria-label="Chapter reached"><output id="progout"></output></div>
      <div class="prog-btns"><button class="btn ghost" data-v="0">Not started</button><button class="btn ghost" data-v="${total}">Finished</button></div>
    </div>
    <div class="card"><h2>Key moments</h2><ol class="timeline">${b.keyMoments.map(k => `<li><span>${esc(k)}</span></li>`).join("")}</ol></div>
    <div class="card relock"><button class="btn ghost" id="relock1">Lock this book again</button></div>`;
  const r = $("#prog", panel), out = $("#progout", panel);
  const show = () => { const v = +r.value; out.textContent = v >= total ? "Finished" : v === 0 ? "Not started" : `Chapter ${v} of ${total}`; setProgress(n, total ? Math.round(v / total * 100) : 0); };
  r.addEventListener("input", show); show();
  panel.querySelectorAll(".prog-btns button").forEach(btn => btn.addEventListener("click", () => { r.value = btn.dataset.v; show(); }));
  $("#relock1", panel).addEventListener("click", () => { setUnlocked(n, false); location.hash = "#/"; });
}

function charCard(c) {
  const desc = c.role && c.role !== "?" ? c.role : c.note;
  return `<div class="ch" role="button" tabindex="0" data-id="${esc(c.id)}" aria-label="${esc(c.name)}">
    <img src="${spriteFor(c)}" alt="" width="128" height="128">
    <span class="ch-name">${esc(c.name)}</span>
    <span class="ch-sub">${esc(KIND_LABEL[c.kind] || "Other")}${c.status.startsWith("dead") ? " · <b class='dead'>Dead</b>" : ""}${c.prog ? ` · Lv ${esc(String(c.prog.level).split(" ")[0])}` : ""}</span>
    ${desc ? more(desc, "ch-desc") : ""}
  </div>`;
}

// text that can be cut to a few lines, with a Show more / Show less toggle when it overflows
function more(text, cls = "") { return `<div class="more ${cls}"><p class="clamp">${esc(text)}</p><button type="button" class="more-btn" hidden>Show more</button></div>`; }
function fitMore(root) {
  requestAnimationFrame(() => root.querySelectorAll(".more").forEach(m => {
    const p = m.querySelector(".clamp"), btn = m.querySelector(".more-btn");
    if (!p || !btn || m.dataset.fit) return;
    m.dataset.fit = "1";
    btn.hidden = p.scrollHeight <= p.clientHeight + 2;
  }));
}
document.addEventListener("click", e => {
  const btn = e.target.closest(".more-btn"); if (!btn) return;
  e.stopPropagation(); e.preventDefault();
  const p = btn.parentElement.querySelector(".clamp"), open = p.classList.toggle("open");
  btn.textContent = open ? "Show less" : "Show more";
}, true);

function characters(panel, b) {
  const n = b.number, total = b.chapterCount || 0, reached = Math.round(progress(n) / 100 * total);
  const kinds = [...new Set(b.characters.map(c => c.kind))];
  panel.innerHTML = `
    <div class="filters">
      <input type="search" id="q" placeholder="Search characters" aria-label="Search characters">
      <select id="kind" aria-label="Kind"><option value="">All kinds</option>${kinds.map(k => `<option value="${esc(k)}">${esc(KIND_LABEL[k] || k)}</option>`).join("")}</select>
      <select id="status" aria-label="Status"><option value="">Any status</option><option value="alive">Alive at the end</option><option value="dead">Dead by the end</option><option value="unknown">Unknown</option></select>
      <label class="check small"><input type="checkbox" id="ahead" ${store.get("hideAhead", false) ? "checked" : ""}> <span>Hide characters past my chapter (${reached >= total ? "finished" : reached ? "ch. " + reached : "not started"})</span></label>
    </div>
    <p class="muted note">Badges are original 128-pixel art made from each character's species, role and the colouring the books describe in this book, so a character can look different from book to book. Where the books don't describe someone's skin tone, the badge uses one neutral tone. Chapters come from the wiki's chapter summaries, so minor characters may appear in more chapters than listed.</p>
    <div class="grid" id="grid"></div>`;
  const grid = $("#grid", panel);
  const draw = () => {
    const q = $("#q", panel).value.trim().toLowerCase(), k = $("#kind", panel).value, s = $("#status", panel).value, ahead = $("#ahead", panel).checked;
    store.set("hideAhead", ahead);
    const list = b.characters.filter(c => (!q || (c.name + " " + c.species + " " + c.role).toLowerCase().includes(q)) && (!k || c.kind === k) && (!s || c.status.startsWith(s)) && (!ahead || reached >= total || (c.firstChapter != null && c.firstChapter <= reached)));
    grid.innerHTML = list.length ? list.map(charCard).join("") : `<p class="muted">No characters match${ahead ? ", or you haven't reached any yet" : ""}.</p>`;
    grid.querySelectorAll(".ch").forEach(el => {
      const open = () => charModal(b, b.characters.find(c => c.id === el.dataset.id));
      el.addEventListener("click", open);
      el.addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && e.target === el && (e.preventDefault(), open()));
    });
    fitMore(grid);
  };
  panel.querySelectorAll("input,select").forEach(el => el.addEventListener("input", draw)); draw();
}

async function charModal(b, c, pane = null) {
  const total = b.chapterCount || 0, set = new Set(c.chapters);
  const cells = [];
  if ([...set].some(t => /prologue/i.test(t))) cells.push(["P", true]);
  for (let i = 1; i <= total; i++) cells.push([i, set.has(String(i))]);
  if ([...set].some(t => /epilogue/i.test(t))) cells.push(["E", true]);
  const extra = c.chapters.filter(t => /interlude/i.test(t));
  const status = c.status.replace("?", " (uncertain)");
  const m = openModal(`
    <div class="char-modal" style="--h:${HUES[b.number]}">
      <div class="cm-top">
        <img class="big" src="${spriteFor(c)}" alt="" width="128" height="128">
        <div><div class="kicker">${esc(KIND_LABEL[c.kind] || "Other")} · Book ${b.number}</div><h2>${esc(c.name)}</h2>
        <div class="chips"><span class="chip">${esc(c.species && c.species !== "?" ? c.species : "Species unknown")}</span><span class="chip status-${esc(c.status.replace("?", ""))}">${esc(status)}</span>${c.firstBook ? `<span class="chip">First seen in Book ${c.firstBook}</span>` : ""}</div></div>
      </div>
      ${c.role && c.role !== "?" ? `<p><b>Role in this book:</b> ${esc(c.role)}</p>` : ""}
      ${c.note ? more(c.note, "cm-note") : ""}
      ${lookHTML(c)}
      ${progHTML(b, c)}
      <h3>Chapters in Book ${b.number}</h3>
      <p class="muted">${esc(chapterLabel(c.chapters))}</p>
      ${total ? `<div class="chap-strip">${cells.map(([l, on]) => `<i class="${on ? "on" : ""}" title="${typeof l === "number" ? "Chapter " + l : l === "P" ? "Prologue" : "Epilogue"}">${l}</i>`).join("")}</div>` : ""}
      ${extra.length ? `<p class="muted">Also in: ${extra.map(esc).join(", ")}</p>` : ""}
      <div id="also"></div>
      ${c.wiki ? `<p class="src">Source: <a href="${esc(c.wiki)}" target="_blank" rel="noopener">${esc(c.name)} on the Dungeon Crawler Carl Wiki</a></p>` : ""}
    </div>`);
  // other books this character is in (only unlocked ones are named)
  const idx = await loadIndex(); const found = [], lockedHits = [];
  for (const bk of idx.books) {
    if (bk.number === b.number) continue;
    const data = await loadBook(bk.number);
    const hit = data.characters.find(x => (c.wiki && x.wiki === c.wiki) || x.name === c.name);
    if (hit) (unlocked(bk.number) ? found : lockedHits).push(bk.number);
  }
  fitMore(m.el);
  m.el.querySelectorAll(".prog-tabs button").forEach(btn => btn.addEventListener("click", () => {
    m.el.querySelectorAll(".prog-tabs button").forEach(x => x.classList.toggle("on", x === btn));
    m.el.querySelectorAll(".prog-pane").forEach(p => p.hidden = p.dataset.p !== btn.dataset.p);
  }));
  if (pane) { const btn = m.el.querySelector(`.prog-tabs button[data-p="${pane}"]`); if (btn) { btn.click(); btn.scrollIntoView({ block: "center" }); } }
  const also = $("#also", m.el); if (!also) return;
  if (found.length || lockedHits.length) also.innerHTML = `<h3>Other books</h3><p>${found.map(x => `<a href="#/book/${x}/characters" class="chip link">Book ${x}</a>`).join(" ")}${lockedHits.length ? ` <span class="muted">${found.length ? "and " : ""}${lockedHits.length} locked book${lockedHits.length > 1 ? "s" : ""}</span>` : ""}</p>`;
  also.querySelectorAll("a").forEach(a => a.addEventListener("click", () => m.close()));
}

function lookHTML(c) {
  const L = c.look; if (!L) return "";
  const bits = [];
  if (L.skinNote) bits.push(`<b>Colouring:</b> ${esc(L.skinNote)}`);
  if (L.hairNote) bits.push(`<b>Hair:</b> ${esc(L.hairNote)}`);
  if (L.eyeNote) bits.push(`<b>Eyes:</b> ${esc(L.eyeNote)}`);
  if (L.species && L.species !== c.species) bits.push(`<b>Drawn as:</b> ${esc(L.species)}`);
  return bits.length ? `<p class="look muted small">${bits.join(" · ")}</p>` : "";
}

const STAT_RE = /\b(STR|INT|CON|DEX|CHA)\s+(\d+)/g;
function progHTML(b, c) {
  const P = c.prog;
  const owned = b.gear.filter(g => g.who && c.name && new RegExp("\\b" + c.name.split(" ")[0].replace(/[^\w]/g, "") + "\\b", "i").test(g.who));
  if (!P && !owned.length) return "";
  const stats = []; let m; STAT_RE.lastIndex = 0;
  if (P && P.stats) while ((m = STAT_RE.exec(P.stats))) if (!stats.find(s => s[0] === m[1])) stats.push([m[1], m[2]]);
  const list = (arr, empty) => arr && arr.length ? `<ul class="plist">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="muted small">${empty}</p>`;
  const gearList = P ? P.gear : owned.map(g => g.name + (g.does ? ` (${g.does})` : ""));
  const panes = [["stats", "Stats"], ["spells", `Spells${P && P.spells.length ? ` <small>${P.spells.length}</small>` : ""}`], ["gear", `Gear <small>${gearList.length}</small>`]];
  if (P && P.skills.length) panes.splice(2, 0, ["skills", `Skills <small>${P.skills.length}</small>`]);
  return `<h3>At the end of Book ${b.number}</h3>
    <div class="prog">
      ${P ? `<div class="prog-level"><span>Level</span><b>${esc(String(P.level).split(" (")[0])}</b></div>` : ""}
      <div class="seg prog-tabs">${panes.map(([k, l], i) => `<button type="button" class="${i ? "" : "on"}" data-p="${k}">${l}</button>`).join("")}</div>
      <div class="prog-pane" data-p="stats">${stats.length ? `<div class="stats">${stats.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b><i style="--w:${Math.min(100, v / 1.5)}%"></i></div>`).join("")}</div>` : ""}
        ${P && P.stats ? more(P.stats, "stat-note") : `<p class="muted small">The wiki doesn't give stats for this character in this book.</p>`}</div>
      <div class="prog-pane" data-p="spells" hidden>${list(P && P.spells, "No known spells in this book.")}</div>
      ${P && P.skills.length ? `<div class="prog-pane" data-p="skills" hidden>${list(P.skills)}</div>` : ""}
      <div class="prog-pane" data-p="gear" hidden>${list(gearList, "No gear recorded in this book.")}</div>
      ${P && P.other ? `<p class="muted small">${esc(P.other)}</p>` : ""}
    </div>`;
}

function boxCards(x) {
  const cards = x.items && x.items.length ? x.items.map((it, k) => {
    const who = it.match(/^(Carl|Donut|Katia|Mongo|Imani|Elle|Louis|Prepotente|Mordecai|Zev):\s*(.+)$/);
    const name = who ? who[2] : it, sp = itemSprite({ name, type: "", looks: name, rarity: x.tier });
    return `<button type="button" class="lb-card" data-item="${esc(name)}" style="--i:${k};--n:${x.items.length}"><img src="${sp.url}" alt="" width="56" height="56"><span>${who ? `<small>${esc(who[1])}</small>` : ""}${esc(name.charAt(0).toUpperCase() + name.slice(1))}<em class="lb-go">Open in Gear ›</em></span></button>`;
  }) : [`<div class="lb-card empty" style="--i:0;--n:1"><span class="qmark">?</span><span>The wiki doesn't say what was inside.</span></div>`];
  return `<div class="lb-cards" aria-live="polite">${cards.join("")}</div>`;
}

// match a loot-box item to a Gear entry by name, ignoring notes in brackets and leading "the/a/an"
async function findGearFor(b) {
  const idx = await loadIndex();
  const books = [b, ...(await Promise.all(idx.books.filter(x => x.number !== b.number && unlocked(x.number)).map(x => loadBook(x.number))))];
  const clean = t => norm(t).replace(/\([^)]*\)/g, " ").replace(/^(the|an?)\s+/, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const pool = books.flatMap(bk => bk.gear.map(g => ({ n: bk.number, g, key: clean(g.name) })));
  return item => {
    const q = clean(item); if (q.length < 3) return null;
    return pool.find(p => p.key === q) || pool.find(p => p.key.includes(q) || (p.key.length > 5 && q.includes(p.key))) || null;
  };
}

function lootBoxes(panel, b) {
  panel.innerHTML = `
    <p class="muted note">Tap a box to open it and see what it gave; tap again to close it. Boxes are original drawings styled by tier, and boxes the books describe get their own shape. Box names are as the wiki lists them; everything else is in our own words, with "?" where the wiki doesn't say.</p>
    <div class="card"><h2>How boxes work</h2><div id="howbox"></div><div class="tier-row" id="tiers"></div></div>
    <div class="box-grid">${b.boxes.map((x, i) => `
      <article class="lbox" data-i="${i}" style="--t:${rarityColour(x.tier)}">
        <button type="button" class="box-btn" aria-expanded="false" aria-label="Open ${esc(x.name)}">${boxSVG(x)}</button>
        <div class="lb-body"><div class="kicker">${esc(x.tier || "?")}</div><h3>${esc(x.name)}</h3>
          ${more("Earned: " + x.how, "lb-how")}
          ${x.look ? `<p class="muted small lb-look">${esc(x.look)}.</p>` : ""}
          ${x.note ? `<p class="muted small">${esc(x.note.replace(/^\?\s*/, ""))}</p>` : ""}
          <p class="lb-hint muted small">Tap the box to open it</p></div>
        ${boxCards(x)}
      </article>`).join("")}</div>`;
  fetch("data/boxes.json").then(r => r.json()).then(d => {
    $("#howbox", panel).innerHTML = more(d.how, "how");
    $("#tiers", panel).innerHTML = d.tiers.map(t => `<details class="tier tier-${tierKey(t.name)}"><summary>${boxSVG({ name: t.name, tier: t.name, how: "" }, 44)}<b>${esc(t.name)}</b></summary><p><b>Looks:</b> ${esc(t.looks)}</p><p><b>Usually holds:</b> ${esc(t.holds)}</p></details>`).join("");
    fitMore(panel);
  });
  panel.querySelectorAll(".lbox").forEach(el => {
    const btn = el.querySelector(".box-btn"), hint = el.querySelector(".lb-hint"), name = el.querySelector("h3").textContent;
    btn.addEventListener("click", () => {
      if (el.classList.contains("opening")) return;
      if (el.classList.contains("opened")) {
        el.classList.remove("opened"); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Open " + name); hint.textContent = "Tap the box to open it"; return;
      }
      el.classList.add("opening");
      setTimeout(() => { el.classList.remove("opening"); el.classList.add("opened"); btn.setAttribute("aria-expanded", "true"); btn.setAttribute("aria-label", "Close " + name); hint.textContent = "Tap the box to close it"; }, 900);
    });
  });
  // each content card opens that item in the Gear tab (this book first, then other unlocked books), or a search
  findGearFor(b).then(find => panel.querySelectorAll(".lb-card[data-item]").forEach(card => {
    const hit = find(card.dataset.item);
    card.querySelector(".lb-go").textContent = hit ? (hit.n === b.number ? "Open in Gear ›" : `Open in Book ${hit.n} Gear ›`) : "Search for it ›";
    card.addEventListener("click", e => {
      e.stopPropagation();
      if (hit) { pendingFind = hit.g.name; location.hash = `#/book/${hit.n}/gear`; }
      else location.hash = "#/search/" + encodeURIComponent(card.dataset.item.replace(/\([^)]*\)/g, "").trim());
    });
  }));
}

function gearTab(panel, b) {
  const types = [...new Set(b.gear.map(g => g.type))].sort();
  panel.innerHTML = `
    <div class="filters"><input type="search" id="gq" placeholder="Search gear" aria-label="Search gear">
      <select id="gt" aria-label="Type"><option value="">All types</option>${types.map(t => `<option>${esc(t)}</option>`).join("")}</select></div>
    <p class="muted note">Pictures are original pixel art drawn from each item's type and the colours in its description. Item names are as the wiki lists them; looks and effects are in our own words, with "?" where the wiki doesn't say.</p>
    <div class="gear-list" id="glist"></div>`;
  const draw = () => {
    const q = $("#gq", panel).value.trim().toLowerCase(), t = $("#gt", panel).value;
    const list = b.gear.filter(g => (!t || g.type === t) && (!q || (g.name + " " + g.who + " " + g.does + " " + g.looks).toLowerCase().includes(q)));
    $("#glist", panel).innerHTML = list.length ? list.map(g => { const sp = itemSprite(g); return `
      <article class="gear" style="--r:${rarityColour(g.rarity)}">
        <img src="${sp.url}" alt="" width="96" height="96">
        <div class="g-body"><div class="kicker">${esc(g.type)}${g.rarity && g.rarity !== "?" ? " · " + esc(g.rarity) : ""}</div>
          <h3>${esc(g.name)}</h3>
          <p class="muted small"><b>Owner:</b> ${esc(g.who || "?")}</p>
          ${more(`${g.does ? "Does: " + g.does + ". " : ""}${g.looks ? "Looks: " + g.looks + "." : ""}`.replace(/\.\./g, "."), "g-desc")}
          ${g.wiki ? `<a class="src small" href="${esc(g.wiki)}" target="_blank" rel="noopener">Wiki page</a>` : ""}</div>
      </article>`; }).join("") : `<p class="muted">No gear matches.</p>`;
    fitMore(panel);
  };
  $("#gq", panel).addEventListener("input", draw); $("#gt", panel).addEventListener("input", draw); draw();
}

function achievements(panel, b) {
  const tiers = ["All", ...TIERS, "Other"];
  panel.innerHTML = `
    <div class="filters"><input type="search" id="aq" placeholder="Search achievements" aria-label="Search achievements">
    <div class="seg" id="tier">${tiers.map((t, i) => `<button class="${i ? "" : "on"}" data-t="${t}">${t}</button>`).join("")}</div></div>
    <p class="muted note">Achievement titles are as the wiki lists them. What each one is for is described in our own words. "Earned by" is often our best guess from the plot, and is marked with "?" where the wiki doesn't say.</p>
    <div class="ach-list" id="alist"></div>`;
  let tier = "All";
  const draw = () => {
    const q = $("#aq", panel).value.trim().toLowerCase();
    const list = b.achievements.filter(a => (tier === "All" || tierOf(a.reward) === tier) && (!q || (a.name + " " + a.for + " " + a.reward).toLowerCase().includes(q)));
    $("#alist", panel).innerHTML = list.length ? list.map(a => `
      <article class="ach tier-${tierOf(a.reward).toLowerCase()}">
        <div class="ach-badge">${a.unnamed ? "?" : "★"}</div>
        <div class="ach-body">
          <h3>${esc(a.name)}</h3>
          ${more("Awarded for: " + a.for, "a-for")}
          <p><b>Reward:</b> ${esc(a.reward)}</p>
          <p class="muted"><b>Earned by:</b> ${esc(a.earnedBy)}${a.floor ? ` · Floor ${a.floor}` : ""}${a.note ? ` · ${esc(a.note)}` : ""}</p>
        </div>
      </article>`).join("") : `<p class="muted">No achievements match.</p>`;
  };
  $("#aq", panel).addEventListener("input", draw);
  panel.querySelectorAll("#tier button").forEach(btn => btn.addEventListener("click", () => { tier = btn.dataset.t; panel.querySelectorAll("#tier button").forEach(x => x.classList.toggle("on", x === btn)); draw(); }));
  draw(); fitMore(panel);
  $("#aq", panel).addEventListener("input", () => fitMore(panel));
}

function floors(panel, b) {
  panel.innerHTML = b.floorMaps.map(f => `
    <article class="card floor-card">
      <div class="fc-head"><div><div class="kicker">Floor ${f.number}</div><h2>${esc(f.name)}</h2></div>
      <a class="btn primary" href="#/book/${b.number}/floor/${f.number}">Open 3D map</a></div>
      ${more(f.layout, "f-layout")}
      <h3>Featured rooms</h3>
      <p class="muted">Tap a room to open its own 3D map.</p>
      <ul class="rooms">${f.rooms.map((r, i) => `<li><a href="#/book/${b.number}/room/${f.number}/${i}"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> <b>${esc(r.name)}</b></a>${more(r.desc, "r-desc")}</li>`).join("")}</ul>
    </article>`).join("");
}

// ---------- 3D floor view ----------
let viewer = null, walkKeys = null;
async function renderFloor(n, fnum, roomIdx) {
  const b = await loadBook(n);
  if (!unlocked(n)) { location.replace("#/"); return; }
  const f = b.floorMaps.find(x => x.number === fnum); if (!f) { location.replace(`#/book/${n}/floors`); return; }
  scrollHandler = null; depthEl.textContent = `Floor ${fnum}`;
  document.title = `Floor ${fnum}: ${f.name} · Crawler's Codex`;
  app.innerHTML = `
    <section class="map-view">
      <div class="map-canvas" id="mapc"><div class="map-loading">Building floor ${fnum}…</div></div>
      <div class="map-hud top">
        <a class="btn ghost" href="#/book/${n}/floors">‹ Back</a>
        <div class="map-title"><div class="kicker">Book ${n} · Floor ${fnum}</div><b>${esc(f.name)}</b></div>
        <button class="btn ghost" id="list">Rooms</button>
      </div>
      <div class="map-zoom"><button class="btn round" id="zin" aria-label="Zoom in">+</button><button class="btn round" id="zout" aria-label="Zoom out">−</button><button class="btn round" id="home" aria-label="Whole floor">⌂</button><button class="btn round walk-btn" id="walk" aria-label="Street view" title="Street view">🚶</button></div>
      <div class="walk-hud" id="walkhud" hidden>
        <div class="walk-top"><button class="btn ghost" id="walkexit">‹ Map view</button><div class="walk-where" id="walkwhere"></div></div>
        <div class="walk-hint" id="walkhint"></div>
        <button class="btn primary walk-go" id="walkgo" hidden></button>
        <div class="walk-pad" id="walkpad"><button class="btn round" id="wjump" aria-label="Jump">⤒</button><button class="btn round" id="wfly" aria-label="Fly">🪽</button><button class="btn round" id="wup" aria-label="Fly up" hidden>▲</button><button class="btn round" id="wdown" aria-label="Fly down" hidden>▼</button><button class="btn round" id="wview" aria-label="Switch view">👁</button></div>
      </div>
      <div class="pick-panel" id="pick" hidden>
        <p id="pickmsg">Click a spot on the map to start walking there.</p>
        <div class="fig-row" id="figs"></div>
        <div class="pick-nav"><button class="btn ghost" id="pickcancel">Cancel</button><button class="btn ghost" id="pickroom" hidden></button><button class="btn primary" id="pickgo" disabled>Start walking</button></div>
      </div>
      <div class="map-sheet" id="sheet">
        <div class="sheet-body" id="sheetb"></div>
        <div class="sheet-nav"><button class="btn ghost" id="prev">‹ Prev</button><button class="btn primary" id="enter">Open room map</button><button class="btn ghost" id="next">Next ›</button></div>
      </div>
      <div class="room-drawer" id="drawer"><h3>Featured rooms</h3><p class="muted small">Tap a room to open its own 3D map.</p><ol>${f.rooms.map((r, i) => `<li><button data-i="${i}"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> ${esc(r.name)}</button></li>`).join("")}</ol></div>
    </section>`;
  document.body.classList.add("no-scroll");
  let mod;
  try { mod = await import("./floor3d.js"); }
  catch (e) { $("#mapc").innerHTML = `<div class="map-loading">The 3D map couldn't load on this device.</div>`; return; }
  $("#mapc").innerHTML = "";
  const sheetb = $("#sheetb"), enter = $("#enter");
  const show = (i, mode) => {
    if (i < 0) { sheetb.innerHTML = `<p class="muted">Drag to rotate, pinch to zoom, tap a beacon to visit a room.</p>${more(f.layout, "sheet-more")}`; fitMore(sheetb); enter.textContent = "Open room map"; enter.disabled = true; return; }
    const r = f.rooms[i]; enter.disabled = false;
    enter.textContent = "Open room map";
    sheetb.innerHTML = `<div class="kicker"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> Room ${i + 1} of ${f.rooms.length}${mode === "room" ? " · inside" : ""}</div><h3>${esc(r.name)}</h3>${more(r.desc, "sheet-more")}`; fitMore(sheetb);
    history.replaceState(null, "", `#/book/${n}/floor/${fnum}/${i}`);
  };
  const hud = $("#walkhud"), go = $("#walkgo"), where = $("#walkwhere"), view = $("section.map-view");
  const touch = matchMedia("(pointer: coarse)").matches;
  $("#walkhint").textContent = touch ? "Stick to walk, drag to look. Jump, fly and view buttons are on the right." : "W A S D to walk, Shift to run, drag to look, Space to jump, F to fly (Space up, C down), V to switch view, Enter to go in.";
  let walkState = null, stickEl = null;
  const pick = $("#pick"), pickgo = $("#pickgo"), pickroom = $("#pickroom"), pickmsg = $("#pickmsg");
  const onWalk = st => {
    walkState = st; view.classList.toggle("walking", st.walking); view.classList.toggle("picking", !!st.picking); hud.hidden = !st.walking; pick.hidden = !st.picking;
    if (st.picking) { pickgo.disabled = !st.picked; pickmsg.textContent = st.picked ? (touch ? "Tap the figure or Start walking. Tap elsewhere to move it." : "Click the figure or Start walking. Click elsewhere to move it.") : (touch ? "Tap a spot on the map to start walking there." : "Click a spot on the map to start walking there."); const c = viewer && viewer.current; pickroom.hidden = !(c >= 0); if (c >= 0) pickroom.textContent = touch ? "Start at room" : `Start at ${f.rooms[c].name}`; }
    if (st.walking) { $("#wup").hidden = $("#wdown").hidden = !st.flying; $("#wfly").classList.toggle("on", !!st.flying); $("#wview").classList.toggle("on", !!st.third); $("#wjump").hidden = !!st.flying; }
    if (st.walking && touch && !stickEl) stickEl = mod.makeStick(hud, (x, y) => viewer.setStick(x, y));
    if (st.inRoom) { where.textContent = f.rooms[st.room].name; go.hidden = false; go.textContent = "Leave the room"; }
    else { where.textContent = st.near >= 0 && touch ? `Near: ${f.rooms[st.near].name}` : `Floor ${fnum}: ${f.name}`; go.hidden = st.near < 0; if (st.near >= 0) go.textContent = touch ? "Walk in ›" : `Walk into ${f.rooms[st.near].name}`; }
  };
  try { viewer = mod.openFloor($("#mapc"), f, { onSelect: show, onWalk }); }
  catch (e) { $("#mapc").innerHTML = `<div class="map-loading">This device couldn't start 3D graphics (WebGL).</div>`; return; }
  show(-1);
  $("#prev").onclick = () => viewer.prev(); $("#next").onclick = () => viewer.next();
  enter.onclick = () => { if (viewer.current >= 0) location.hash = `#/book/${n}/room/${fnum}/${viewer.current}`; };
  $("#zin").onclick = () => viewer.zoom(0.75); $("#zout").onclick = () => viewer.zoom(1.33); $("#home").onclick = () => viewer.overview();
  $("#walk").onclick = () => viewer.startPick();
  $("#figs").innerHTML = mod.FIGURES.map(x => `<button class="fig${x.id === "crawler" ? " on" : ""}" data-id="${x.id}" title="${esc(x.note)}"><span style="background:${x.swatch}"></span>${esc(x.name)}</button>`).join("");
  $("#figs").querySelectorAll(".fig").forEach(b => b.onclick = () => { $("#figs").querySelectorAll(".fig").forEach(x => x.classList.toggle("on", x === b)); viewer.setFigure(b.dataset.id); });
  $("#pickcancel").onclick = () => viewer.cancelPick();
  pickgo.onclick = () => viewer.startPicked();
  pickroom.onclick = () => viewer.startWalk(viewer.current);
  const hold = (el, v) => { el.addEventListener("pointerdown", e => { e.preventDefault(); viewer.setFlyAxis(v); }); for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => viewer.setFlyAxis(0)); };
  hold($("#wup"), 1); hold($("#wdown"), -1);
  $("#wjump").onclick = () => viewer.jump(); $("#wfly").onclick = () => viewer.toggleFly(); $("#wview").onclick = () => viewer.toggleView();
  $("#walkexit").onclick = () => viewer.exitWalk();
  go.onclick = () => { if (!walkState) return; if (walkState.inRoom) viewer.walkOut(); else viewer.walkIn(walkState.near); };
  walkKeys = e => { if (e.key === "Enter" && walkState && walkState.walking && !go.hidden) { e.preventDefault(); go.click(); } if (e.key === "Escape" && walkState && walkState.walking) viewer.exitWalk(); else if (e.key === "Escape" && walkState && walkState.picking) viewer.cancelPick(); };
  window.addEventListener("keydown", walkKeys);
  const drawer = $("#drawer");
  $("#list").onclick = () => drawer.classList.toggle("open");
  drawer.querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => { location.hash = `#/book/${n}/room/${fnum}/${btn.dataset.i}`; }));
  if (roomIdx != null && !isNaN(roomIdx)) setTimeout(() => viewer.select(roomIdx), 400);
}


// ---------- stand-alone 3D room map ----------
async function renderRoom(n, fnum, idx) {
  const b = await loadBook(n);
  if (!unlocked(n)) { location.replace("#/"); return; }
  // every featured room in this book, in floor order, for Prev / Next
  const all = b.floorMaps.flatMap(f => f.rooms.map((r, i) => ({ f, r, i })));
  const pos = all.findIndex(x => x.f.number === fnum && x.i === idx);
  if (pos < 0) { location.replace(`#/book/${n}/floors`); return; }
  const { f, r } = all[pos];
  scrollHandler = null; depthEl.textContent = `Floor ${fnum}`;
  document.title = `${r.name} · Floor ${fnum} · Crawler's Codex`;
  const prev = all[(pos - 1 + all.length) % all.length], next = all[(pos + 1) % all.length];
  app.innerHTML = `
    <section class="map-view room-view">
      <div class="map-canvas" id="roomc"><div class="map-loading">Building ${esc(r.name)}…</div></div>
      <div class="map-hud top">
        <a class="btn ghost" href="#/book/${n}/floors">‹ Floors</a>
        <div class="map-title"><div class="kicker">Floor ${fnum} · Room ${idx + 1} of ${f.rooms.length}</div><b>${esc(r.name)}</b></div>
        <a class="btn ghost" href="#/book/${n}/floor/${fnum}/${idx}" title="See this room on the floor map">Floor map</a>
      </div>
      <div class="map-zoom"><button class="btn round" id="zin" aria-label="Zoom in">+</button><button class="btn round" id="zout" aria-label="Zoom out">−</button><button class="btn round" id="view" aria-label="Change view">👁</button><button class="btn round" id="home" aria-label="Reset view">⌂</button><button class="btn round walk-btn" id="walk" aria-label="Walk around" title="Walk around">🚶</button></div>
      <div class="walk-hud" id="walkhud" hidden><div class="walk-top"><button class="btn ghost" id="walkexit">‹ Room view</button><div class="walk-where">${esc(r.name)}</div></div><div class="walk-hint" id="walkhint"></div><div class="walk-pad"><button class="btn round" id="wjump" aria-label="Jump">⤒</button><button class="btn round" id="wfly" aria-label="Fly">🪽</button><button class="btn round" id="wup" aria-label="Fly up" hidden>▲</button><button class="btn round" id="wdown" aria-label="Fly down" hidden>▼</button><button class="btn round" id="wview" aria-label="Switch view">👁</button></div></div>
      <div class="map-sheet">
        <div class="sheet-body"><div class="kicker"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> ${esc(f.name)}</div>${more(r.desc, "sheet-more")}</div>
        <div class="sheet-nav"><a class="btn ghost" href="#/book/${n}/room/${prev.f.number}/${prev.i}" aria-label="Previous room">‹ Prev</a><a class="btn primary" href="#/book/${n}/floor/${fnum}/${idx}">On floor map</a><a class="btn ghost" href="#/book/${n}/room/${next.f.number}/${next.i}" aria-label="Next room">Next ›</a></div>
      </div>
    </section>`;
  document.body.classList.add("no-scroll");
  fitMore(app);
  let mod;
  try { mod = await import("./room3d.js"); } catch (e) { $("#roomc").innerHTML = `<div class="map-loading">The 3D room couldn't load on this device.</div>`; return; }
  $("#roomc").innerHTML = "";
  try { viewer = mod.openRoom($("#roomc"), r, f, idx); }
  catch (e) { console.error(e); $("#roomc").innerHTML = `<div class="map-loading">This device couldn't start 3D graphics (WebGL).</div>`; return; }
  $("#zin").onclick = () => viewer.zoom(0.75); $("#zout").onclick = () => viewer.zoom(1.33); $("#home").onclick = () => viewer.home(); $("#view").onclick = () => viewer.nextView();
  const touch = matchMedia("(pointer: coarse)").matches, hud = $("#walkhud"), view = $("section.map-view"); let stickEl = null;
  $("#walkhint").textContent = touch ? "Stick to walk, drag to look. Jump, fly and view buttons are on the right." : "W A S D to walk, Shift to run, drag to look, Space to jump, F to fly (Space up, C down), V to switch view, Esc to stop.";
  const hold = (el, v) => { el.addEventListener("pointerdown", e => { e.preventDefault(); viewer.setFlyAxis(v); }); for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => viewer.setFlyAxis(0)); };
  hold($("#wup"), 1); hold($("#wdown"), -1);
  $("#wjump").onclick = () => viewer.jump(); $("#wfly").onclick = () => viewer.toggleFly(); $("#wview").onclick = () => viewer.toggleView();
  viewer.onState(st => { $("#wup").hidden = $("#wdown").hidden = !st.flying; $("#wfly").classList.toggle("on", !!st.flying); $("#wview").classList.toggle("on", !!st.third); $("#wjump").hidden = !!st.flying; });
  const setWalk = on => { view.classList.toggle("walking", on); hud.hidden = !on; if (on && touch && !stickEl) stickEl = mod.makeStick(hud, (x, y) => viewer.setStick(x, y)); };
  $("#walk").onclick = () => { viewer.startWalk(); setWalk(true); };
  $("#walkexit").onclick = () => { viewer.exitWalk(); setWalk(false); };
  walkKeys = e => { if (e.key === "Escape" && viewer && viewer.walking) $("#walkexit").click(); };
  window.addEventListener("keydown", walkKeys);
}

// ---------- router ----------
// ---------- search across every unlocked book ----------
let pendingFind = null;
const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "");
function searchIndex(b) {
  const out = [], n = b.number;
  for (const c of b.characters) {
    const P = c.prog || {};
    out.push({ type: "Character", n, title: c.name, sub: [KIND_LABEL[c.kind] || "Other", c.species && c.species !== "?" ? c.species : "", c.role && c.role !== "?" ? c.role : ""].filter(Boolean).join(" · "),
      text: [c.name, c.species, c.role, c.note, c.look && c.look.species].join(" "), c });
    for (const [k, label] of [["spells", "Spell"], ["skills", "Skill"], ["gear", "Gear"]])
      for (const x of P[k] || []) if (!(k === "gear" && b.gear.some(g => norm(g.name) === norm(x.split(" (")[0])))) out.push({ type: label, n, title: x.split(" (")[0], sub: `${label === "Gear" ? "Owned" : "Known"} by ${c.name}: ${x}`, text: x + " " + c.name, c, pane: k });
  }
  b.gear.forEach(g => out.push({ type: "Gear", n, title: g.name, sub: [g.type, g.who].filter(Boolean).join(" · "), text: [g.name, g.type, g.who, g.looks, g.does].join(" "), find: g.name, tab: "gear" }));
  b.achievements.forEach(a => out.push({ type: "Achievement", n, title: a.name, sub: a.for, text: [a.name, a.for, a.reward, a.earnedBy].join(" "), find: a.name, tab: "achievements" }));
  b.boxes.forEach(x => out.push({ type: "Loot box", n, title: x.name, sub: [x.tier, x.contents].filter(Boolean).join(" · "), text: [x.name, x.tier, x.how, x.contents].join(" "), find: x.name, tab: "boxes" }));
  b.floorMaps.forEach(f => {
    out.push({ type: "Floor", n, title: `Floor ${f.number}: ${f.name}`, sub: f.layout, text: [f.name, f.layout].join(" "), href: `#/book/${n}/floor/${f.number}` });
    f.rooms.forEach((r, i) => out.push({ type: "Room", n, title: r.name, sub: `${r.kind} · Floor ${f.number}`, text: [r.name, r.kind, r.desc].join(" "), href: `#/book/${n}/room/${f.number}/${i}` }));
  });
  return out;
}
function score(e, words) {
  const t = norm(e.title), body = norm(e.text);
  if (!words.every(w => body.includes(w) || t.includes(w))) return 0;
  let s = 1; const q = words.join(" ");
  if (t === q) s += 100; else if (t.startsWith(q)) s += 60; else if (t.includes(q)) s += 40;
  s += words.filter(w => t.includes(w)).length * 10;
  if (e.type === "Character") s += 5;
  return s;
}
const SICON = { Gear: "⚔", Achievement: "★", "Loot box": "▣", Floor: "▤", Room: "⌂", Spell: "✦", Skill: "◆" };
async function renderSearch(q0) {
  scrollHandler = null; depthEl.textContent = "Search"; document.title = "Search · Crawler's Codex";
  const idx = await loadIndex();
  const open = idx.books.filter(b => unlocked(b.number)).map(b => b.number), locked = idx.books.length - open.length;
  app.innerHTML = `
    <section class="panel search-page">
      <a href="#/" class="back">‹ All books</a>
      <h1>Search everything</h1>
      <input type="search" id="sq" placeholder="Try Imani, back patch, Heal, Celestial…" aria-label="Search everything" autocomplete="off" value="${esc(q0)}">
      <div class="seg" id="stype"></div>
      <p class="muted small" id="sinfo"></p>
      <div id="sres"></div>
    </section>`;
  const books = await Promise.all(open.map(loadBook));
  const all = books.flatMap(searchIndex);
  const inp = $("#sq"); let type = "All";
  const draw = () => {
    const q = inp.value.trim(); history.replaceState(null, "", "#/search/" + encodeURIComponent(q)); lastHash = location.hash;
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) { $("#sres").innerHTML = ""; $("#stype").innerHTML = ""; $("#sinfo").textContent = open.length ? `Searches characters, spells, skills, gear, achievements, loot boxes, floors and rooms in your ${open.length} unlocked book${open.length > 1 ? "s" : ""}.` : "Unlock a book first. Search only looks inside books you've unlocked."; return; }
    const hits = all.map(e => [e, score(e, words)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || a[0].n - b[0].n).map(x => x[0]);
    const types = ["All", ...new Set(hits.map(h => h.type))];
    if (!types.includes(type)) type = "All";
    $("#stype").innerHTML = types.length > 2 ? types.map(t => `<button type="button" class="${t === type ? "on" : ""}" data-t="${esc(t)}">${esc(t)}${t === "All" ? "" : ` <small>${hits.filter(h => h.type === t).length}</small>`}</button>`).join("") : "";
    $("#stype").querySelectorAll("button").forEach(btn => btn.onclick = () => { type = btn.dataset.t; draw(); });
    const shown = hits.filter(h => type === "All" || h.type === type).slice(0, 150);
    $("#sinfo").textContent = `${hits.length} result${hits.length === 1 ? "" : "s"}${hits.length > 150 ? " (showing the first 150)" : ""}${locked ? ` · ${locked} locked book${locked > 1 ? "s" : ""} not searched` : ""}`;
    $("#sres").innerHTML = shown.length ? shown.map(h => `
      <button type="button" class="sres" data-i="${all.indexOf(h)}" style="--h:${HUES[h.n]}">
        ${h.c && h.type === "Character" ? `<img src="${spriteFor(h.c)}" alt="" width="48" height="48">` : `<span class="sicon">${SICON[h.type] || "•"}</span>`}
        <span class="sbody"><span class="kicker">${esc(h.type)} · Book ${h.n}</span><b>${esc(h.title)}</b>${h.sub ? `<span class="ssub">${esc(h.sub)}</span>` : ""}</span>
      </button>`).join("") : `<p class="muted">Nothing matches "${esc(q)}" in your unlocked books.</p>`;
    $("#sres").querySelectorAll(".sres").forEach(el => el.onclick = () => {
      const h = all[+el.dataset.i];
      if (h.href) { location.hash = h.href; return; }
      if (h.c) { charModal(books.find(x => x.number === h.n), h.c, h.pane || null); return; }
      pendingFind = h.find; location.hash = `#/book/${h.n}/${h.tab}`;
    });
  };
  inp.addEventListener("input", draw); draw(); if (!q0) inp.focus();
}

async function route() {
  if (viewer) { viewer.dispose(); viewer = null; }
  if (walkKeys) { window.removeEventListener("keydown", walkKeys); walkKeys = null; }
  document.body.classList.remove("no-scroll");
  modalRoot.innerHTML = "";
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  try {
    if (parts[0] === "book" && parts[1]) {
      const n = +parts[1];
      if (parts[2] === "floor") return await renderFloor(n, +parts[3], parts[4] != null ? +parts[4] : null);
      if (parts[2] === "room") return await renderRoom(n, +parts[3], +parts[4]);
      return await renderBook(n, parts[2] || "overview");
    }
    if (parts[0] === "search") return await renderSearch(decodeURIComponent(parts.slice(1).join("/")));
    await renderDashboard();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<section class="panel"><div class="card"><h2>Something went wrong</h2><p>${esc(e.message)}</p><a class="btn" href="#/">Back to all books</a></div></section>`;
  }
}
let lastHash = null;
window.addEventListener("hashchange", () => {
  // room changes inside the map shouldn't rebuild the scene
  const a = (lastHash || "").split("/").slice(0, 5).join("/"), bb = location.hash.split("/").slice(0, 5).join("/");
  const same = a === bb && location.hash.includes("/floor/") && viewer && viewer.select;
  lastHash = location.hash; if (!same) route();
});
lastHash = location.hash; route();
