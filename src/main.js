import { Game, BUILD, BUILD_NAMES, TICK_MS } from "./game.js";
import { OWNER_COLORS, TERRAIN, MAP_W, MAP_H, OWNERS } from "./map.js";
import { saveLocal, loadLocal, getScores, postScore, backendConfigured } from "./storage.js";

const canvas = document.getElementById("map");
const ctx = canvas.getContext("2d");
const CELL = canvas.width / MAP_W;
const el = (id) => document.getElementById(id);
const LABELS = ["Neutral", "Du", "Rot", "Gold", "Violett", "Grün", "Pink"];

let game = new Game();
let mode = "attack";
let hover = -1;
let scorePosted = false;

const fmt = (n) => Math.floor(n).toLocaleString("de-DE");

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function updateUI() {
  const { c } = game.counts();
  const s = game.structureCounts(1);
  const troops = game.troops(1);
  const cap = game.maxTroops(1);

  el("stats").innerHTML = [
    `Gold: <b>${fmt(game.gold[1])}</b>`,
    `Truppen: <b>${fmt(troops)}</b> / ${fmt(cap)}`,
    `Städte: <b>${s.city}</b>`,
    `Häfen: <b>${s.port}</b>`,
    `Fabriken: <b>${s.factory}</b>`,
    `Felder: <b>${c[1]}</b>`,
    `Tick: <b>${game.tickCount}</b>`,
  ].map((x) => `<span>${x}</span>`).join("");

  el("price-city").textContent = `${fmt(game.priceFor(1, BUILD.city))} Gold`;
  el("price-factory").textContent = `${fmt(game.priceFor(1, BUILD.factory))} Gold`;
  el("price-port").textContent = `${fmt(game.priceFor(1, BUILD.port))} Gold`;

  const rows = [];
  for (let o = 1; o <= OWNERS; o++) rows.push({ o, n: c[o] });
  rows.sort((a, b) => b.n - a.n);
  el("leaderboard").innerHTML = rows
    .map((r) => `<li>${LABELS[r.o]}: ${r.n} Felder</li>`)
    .join("");

  el("log").innerHTML = game.logs.map((m) => `<div>${escapeHtml(m)}</div>`).join("");
}

function renderScores(scores) {
  el("highscores").innerHTML = scores.length
    ? scores.map((s) => `<li>${escapeHtml(s.name)}: ${fmt(s.score)}</li>`).join("")
    : "<li>Keine Einträge</li>";
}

async function refreshScores() {
  renderScores(await getScores());
}

function drawBuilding(x, y, t) {
  const cx = x + CELL / 2;
  const cy = y + CELL / 2;
  if (t.building === BUILD.city) {
    ctx.fillStyle = "#f4f8ff";
    ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    ctx.fillStyle = "#1a2c40";
    ctx.fillRect(x + 3, y + 3, 2, 2);
  } else if (t.building === BUILD.factory) {
    ctx.fillStyle = "#ff8c42";
    ctx.fillRect(x + 1, y + 4, CELL - 2, CELL - 5);
    ctx.fillRect(x + 2, y + 1, 2, 4);
    ctx.fillStyle = "#1a2c40";
    ctx.fillRect(x + 5, y + 6, 2, 2);
  } else if (t.building === BUILD.port) {
    ctx.fillStyle = "#46e0b0";
    ctx.beginPath();
    ctx.moveTo(cx, y + 1);
    ctx.lineTo(x + CELL - 1, y + CELL - 2);
    ctx.lineTo(x + 1, y + CELL - 2);
    ctx.closePath();
    ctx.fill();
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

function draw() {
  for (let i = 0; i < game.tiles.length; i++) {
    const t = game.tiles[i];
    const x = (i % MAP_W) * CELL;
    const y = Math.floor(i / MAP_W) * CELL;

    ctx.fillStyle = TERRAIN[t.terrain].color;
    ctx.fillRect(x, y, CELL, CELL);
    if (t.owner > 0) {
      ctx.fillStyle = OWNER_COLORS[t.owner];
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.globalAlpha = 1;
    }

    if (t.building) {
      drawBuilding(x, y, t);
      if (t.readyAt > game.tickCount) {
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 0.8;
        ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        ctx.globalAlpha = 1;
      }
    }

    if (game.neighbors(i).some((n) => game.tiles[n].land && game.tiles[n].owner !== t.owner)) {
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    }
  }

  const drawn = new Set();
  for (const [a, b] of game.railLinks()) {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (drawn.has(key)) continue;
    drawn.add(key);
    drawRoute(a, b, OWNER_COLORS[game.tiles[a].owner], null, "train");
  }
  for (const ship of game.ships) {
    drawRoute(ship.from, ship.to, "#9df5ff", ship.progress / ship.steps, "ship");
  }
  for (const train of game.trains) {
    drawRoute(train.from, train.to, "#ffd08a", train.progress / train.steps, "train");
  }

  if (hover >= 0 && game.tiles[hover]?.land) {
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

  el("overlay-title").textContent = game.over === "win" ? "Sieg!" : "Niederlage";
  el("overlay-text").textContent = `Du hast ${c[1]} Felder und ${fmt(game.score())} Punkte erreicht.`;
  el("overlay").hidden = false;
}

function setMode(next) {
  mode = next;
  for (const b of el("tools").querySelectorAll("button")) b.classList.toggle("active", b.dataset.mode === next);
  el("hint").textContent = next === "attack"
    ? "Gegner angrenzend anklicken (oder Rechtsklick)."
    : `${BUILD_NAMES[{ city: BUILD.city, factory: BUILD.factory, port: BUILD.port }[next]]} auf eigenem Land platzieren.`;
}

canvas.addEventListener("mousemove", (ev) => { hover = cellFromEvent(ev); });
canvas.addEventListener("mouseleave", () => { hover = -1; });
canvas.addEventListener("click", (ev) => {
  const i = cellFromEvent(ev);
  if (i < 0 || game.over) return;
  if (mode === "attack") game.attack(i);
  else game.build(i, mode);
  afterAction();
});
canvas.addEventListener("contextmenu", (ev) => {
  ev.preventDefault();
  const i = cellFromEvent(ev);
  if (i >= 0 && !game.over) {
    game.attack(i);
    afterAction();
  }
});

el("tools").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-mode]");
  if (btn) setMode(btn.dataset.mode);
});

window.addEventListener("keydown", (ev) => {
  const key = { "1": "city", "2": "factory", "3": "port" }[ev.key];
  if (key) setMode(key);
});

el("btn-new").addEventListener("click", () => {
  game = new Game();
  scorePosted = false;
  el("overlay").hidden = true;
  afterAction();
});

el("btn-save").addEventListener("click", () => {
  const ok = saveLocal(game.serialize());
  game.log(ok ? "Spielstand gespeichert." : "Speichern fehlgeschlagen.");
  updateUI();
});

el("btn-load").addEventListener("click", () => {
  const data = loadLocal();
  if (game.load(data)) {
    scorePosted = false;
    el("overlay").hidden = true;
    afterAction();
  } else {
    game.log("Kein gültiger Spielstand gefunden.");
    updateUI();
  }
});

el("overlay-btn").addEventListener("click", () => el("btn-new").click());

setInterval(() => {
  if (game.over) return;
  game.tick();
  if (game.tickCount % 2 === 0 || game.over) afterAction();
}, TICK_MS);

el("backend-status").textContent = backendConfigured()
  ? "Backend: Supabase aktiv"
  : "Backend: lokal (Supabase leer)";
refreshScores();
updateUI();
draw();
