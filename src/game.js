import { generateMap, mulberry32, MAP_W, MAP_H, OWNERS, TERRAIN } from "./map.js";

export const TICK_MS = 100;
export const BUILD = { none: 0, city: 1, factory: 2, port: 3 };
export const BUILD_NAMES = { 1: "Stadt", 2: "Fabrik", 3: "Hafen" };

const BASE_PRICE = 125000;
const PRICE_CAP = 1000000;
const BUILD_TIME = { 1: 20, 2: 20, 3: 50 }; // Ticks ( Stadt/Fabrik 2 s, Hafen 5 s )
const GOLD_PER_TICK = 100;
const BOT_GOLD_PER_TICK = 50;
const BASE_TROOP_CAP = 60000;
const TROOPS_PER_CITY = 250000;
const TILE_TROOP_CAP = 6000;
const TROOPS_PER_TICK = 18;
const MIN_STRUCT_DISTANCE = 8; // auf 96x48 skaliert (OpenFront: 15 Tile)
const TRAIN_RANGE = 12; // auf 96x48 skaliert (OpenFront: bis 100 Tile)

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
    for (let o = 1; o <= OWNERS; o++) this.gold[o] = o === 1 ? 150000 : 100000;
    this.tickCount = 0;
    this.over = null;
    this.logs = [];
    this.ships = [];
    this.trains = [];
    this.log("Weltkarte geladen. Grenzen ausbreiten, dann Stadt bauen.");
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

  manhattan(a, b) {
    return Math.abs((a % this.w) - (b % this.w)) + Math.abs(Math.floor(a / this.w) - Math.floor(b / this.w));
  }

  log(msg) {
    this.logs.unshift(msg);
    this.logs = this.logs.slice(0, 6);
  }

  isReady(t) {
    return t.building !== BUILD.none && t.readyAt <= this.tickCount;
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

  structureCounts(owner) {
    const out = { city: 0, factory: 0, port: 0, factoryPort: 0 };
    for (const t of this.tiles) {
      if (t.owner !== owner || !this.isReady(t)) continue;
      if (t.building === BUILD.city) out.city++;
      else if (t.building === BUILD.factory) out.factory++;
      else if (t.building === BUILD.port) out.port++;
    }
    out.factoryPort = out.factory + out.port;
    return out;
  }

  priceFor(owner, type) {
    const n = this.structureCounts(owner);
    const count = type === BUILD.city ? n.city : n.factoryPort;
    return Math.min(BASE_PRICE * 2 ** count, PRICE_CAP);
  }

  troops(owner) {
    let total = 0;
    for (const t of this.tiles) if (t.land && t.owner === owner) total += t.troops;
    return Math.floor(total);
  }

  maxTroops(owner) {
    let cap = BASE_TROOP_CAP;
    for (const t of this.tiles) {
      if (!t.land || t.owner !== owner) continue;
      cap += 180;
      if (this.isReady(t) && t.building === BUILD.city) cap += TROOPS_PER_CITY * t.level;
    }
    return cap;
  }

  hasNearbyStructure(i, owner) {
    const x = i % this.w;
    const y = Math.floor(i / this.w);
    for (let j = 0; j < this.tiles.length; j++) {
      const t = this.tiles[j];
      if (!t.land || t.owner !== owner || t.building === BUILD.none || j === i) continue;
      const dx = Math.abs((j % this.w) - x);
      const dy = Math.abs(Math.floor(j / this.w) - y);
      if (Math.max(dx, dy) < MIN_STRUCT_DISTANCE) return true;
    }
    return false;
  }

  build(i, mode) {
    if (this.over) return;
    const type = { city: BUILD.city, factory: BUILD.factory, port: BUILD.port }[mode];
    const t = this.tiles[i];
    if (!type || !t || !t.land || t.owner !== 1) {
      this.log("Bauen nur auf eigenem Land.");
      return;
    }
    const upgrade = t.building === type;
    if (t.building !== BUILD.none && !upgrade) {
      this.log("Auf diesem Feld steht ein anderes Gebäude.");
      return;
    }
    if (upgrade && !this.isReady(t)) {
      this.log("Gebäude wird noch gebaut.");
      return;
    }
    if (!upgrade && this.hasNearbyStructure(i, 1)) {
      this.log(`Zu nah an einem anderen Gebäude (${MIN_STRUCT_DISTANCE} Felder Abstand nötig).`);
      return;
    }
    if (type === BUILD.port && !this.neighbors(i).some((n) => !this.tiles[n].land)) {
      this.log("Ein Hafen braucht einen Wasser-Nachbarn.");
      return;
    }

    const cost = this.priceFor(1, type);
    if (this.gold[1] < cost) {
      this.log(`Zu wenig Gold (${Math.floor(this.gold[1]).toLocaleString("de-DE")}/${cost.toLocaleString("de-DE")}).`);
      return;
    }

    this.gold[1] -= cost;
    t.building = type;
    t.level = upgrade ? t.level + 1 : 1;
    t.readyAt = this.tickCount + BUILD_TIME[type];
    this.log(`${BUILD_NAMES[type]}${upgrade ? ` auf Stufe ${t.level} ausgebaut` : " in Bau"}.`);
  }

  conquer(target, source, owner) {
    const t = this.tiles[target];
    const s = this.tiles[source];
    if (!t?.land || !s?.land) return false;
    if (t.owner === owner || s.owner !== owner) return false;
    if (!this.neighbors(target).includes(source)) return false;

    const defense = t.troops + TERRAIN[t.terrain].cost * 8;
    if (s.troops <= defense) return false;

    s.troops -= defense;
    const move = Math.max(1, Math.floor(s.troops * 0.5));
    s.troops -= move;
    t.owner = owner;
    t.troops = move;
    // Gebäude werden erobert, nicht zerstört – wie beim Annexieren in OpenFront.
    t.readyAt = Math.max(t.readyAt, this.tickCount + 10);
    if (owner === 1) this.log(`Eingenommen: ${target % this.w},${Math.floor(target / this.w)}`);
    return true;
  }

  attack(i) {
    if (this.over) return;
    const t = this.tiles[i];
    if (!t?.land) return;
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
    const defense = t.troops + TERRAIN[t.terrain].cost * 8;
    if (!this.conquer(i, sources[0], 1)) {
      this.log(`Angriff gescheitert – ${Math.floor(this.tiles[sources[0]].troops).toLocaleString("de-DE")}/${Math.floor(defense).toLocaleString("de-DE")} Truppen.`);
    }
  }

  railLinks() {
    const links = [];
    const structures = [];
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (t.land && this.isReady(t)) structures.push(i);
    }
    for (const a of structures) {
      if (this.tiles[a].building !== BUILD.factory) continue;
      for (const b of structures) {
        if (a === b || this.tiles[b].owner !== this.tiles[a].owner) continue;
        const d = this.manhattan(a, b);
        if (d >= 2 && d <= TRAIN_RANGE) links.push([a, b]);
      }
    }
    return links;
  }

  spawnTradeShip(portIndex) {
    const ports = [];
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (t.land && this.isReady(t) && t.building === BUILD.port) ports.push(i);
    }
    const rivals = ports.filter((p) => this.tiles[p].owner !== this.tiles[portIndex].owner);
    if (!rivals.length) return;

    const source = this.tiles[portIndex];
    const weight = (p) => this.tiles[p].level * (1 / (1 + this.manhattan(portIndex, p) / 20));
    const total = rivals.reduce((n, p) => n + weight(p), 0);
    let roll = this.rand() * total;
    let target = rivals[rivals.length - 1];
    for (const p of rivals) {
      roll -= weight(p);
      if (roll <= 0) {
        target = p;
        break;
      }
    }

    const dist = this.manhattan(portIndex, target);
    this.ships.push({
      owner: source.owner,
      from: portIndex,
      to: target,
      progress: 0,
      steps: Math.max(20, dist * 3),
    });
  }

  spawnTrain(factoryIndex, links) {
    const options = links.filter(([a]) => a === factoryIndex);
    if (!options.length) return;
    const [, to] = options[Math.floor(this.rand() * options.length)];
    this.trains.push({
      owner: this.tiles[factoryIndex].owner,
      from: factoryIndex,
      to,
      progress: 0,
      steps: Math.max(12, this.manhattan(factoryIndex, to) * 2),
    });
  }

  payTrain(train) {
    const station = this.tiles[train.to];
    if (!station || !this.isReady(station)) return;
    if (station.building !== BUILD.city && station.building !== BUILD.port) return;
    const reward = station.owner === train.owner ? 10000 : 25000;
    this.gold[train.owner] = (this.gold[train.owner] || 0) + reward;
    if (station.owner !== train.owner) this.gold[station.owner] = (this.gold[station.owner] || 0) + reward;
  }

  payShip(ship) {
    const portsOwned = this.structureCounts(ship.owner).port;
    const bonus = 1 + (2 * (portsOwned - 1)) / (portsOwned + 4);
    const reward = (100000 + 100 * this.manhattan(ship.from, ship.to)) * bonus;
    const destinationOwner = this.tiles[ship.to].owner;
    this.gold[ship.owner] = (this.gold[ship.owner] || 0) + reward;
    if (destinationOwner && destinationOwner !== ship.owner) {
      this.gold[destinationOwner] = (this.gold[destinationOwner] || 0) + reward;
    }
    if (ship.owner === 1) this.log(`Handelsschiff: +${Math.floor(reward).toLocaleString("de-DE")} Gold`);
  }

  tick() {
    if (this.over) return;
    this.tickCount++;

    for (let o = 1; o <= OWNERS; o++) {
      this.gold[o] = (this.gold[o] || 0) + (o === 1 ? GOLD_PER_TICK : BOT_GOLD_PER_TICK);
    }

    for (const t of this.tiles) {
      if (!t.land || t.owner === 0) continue;
      t.troops = Math.min(TILE_TROOP_CAP, t.troops + TROOPS_PER_TICK * (t.building === BUILD.factory ? 2 : 1));
    }
    for (let o = 1; o <= OWNERS; o++) {
      const cap = this.maxTroops(o);
      const owned = this.troops(o);
      if (owned <= cap) continue;
      const factor = cap / owned;
      for (const t of this.tiles) if (t.land && t.owner === o) t.troops = Math.floor(t.troops * factor);
    }

    for (const t of this.tiles) {
      if (t.land && t.readyAt > 0 && t.readyAt === this.tickCount && t.owner === 1) {
        this.log(`${BUILD_NAMES[t.building]} fertiggestellt.`);
      }
    }

    if (this.tickCount % 10 === 0) {
      const ports = [];
      for (let i = 0; i < this.tiles.length; i++) {
        if (this.tiles[i].land && this.isReady(this.tiles[i]) && this.tiles[i].building === BUILD.port) ports.push(i);
      }
      for (const p of ports) {
        const n = this.structureCounts(this.tiles[p].owner).port;
        const portMultiplier = 1 / (1 + n / 10);
        let baseChance = 1;
        if (this.ships.length >= 3) {
          baseChance = 1 - 1 / (1 + Math.exp((-Math.LN2 / 10) * (this.ships.length - 55)));
        }
        const denom = Math.floor(25 / Math.sqrt(Math.max(0.001, baseChance * portMultiplier)));
        if (denom > 0 && this.rand() < 1 / denom) this.spawnTradeShip(p);
      }
    }

    const links = this.railLinks();
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!this.isReady(t) || t.building !== BUILD.factory) continue;
      const factories = this.structureCounts(t.owner).factory;
      if (this.rand() < 1 / ((factories + 10) * 20)) this.spawnTrain(i, links);
    }

    for (const ship of this.ships) ship.progress++;
    for (const ship of [...this.ships]) {
      if (ship.progress >= ship.steps) {
        this.payShip(ship);
        this.ships.splice(this.ships.indexOf(ship), 1);
      }
    }
    for (const train of this.trains) train.progress++;
    for (const train of [...this.trains]) {
      if (train.progress >= train.steps) {
        this.payTrain(train);
        this.trains.splice(this.trains.indexOf(train), 1);
      }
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

    if (this.gold[owner] > 130000 && this.rand() < 0.03) {
      const spot = owned[Math.floor(this.rand() * owned.length)];
      const t = this.tiles[spot];
      if (t.building === BUILD.none && !this.hasNearbyStructure(spot, owner)) {
        const r = this.rand();
        let type = r < 0.4 ? BUILD.city : r < 0.7 ? BUILD.factory : BUILD.port;
        if (type === BUILD.port && !this.neighbors(spot).some((n) => !this.tiles[n].land)) type = BUILD.factory;
        const cost = this.priceFor(owner, type);
        if (this.gold[owner] >= cost) {
          this.gold[owner] -= cost;
          t.building = type;
          t.level = 1;
          t.readyAt = this.tickCount + BUILD_TIME[type];
        }
      }
    }

    if (this.rand() > 0.75) return;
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

  checkEnd() {
    const { c, land } = this.counts();
    if (c[1] === 0) this.over = "lose";
    else if (c[1] === land) this.over = "win";
  }

  score(owner = 1) {
    const { c } = this.counts();
    const s = this.structureCounts(owner);
    return c[owner] * 100 + (s.city + s.factory + s.port) * 50 + Math.floor(this.gold[owner] / 1000);
  }

  serialize() {
    return {
      v: 2,
      seed: this.seed,
      w: this.w,
      h: this.h,
      tiles: this.tiles.map((t) => [t.terrain, t.owner, Math.floor(t.troops), t.building, t.level, t.readyAt]),
      gold: this.gold,
      tickCount: this.tickCount,
    };
  }

  load(data) {
    if (!data || data.v !== 2 || data.w !== MAP_W || data.h !== MAP_H || !Array.isArray(data.tiles)) return false;
    this.seed = data.seed >>> 0;
    this.rand = mulberry32(this.seed ^ 0x9e3779b9);
    this.w = data.w;
    this.h = data.h;
    this.tiles = data.tiles.map(([terrain, owner, troops, building, level, readyAt]) => ({
      terrain,
      land: terrain > 0,
      owner,
      troops,
      building,
      level,
      readyAt,
    }));
    this.gold = { ...data.gold };
    this.tickCount = data.tickCount || 0;
    this.over = null;
    this.logs = ["Spielstand geladen."];
    this.ships = [];
    this.trains = [];
    return true;
  }
}
