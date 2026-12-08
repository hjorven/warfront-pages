import { generateMap, mulberry32, MAP_W, MAP_H, OWNERS, TERRAIN, NATIONS } from "./map.js";
import { t as tr, fmtNum, nationName } from "./i18n.js";

export const TICK_MS = 100;
export const BUILD = {
  none: 0,
  city: 1,
  factory: 2,
  port: 3,
  defense: 4,
  silo: 5,
  sam: 6,
};
export const BUILD_NAMES = {
  1: "Stadt",
  2: "Fabrik",
  3: "Hafen",
  4: "Verteidigungsposten",
  5: "Raketensilo",
  6: "SAM-Stellung",
};

const BASE_PRICE = 125000;
const PRICE_CAP = 1000000;
const BUILD_TIME = { 1: 20, 2: 20, 3: 50, 4: 50, 5: 100, 6: 100 };
const GOLD_PER_TICK = 100;
const BOT_GOLD_PER_TICK = 50;
const BASE_TROOP_CAP = 60000;
const TROOPS_PER_CITY = 250000;
const TILE_TROOP_CAP = 6000;
const TROOPS_PER_TICK = 18;
const MIN_STRUCT_DISTANCE = 8;
const TRAIN_RANGE = 12;
const DEFENSE_RADIUS = 8;
const DEFENSE_BONUS = 5;
const SAM_BASE_RADIUS = 12;
const SAM_LEVEL_RADIUS = 4;
const SAM_MAX_RADIUS = 24;
const NUKE_COOLDOWN = 90;
const SAM_COOLDOWN = 75;
const NUKE_PRICE = { atom: 750000, hydrogen: 5000000 };
const NUKE_BLAST = { atom: [3, 7], hydrogen: [8, 12] };
const FALLOUT_TICKS = { atom: 100, hydrogen: 300 };
const FALLOUT_DAMAGE = 0.02; // 2 % Truppenverlust pro Tick im Fallout
const TRAITOR_ATTACK = 0.8; // 20 % langsameres Angriffstempo
const ALLIANCE_DURATION = 3000; // 5 Minuten bei 100 ms/Tick
const TRAITOR_DURATION = 300; // 30 Sekunden
const BETRAY_TILES = 15; // auf 96x48 skaliert (OpenFront: 100 Tile)
const DIPLO_GOLD = 50000;
const DIPLO_TROOPS = 5000;
const WARSHIP_RANGE = 20;
const WARSHIP_HP = 1000;
const WARSHIP_DAMAGE = [200, 225, 250, 275, 300];
const WARSHIP_FIRE_COOLDOWN = 20;
const WARSHIP_REPAIR_RANGE = 15;

export class Game {
  constructor(seed, spawn = 2) {
    this.newGame(seed, spawn);
  }

  newGame(seed = Date.now(), spawn = 2) {
    this.seed = seed >>> 0;
    this.spawn = spawn;
    this.rand = mulberry32(this.seed);
    const map = generateMap(this.rand, spawn);
    this.w = map.w;
    this.h = map.h;
    this.tiles = map.tiles;
    this.capitals = map.capitals;
    this.ownerOfCapital = map.ownerOfCapital;
    this.nations = map.nations;
    this.gold = {};
    for (let o = 1; o <= OWNERS; o++) this.gold[o] = o === 1 ? 150000 : 100000;
    this.tickCount = 0;
    this.over = null;
    this.logs = [];
    this.logEntries = [];
    this.ships = [];
    this.trains = [];
    this.warships = [];
    this.nukes = [];
    this.fallout = new Map(); // Tile-Index → Ablauf-Tick
    this.alliances = Array(OWNERS + 1).fill(0); // Ablauf-Tick, 0 = kein Bündnis
    this.embargoes = Array(OWNERS + 1).fill(false); // aus Sicht von Spieler 1
    this.traitorUntil = Array(OWNERS + 1).fill(0);
    this.betrayals = Array(OWNERS + 1).fill(0);
    this.log("log.spawn", { nation: "@1" });
    return this;
  }

  nationLabel(owner) {
    const n = this.nations?.[owner];
    return n ? `${n.flag} ${nationName(n)}` : tr("neutral");
  }

