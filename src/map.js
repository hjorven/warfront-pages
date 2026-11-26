import { MAP_W, MAP_H, WORLD_TERRAIN } from "./world-map.js";

export { MAP_W, MAP_H } from "./world-map.js";

export const OWNERS = 6;

export const NATIONS = [
  { name: "Nordamerika", short: "USA", flag: "🇺🇸" },
  { name: "Südamerika", short: "BRA", flag: "🇧🇷" },
  { name: "Europa", short: "EUR", flag: "🇩🇪" },
  { name: "Afrika", short: "NGA", flag: "🇳🇬" },
  { name: "Asien", short: "CHN", flag: "🇨🇳" },
  { name: "Ozeanien", short: "AUS", flag: "🇦🇺" },
];

export const OWNER_COLORS = [
  "#59685a", // 0 neutral
  "#4ea1ff", // 1 Spieler
  "#ff5d5d", // 2
  "#ffc14d", // 3
  "#b46bff", // 4
  "#46e0b0", // 5
  "#ff8ac2", // 6
];

export const TERRAIN = [
  { name: "Wasser", land: false, cost: 0, color: "#0e2a44" },
  { name: "Gebirge", land: true, cost: 80, color: "#7d817f" },
  { name: "Hügel", land: true, cost: 70, color: "#79834f" },
  { name: "Ebene", land: true, cost: 60, color: "#6b8b47" },
  { name: "Grasland", land: true, cost: 50, color: "#82ad57" },
];

const SPAWN_HINTS = [
  [20, 14],
  [30, 32],
  [49, 11],
  [51, 25],
  [72, 16],
  [81, 32],
];

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(a, b) {
  const ax = a % MAP_W;
  const ay = Math.floor(a / MAP_W);
  const bx = b % MAP_W;
  const by = Math.floor(b / MAP_W);
  return Math.hypot(ax - bx, ay - by);
}

export function generateMap(rand, playerSpawn = 2) {
  const rows = WORLD_TERRAIN.trim().split(/\r?\n/);
  const tiles = [];

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const terrain = Number(rows[y][x]);
      const land = terrain > 0;
      tiles.push({
        terrain,
        land,
        owner: 0,
        troops: land ? 1200 + TERRAIN[terrain].cost * 12 : 0,
        building: 0,
        level: 0,
        readyAt: 0,
        cooldown: 0,
        ammo: 0,
      });
    }
  }

  const capitals = [];
  for (const [hx, hy] of SPAWN_HINTS) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < tiles.length; i++) {
      if (!tiles[i].land || capitals.includes(i)) continue;
      const x = i % MAP_W;
      const y = Math.floor(i / MAP_W);
      const d = (x - hx) ** 2 + (y - hy) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) capitals.push(best);
  }

  while (capitals.length < OWNERS) {
    let best = -1;
    let bestD = -1;
    for (let i = 0; i < tiles.length; i++) {
      if (!tiles[i].land || capitals.includes(i)) continue;
      const d = Math.min(...capitals.map((c) => dist(i, c)));
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) break;
    capitals.push(best);
  }

  // Der gewählte Spawn wird immer Spieler 1, alle anderen Nationen folgen der Reihe nach.
  const ownerOfCapital = capitals.map((_, k) =>
    k === playerSpawn ? 1 : k < playerSpawn ? k + 2 : k + 1
  );
  const nations = Array(OWNERS + 1).fill(null);
  capitals.forEach((_, k) => {
    nations[ownerOfCapital[k]] = NATIONS[k];
  });

  for (let i = 0; i < tiles.length; i++) {
    if (!tiles[i].land || capitals.includes(i)) continue;
    let owner = 0;
    let bestD = Infinity;
    for (let k = 0; k < capitals.length; k++) {
      const d = dist(i, capitals[k]) + (rand() - 0.5) * 1.2;
      if (d < bestD) {
        bestD = d;
        owner = ownerOfCapital[k];
      }
    }
    if (bestD <= 2.1 + rand() * 1.3) tiles[i].owner = owner;
  }

  capitals.forEach((i, k) => {
    const t = tiles[i];
    t.owner = ownerOfCapital[k];
    t.troops = 8000;
    t.building = 0; // erster Aufbau kostet 125k
    t.level = 0;
    t.readyAt = 0;
  });

  return { w: MAP_W, h: MAP_H, tiles, capitals, ownerOfCapital, nations };
}
