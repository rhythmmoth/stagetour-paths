"use strict";
const INST = [
  { id: "guitar", name: "Lead" },
  { id: "bass", name: "Groove" },
  { id: "4lpad", name: "Arcade 4-Lane" },
  { id: "5lpad", name: "Arcade 5-Lane" },
];
const DIFFS = ["expert", "hard", "medium", "easy"];
const app = document.getElementById("app");
const list = { inst: "guitar", diff: "expert", q: "", sort: "name" };
let songs = [];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => (n == null ? "–" : n.toLocaleString("en-US"));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const time = (ms) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, "0")}`;
const tier = (t) => (t >= 0 ? t : "–");
const cover = (s, cls) => (s.cover ? `<img class="${cls}" src="${esc(s.cover)}" alt="" loading="lazy">` : `<span class="${cls}"></span>`);
const icon = (i) => `<img src="assets/icons/${i}.webp" alt="" width="32" height="32">`;

function renderList() {
  document.title = "Stage Tour paths";
  app.innerHTML = `
    <div class="controls">
      <input type="search" id="q" placeholder="Search songs, artists, charters" aria-label="Search" value="${esc(list.q)}">
      <select id="diff" aria-label="Difficulty">${DIFFS.map((d) => `<option value="${d}"${d === list.diff ? " selected" : ""}>${cap(d)}</option>`).join("")}</select>
      <select id="sort" aria-label="Sort">
        ${[["name", "Song"], ["artist", "Artist"], ["tier", "Intensity"], ["score", "Score"]].map(([v, l]) => `<option value="${v}"${v === list.sort ? " selected" : ""}>Sort: ${l}</option>`).join("")}
      </select>
    </div>
    <div class="inst-tabs" role="group" aria-label="Instrument">
      ${INST.map((i) => `<button class="inst c-${i.id}" data-inst="${i.id}" aria-pressed="${i.id === list.inst}">${icon(i.id)}${i.name}</button>`).join("")}
    </div>
    <table class="songs">
      <thead><tr><th style="width:56px"></th><th>Song</th><th class="hide-sm">Intensity</th><th>Path</th><th class="num">Score</th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
    <p class="muted" id="count"></p>`;
  app.querySelector("#q").addEventListener("input", (e) => { list.q = e.target.value; renderRows(); });
  app.querySelector("#diff").addEventListener("change", (e) => { list.diff = e.target.value; renderRows(); });
  app.querySelector("#sort").addEventListener("change", (e) => { list.sort = e.target.value; renderRows(); });
  app.querySelectorAll(".inst").forEach((b) => b.addEventListener("click", () => {
    list.inst = b.dataset.inst;
    app.querySelectorAll(".inst").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderRows();
  }));
  app.querySelector("#rows").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-href]");
    if (tr && !e.target.closest("a")) location.hash = tr.dataset.href;
  });
  renderRows();
}

function renderRows() {
  const q = list.q.trim().toLowerCase();
  const rows = songs
    .filter((s) => s.parts[list.inst]?.diffs[list.diff])
    .filter((s) => !q || [s.name, s.artist, s.charter, s.album].some((f) => f.toLowerCase().includes(q)))
    .map((s) => ({ s, part: s.parts[list.inst], r: s.parts[list.inst].diffs[list.diff] }));
  const by = {
    name: (a, b) => a.s.name.localeCompare(b.s.name),
    artist: (a, b) => a.s.artist.localeCompare(b.s.artist) || a.s.name.localeCompare(b.s.name),
    tier: (a, b) => b.part.tier - a.part.tier || a.s.name.localeCompare(b.s.name),
    score: (a, b) => b.r.total - a.r.total,
  };
  rows.sort(by[list.sort]);
  app.querySelector("#rows").innerHTML = rows.map(({ s, part, r }) => {
    const href = `#/song/${encodeURIComponent(s.id)}/${list.inst}/${list.diff}`;
    return `<tr data-href="${href}">
      <td>${cover(s, "cover")}</td>
      <td><div class="title"><a href="${href}">${esc(s.name)}</a></div><div class="artist">${esc(s.artist)}</div></td>
      <td class="hide-sm"><span class="badge">${tier(part.tier)}</span></td>
      <td class="mono">${esc(r.path)}</td>
      <td class="num">${fmt(r.total)}</td></tr>`;
  }).join("");
  app.querySelector("#count").textContent = `${rows.length} songs`;
}

