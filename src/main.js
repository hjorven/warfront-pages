import { Game } from "./game.js";
import { OWNER_COLORS, MAP_W, MAP_H, OWNERS } from "./map.js";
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

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function updateUI() {
  const { c } = game.counts();
  const troops = game.tiles.reduce((n, t) => n + (t.owner === 1 ? t.troops : 0), 0);
  el("stats").innerHTML = [
    `Gold: <b>${game.gold[1] || 0}</b>`,
    `Truppen: <b>${troops}</b>`,
    `Felder: <b>${c[1]}</b>`,
    `Runde: <b>${game.tickCount}</b>`,
  ].map((s) => `<span>${s}</span>`).join("");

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
    ? scores.map((s) => `<li>${escapeHtml(s.name)}: ${s.score}</li>`).join("")
    : "<li>Keine Einträge</li>";
}

async function refreshScores() {
  renderScores(await getScores());
}

function drawBuilding(x, y, b) {
  if (b === 1) {
    ctx.fillStyle = "#f4f8ff";
    ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
    ctx.fillStyle = "#1a2c40";
    ctx.fillRect(x + 6, y + 6, 3, 3);
  } else if (b === 2) {
    ctx.fillStyle = "#ff8c42";
    ctx.fillRect(x + 3, y + 6, CELL - 6, CELL - 9);
    ctx.fillStyle = "#1a2c40";
    ctx.fillRect(x + 6, y + 2, 3, 5);
  } else {
    ctx.fillStyle = "#46e0b0";
    ctx.beginPath();
    ctx.moveTo(x + CELL / 2, y + 3);
    ctx.lineTo(x + CELL - 3, y + CELL - 4);
    ctx.lineTo(x + 3, y + CELL - 4);
    ctx.closePath();
    ctx.fill();
  }
}

function draw() {
  for (let i = 0; i < game.tiles.length; i++) {
    const t = game.tiles[i];
    const x = (i % MAP_W) * CELL;
    const y = Math.floor(i / MAP_W) * CELL;

    if (!t.land) {
      ctx.fillStyle = "#0e2a44";
      ctx.fillRect(x, y, CELL, CELL);
      continue;
    }

    ctx.fillStyle = OWNER_COLORS[t.owner] || "#59685a";
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = "rgba(255,255,255,.06)";
    ctx.fillRect(x, y, CELL, CELL * 0.3);

    if (t.building) drawBuilding(x, y, t.building);

    if (game.neighbors(i).some((n) => game.tiles[n].land && game.tiles[n].owner !== t.owner)) {
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    }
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
  postScore({ name, tiles: c[1], gold: game.gold[1], score: game.score() }).then(refreshScores);

  el("overlay-title").textContent = game.over === "win" ? "Sieg!" : "Niederlage";
  el("overlay-text").textContent = `Du hast ${c[1]} Felder und ${game.score()} Punkte erreicht.`;
  el("overlay").hidden = false;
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

el("tools").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-mode]");
  if (!btn) return;
  mode = btn.dataset.mode;
  for (const b of el("tools").querySelectorAll("button")) b.classList.toggle("active", b === btn);
  el("hint").textContent = mode === "attack"
    ? "Gegner angrenzend anklicken."
    : `${mode} auf eigenem Land platzieren (Küste für Hafen nötig).`;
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
  afterAction();
}, 650);

el("backend-status").textContent = backendConfigured()
  ? "Backend: Supabase aktiv"
  : "Backend: lokal (Supabase leer)";
refreshScores();
updateUI();
draw();
