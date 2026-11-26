import assert from "node:assert/strict";
import { Game, BUILD } from "../src/game.js";
import { MAP_W, MAP_H } from "../src/map.js";

const g = new Game(12345);
assert.equal(g.tiles.length, MAP_W * MAP_H);

const before = g.counts();
assert.ok(before.land > 1000, "Weltkarte sollte nennenswert Land enthalten");
assert.equal(Object.values(before.c).reduce((a, b) => a + b, 0), before.land);
assert.equal(g.priceFor(1, BUILD.city), 125000);
assert.equal(g.priceFor(1, BUILD.port), 125000);

const spot = g.tiles.findIndex((t) => t.land && t.owner === 1 && t.building === BUILD.none);
if (spot >= 0) {
  g.gold[1] = 1000000;
  g.build(spot, "city");
  assert.equal(g.tiles[spot].building, BUILD.city);
  assert.equal(g.tiles[spot].level, 1);
}

for (let i = 0; i < 300; i++) g.tick();

const after = g.counts();
assert.equal(Object.values(after.c).reduce((a, b) => a + b, 0), after.land);
assert.ok(g.gold[1] > 50000, "Gold sollte über die Zeit wachsen");
assert.ok(g.score(1) >= 0);

const snapshot = g.serialize();
const restored = new Game(999);
assert.ok(restored.load(snapshot));
assert.deepEqual(restored.serialize(), snapshot);

console.log("OK", {
  land: before.land,
  spielerFelder: after.c[1],
  gold: Math.floor(g.gold[1]),
  tick: g.tickCount,
  ende: g.over,
});
