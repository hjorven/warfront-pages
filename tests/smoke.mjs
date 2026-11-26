import assert from "node:assert/strict";
import { Game } from "../src/game.js";
import { MAP_W, MAP_H } from "../src/map.js";

const g = new Game(12345);
assert.equal(g.tiles.length, MAP_W * MAP_H);

const before = g.counts();
assert.ok(before.land > 200, "Karte sollte nennenswert Land enthalten");
assert.equal(Object.values(before.c).reduce((a, b) => a + b, 0), before.land);

for (let i = 0; i < 150; i++) g.tick();

const after = g.counts();
assert.equal(Object.values(after.c).reduce((a, b) => a + b, 0), after.land);
assert.ok(g.score(1) >= 0);

const snapshot = g.serialize();
const restored = new Game(999);
assert.ok(restored.load(snapshot));
assert.deepEqual(restored.serialize(), snapshot);

console.log("OK", {
  land: before.land,
  spielerFelder: after.c[1],
  runde: g.tickCount,
  ende: g.over,
});
