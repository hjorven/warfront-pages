import { Game, BUILD, TICK_MS } from "./game.js";
import { OWNER_COLORS, TERRAIN, MAP_W, MAP_H, OWNERS, NATIONS } from "./map.js";
import { saveLocal, loadLocal, getScores, postScore, backendConfigured } from "./storage.js";
import { t, tn, getLang, setLang, fmtNum, nationName, applyStatic } from "./i18n.js";

const canvas = document.getElementById("map");
const ctx = canvas.getContext("2d");
const CELL = canvas.width / MAP_W;
const el = (id) => document.getElementById(id);
const radial = el("radial");

// Beschriftungen sind i18n-Schluessel und werden beim Anzeigen uebersetzt.
const MODES = [
  { mode: "attack", label: "tool.attack" },
  { mode: "city", label: "tool.city" },
  { mode: "factory", label: "tool.factory" },
  { mode: "port", label: "tool.port" },
  { mode: "defense", label: "tool.defense" },
  { mode: "silo", label: "tool.silo" },
  { mode: "sam", label: "tool.sam" },
  { mode: "atom", label: "tool.atomShort" },
  { mode: "hydrogen", label: "tool.hydrogen" },
  { mode: "warship", label: "tool.warship" },
];
const MODE_LABELS = Object.fromEntries(MODES.map((m) => [m.mode, m.label]));
const DIPLO = [
  { action: "ally", label: "dip.ally" },
  { action: "break", label: "dip.betray" },
  { action: "embargo", label: "dip.embargo" },
  { action: "trade", label: "dip.trade" },
  { action: "gold", label: "dip.gold" },
  { action: "troops", label: "dip.troops" },
  { action: "attack", label: "tool.attack" },
];
const KEY_MODES = {
  "0": "attack", "1": "city", "2": "factory", "3": "port", "4": "defense",
  "5": "silo", "6": "sam", "7": "atom", "8": "hydrogen", "9": "warship",
};

let game = null;
let preview = null;
let previewSeed = 0;
let hoverSpawn = -1;
let mode = "attack";
let hover = -1;
let scorePosted = false;
let radialCell = -1;

const fmt = (n) => fmtNum(n);

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function makePreview() {
  previewSeed = Date.now() >>> 0;
  preview = new Game(previewSeed, 2);
}

function showStart() {
  makePreview();
  game = null;
  mode = "attack";
  hover = -1;
  hoverSpawn = -1;
  radial.hidden = true;
  el("start-screen").hidden = false;
  el("overlay").hidden = true;
  el("stats").innerHTML = "";
  el("leaderboard").innerHTML = "";
  el("diplomacy").innerHTML = "";
  el("log").innerHTML = "";
}

function startGame(spawn) {
  game = new Game(previewSeed || (Date.now() >>> 0), spawn);
  preview = null;
  mode = "attack";
  scorePosted = false;
  radial.hidden = true;
  el("start-screen").hidden = true;
  el("overlay").hidden = true;
  for (const b of el("tools").querySelectorAll("button")) b.classList.toggle("active", b.dataset.mode === "attack");
  updateUI();
}

function renderDiplomacy() {
  const rows = [];
  for (let o = 2; o <= OWNERS; o++) {
    const ally = game.isAlly(1, o);
    const bits = [];
    if (ally) bits.push(t("dip.allyFor", { s: Math.ceil(game.allianceRemaining(o) / 10) }));
    if (game.embargoes[o]) bits.push(t("dip.embargo"));
    if (game.isTraitor(o)) bits.push(t("dip.traitor"));
    if (!bits.length) bits.push(t("dip.neutral"));
    const btn = (action, label) => `<button data-dip="${action}" data-owner="${o}">${label}</button>`;
    rows.push(
      `<div class="dip-row"><span>${escapeHtml(game.nationLabel(o))}<small>${bits.join(" · ")}</small></span>` +
      `<span class="dip-actions">${btn("ally", t("dip.ally"))}${btn("break", t("dip.break"))}${btn("gold", "+50k")}${btn("troops", "+5k")}</span></div>`
    );
  }
  el("diplomacy").innerHTML = rows.join("");
}

