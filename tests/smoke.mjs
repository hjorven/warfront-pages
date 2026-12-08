import assert from "node:assert/strict";
import { Game, BUILD } from "../src/game.js";
import { MAP_W, MAP_H, NATIONS } from "../src/map.js";
import { nationName } from "../src/i18n.js";

const ownedTiles = (g, owner = 1) =>
  g.tiles.map((t, i) => (t.land && t.owner === owner ? i : -1)).filter((i) => i >= 0);

// Logeintraege werden ueber ihren i18n-Schluessel geprueft (sprachunabhaengig).
const hasLog = (g, key) => g.logEntries.some((e) => e.key === key);

const coastal = (g, owner = 1) =>
  ownedTiles(g, owner).find((i) => g.waterNeighbors(i).length > 0);

// --- Karte, Preise, Bauzeit ---------------------------------------------------
const g = new Game(12345);
assert.equal(g.tiles.length, MAP_W * MAP_H);

const before = g.counts();
assert.ok(before.land > 1000, "Weltkarte sollte nennenswert Land enthalten");
assert.equal(Object.values(before.c).reduce((a, b) => a + b, 0), before.land);
assert.equal(g.priceFor(1, BUILD.city), 125000);
assert.equal(g.priceFor(1, BUILD.port), 125000);
assert.equal(g.priceFor(1, BUILD.defense), 50000);
assert.equal(g.priceFor(1, BUILD.silo), 1000000);
assert.equal(g.priceFor(1, BUILD.sam), 1500000);

const spot = ownedTiles(g)[0];
g.gold[1] = 1000000;
g.build(spot, "city");
assert.equal(g.tiles[spot].building, BUILD.city);
assert.equal(g.priceFor(1, BUILD.city), 125000, "Bau läuft noch");
for (let i = 0; i < 20; i++) g.tick();
assert.equal(g.priceFor(1, BUILD.city), 250000, "Stufe 2 nach Fertigstellung");
for (let i = 0; i < 280; i++) g.tick();

const after = g.counts();
assert.equal(Object.values(after.c).reduce((a, b) => a + b, 0), after.land);
assert.ok(g.gold[1] > 50000, "Gold sollte über die Zeit wachsen");
assert.ok(g.score(1) >= 0);

// --- Nationenwahl -------------------------------------------------------------
const nationGame = new Game(99, 4);
assert.equal(nationGame.nations[1].name, NATIONS[4].name);
assert.equal(nationGame.ownerOfCapital[4], 1);
assert.equal(nationGame.tiles[nationGame.capitals[4]].owner, 1);
assert.ok(nationGame.nationLabel(1).includes(nationName(NATIONS[4])));

// Vorschau und Spiel mit gleichem Seed müssen dieselben Startpunkte zeigen.
const previewSeed = 4242;
const previewCheck = new Game(previewSeed, 2);
const chosenCheck = new Game(previewSeed, 4);
assert.deepEqual(chosenCheck.capitals, previewCheck.capitals, "Kartenklick wählt denselben Spawn wie die Vorschau");
assert.deepEqual(chosenCheck.tiles.map((t) => t.terrain), previewCheck.tiles.map((t) => t.terrain));

// --- Verteidigungsposten und Verräter-Debuff ---------------------------------
const defenseGame = new Game(42, 2);
const dSpot = ownedTiles(defenseGame)[0];
defenseGame.tiles[dSpot].building = BUILD.defense;
defenseGame.tiles[dSpot].level = 1;
defenseGame.tiles[dSpot].readyAt = 0;
const near = ownedTiles(defenseGame).find((i) => i !== dSpot && defenseGame.manhattan(i, dSpot) <= 8);
if (near !== undefined) assert.equal(defenseGame.defenseMultiplier(near), 5);
const far = ownedTiles(defenseGame).find((i) => defenseGame.manhattan(i, dSpot) > 8);
if (far !== undefined) assert.equal(defenseGame.defenseMultiplier(far), 1);
defenseGame.setTraitor(1);
if (near !== undefined) assert.equal(defenseGame.defenseMultiplier(near), 2.5, "Verräter verliert 50 % Verteidigung");

