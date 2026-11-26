import { generateMap, mulberry32, MAP_W, MAP_H, OWNERS } from "./map.js";

export const COSTS = { city: 150, factory: 220, port: 180 };
export const BUILD = { none: 0, city: 1, factory: 2, port: 3 };

const BUILD_BY_MODE = { city: BUILD.city, factory: BUILD.factory, port: BUILD.port };
const COST_BY_BUILD = [0, COSTS.city, COSTS.factory, COSTS.port];

export class Game {
  constructor(seed) {
    this.newGame(seed);
  }

  newGame(seed = Date.now()) {
    this.seed = seed >>> 0;
    this.rand = mulberry32(this.seed);
    const map = generateMap(this.rand);
    this.w = map.w;
    this.h = map.h;
    this.tiles = map.tiles;
    this.gold = {};
    for (let o = 1; o <= OWNERS; o++) this.gold[o] = o === 1 ? 260 : 200;
    for (const i of map.capitals) this.tiles[i].building = BUILD.city;
    this.tickCount = 0;
    this.over = null;
    this.logs = [];
    this.log("Neue Karte – viel Erfolg, Commander!");
    return this;
  }

  neighbors(i) {
    const x = i % this.w;
    const y = Math.floor(i / this.w);
    const out = [];
    if (x > 0) out.push(i - 1);
    if (x < this.w - 1) out.push(i + 1);
    if (y > 0) out.push(i - this.w);
    if (y < this.h - 1) out.push(i + this.w);
    return out;
  }

  log(msg) {
    this.logs.unshift(msg);
    this.logs = this.logs.slice(0, 6);
  }

  cap(t) {
    return 18 + (t.building === BUILD.city ? 30 : 0) + (t.building === BUILD.factory ? 16 : 0);
  }

  conquer(target, source, owner) {
    const t = this.tiles[target];
    const s = this.tiles[source];
    if (!t || !s || !t.land || !s.land) return false;
    if (t.owner === owner || s.owner !== owner) return false;
    if (!this.neighbors(target).includes(source)) return false;

    const cost = t.troops + 1;
    if (s.troops <= cost) return false;

    s.troops -= cost;
    const move = Math.max(1, Math.floor(s.troops / 2));
    s.troops -= move;
    t.owner = owner;
    t.troops = move;
    t.building = BUILD.none;
    if (owner === 1) this.log(`Eingenommen: ${target % this.w},${Math.floor(target / this.w)}`);
    return true;
  }

  attack(i) {
    if (this.over) return;
    const t = this.tiles[i];
    if (!t || !t.land) return;
    if (t.owner === 1) {
      this.log("Das ist bereits dein Gebiet.");
      return;
    }
    const sources = this.neighbors(i).filter((n) => this.tiles[n].owner === 1);
    if (!sources.length) {
      this.log("Nur direkt angrenzendes Land angreifbar.");
      return;
    }
    sources.sort((a, b) => this.tiles[b].troops - this.tiles[a].troops);
    const need = t.troops + 1;
    if (!this.conquer(i, sources[0], 1)) {
      this.log(`Angriff gescheitert – ${this.tiles[sources[0]].troops}/${need} Truppen.`);
    }
  }

  build(i, mode) {
    if (this.over) return;
    const building = BUILD_BY_MODE[mode];
    const t = this.tiles[i];
    if (!building || !t || !t.land || t.owner !== 1) {
      this.log("Bauen nur auf eigenem Land.");
      return;
    }
    if (t.building !== BUILD.none) {
      this.log("Hier steht schon ein Gebäude.");
      return;
    }
    const cost = COST_BY_BUILD[building];
    if (this.gold[1] < cost) {
      this.log(`Zu wenig Gold (${this.gold[1]}/${cost}).`);
      return;
    }
    if (building === BUILD.port && !this.neighbors(i).some((n) => !this.tiles[n].land)) {
      this.log("Häfen brauchen einen Wasser-Nachbarn.");
      return;
    }
    this.gold[1] -= cost;
    t.building = building;
    const name = mode === "city" ? "Stadt" : mode === "factory" ? "Fabrik" : "Hafen";
    this.log(`${name} gebaut.`);
  }

