import { spriteFor } from "./sprites.js";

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
  const prior = b.number > 1 ? ` It also gives away how books 1${b.number > 2 ? "–" + (b.number - 1) : ""} end.` : "";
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
  const tabs = [["overview", "Summary"], ["characters", `Characters <small>${b.characters.length}</small>`], ["achievements", `Achievements <small>${b.achievements.length}</small>`], ["floors", `Floors <small>${b.floorMaps.length}</small>`]];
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
  window.scrollTo({ top: 0 });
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
  return `<button class="ch" data-id="${esc(c.id)}">
    <img src="${spriteFor(c)}" alt="" width="64" height="64">
    <span class="ch-name">${esc(c.name)}</span>
    <span class="ch-sub">${esc(KIND_LABEL[c.kind] || "Other")}${c.status.startsWith("dead") ? " · <b class='dead'>Dead</b>" : ""}</span>
  </button>`;
}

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
    <p class="muted note">Badges are original pixel art made from each character's species and role. Chapters come from the wiki's chapter summaries, so minor characters may appear in more chapters than listed.</p>
    <div class="grid" id="grid"></div>`;
  const grid = $("#grid", panel);
  const draw = () => {
    const q = $("#q", panel).value.trim().toLowerCase(), k = $("#kind", panel).value, s = $("#status", panel).value, ahead = $("#ahead", panel).checked;
    store.set("hideAhead", ahead);
    const list = b.characters.filter(c => (!q || (c.name + " " + c.species + " " + c.role).toLowerCase().includes(q)) && (!k || c.kind === k) && (!s || c.status.startsWith(s)) && (!ahead || reached >= total || (c.firstChapter != null && c.firstChapter <= reached)));
    grid.innerHTML = list.length ? list.map(charCard).join("") : `<p class="muted">No characters match${ahead ? ", or you haven't reached any yet" : ""}.</p>`;
    grid.querySelectorAll(".ch").forEach(el => el.addEventListener("click", () => charModal(b, b.characters.find(c => c.id === el.dataset.id))));
  };
  panel.querySelectorAll("input,select").forEach(el => el.addEventListener("input", draw)); draw();
}

async function charModal(b, c) {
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
        <img class="big" src="${spriteFor(c)}" alt="" width="64" height="64">
        <div><div class="kicker">${esc(KIND_LABEL[c.kind] || "Other")} · Book ${b.number}</div><h2>${esc(c.name)}</h2>
        <div class="chips"><span class="chip">${esc(c.species && c.species !== "?" ? c.species : "Species unknown")}</span><span class="chip status-${esc(c.status.replace("?", ""))}">${esc(status)}</span>${c.firstBook ? `<span class="chip">First seen in Book ${c.firstBook}</span>` : ""}</div></div>
      </div>
      ${c.role && c.role !== "?" ? `<p><b>Role in this book:</b> ${esc(c.role)}</p>` : ""}
      <p>${esc(c.note)}</p>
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
  const also = $("#also", m.el); if (!also) return;
  if (found.length || lockedHits.length) also.innerHTML = `<h3>Other books</h3><p>${found.map(x => `<a href="#/book/${x}/characters" class="chip link">Book ${x}</a>`).join(" ")}${lockedHits.length ? ` <span class="muted">${found.length ? "and " : ""}${lockedHits.length} locked book${lockedHits.length > 1 ? "s" : ""}</span>` : ""}</p>`;
  also.querySelectorAll("a").forEach(a => a.addEventListener("click", () => m.close()));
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
          <p><b>Awarded for:</b> ${esc(a.for)}</p>
          <p><b>Reward:</b> ${esc(a.reward)}</p>
          <p class="muted"><b>Earned by:</b> ${esc(a.earnedBy)}${a.floor ? ` · Floor ${a.floor}` : ""}${a.note ? ` · ${esc(a.note)}` : ""}</p>
        </div>
      </article>`).join("") : `<p class="muted">No achievements match.</p>`;
  };
  $("#aq", panel).addEventListener("input", draw);
  panel.querySelectorAll("#tier button").forEach(btn => btn.addEventListener("click", () => { tier = btn.dataset.t; panel.querySelectorAll("#tier button").forEach(x => x.classList.toggle("on", x === btn)); draw(); }));
  draw();
  if (b.number === 7) $("#alist", panel).insertAdjacentHTML("beforebegin", `<p class="muted note">The wiki has no achievement list for the ninth floor yet, so this book only has the two its chapter summaries mention. Several achievements earned on the eighth floor are opened in this book; they're listed under Book 6.</p>`);
}