function renderSong(id, inst, diff) {
  const s = songs.find((x) => x.id === id);
  if (!s) { app.innerHTML = `<a class="back" href="#/">← All songs</a><p>Song not found.</p>`; return; }
  if (!s.parts[inst]) inst = INST.find((i) => s.parts[i.id]).id;
  const part = s.parts[inst];
  if (!part.diffs[diff]) diff = DIFFS.find((d) => part.diffs[d]);
  const r = part.diffs[diff];
  const link = (i, d) => `#/song/${encodeURIComponent(s.id)}/${i}/${d}`;
  const instName = INST.find((i) => i.id === inst).name;
  document.title = `${s.name} – ${instName} ${cap(diff)} – Stage Tour paths`;
  const meta = [s.album, s.year, s.genre].filter(Boolean).map(esc).join(" · ");
  app.innerHTML = `
    <a class="back" href="#/">← All songs</a>
    <div class="song-head">${cover(s, "")}
      <div><h1>${esc(s.name)}</h1><div class="artist">${esc(s.artist)}</div>
      <div class="meta">${meta}${s.charter ? `<br>Charted by ${esc(s.charter)}` : ""}</div></div>
    </div>
    <nav class="inst-tabs" aria-label="Instrument">
      ${INST.map((i) => s.parts[i.id]
        ? `<a class="inst c-${i.id}" href="${link(i.id, diff)}" aria-current="${i.id === inst}">${icon(i.id)}${i.name}<span class="tier">${tier(s.parts[i.id].tier)}</span></a>`
        : `<span class="inst c-${i.id}" aria-disabled="true" style="opacity:.35">${icon(i.id)}${i.name}</span>`).join("")}
    </nav>
    <nav class="diffs" aria-label="Difficulty">
      ${DIFFS.filter((d) => part.diffs[d]).map((d) => `<a class="diff" href="${link(inst, d)}" aria-current="${d === diff}">${cap(d)}</a>`).join("")}
    </nav>
    <div class="stats">
      <div class="stat"><div class="k">Path</div><div class="v mono">${esc(r.path)}</div></div>
      <div class="stat"><div class="k">Optimal score</div><div class="v">${fmt(r.total)}</div></div>
      <div class="stat"><div class="k">No Stage Power</div><div class="v">${fmt(r.noSp)} <span class="plus">+${fmt(r.total - r.noSp)}</span></div></div>
    </div>
    ${r.acts.length ? `<table class="acts">
      <thead><tr><th>Phrases</th><th>Activate</th><th class="num">Time</th></tr></thead>
      <tbody>${r.acts.map((a) => `<tr><td class="mono">${esc(a.label)}</td><td>${esc(a.cue)}</td><td class="num">${a.ms != null ? time(a.ms) : ""}</td></tr>`).join("")}</tbody>
    </table>` : ""}
    <div class="legend">
      <span><i style="background:#6be36b"></i>Stage Power phrase</span>
      <span><i style="background:#5b8cff"></i>Activation</span>
      <span><i style="background:#ff5b5b"></i>Squeeze</span>
      <span><i style="background:#ffd84d"></i>Skip whammy</span>
      <span><i style="background:#2a3a8f"></i>Solo</span>
    </div>
    <p class="img-actions"><a href="${esc(r.img)}" target="_blank" rel="noopener">Open full-size image</a></p>
    <img class="path-img" src="${esc(r.img)}" alt="CHOpt path for ${esc(s.name)}, ${instName} ${cap(diff)}">`;
  window.scrollTo(0, 0);
}

function route() {
  const m = location.hash.match(/^#\/song\/([^/]+)\/([^/]+)\/([^/]+)/);
  if (m) renderSong(decodeURIComponent(m[1]), m[2], m[3]);
  else renderList();
}

fetch("data/songs.json")
  .then((r) => r.json())
  .then((data) => { songs = data; window.addEventListener("hashchange", route); route(); })
  .catch(() => { app.innerHTML = `<p>Couldn't load the song list. Try reloading the page.</p>`; });