function updateUI() {
  if (!game) return;
  const { c } = game.counts();
  const s = game.structureCounts(1);
  const troops = game.troops(1);
  const cap = game.maxTroops(1);
  const nation = game.nations[1];

  el("stats").innerHTML = [
    `${nation?.flag || ""} <b>${escapeHtml(nation ? nationName(nation) : t("stats.player"))}</b>`,
    `${t("stats.gold")}: <b>${fmt(game.gold[1])}</b>`,
    `${t("stats.troops")}: <b>${fmt(troops)}</b> / ${fmt(cap)}`,
    `${t("stats.tiles")}: <b>${c[1]}</b>`,
    `${t("stats.cities")}: <b>${s.city}</b>`,
    `${t("stats.warships")}: <b>${game.warshipCount(1)}</b>`,
    game.isTraitor(1) ? `⚠ <b>${t("stats.traitor")}</b>` : "",
    `${t("stats.tick")}: <b>${game.tickCount}</b>`,
  ].filter(Boolean).map((x) => `<span>${x}</span>`).join("");

  el("price-city").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.city)) });
  el("price-factory").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.factory)) });
  el("price-port").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.port)) });
  el("price-defense").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.defense)) });
  el("price-silo").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.silo)) });
  el("price-sam").textContent = t("price.gold", { n: fmt(game.priceFor(1, BUILD.sam)) });
  el("price-atom").textContent = t("price.silo", { n: fmt(750000) });
  el("price-hydrogen").textContent = t("price.silo", { n: fmt(5000000) });
  el("price-warship").textContent = t("price.gold", { n: fmt(Math.min(250000 * (game.warshipCount(1) + 1), 1000000)) });

  const rows = [];
  for (let o = 1; o <= OWNERS; o++) rows.push({ o, n: c[o] });
  rows.sort((a, b) => b.n - a.n);
  el("leaderboard").innerHTML = rows
    .map((r) => `<li>${escapeHtml(tn("board.tiles", r.n, { name: game.nationLabel(r.o) }))}</li>`)
    .join("");

  renderDiplomacy();
  el("log").innerHTML = game.logs.map((m) => `<div>${escapeHtml(m)}</div>`).join("");
}

function renderScores(scores) {
  lastScores = scores;
  el("highscores").innerHTML = scores.length
    ? scores.map((s) => `<li>${escapeHtml(s.name)}: ${fmt(s.score)}</li>`).join("")
    : `<li>${escapeHtml(t("scores.empty"))}</li>`;
}

async function refreshScores() {
  renderScores(await getScores());
}

function drawBuilding(x, y, t) {
  const cx = x + CELL / 2;
  const cy = y + CELL / 2;
  switch (t.building) {
    case BUILD.city:
      ctx.fillStyle = "#f4f8ff";
      ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      ctx.fillStyle = "#1a2c40";
      ctx.fillRect(x + 3, y + 3, 2, 2);
      break;
    case BUILD.factory:
      ctx.fillStyle = "#ff8c42";
      ctx.fillRect(x + 1, y + 4, CELL - 2, CELL - 5);
      ctx.fillRect(x + 2, y + 1, 2, 4);
      ctx.fillStyle = "#1a2c40";
      ctx.fillRect(x + 5, y + 6, 2, 2);
      break;
    case BUILD.port:
      ctx.fillStyle = "#46e0b0";
      ctx.beginPath();
      ctx.moveTo(cx, y + 1);
      ctx.lineTo(x + CELL - 1, y + CELL - 2);
      ctx.lineTo(x + 1, y + CELL - 2);
      ctx.closePath();
      ctx.fill();
      break;
    case BUILD.defense:
      ctx.fillStyle = "#d8e6f5";
      ctx.fillRect(x + 2, y + 3, CELL - 4, CELL - 5);
      ctx.fillStyle = "#27405b";
      ctx.fillRect(x + 4, y + 1, 2, 3);
      break;
    case BUILD.silo:
      ctx.fillStyle = "#ff5d5d";
      ctx.fillRect(x + 3, y + 1, 4, CELL - 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 4, y + 1, 2, 2);
      break;
    case BUILD.sam:
      ctx.fillStyle = "#b46bff";
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 1, y + 1, 2, 3);
      break;
    default:
      break;
  }
  if (t.level > 1) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "7px monospace";
    ctx.fillText(String(t.level), x + CELL - 6, y + CELL - 1);
  }
}

function point(i) {
  return { x: (i % MAP_W) * CELL + CELL / 2, y: Math.floor(i / MAP_W) * CELL + CELL / 2 };
}