function floors(panel, b) {
  panel.innerHTML = b.floorMaps.map(f => `
    <article class="card floor-card">
      <div class="fc-head"><div><div class="kicker">Floor ${f.number}</div><h2>${esc(f.name)}</h2></div>
      <a class="btn primary" href="#/book/${b.number}/floor/${f.number}">Open 3D map</a></div>
      <p>${esc(f.layout)}</p>
      <h3>Featured rooms</h3>
      <p class="muted">Tap a room to open its own 3D map.</p>
      <ul class="rooms">${f.rooms.map((r, i) => `<li><a href="#/book/${b.number}/room/${f.number}/${i}"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> <b>${esc(r.name)}</b></a><p>${esc(r.desc)}</p></li>`).join("")}</ul>
    </article>`).join("");
}

// ---------- 3D floor view ----------
let viewer = null;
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
      <div class="map-zoom"><button class="btn round" id="zin" aria-label="Zoom in">+</button><button class="btn round" id="zout" aria-label="Zoom out">−</button><button class="btn round" id="home" aria-label="Whole floor">⌂</button></div>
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
    if (i < 0) { sheetb.innerHTML = `<p class="muted">Drag to rotate, pinch to zoom, tap a beacon to visit a room.</p><p class="clamp" title="Tap to read more">${esc(f.layout)}</p>`; sheetb.querySelector(".clamp").onclick = e => e.target.classList.toggle("open"); enter.textContent = "Open room map"; enter.disabled = true; return; }
    const r = f.rooms[i]; enter.disabled = false;
    enter.textContent = "Open room map";
    sheetb.innerHTML = `<div class="kicker"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> Room ${i + 1} of ${f.rooms.length}${mode === "room" ? " · inside" : ""}</div><h3>${esc(r.name)}</h3><p>${esc(r.desc)}</p>`;
    history.replaceState(null, "", `#/book/${n}/floor/${fnum}/${i}`);
  };
  try { viewer = mod.openFloor($("#mapc"), f, { onSelect: show }); }
  catch (e) { $("#mapc").innerHTML = `<div class="map-loading">This device couldn't start 3D graphics (WebGL).</div>`; return; }
  show(-1);
  $("#prev").onclick = () => viewer.prev(); $("#next").onclick = () => viewer.next();
  enter.onclick = () => { if (viewer.current >= 0) location.hash = `#/book/${n}/room/${fnum}/${viewer.current}`; };
  $("#zin").onclick = () => viewer.zoom(0.75); $("#zout").onclick = () => viewer.zoom(1.33); $("#home").onclick = () => viewer.overview();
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
      <div class="map-zoom"><button class="btn round" id="zin" aria-label="Zoom in">+</button><button class="btn round" id="zout" aria-label="Zoom out">−</button><button class="btn round" id="view" aria-label="Change view">👁</button><button class="btn round" id="home" aria-label="Reset view">⌂</button></div>
      <div class="map-sheet">
        <div class="sheet-body"><div class="kicker"><span class="rk" data-k="${esc(r.kind)}">${esc(r.kind)}</span> ${esc(f.name)}</div><p class="clamp" id="rdesc">${esc(r.desc)}</p></div>
        <div class="sheet-nav"><a class="btn ghost" href="#/book/${n}/room/${prev.f.number}/${prev.i}" aria-label="Previous room">‹ Prev</a><a class="btn primary" href="#/book/${n}/floor/${fnum}/${idx}">On floor map</a><a class="btn ghost" href="#/book/${n}/room/${next.f.number}/${next.i}" aria-label="Next room">Next ›</a></div>
      </div>
    </section>`;
  document.body.classList.add("no-scroll");
  $("#rdesc").onclick = e => e.target.classList.toggle("open");
  let mod;
  try { mod = await import("./room3d.js"); } catch (e) { $("#roomc").innerHTML = `<div class="map-loading">The 3D room couldn't load on this device.</div>`; return; }
  $("#roomc").innerHTML = "";
  try { viewer = mod.openRoom($("#roomc"), r, f, idx); }
  catch (e) { console.error(e); $("#roomc").innerHTML = `<div class="map-loading">This device couldn't start 3D graphics (WebGL).</div>`; return; }
  $("#zin").onclick = () => viewer.zoom(0.75); $("#zout").onclick = () => viewer.zoom(1.33); $("#home").onclick = () => viewer.home(); $("#view").onclick = () => viewer.nextView();
}

// ---------- router ----------
async function route() {
  if (viewer) { viewer.dispose(); viewer = null; }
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
