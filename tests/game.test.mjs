import assert from "node:assert";
import { ROUND_TICKS, START_PRICE, newRound, settle, grade, rngFromWord } from "../src/logic.mjs";
import { MAGICBLOCK, SESSION_STEPS, simulatedRandomnessWord } from "../src/magicblock.mjs";

const word = new Uint8Array(32).map((_, i) => i * 7 + 3);

// Deterministic round from a fixed VRF-style word
const a = newRound(word), b = newRound(word);
assert.equal(a.path.length, ROUND_TICKS + 1);
assert.equal(a.path[0], START_PRICE);
assert.deepEqual(a.path, b.path, "same seed -> same tape (verifiable fairness)");
assert.ok(a.event && a.event.label.length > 0);
assert.ok(a.path.every(p => p > 0 && Number.isFinite(p)));

// Different seed -> different tape
const c = newRound(new Uint8Array(32).map((_, i) => 255 - i));
assert.notDeepEqual(a.path, c.path);

// RNG bounds + word validation
const r = rngFromWord(word);
for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
assert.throws(() => rngFromWord(new Uint8Array(8)));

// Settlement: long win, short win, loss capped at stake, invalid stake
assert.ok(settle(1000, 100, 110, 1, 100, 1).pnl > 0);
assert.ok(settle(1000, 100, 90, -1, 100, 1).pnl > 0);
assert.equal(settle(1000, 100, 50, 1, 100, 5).pnl, -100);
assert.throws(() => settle(100, 100, 110, 1, 200, 1));

// Grades
assert.equal(grade(30), "Market Wizard");
assert.equal(grade(-50), "Rekt");

// MagicBlock config sanity (official docs values)
assert.equal(MAGICBLOCK.erRpc, "https://devnet.magicblock.app");
assert.equal(MAGICBLOCK.vrfQueueEphemeral, "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
assert.equal(MAGICBLOCK.vrfQueueBase, "Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh");
assert.equal(SESSION_STEPS.length, 5);
const sim = simulatedRandomnessWord();
assert.equal(sim.word.length, 32);
assert.equal(sim.source, "local-simulation", "simulation must stay labelled");

console.log("ALL TESTS PASS");