  tick() {
    if (this.over) return;
    this.tickCount++;

    for (const t of this.tiles) {
      if (!t.land || t.owner === 0) continue;
      let income = 1;
      if (t.building === BUILD.city) income += 6;
      if (t.building === BUILD.factory) income += 4;
      if (t.building === BUILD.port) income += 3;
      this.gold[t.owner] = (this.gold[t.owner] || 0) + income;
      t.troops = Math.min(this.cap(t), t.troops + (t.building === BUILD.factory ? 3 : 1));
    }

    for (let o = 2; o <= OWNERS; o++) this.aiAct(o);
    this.checkEnd();
  }

  aiAct(owner) {
    const owned = [];
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.tiles[i].land && this.tiles[i].owner === owner) owned.push(i);
    }
    if (!owned.length) return;

    if (this.gold[owner] > 400 && this.rand() < 0.18) {
      const spot = owned[Math.floor(this.rand() * owned.length)];
      if (this.tiles[spot].building === BUILD.none) {
        const r = this.rand();
        const kind = r < 0.4 ? BUILD.city : r < 0.65 ? BUILD.factory : BUILD.port;
        const coastal = this.neighbors(spot).some((n) => !this.tiles[n].land);
        if (kind !== BUILD.port || coastal) {
          this.gold[owner] -= COST_BY_BUILD[kind];
          this.tiles[spot].building = kind;
        }
      }
    }

    if (this.rand() > 0.7) return;
    const border = [];
    for (const i of owned) {
      for (const n of this.neighbors(i)) {
        if (this.tiles[n].land && this.tiles[n].owner !== owner) border.push([n, i]);
      }
    }
    if (!border.length) return;
    border.sort((a, b) => this.tiles[a[0]].troops - this.tiles[b[0]].troops);
    const pick = border[Math.floor(this.rand() * Math.min(4, border.length))];
    this.conquer(pick[0], pick[1], owner);
  }

  counts() {
    const c = Array(OWNERS + 1).fill(0);
    let land = 0;
    for (const t of this.tiles) {
      if (t.land) {
        c[t.owner]++;
        land++;
      }
    }
    return { c, land };
  }

  score(owner = 1) {
    const { c } = this.counts();
    let buildings = 0;
    for (const t of this.tiles) {
      if (t.land && t.owner === owner && t.building) buildings++;
    }
    return c[owner] * 100 + buildings * 25 + Math.floor((this.gold[owner] || 0) / 10);
  }

  checkEnd() {
    const { c, land } = this.counts();
    if (c[1] === 0) this.over = "lose";
    else if (c[1] === land) this.over = "win";
  }

  serialize() {
    return {
      v: 1,
      seed: this.seed,
      w: this.w,
      h: this.h,
      tiles: this.tiles.map((t) => [t.land ? 1 : 0, t.owner, t.troops, t.building]),
      gold: this.gold,
      tickCount: this.tickCount,
    };
  }

  load(data) {
    if (!data || data.v !== 1 || data.w !== MAP_W || data.h !== MAP_H || !Array.isArray(data.tiles)) {
      return false;
    }
    this.seed = data.seed >>> 0;
    this.rand = mulberry32(this.seed ^ 0x9e3779b9);
    this.w = data.w;
    this.h = data.h;
    this.tiles = data.tiles.map(([land, owner, troops, building]) => ({
      land: !!land,
      owner,
      troops,
      building,
    }));
    this.gold = { ...data.gold };
    this.tickCount = data.tickCount || 0;
    this.over = null;
    this.logs = ["Spielstand geladen."];
    return true;
  }
}