  isAlly(a, b) {
    if (a === b) return true;
    if (a !== 1 && b !== 1) return false;
    return this.alliances[a === 1 ? b : a] > this.tickCount;
  }

  tradeBlocked(a, b) {
    if (a === b || (a !== 1 && b !== 1)) return false;
    return !!this.embargoes[a === 1 ? b : a];
  }

  allianceRemaining(owner) {
    return Math.max(0, (this.alliances[owner] || 0) - this.tickCount);
  }

  isTraitor(owner) {
    return (this.traitorUntil[owner] || 0) > this.tickCount;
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

  // Logeintraege: Schluessel + Parameter (@n = Nation n, #key = uebersetzter Text, Zahl = formatiert).
  // logs enthaelt die Texte in der aktuellen Sprache; logText() uebersetzt nach einem Sprachwechsel neu.
  log(key, params = {}) {
    const entry = { key, params };
    this.logEntries = [entry, ...(this.logEntries || [])].slice(0, 6);
    this.logs = this.logEntries.map((e) => this.logText(e));
  }

  logText(entry) {
    const params = {};
    for (const [name, value] of Object.entries(entry.params || {})) {
      if (typeof value === "string" && value.startsWith("@")) params[name] = this.nationLabel(Number(value.slice(1)));
      else if (typeof value === "string" && value.startsWith("#")) params[name] = tr(value.slice(1));
      else if (typeof value === "number") params[name] = fmtNum(value);
      else params[name] = value;
    }
    return tr(entry.key, params);
  }

  relocalizeLogs() {
    this.logs = (this.logEntries || []).map((e) => this.logText(e));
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
    const out = { city: 0, factory: 0, port: 0, defense: 0, silo: 0, sam: 0, factoryPort: 0 };
    for (const t of this.tiles) {
      if (t.owner !== owner || !this.isReady(t)) continue;
      switch (t.building) {
        case BUILD.city: out.city++; break;
        case BUILD.factory: out.factory++; break;
        case BUILD.port: out.port++; break;
        case BUILD.defense: out.defense++; break;
        case BUILD.silo: out.silo++; break;
        case BUILD.sam: out.sam++; break;
        default: break;
      }
    }
    out.factoryPort = out.factory + out.port;
    return out;
  }

  warshipCount(owner) {
    return this.warships.filter((w) => w.owner === owner).length;
  }

  priceFor(owner, type) {
    const s = this.structureCounts(owner);
    switch (type) {
      case BUILD.city:
        return Math.min(BASE_PRICE * 2 ** s.city, PRICE_CAP);
      case BUILD.factory:
      case BUILD.port:
        return Math.min(BASE_PRICE * 2 ** s.factoryPort, PRICE_CAP);
      case BUILD.defense:
        return Math.min(50000 * (s.defense + 1), 250000);
      case BUILD.silo:
        return 1000000;
      case BUILD.sam:
        return Math.min(1500000 * (s.sam + 1), 3000000);
      default:
        return 0;
    }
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

  // --- Diplomatie -------------------------------------------------------------

  setTraitor(owner) {
    this.traitorUntil[owner] = this.tickCount + TRAITOR_DURATION;
    for (let o = 1; o <= OWNERS; o++) {
      if (o === owner || !this.isAlly(owner, o)) continue;
      if (owner === 1 || o === 1) this.alliances[owner === 1 ? o : owner] = 0;
    }
    this.log("log.traitor", { nation: `@${owner}` });
  }

  breakAlliance(breaker, other) {
    if (!this.isAlly(breaker, other)) {
      if (breaker === 1) this.log("log.noAllianceToBreak");
      return;
    }
    this.alliances[breaker === 1 ? other : breaker] = 0;
    // Wer einen Verräter angreift, wird selbst nicht zum Verräter.
    if (!this.isTraitor(other)) this.setTraitor(breaker);
    this.embargoes[breaker === 1 ? other : breaker] = true;
    this.betrayals[breaker]++;
    if (breaker === 1 || other === 1) this.log("log.allianceBroken", { a: `@${breaker}`, b: `@${other}` });
  }

  diplomacy(action, owner, amount) {
    if (this.over || owner < 2 || owner > OWNERS) return;
    switch (action) {
      case "ally": {
        if (this.isAlly(1, owner)) {
          this.log("log.alreadyAllied");
          return;
        }
        const { c } = this.counts();
        const mine = Math.max(1, c[1]);
        const theirs = Math.max(1, c[owner]);
        const chance = Math.min(0.9, 0.35 + 0.5 * (mine / (mine + theirs)));
        if (this.rand() < chance) {
          this.alliances[owner] = this.tickCount + ALLIANCE_DURATION;
          this.embargoes[owner] = false;
          this.log("log.allianceFormed", { nation: `@${owner}` });
        } else {
          this.log("log.allianceRejected", { nation: `@${owner}` });
        }
        return;
      }
      case "break":
        this.breakAlliance(1, owner);
        return;
      case "embargo":
        this.embargoes[owner] = true;
        this.log("log.embargo", { nation: `@${owner}` });
        return;
      case "trade":
        this.embargoes[owner] = false;
        this.log("log.tradeAllowed", { nation: `@${owner}` });
        return;
      case "gold": {
        const value = amount ?? DIPLO_GOLD;
        if (this.gold[1] < value) {
          this.log("log.notEnoughGoldSend");
          return;
        }
        if (!this.isAlly(1, owner)) {
          this.log("log.goldAlliesOnly");
          return;
        }
        this.gold[1] -= value;
        this.gold[owner] += value;
        this.log("log.goldSent", { n: Math.floor(value), nation: `@${owner}` });
        return;
      }
      case "troops": {
        const value = amount ?? DIPLO_TROOPS;
        if (!this.isAlly(1, owner) || this.troops(1) < value + 10000) {
          this.log("log.troopsAlliesOnly");
          return;
        }
        this.takeTroops(1, value);
        this.giveTroops(owner, value);
        this.log("log.troopsSent", { n: Math.floor(value), nation: `@${owner}` });
        return;
      }
      default:
        return;
    }
  }

  takeTroops(owner, amount) {
    let left = amount;
    const tiles = this.tiles
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.land && t.owner === owner)
      .sort((a, b) => b.t.troops - a.t.troops);
    for (const { t } of tiles) {
      const take = Math.min(Math.max(0, t.troops), left);
      t.troops -= take;
      left -= take;
      if (left <= 0) break;
    }
    return amount - left;
  }

  giveTroops(owner, amount) {
    let tile = -1;
    let best = -1;
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!t.land || t.owner !== owner) continue;
      if (t.troops > best) {
        best = t.troops;
        tile = i;
      }
    }
    if (tile >= 0) this.tiles[tile].troops += amount;
  }

  // --- Bau und Kampf ---------------------------------------------------------

  build(i, mode) {
    if (this.over) return;

    if (mode === "warship") {
      const t = this.tiles[i];
      if (!t || t.land) {
        this.log("log.warshipWater");
        return;
      }
      if (!this.neighbors(i).some((n) => this.tiles[n].owner === 1 && this.isReady(this.tiles[n]) && this.tiles[n].building === BUILD.port)) {
        this.log("log.needPort");
        return;
      }
      const cost = Math.min(250000 * (this.warshipCount(1) + 1), PRICE_CAP);
      if (this.gold[1] < cost) {
        this.log("log.notEnoughGold", { have: Math.floor(this.gold[1]), need: cost });
        return;
      }
      this.gold[1] -= cost;
      this.addWarship(i, 1);
      this.log("log.warshipLaunched");
      return;
    }

    if (mode === "atom" || mode === "hydrogen") {
      this.launchNuke(i, mode);
      return;
    }

    const type = { city: BUILD.city, factory: BUILD.factory, port: BUILD.port, defense: BUILD.defense, silo: BUILD.silo, sam: BUILD.sam }[mode];
    const t = this.tiles[i];
    if (!type || !t || !t.land || t.owner !== 1) {
      this.log("log.ownLandOnly");
      return;
    }
    const upgrade = t.building === type;
    if (t.building !== BUILD.none && !upgrade) {
      this.log("log.otherBuilding");
      return;
    }
    if (upgrade && !this.isReady(t)) {
      this.log("log.underConstruction");
      return;
    }
    if (!upgrade && this.hasNearbyStructure(i, 1)) {
      this.log("log.tooClose", { n: MIN_STRUCT_DISTANCE });
      return;
    }
    if (type === BUILD.port && !this.neighbors(i).some((n) => !this.tiles[n].land)) {
      this.log("log.portNeedsWater");
      return;
    }

    const cost = this.priceFor(1, type);
    if (this.gold[1] < cost) {
      this.log("log.notEnoughGold", { have: Math.floor(this.gold[1]), need: cost });
      return;
    }

    this.gold[1] -= cost;
    t.building = type;
    t.level = upgrade ? t.level + 1 : 1;
    t.readyAt = this.tickCount + BUILD_TIME[type];
    t.cooldown = 0;
    if (type === BUILD.silo) t.ammo = t.level;
    this.log(upgrade ? "log.upgraded" : "log.building", { building: `#build.${type}`, level: t.level });
  }

  defenseMultiplier(target) {
    const t = this.tiles[target];
    if (!t.owner) return 1;
    let mult = 1;
    for (let i = 0; i < this.tiles.length; i++) {
      const p = this.tiles[i];
      if (p.owner !== t.owner || !this.isReady(p) || p.building !== BUILD.defense) continue;
      if (this.manhattan(i, target) <= DEFENSE_RADIUS) {
        mult = DEFENSE_BONUS;
        break;
      }
    }
    if (this.isTraitor(t.owner)) mult *= 0.5;
    return mult;
  }

  conquer(target, source, owner) {
    const t = this.tiles[target];
    const s = this.tiles[source];
    if (!t?.land || !s?.land) return false;
    if (t.owner === owner || s.owner !== owner) return false;
    if (this.isAlly(owner, t.owner)) return false;
    if (!this.neighbors(target).includes(source)) return false;

    const defense = (t.troops + TERRAIN[t.terrain].cost * 8) * this.defenseMultiplier(target);
    const strength = s.troops * (this.isTraitor(owner) ? TRAITOR_ATTACK : 1);
    if (strength <= defense) return false;

    s.troops -= defense;
    const move = Math.max(1, Math.floor((strength - defense) * 0.5));
    s.troops -= move;
    t.owner = owner;
    t.troops = move;
    t.readyAt = Math.max(t.readyAt, this.tickCount + 10);
    if (owner === 1) this.log("log.captured", { x: target % this.w, y: Math.floor(target / this.w) });
    return true;
  }

  attack(i) {
    if (this.over) return;
    const t = this.tiles[i];
    if (!t?.land) return;
    if (t.owner === 1) {
      this.log("log.ownTerritory");
      return;
    }
    if (this.isAlly(1, t.owner)) {
      this.log("log.noAttackAlly");
      return;
    }
    const sources = this.neighbors(i).filter((n) => this.tiles[n].owner === 1);
    if (!sources.length) {
      this.log("log.adjacentOnly");
      return;
    }
    sources.sort((a, b) => this.tiles[b].troops - this.tiles[a].troops);
    const defense = (t.troops + TERRAIN[t.terrain].cost * 8) * this.defenseMultiplier(i);
    if (!this.conquer(i, sources[0], 1)) {
      this.log("log.attackFailed", { have: Math.floor(this.tiles[sources[0]].troops), need: Math.floor(defense) });
    }
  }

  // --- Raketen ---------------------------------------------------------------

  nukePoint(nuke) {
    const a = nuke.from;
    const b = nuke.to;
    const dx = (b % this.w) - (a % this.w);
    const dy = Math.floor(b / this.w) - Math.floor(a / this.w);
    const p = Math.min(1, nuke.progress / nuke.steps);
    const travelled = p * (Math.abs(dx) + Math.abs(dy));
    return {
      x: (a % this.w) + Math.sign(dx) * Math.min(Math.abs(dx), travelled),
      y: Math.floor(a / this.w) + Math.sign(dy) * Math.max(0, travelled - Math.abs(dx)),
    };
  }

  launchNuke(target, kind) {
    const price = NUKE_PRICE[kind];
    if (!price) return;
    const silos = [];
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (t.owner === 1 && this.isReady(t) && t.building === BUILD.silo && t.ammo > 0 && t.cooldown <= this.tickCount) silos.push(i);
    }
    if (!silos.length) {
      this.log("log.noSilo");
      return;
    }
    if (this.gold[1] < price) {
      this.log("log.notEnoughGold", { have: Math.floor(this.gold[1]), need: price });
      return;
    }
    silos.sort((a, b) => this.manhattan(a, target) - this.manhattan(b, target));
    const from = silos[0];
    this.gold[1] -= price;
    const silo = this.tiles[from];
    silo.ammo--;
    silo.cooldown = this.tickCount + NUKE_COOLDOWN;
    this.nukes.push({ owner: 1, from, to: target, kind, progress: 0, steps: Math.max(20, this.manhattan(from, target)) });
    this.log(kind === "atom" ? "log.nukeAtom" : "log.nukeHydrogen");
  }

  interceptNuke(nuke) {
    const targetOwner = this.tiles[nuke.to]?.owner || 0;
    if (!targetOwner) return false; // nur Raketen, die auf besetztes Gebiet zielen
    const p = this.nukePoint(nuke);
    const candidates = [];
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!this.isReady(t) || t.building !== BUILD.sam) continue;
      if (t.owner === nuke.owner || t.cooldown > this.tickCount) continue;
      if (t.owner !== targetOwner && !this.isAlly(t.owner, targetOwner)) continue;
      const radius = Math.min(SAM_MAX_RADIUS, SAM_BASE_RADIUS + (t.level - 1) * SAM_LEVEL_RADIUS);
      const d = Math.hypot((i % this.w) - p.x, Math.floor(i / this.w) - p.y);
      if (d <= radius) candidates.push({ i, d, t });
    }
    if (!candidates.length) return false;
    // Höher levelte SAMs zuerst, bei Gleichstand die nächste.
    candidates.sort((a, b) => b.t.level - a.t.level || a.d - b.d);
    const { i } = candidates[0];
    this.tiles[i].cooldown = this.tickCount + SAM_COOLDOWN;
    if (this.tiles[i].owner === 1 || nuke.owner === 1) this.log("log.samIntercept");
    return true;
  }

  blastNuke(nuke) {
    const [inner, outer] = NUKE_BLAST[nuke.kind];
    const destroyed = Array(OWNERS + 1).fill(0);
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!t.land) continue;
      const d = this.manhattan(i, nuke.to);
      if (d <= inner) {
        if (t.owner > 0) destroyed[t.owner]++;
        t.owner = 0;
        t.troops = 0;
        t.building = BUILD.none;
        t.level = 0;
        t.readyAt = 0;
        t.cooldown = 0;
        t.ammo = 0;
      } else if (d <= outer) {
        t.troops = Math.floor(t.troops * 0.3);
      }
      if (d <= outer) {
        const ticks = Math.max(20, Math.round((FALLOUT_TICKS[nuke.kind] || 100) * (1 - d / (outer + 1))));
        const until = this.tickCount + ticks;
        this.fallout.set(i, Math.max(this.fallout.get(i) || 0, until));
      }
    }
    this.warships = this.warships.filter((w) => this.manhattan(w.tile, nuke.to) > inner);
    this.ships = this.ships.filter((s) => this.manhattan(s.from, nuke.to) > inner && this.manhattan(s.to, nuke.to) > inner);
    for (let o = 1; o <= OWNERS; o++) {
      if (o === nuke.owner || !this.isAlly(nuke.owner, o) || destroyed[o] < BETRAY_TILES) continue;
      if (nuke.owner === 1 || o === 1) this.breakAlliance(nuke.owner, o);
    }
    if (nuke.owner === 1) this.log("log.impact");
  }

  // --- Eisenbahn und Handel --------------------------------------------------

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
    const owner = this.tiles[portIndex].owner;
    const rivals = ports.filter((p) => this.tiles[p].owner !== owner && !this.tradeBlocked(owner, this.tiles[p].owner));
    if (!rivals.length) return;

    const weight = (p) => this.tiles[p].level * (this.isAlly(owner, this.tiles[p].owner) ? 3 : 1) * (1 / (1 + this.manhattan(portIndex, p) / 20));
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
    this.ships.push({ owner, from: portIndex, to: target, progress: 0, steps: Math.max(20, dist * 3) });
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
    if (ship.owner === 1) this.log("log.tradeShip", { n: Math.floor(reward) });
  }

  // --- Kriegsschiffe ---------------------------------------------------------

  addWarship(i, owner) {
    this.warships.push({
      owner,
      tile: i,
      target: i,
      patrol: i,
      hp: WARSHIP_HP,
      maxHp: WARSHIP_HP,
      level: 0,
      captureProgress: 0,
      fireAt: this.tickCount,
      retreat: false,
    });
  }

  waterNeighbors(i) {
    return this.neighbors(i).filter((n) => !this.tiles[n].land);
  }

  nearestPortWater(owner, from) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!t.land || t.owner !== owner || !this.isReady(t) || t.building !== BUILD.port) continue;
      for (const w of this.waterNeighbors(i)) {
        const d = this.manhattan(w, from);
        if (d < bestD) {
          bestD = d;
          best = w;
        }
      }
    }
    return best;
  }

  moveWarships() {
    for (const w of this.warships) {
      if (!w.retreat && w.tile === w.target) {
        const around = this.waterNeighbors(w.tile);
        if (around.length) w.target = around[Math.floor(this.rand() * around.length)];
      }
      let goal = w.retreat ? this.nearestPortWater(w.owner, w.tile) : w.target;
      let speed = 1;
      const chase = this.ships.find(
        (s) => s.owner !== w.owner && !this.isAlly(s.owner, w.owner) && this.manhattan(s.from, w.tile) <= WARSHIP_RANGE
      );
      if (chase && !w.retreat) {
        goal = chase.from;
        speed = 2;
      }
      if (goal === undefined || goal < 0 || !this.tiles[goal] || this.tiles[goal].land) {
        goal = this.waterNeighbors(w.tile)[0];
      }
      if (goal === undefined || goal < 0) continue;
      for (let step = 0; step < speed; step++) {
        if (w.tile === goal) break;
        const options = this.waterNeighbors(w.tile);
        if (!options.length) break;
        options.sort((a, b) => this.manhattan(a, goal) - this.manhattan(b, goal));
        if (this.manhattan(options[0], goal) >= this.manhattan(w.tile, goal)) break;
        w.tile = options[0];
      }
    }
  }

  warshipFight() {
    for (const w of this.warships) {
      if (this.tickCount < w.fireAt) continue;
      const enemies = this.warships.filter(
        (e) => e !== w && e.owner !== w.owner && !this.isAlly(e.owner, w.owner) && this.manhattan(e.tile, w.tile) <= WARSHIP_RANGE
      );
      if (!enemies.length) continue;
      enemies.sort((a, b) => this.manhattan(a.tile, w.tile) - this.manhattan(b.tile, w.tile));
      const target = enemies[0];
      const damage = WARSHIP_DAMAGE[Math.floor(this.rand() * WARSHIP_DAMAGE.length)] * (1 + 0.2 * w.level);
      target.hp -= damage;
      w.fireAt = this.tickCount + WARSHIP_FIRE_COOLDOWN;
    }
    for (const w of [...this.warships]) {
      if (w.hp > 0) continue;
      const killer = this.warships.find(
        (e) => e !== w && e.owner !== w.owner && !this.isAlly(e.owner, w.owner) && this.manhattan(e.tile, w.tile) <= WARSHIP_RANGE
      );
      if (killer) killer.level = Math.min(3, killer.level + 1);
      if (w.owner === 1) this.log("log.warshipSunk");
      else if (killer?.owner === 1) this.log("log.enemyWarshipSunk");
      this.warships.splice(this.warships.indexOf(w), 1);
    }
  }

  captureShips() {
    for (const ship of [...this.ships]) {
      const captor = this.warships.find((w) => {
        if (w.owner === ship.owner || this.isAlly(w.owner, ship.owner)) return false;
        if (this.tiles[ship.to]?.owner === w.owner) return false; // kein Angriff auf den eigenen Hafen
        return this.manhattan(w.tile, ship.from) <= 1;
      });
      if (!captor) continue;
      const portsOwned = this.structureCounts(captor.owner).port;
      const bonus = 1 + (2 * (portsOwned - 1)) / (portsOwned + 4);
      const reward = (100000 + 100 * this.manhattan(ship.from, ship.to)) * bonus;
      this.gold[captor.owner] += reward;
      captor.captureProgress += 1 / 25;
      if (captor.captureProgress >= 1) {
        captor.captureProgress = 0;
        captor.level = Math.min(3, captor.level + 1);
      }
      if (captor.owner === 1 || ship.owner === 1) this.log("log.tradeShipCaptured", { n: Math.floor(reward) });
      this.ships.splice(this.ships.indexOf(ship), 1);
    }
  }

  repairWarships() {
    const docked = new Map();
    for (const w of this.warships) {
      const ports = [];
      for (let i = 0; i < this.tiles.length; i++) {
        const t = this.tiles[i];
        if (t.land && t.owner === w.owner && this.isReady(t) && t.building === BUILD.port && this.manhattan(i, w.tile) <= WARSHIP_REPAIR_RANGE) ports.push(i);
      }
      if (!ports.length) continue;
      w.hp = Math.min(w.maxHp, w.hp + 1);
      const port = ports.find((i) => this.manhattan(i, w.tile) <= 1);
      if (port !== undefined) docked.set(port, [...(docked.get(port) || []), w]);
      if (w.hp < w.maxHp * 0.5 && !w.retreat) {
        w.retreat = true;
        w.target = this.nearestPortWater(w.owner, w.tile);
      }
      if (w.retreat && w.hp >= w.maxHp * 0.95) {
        w.retreat = false;
        w.target = w.patrol;
      }
    }
    for (const [port, ships] of docked) {
      const level = this.tiles[port].level;
      const share = (5 * level) / Math.min(ships.length, level);
      for (const w of ships) w.hp = Math.min(w.maxHp, w.hp + share);
    }
  }

  // --- Tick und Bots ---------------------------------------------------------

  tick() {
    if (this.over) return;
    this.tickCount++;

    for (let o = 1; o <= OWNERS; o++) {
      this.gold[o] = (this.gold[o] || 0) + (o === 1 ? GOLD_PER_TICK : BOT_GOLD_PER_TICK);
    }

    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i];
      if (!t.land || t.owner === 0) continue;
      if ((this.fallout.get(i) || 0) > this.tickCount) t.troops *= 1 - FALLOUT_DAMAGE;
      else t.troops = Math.min(TILE_TROOP_CAP, t.troops + TROOPS_PER_TICK * (t.building === BUILD.factory ? 2 : 1));
    }
    for (const [i, until] of this.fallout) if (until <= this.tickCount) this.fallout.delete(i);
    for (let o = 1; o <= OWNERS; o++) {
      const cap = this.maxTroops(o);
      const owned = this.troops(o);
      if (owned <= cap) continue;
      const factor = cap / owned;
      for (const t of this.tiles) if (t.land && t.owner === o) t.troops = Math.floor(t.troops * factor);
    }

    for (const t of this.tiles) {
      if (t.land && t.readyAt > 0 && t.readyAt === this.tickCount && t.owner === 1) {
        this.log("log.finished", { building: `#build.${t.building}` });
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

    this.moveWarships();
    this.warshipFight();
    this.captureShips();
    this.repairWarships();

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

    for (const nuke of this.nukes) nuke.progress++;
    // SAMs priorisieren Wasserstoffbomben vor Atombomben.
    const arriving = this.nukes
      .filter((nuke) => nuke.progress >= nuke.steps)
      .sort((a, b) => (a.kind === "hydrogen" ? 0 : 1) - (b.kind === "hydrogen" ? 0 : 1));
    for (const nuke of arriving) {
      if (!this.interceptNuke(nuke)) this.blastNuke(nuke);
      this.nukes.splice(this.nukes.indexOf(nuke), 1);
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

    const { c } = this.counts();
    if (!this.isAlly(1, owner) && this.alliances[owner] <= this.tickCount && this.rand() < 0.004 && c[owner] <= c[1] * 1.6) {
      this.alliances[owner] = this.tickCount + ALLIANCE_DURATION;
      this.embargoes[owner] = false;
      this.log("log.offersAlliance", { nation: `@${owner}` });
    } else if (this.isAlly(1, owner) && this.rand() < 0.003 && c[owner] > c[1] * 2) {
      this.breakAlliance(owner, 1);
    }

    if (this.gold[owner] > 130000 && this.rand() < 0.03) {
      const spot = owned[Math.floor(this.rand() * owned.length)];
      const t = this.tiles[spot];
      if (t.building === BUILD.none && !this.hasNearbyStructure(spot, owner)) {
        const r = this.rand();
        let type = r < 0.35 ? BUILD.city : r < 0.6 ? BUILD.factory : r < 0.8 ? BUILD.port : BUILD.defense;
        if (type === BUILD.port && !this.neighbors(spot).some((n) => !this.tiles[n].land)) type = BUILD.factory;
        const cost = this.priceFor(owner, type);
        if (this.gold[owner] >= cost) {
          this.gold[owner] -= cost;
          t.building = type;
          t.level = 1;
          t.readyAt = this.tickCount + BUILD_TIME[type];
          if (type === BUILD.silo) t.ammo = 1;
        }
      }
    }

    if (this.gold[owner] > 600000 && this.rand() < 0.01) {
      const port = owned.find((i) => this.isReady(this.tiles[i]) && this.tiles[i].building === BUILD.port && this.waterNeighbors(i).length);
      if (port !== undefined) {
        const water = this.waterNeighbors(port);
        const target = water[Math.floor(this.rand() * water.length)];
        const cost = Math.min(250000 * (this.warshipCount(owner) + 1), PRICE_CAP);
        if (this.gold[owner] >= cost) {
          this.gold[owner] -= cost;
          this.addWarship(target, owner);
        }
      }
    }

    if (this.rand() > 0.75) return;
    const border = [];
    for (const i of owned) {
      for (const n of this.neighbors(i)) {
        if (this.tiles[n].land && this.tiles[n].owner !== owner && !this.isAlly(owner, this.tiles[n].owner)) border.push([n, i]);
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
    return c[owner] * 100 + (s.city + s.factory + s.port + s.defense + s.silo + s.sam) * 50 + this.warshipCount(owner) * 25 + Math.floor(this.gold[owner] / 1000);
  }

  serialize() {
    return {
      v: 4,
      seed: this.seed,
      spawn: this.spawn,
      w: this.w,
      h: this.h,
      tiles: this.tiles.map((t) => [t.terrain, t.owner, Math.floor(t.troops), t.building, t.level, t.readyAt, t.cooldown, t.ammo]),
      gold: this.gold,
      tickCount: this.tickCount,
      capitals: this.capitals,
      ownerOfCapital: this.ownerOfCapital,
      nations: this.nations,
      warships: this.warships,
      nukes: this.nukes,
      fallout: [...this.fallout.entries()],
      alliances: this.alliances,
      embargoes: this.embargoes,
      traitorUntil: this.traitorUntil,
      betrayals: this.betrayals,
    };
  }

  load(data) {
    if (!data || data.v !== 4 || data.w !== MAP_W || data.h !== MAP_H || !Array.isArray(data.tiles)) return false;
    this.seed = data.seed >>> 0;
    this.spawn = data.spawn ?? 2;
    this.rand = mulberry32(this.seed ^ 0x9e3779b9);
    this.w = data.w;
    this.h = data.h;
    this.tiles = data.tiles.map(([terrain, owner, troops, building, level, readyAt, cooldown = 0, ammo = 0]) => ({
      terrain,
      land: terrain > 0,
      owner,
      troops,
      building,
      level,
      readyAt,
      cooldown,
      ammo,
    }));
    this.gold = { ...data.gold };
    this.tickCount = data.tickCount || 0;
    this.capitals = data.capitals || [];
    this.ownerOfCapital = data.ownerOfCapital || [];
    this.nations = data.nations || NATIONS.map((n, i) => (i === 0 ? null : n));
    this.warships = data.warships || [];
    this.nukes = data.nukes || [];
    this.fallout = new Map(data.fallout || []);
    this.alliances = data.alliances || Array(OWNERS + 1).fill(0);
    this.embargoes = data.embargoes || Array(OWNERS + 1).fill(false);
    this.traitorUntil = data.traitorUntil || Array(OWNERS + 1).fill(0);
    this.betrayals = data.betrayals || Array(OWNERS + 1).fill(0);
    this.over = null;
    this.logs = [];
    this.logEntries = [];
    this.log("log.loaded");
    this.ships = [];
    this.trains = [];
    return true;
  }
}
