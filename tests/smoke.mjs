import assert from "node:assert/strict";
import { Game, BUILD } from "../src/game.js";
import { MAP_W, MAP_H, NATIONS } from "../src/map.js";

const ownedTiles = (g) =>
  g.tiles.map((t, i) => (t.land && t.owner === 1 ? i : -1)).filter((i) => i >= 0);

// --- Karte, Preise, Wirtschaft ------------------------------------------------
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
assert.equal(g.tiles[spot].level, 1);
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
assert.ok(nationGame.nationLabel(1).includes(NATIONS[4].name));

// --- Verteidigungsposten ------------------------------------------------------
const defenseGame = new Game(42, 2);
const dSpot = ownedTiles(defenseGame)[0];
defenseGame.tiles[dSpot].building = BUILD.defense;
defenseGame.tiles[dSpot].level = 1;
defenseGame.tiles[dSpot].readyAt = 0;
const near = ownedTiles(defenseGame).find(
  (i) => i !== dSpot && defenseGame.manhattan(i, dSpot) <= 8
);
if (near !== undefined) assert.equal(defenseGame.defenseMultiplier(near), 5);
const far = ownedTiles(defenseGame).find(
  (i) => defenseGame.manhattan(i, dSpot) > 8
);
if (far !== undefined) assert.equal(defenseGame.defenseMultiplier(far), 1);

// --- Kriegsschiff -------------------------------------------------------------
const naval = new Game(777, 0);
const coast = ownedTiles(naval).find((i) =>
  naval.neighbors(i).some((n) => !naval.tiles[n].land)
);
assert.ok(coast !== undefined, "Spieler sollte Küste besitzen");
naval.tiles[coast].building = BUILD.port;
naval.tiles[coast].level = 1;
naval.tiles[coast].readyAt = 0;
const water = naval.neighbors(coast).find((n) => !naval.tiles[n].land);
naval.gold[1] = 1000000;
naval.build(water, "warship");
assert.equal(naval.warships.length, 1);
assert.equal(naval.gold[1], 750000);
naval.build(water, "warship");
assert.equal(naval.warships.length, 2);
assert.equal(naval.gold[1], 250000); // 250k + 500k

// --- Raketensilo, Cooldown, SAM ----------------------------------------------
const nukeGame = new Game(1, 2);
const nOwn = ownedTiles(nukeGame);
const silo = nOwn[0];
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
      game.tiles.every(
        (o, j) => !o.land || o.owner === 0 || game.manhattan(i, j) > radius
      )
  );

const target = farNeutral(nukeGame);
assert.ok(target >= 0, "neutrales Ziel weit weg von Bots gefunden");
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1);
assert.equal(nukeGame.tiles[silo].ammo, 0);
assert.equal(nukeGame.tiles[silo].cooldown, nukeGame.tickCount + 90);

// Munition nachladen darf den Cooldown nicht umgehen.
nukeGame.tiles[silo].ammo = 1;
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1, "Silo bleibt in Cooldown");

while (nukeGame.nukes.length) nukeGame.tick();
assert.ok(nukeGame.logs.includes("Einschlag bestätigt."));
assert.equal(nukeGame.tiles[target].troops, 0);

const cooldownUntil = nukeGame.tiles[silo].cooldown;
while (nukeGame.tickCount < cooldownUntil) nukeGame.tick();
nukeGame.launchNuke(target, "atom");
assert.equal(nukeGame.nukes.length, 1, "Silo ist nach 90 Ticks wieder bereit");

// SAM eines Gegners fängt die Rakete ab.
const samGame = new Game(5, 2);
const samTarget = farNeutral(samGame);
assert.ok(samTarget >= 0);
const samSpot = samGame.tiles.findIndex(
  (t, i) =>
    t.land && t.owner !== 1 && samGame.manhattan(i, samTarget) <= 8
);
assert.ok(samSpot >= 0);
const samSilo = ownedTiles(samGame)[0];
samGame.tiles[samSilo].building = BUILD.silo;
samGame.tiles[samSilo].level = 1;
samGame.tiles[samSilo].readyAt = 0;
samGame.tiles[samSilo].ammo = 1;
samGame.tiles[samSpot].building = BUILD.sam;
samGame.tiles[samSpot].owner = 2;
samGame.tiles[samSpot].level = 1;
samGame.tiles[samSpot].readyAt = 0;
samGame.tiles[samSpot].cooldown = 0;
samGame.gold[1] = 10000000;
samGame.launchNuke(samTarget, "atom");
while (samGame.nukes.length) samGame.tick();
assert.ok(samGame.logs.includes("SAM hat eine Rakete abgeschossen."));

// --- Save/Load ----------------------------------------------------------------
const snapshot = g.serialize();
const restored = new Game(999, 0);
assert.ok(restored.load(snapshot));
assert.deepEqual(restored.serialize(), snapshot);
assert.equal(restored.nations[1].name, g.nations[1].name);

console.log("OK", {
  land: before.land,
  spielerFelder: after.c[1],
  gold: Math.floor(g.gold[1]),
  tick: g.tickCount,
  nation: nationGame.nations[1].name,
  kriegsschiffe: naval.warships.length,
  siloCooldown: cooldownUntil,
  ende: g.over,
});