const tempoTest = (traitor) => {
  const game = new Game(2024, 2);
  const src = ownedTiles(game).find((i) => game.neighbors(i).some((n) => game.tiles[n].land));
  const dst = game.neighbors(src).find((i) => game.tiles[i].land);
  game.tiles[dst].owner = 2;
  game.tiles[dst].troops = 0;
  game.tiles[src].troops = 10000;
  if (traitor) game.setTraitor(1);
  const ok = game.conquer(dst, src, 1);
  return { ok, moved: game.tiles[dst].troops };
};
const normalTempo = tempoTest(false);
const traitorTempo = tempoTest(true);
assert.ok(normalTempo.ok && traitorTempo.ok);
assert.ok(traitorTempo.moved < normalTempo.moved, "Verräter greift 20 % langsamer an");

// --- Kriegsschiffe: Preis, Bewegung, Kampf, Kaperung -------------------------
const naval = new Game(777, 0);
const nPort = coastal(naval);
assert.ok(nPort !== undefined, "Spieler sollte Küste besitzen");
naval.tiles[nPort].building = BUILD.port;
naval.tiles[nPort].level = 1;
naval.tiles[nPort].readyAt = 0;
const water = naval.waterNeighbors(nPort)[0];
naval.gold[1] = 1000000;
naval.build(water, "warship");
assert.equal(naval.warships.length, 1);
assert.equal(naval.gold[1], 750000);
naval.build(water, "warship");
assert.equal(naval.warships.length, 2);
assert.equal(naval.gold[1], 250000); // 250k + 500k
assert.equal(naval.warships[0].hp, 1000);

const w1 = naval.waterNeighbors(water).find((i) => i !== water && naval.waterNeighbors(i).some((j) => j !== water));
if (w1 !== undefined) {
  const w2 = naval.waterNeighbors(w1).find((i) => i !== water);
  const ship = naval.warships[0];
  ship.target = w2;
  ship.tile = water;
  const startD = naval.manhattan(water, w2);
  naval.moveWarships();
  assert.ok(naval.manhattan(ship.tile, w2) < startD, "Kriegsschiff bewegt sich Richtung Ziel");
}

const enemyPort = coastal(naval, 2);
assert.ok(enemyPort !== undefined, "Bot sollte Küste haben");
const enemyWater = naval.waterNeighbors(enemyPort)[0];
const thirdPort = coastal(naval, 3) ?? ownedTiles(naval, 3)[0];
const captor = naval.warships[0];
captor.tile = enemyWater;
naval.ships.push({ owner: 2, from: enemyPort, to: thirdPort, progress: 0, steps: 100 });
const goldBeforeCapture = naval.gold[1];
naval.captureShips();
assert.equal(naval.ships.length, 0, "Handelsschiff wurde gekapert");
assert.ok(naval.gold[1] > goldBeforeCapture);

naval.alliances[2] = naval.tickCount + 3000;
naval.ships.push({ owner: 2, from: enemyPort, to: thirdPort, progress: 0, steps: 100 });
naval.captureShips();
assert.equal(naval.ships.length, 1, "Verbündete werden nicht gekapert");
naval.alliances[2] = 0;

naval.warships.push({ owner: 2, tile: water, target: water, patrol: water, hp: 1000, maxHp: 1000, level: 0, captureProgress: 0, fireAt: 0, retreat: false });
naval.warshipFight();
assert.ok(naval.warships.find((w) => w.owner === 2)?.hp < 1000, "Kriegsschiffe feuern aufeinander");

// --- Raketensilo, Cooldown, Einschlag ----------------------------------------
const nukeGame = new Game(1, 2);
const silo = ownedTiles(nukeGame)[0];
nukeGame.tiles[silo].building = BUILD.silo;
nukeGame.tiles[silo].level = 1;
nukeGame.tiles[silo].readyAt = 0;
nukeGame.tiles[silo].ammo = 1;
nukeGame.gold[1] = 20000000;

const farNeutral = (game, radius = 7) =>
  game.tiles.findIndex(
    (t, i) =>
      t.land &&
      t.owner === 0 &&
      game.tiles.every((o, j) => !o.land || o.owner === 0 || game.manhattan(i, j) > radius)
  );

