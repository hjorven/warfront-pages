export const MAP_W = 60;
export const MAP_H = 38;
export const OWNERS = 6;

export const OWNER_COLORS = [
  "#59685a", // 0 neutral
  "#4ea1ff", // 1 Spieler
  "#ff5d5d", // 2
  "#ffc14d", // 3
  "#b46bff", // 4
  "#46e0b0", // 5
  "#ff8ac2", // 6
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

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function makeNoise(rand) {
  const gw = 9;
  const gh = 6;
  const grid = Array.from({ length: gh + 1 }, () =>
    Array.from({ length: gw + 1 }, () => rand())
  );
  return (x, y) => {
    const fx = (x / MAP_W) * gw;
    const fy = (y / MAP_H) * gh;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const a = grid[y0][x0];
    const b = grid[y0][x0 + 1];
    const c = grid[y0 + 1][x0];
    const d = grid[y0 + 1][x0 + 1];
    return lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
  };
}

function dist(a, b) {
  const ax = a % MAP_W;
  const ay = Math.floor(a / MAP_W);
  const bx = b % MAP_W;
  const by = Math.floor(b / MAP_W);
  return Math.hypot(ax - bx, ay - by);
}

export function generateMap(rand) {
  const noise = makeNoise(rand);
  const tiles = [];

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const land = noise(x, y) + (rand() - 0.5) * 0.08 > 0.45;
      tiles.push({
        land,
        owner: 0,
        troops: land ? 3 + Math.floor(rand() * 5) : 0,
        building: 0,
      });
    }
  }

  const landIdx = tiles.map((t, i) => (t.land ? i : -1)).filter((i) => i >= 0);
  const capitals = [landIdx[Math.floor(rand() * landIdx.length)]];
  while (capitals.length < OWNERS) {
    let best = -1;
    let bestD = -1;
    for (const i of landIdx) {
      if (capitals.includes(i)) continue;
      const d = Math.min(...capitals.map((c) => dist(i, c)));
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) break;
    capitals.push(best);
  }

  for (const i of landIdx) {
    if (capitals.includes(i)) continue;
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < capitals.length; k++) {
      const d = dist(i, capitals[k]) + (rand() - 0.5) * 3;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    tiles[i].owner = best + 1;
    tiles[i].troops = 4 + Math.floor(rand() * 6);
  }

  capitals.forEach((i, k) => {
    tiles[i].owner = k + 1;
    tiles[i].troops = 26;
  });

  return { w: MAP_W, h: MAP_H, tiles, capitals };
}