function drawRoute(a, b, color, progress, shape) {
  const p1 = point(a);
  const p2 = point(b);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (progress === null) return;

  const t = Math.min(1, progress);
  const x = p1.x + (p2.x - p1.x) * t;
  const y = p1.y + (p2.y - p1.y) * t;
  ctx.fillStyle = shape === "ship" ? "#9df5ff" : "#ffd08a";
  if (shape === "ship") {
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
}

function drawWarship(w) {
  const p = point(w.tile);
  ctx.fillStyle = OWNER_COLORS[w.owner];
  ctx.strokeStyle = "#040c15";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 4);
  ctx.lineTo(p.x + 4, p.y + 3);
  ctx.lineTo(p.x - 4, p.y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const ratio = Math.max(0, Math.min(1, w.hp / w.maxHp));
  ctx.fillStyle = "#040c15";
  ctx.fillRect(p.x - 5, p.y + 5, 10, 2);
  ctx.fillStyle = ratio > 0.5 ? "#46e0b0" : "#ff5d5d";
  ctx.fillRect(p.x - 5, p.y + 5, 10 * ratio, 2);
  ctx.fillStyle = "#ffc14d"; // Veterancy-Streifen
  for (let i = 0; i < w.level; i++) ctx.fillRect(p.x - 5 + i * 3, p.y - 6, 2, 1);
}

function drawAllianceLines(view) {
  if (!view.capitals?.length) return;
  const mine = view.capitals[view.ownerOfCapital.indexOf(1)];
  if (mine === undefined) return;
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  for (let o = 2; o <= OWNERS; o++) {
    if (!view.isAlly(1, o)) continue;
    const capital = view.capitals[view.ownerOfCapital.indexOf(o)];
    if (capital === undefined) continue;
    const a = point(mine);
    const b = point(capital);
    ctx.strokeStyle = OWNER_COLORS[o];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawNationLabels(view) {
  ctx.textAlign = "center";
  ctx.font = "bold 10px system-ui, sans-serif";
  for (let o = 1; o <= OWNERS; o++) {
    const capital = view.capitals[view.ownerOfCapital.indexOf(o)];
    if (capital === undefined) continue;
    const p = point(capital);
    const n = view.nations[o];
    if (!n) continue;
    const text = `${n.flag} ${nationName(n)}${view.isTraitor(o) ? " ⚠" : ""}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,.75)";
    ctx.strokeText(text, p.x, p.y - 8);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, p.x, p.y - 8);
  }
  ctx.textAlign = "start";
}

function spawnFromCell(i, view) {
  if (i < 0 || !view?.capitals?.length) return -1;
  const x = i % MAP_W;
  const y = Math.floor(i / MAP_W);
  let best = -1;
  let bestD = Infinity;
  for (let k = 0; k < view.capitals.length; k++) {
    const tile = view.capitals[k];
    const d = Math.hypot((tile % MAP_W) - x, Math.floor(tile / MAP_W) - y);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

function drawSpawnMarkers(view) {
  ctx.textAlign = "center";
  view.capitals.forEach((tile, k) => {
    const n = NATIONS[k];
    if (!n) return;
    const p = point(tile);
    const active = hoverSpawn === k;
    ctx.beginPath();
    ctx.arc(p.x, p.y, active ? 11 : 8, 0, Math.PI * 2);
    ctx.fillStyle = active ? "#ffffff" : "#09131fdd";
    ctx.fill();
    ctx.lineWidth = active ? 3 : 2;
    ctx.strokeStyle = OWNER_COLORS[view.ownerOfCapital[k]] || "#4ea1ff";
    ctx.stroke();
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(n.flag, p.x, p.y + 4);
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,.8)";
    ctx.strokeText(nationName(n), p.x, p.y - 14);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(nationName(n), p.x, p.y - 14);
  });
  ctx.textAlign = "start";
}

function draw() {
  const view = game || preview;
  if (!view) {
    requestAnimationFrame(draw);
    return;
  }

  for (let i = 0; i < view.tiles.length; i++) {
    const t = view.tiles[i];
    const x = (i % MAP_W) * CELL;
    const y = Math.floor(i / MAP_W) * CELL;

    ctx.fillStyle = TERRAIN[t.terrain].color;
    ctx.fillRect(x, y, CELL, CELL);
    if (t.owner > 0) {
      ctx.fillStyle = OWNER_COLORS[t.owner];
      ctx.globalAlpha = game ? 0.55 : 0.28;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.globalAlpha = 1;
    }
    if ((view.fallout?.get(i) || 0) > view.tickCount) {
      ctx.fillStyle = "#a8ff60";
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.globalAlpha = 1;
    }
    if (t.building) {
      drawBuilding(x, y, t);
      if (t.readyAt > view.tickCount) {
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 0.8;
        ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        ctx.globalAlpha = 1;
      }
    }
    if (view.neighbors(i).some((n) => view.tiles[n].land && view.tiles[n].owner !== t.owner)) {
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    }
  }

  const drawn = new Set();
  for (const [a, b] of view.railLinks()) {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (drawn.has(key)) continue;
    drawn.add(key);
    drawRoute(a, b, OWNER_COLORS[view.tiles[a].owner], null, "train");
  }
  for (const ship of view.ships) drawRoute(ship.from, ship.to, "#9df5ff", ship.progress / ship.steps, "ship");
  for (const train of view.trains) drawRoute(train.from, train.to, "#ffd08a", train.progress / train.steps, "train");
  for (const nuke of view.nukes) {
    const p = view.nukePoint(nuke);
    ctx.fillStyle = "#ff5d5d";
    ctx.beginPath();
    ctx.arc((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const w of view.warships) drawWarship(w);

  if (game) {
    drawAllianceLines(view);
    drawNationLabels(view);
  } else {
    drawSpawnMarkers(view);
  }

  if (game && hover >= 0 && view.tiles[hover]?.land) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.strokeRect((hover % MAP_W) * CELL + 1, Math.floor(hover / MAP_W) * CELL + 1, CELL - 2, CELL - 2);
  }

  requestAnimationFrame(draw);
}

function cellFromEvent(ev) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((ev.clientX - r.left) / r.width) * MAP_W);
  const y = Math.floor(((ev.clientY - r.top) / r.height) * MAP_H);
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? y * MAP_W + x : -1;
}

function afterAction() {
  updateUI();
  if (!game.over || scorePosted) return;

  scorePosted = true;
  const { c } = game.counts();
  const name = (el("player-name").value || "Commander").trim().slice(0, 20);
  postScore({ name, tiles: c[1], gold: Math.floor(game.gold[1]), score: game.score() }).then(refreshScores);

  el("overlay-title").textContent = game.over === "win" ? t("overlay.win") : t("overlay.lose");
  el("overlay-text").textContent = t("overlay.text", { tiles: fmt(c[1]), score: fmt(game.score()) });
  el("overlay").hidden = false;
}

function act(i, action) {
  if (!game || game.over || i < 0) return;
  if (action === "attack") game.attack(i);
  else if (action === "atom" || action === "hydrogen") game.launchNuke(i, action);
  else game.build(i, action);
  afterAction();
}

function setMode(next) {
  mode = next;
  for (const b of el("tools").querySelectorAll("button")) b.classList.toggle("active", b.dataset.mode === next);
  el("hint").textContent = next === "attack"
    ? t("hint.attack")
    : t("hint.mode", { mode: t(MODE_LABELS[next]) });
}

function buildRadial(cell) {
  const owner = game?.tiles[cell]?.owner ?? 0;
  const foreign = owner >= 2;
  const items = foreign
    ? DIPLO.map((d) => ({ ...d, kind: "diplo" }))
    : MODES.map((m) => ({ ...m, kind: "mode" }));
  radial.innerHTML = `<div class="radial-center">${foreign ? escapeHtml(game.nationLabel(owner).split(" ")[0]) : escapeHtml(t("radial.build"))}</div>`;
  items.forEach((item, i) => {
    const btn = document.createElement("button");
    btn.textContent = t(item.label);
    if (item.kind === "diplo") {
      btn.dataset.diplo = item.action;
      btn.dataset.owner = String(owner);
    } else {
      btn.dataset.mode = item.mode;
    }
    const angle = (i / items.length) * Math.PI * 2 - Math.PI / 2;
    btn.style.left = `${110 + Math.cos(angle) * 82}px`;
    btn.style.top = `${110 + Math.sin(angle) * 82}px`;
    radial.appendChild(btn);
  });
}

function showRadial(ev) {
  const stage = document.querySelector(".stage").getBoundingClientRect();
  radialCell = cellFromEvent(ev);
  buildRadial(radialCell);
  radial.style.left = `${ev.clientX - stage.left - 110}px`;
  radial.style.top = `${ev.clientY - stage.top - 110}px`;
  radial.hidden = false;
}

canvas.addEventListener("mousemove", (ev) => {
  const i = cellFromEvent(ev);
  if (!game && preview) {
    hoverSpawn = spawnFromCell(i, preview);
    hover = -1;
  } else {
    hover = i;
    hoverSpawn = -1;
  }
});
canvas.addEventListener("mouseleave", () => { hover = -1; hoverSpawn = -1; });
canvas.addEventListener("click", (ev) => {
  const i = cellFromEvent(ev);
  if (!game && preview) {
    const spawn = spawnFromCell(i, preview);
    if (spawn >= 0) startGame(spawn);
    return;
  }
  act(i, mode);
});
canvas.addEventListener("contextmenu", (ev) => {
  ev.preventDefault();
  if (game && !game.over) showRadial(ev);
});

radial.addEventListener("click", (ev) => {
  const btn = ev.target.closest("button");
  if (!btn) return;
  if (btn.dataset.diplo) {
    game.diplomacy(btn.dataset.diplo, Number(btn.dataset.owner));
    afterAction();
  } else if (btn.dataset.mode) {
    act(radialCell, btn.dataset.mode);
  }
  radial.hidden = true;
});

el("tools").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-mode]");
  if (btn) setMode(btn.dataset.mode);
});

window.addEventListener("keydown", (ev) => {
  const next = KEY_MODES[ev.key];
  if (next) setMode(next);
});

el("diplomacy").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-dip]");
  if (!btn || !game) return;
  game.diplomacy(btn.dataset.dip, Number(btn.dataset.owner));
  afterAction();
});

const grid = el("nation-grid");
function renderNationGrid() {
  grid.innerHTML = "";
  NATIONS.forEach((n, i) => {
    const btn = document.createElement("button");
    btn.innerHTML = `<strong>${n.flag}</strong>${escapeHtml(nationName(n))}`;
    btn.addEventListener("click", () => startGame(i));
    grid.appendChild(btn);
  });
}
renderNationGrid();

function renderBackendStatus() {
  el("backend-status").textContent = backendConfigured() ? t("backend.on") : t("backend.off");
}

let lastScores = [];

// Sprachumschalter oben rechts: Button zeigt die jeweils andere Sprache.
function applyLanguage() {
  applyStatic(document);
  el("btn-lang").textContent = getLang() === "de" ? "English" : "Deutsch";
  el("btn-lang").lang = getLang() === "de" ? "en" : "de";
  renderNationGrid();
  renderBackendStatus();
  renderScores(lastScores);
  if (game) {
    game.relocalizeLogs();
    setMode(mode);
    updateUI();
    if (game.over) {
      const { c } = game.counts();
      el("overlay-title").textContent = game.over === "win" ? t("overlay.win") : t("overlay.lose");
      el("overlay-text").textContent = t("overlay.text", { tiles: fmt(c[1]), score: fmt(game.score()) });
    }
  } else {
    el("hint").textContent = t("hint.default");
  }
}

el("btn-lang").addEventListener("click", () => {
  setLang(getLang() === "de" ? "en" : "de");
  applyLanguage();
});

el("btn-new").addEventListener("click", showStart);

el("btn-save").addEventListener("click", () => {
  if (!game) return;
  const ok = saveLocal(game.serialize());
  game.log(ok ? "log.saved" : "log.saveFailed");
  updateUI();
});

el("btn-load").addEventListener("click", () => {
  const data = loadLocal();
  if (!game) game = new Game(previewSeed || (Date.now() >>> 0), 2);
  if (game.load(data)) {
    preview = null;
    scorePosted = false;
    el("overlay").hidden = true;
    el("start-screen").hidden = true;
    afterAction();
  } else {
    game.log("log.noSave");
    updateUI();
  }
});

el("overlay-btn").addEventListener("click", showStart);

setInterval(() => {
  if (!game || game.over) return;
  game.tick();
  if (game.tickCount % 2 === 0 || game.over) afterAction();
}, TICK_MS);

showStart();
applyLanguage();
refreshScores();
draw();