const target = farNeutral(nukeGame);
assert.ok(target >= 0, "neutrales Ziel weit weg von Bots gefunden");
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1);
assert.equal(nukeGame.tiles[silo].ammo, 0);
assert.equal(nukeGame.tiles[silo].cooldown, nukeGame.tickCount + 90);

nukeGame.tiles[silo].ammo = 1;
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1, "Silo bleibt in Cooldown");
while (nukeGame.nukes.length) nukeGame.tick();
assert.ok(hasLog(nukeGame, "log.impact"));
assert.equal(nukeGame.tiles[target].troops, 0);

const cooldownUntil = nukeGame.tiles[silo].cooldown;
while (nukeGame.tickCount < cooldownUntil) nukeGame.tick();
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1, "Silo ist nach 90 Ticks wieder bereit");

// Fallout bleibt nach dem Einschlag liegen und stoppt Truppenwachstum.
assert.ok(nukeGame.fallout.size > 0, "Einschlag erzeugt Fallout");
const irradiated = [...nukeGame.fallout.keys()].find((i) => nukeGame.tiles[i].land);
assert.ok(irradiated !== undefined);
nukeGame.tiles[irradiated].owner = 1;
nukeGame.tiles[irradiated].troops = 5000;
const troopsBeforeFallout = nukeGame.tiles[irradiated].troops;
nukeGame.tick();
assert.ok(nukeGame.tiles[irradiated].troops < troopsBeforeFallout, "Fallout senkt Truppen statt sie wachsen zu lassen");

// SAM priorisiert Wasserstoffbomben: die Atombombe im selben Tick trifft trotzdem.
const prio = new Game(77, 2);
const prioTarget = ownedTiles(prio, 2)[0];
const prioSam = prio.tiles.findIndex(
  (t, i) => t.land && t.owner === 2 && prio.manhattan(i, prioTarget) <= 8
);
const prioRing = prio.tiles.findIndex((t, i) => t.land && prio.manhattan(i, prioTarget) === 5);
assert.ok(prioSam >= 0 && prioRing >= 0);
prio.tiles[prioSam].building = BUILD.sam;
prio.tiles[prioSam].level = 1;
prio.tiles[prioSam].readyAt = 0;
prio.tiles[prioRing].owner = 2;
prio.tiles[prioRing].troops = 5000;
const prioFrom = ownedTiles(prio)[0];
prio.nukes = ["atom", "hydrogen"].map((kind) => ({
  owner: 1, from: prioFrom, to: prioTarget, kind, progress: 10, steps: 10,
}));
prio.tick();
assert.ok(hasLog(prio, "log.samIntercept"));
assert.equal(prio.nukes.length, 0);
assert.equal(prio.tiles[prioRing].owner, 2, "SAM fängt zuerst die H-Bombe ab, die Atom trifft das Gebiet nicht");

// --- SAM schützt nur eigenes/verbündetes Gebiet ------------------------------
const samGame = new Game(5, 2);
const samTarget = ownedTiles(samGame, 2)[0];
const samSpot = samGame.tiles.findIndex(
  (t, i) => t.land && t.owner === 2 && samGame.manhattan(i, samTarget) <= 8
);
assert.ok(samSpot >= 0);
const samSilo = ownedTiles(samGame)[0];
samGame.tiles[samSilo].building = BUILD.silo;
samGame.tiles[samSilo].level = 1;
samGame.tiles[samSilo].readyAt = 0;
samGame.tiles[samSilo].ammo = 1;
samGame.tiles[samSpot].building = BUILD.sam;
samGame.tiles[samSpot].level = 1;
samGame.tiles[samSpot].readyAt = 0;
samGame.gold[1] = 10000000;
samGame.launchNuke(samTarget, "atom");
while (samGame.nukes.length) samGame.tick();
assert.ok(hasLog(samGame, "log.samIntercept"));

const noDef = new Game(6, 2);
const neutral = farNeutral(noDef);
const noDefSilo = ownedTiles(noDef)[0];
noDef.tiles[noDefSilo].building = BUILD.silo;
noDef.tiles[noDefSilo].level = 1;
noDef.tiles[noDefSilo].readyAt = 0;
noDef.tiles[noDefSilo].ammo = 1;
const neutralDefender = noDef.tiles.findIndex(
  (t, i) => t.land && t.owner === 2 && noDef.manhattan(i, neutral) <= 8
);
if (neutralDefender >= 0) {
  noDef.tiles[neutralDefender].building = BUILD.sam;
  noDef.tiles[neutralDefender].level = 1;
  noDef.tiles[neutralDefender].readyAt = 0;
}
noDef.gold[1] = 10000000;
noDef.launchNuke(neutral, "atom");
while (noDef.nukes.length) noDef.tick();
assert.ok(!hasLog(noDef, "log.samIntercept"), "SAM schützt kein neutrales Gebiet");

// --- Allianz, Verrat, Embargo, Hilfsgüter ------------------------------------
const dip = new Game(11, 2);
const forceYes = (fn) => {
  const original = dip.rand;
  dip.rand = () => 0;
  fn();
  dip.rand = original;
};
forceYes(() => dip.diplomacy("ally", 2));
assert.ok(dip.isAlly(1, 2), "Bündnis angenommen");
assert.ok(dip.allianceRemaining(2) > 2900);

const dipBotTile = ownedTiles(dip, 2)[0];
const dipSource = dip.neighbors(dipBotTile).find((i) => dip.tiles[i].land);
dip.tiles[dipSource].owner = 1;
dip.tiles[dipSource].troops = 30000;
dip.attack(dipBotTile);
assert.equal(dip.tiles[dipBotTile].owner, 2, "Angriff auf Verbündeten blockiert");
assert.ok(hasLog(dip, "log.noAttackAlly"));

dip.gold[1] = 1000000;
const botGold = dip.gold[2];
dip.diplomacy("gold", 2);
assert.equal(dip.gold[1], 950000);
assert.equal(dip.gold[2], botGold + 50000);

const botTroops = dip.troops(2);
const myTroops = dip.troops(1);
dip.diplomacy("troops", 2);
assert.equal(dip.troops(2), botTroops + 5000);
assert.equal(dip.troops(1), myTroops - 5000);

dip.diplomacy("break", 2);
assert.ok(!dip.isAlly(1, 2));
assert.ok(dip.isTraitor(1));
assert.ok(dip.tradeBlocked(1, 2));
assert.equal(dip.betrayals[1], 1);
dip.diplomacy("trade", 2);
assert.ok(!dip.tradeBlocked(1, 2), "Handel manuell wieder erlaubt");

// Embargo blockiert Handelsschiffe, danach laufen sie wieder.
const trade = new Game(12, 2);
const tPort = coastal(trade);
const ePort = coastal(trade, 2);
assert.ok(tPort !== undefined && ePort !== undefined);
trade.tiles[tPort].building = BUILD.port;
trade.tiles[tPort].level = 1;
trade.tiles[tPort].readyAt = 0;
trade.tiles[ePort].building = BUILD.port;
trade.tiles[ePort].level = 1;
trade.tiles[ePort].readyAt = 0;
trade.embargoes[2] = true;
trade.spawnTradeShip(tPort);
assert.equal(trade.ships.length, 0, "Embargo verhindert Handelsschiff");
trade.embargoes[2] = false;
trade.spawnTradeShip(tPort);
assert.equal(trade.ships.length, 1, "Handel läuft nach Aufhebung");

// --- Save/Load ----------------------------------------------------------------
const snapshot = g.serialize();
const restored = new Game(999, 0);
assert.ok(restored.load(snapshot));
assert.deepEqual(restored.serialize(), snapshot);
assert.equal(restored.nations[1].name, g.nations[1].name);
assert.deepEqual(restored.alliances, g.alliances);

console.log("OK", {
  land: before.land,
  spielerFelder: after.c[1],
  gold: Math.floor(g.gold[1]),
  tick: g.tickCount,
  nation: nationGame.nations[1].name,
  kriegsschiffe: naval.warships.length,
  siloCooldown: cooldownUntil,
  verrat: dip.betrayals[1],
  ende: g.over,
});
