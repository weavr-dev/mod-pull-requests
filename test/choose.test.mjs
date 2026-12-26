import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL_NEW, bars, groups, isTicked, need, ring, scope, setFresh, tick, tickAll } from "../choose.js";
import { days, readOften } from "../github.js";
import { NOW, ago, often, pull } from "./shop.mjs";

const read = (...nodes) => readOften(often({ mine: nodes })).mine.list;
const lead = (more) => need(read(pull(1, more))[0]);

test("every repository counts until somebody takes its tick away", () => {
  const ticks = tick(ALL_NEW, "deniz/shop", false);
  assert.deepEqual(["deniz/shop", "elif/till", "deniz/new"].map((name) => isTicked(ticks, name)), [false, true, true]);
  assert.equal(isTicked(tick(ticks, "deniz/shop", true), "deniz/shop"), true);
  assert.deepEqual(ALL_NEW, { fresh: true, on: [], off: [] });
});

test("without new ones only what was there stays, and what comes later does not", () => {
  const known = ["deniz/shop", "elif/till"];
  const ticks = setFresh(tick(ALL_NEW, "deniz/shop", false), false, known);
  assert.deepEqual([...known, "deniz/new"].map((name) => isTicked(ticks, name)), [false, true, false]);
  // Turned on again it takes in what is new from now on, not what was left out until now.
  const again = setFresh(ticks, true, [...known, "deniz/new"]);
  assert.deepEqual([...known, "deniz/new", "deniz/newer"].map((name) => isTicked(again, name)), [false, true, false, true]);
});

test("all and none at once keep what is decided about new ones", () => {
  const known = ["deniz/shop", "elif/till"];
  const none = tickAll(ALL_NEW, false, known);
  assert.deepEqual([...known, "deniz/new"].map((name) => isTicked(none, name)), [false, false, true]);
  assert.ok(known.every((name) => isTicked(tickAll(none, true, known), name)));
});

test("the search is told what was chosen, or the one repository", () => {
  const known = ["deniz/shop", "elif/till"];
  assert.equal(scope({ ticks: ALL_NEW, known, place: null, also: "" }), "repo:deniz/shop repo:elif/till");
  assert.equal(scope({ ticks: tick(ALL_NEW, "elif/till", false), known, place: null, also: "can/books ada" }), "repo:deniz/shop repo:can/books user:ada");
  assert.equal(scope({ ticks: tick(ALL_NEW, "ada/x", false), known: [...known, "ada/x"], place: null, also: "ada" }), "repo:deniz/shop repo:elif/till user:ada -repo:ada/x");
  assert.equal(scope({ ticks: ALL_NEW, known, place: "elif/till", also: "ada" }), "repo:elif/till");
  assert.equal(scope({ ticks: tickAll(ALL_NEW, false, known), known, place: null, also: "" }), "");
  const many = Array.from({ length: 130 }, (_, i) => `deniz/r${i}`);
  assert.equal(scope({ ticks: ALL_NEW, known: many, place: null, also: "" }).split(" ").length, 100);
});

test("what is said first about one of mine is what I have to do", () => {
  assert.deepEqual(lead({ mergeable: "CONFLICTING", checks: { FAILURE: 1 } }), ["conflicts", 0]);
  assert.deepEqual(lead({ checks: { FAILURE: 1 }, reviewDecision: "CHANGES_REQUESTED" }), ["failed", 0]);
  assert.deepEqual(lead({ reviewDecision: "CHANGES_REQUESTED" }), ["changes", 0]);
  assert.deepEqual(lead({ checks: { IN_PROGRESS: 1 } }), ["running", 2]);
  assert.deepEqual(lead({ reviewDecision: "REVIEW_REQUIRED" }), ["waits", 3]);
  assert.deepEqual(lead({ reviewDecision: "APPROVED" }), ["ready", 1]);
  assert.deepEqual(lead({ checks: null }), ["ready", 1]);
  assert.deepEqual(lead({ isDraft: true, checks: { FAILURE: 1 } }), ["draft", 4]);
  // Of somebody else's I have to look at it, and what fails there is theirs.
  assert.deepEqual(lead({ by: "elif" }), ["ready", 1]);
  assert.deepEqual(lead({ by: "elif", checks: { FAILURE: 1 } }), ["failed", 3]);
});

test("groups: first where somebody is needed, in each the most pressing one first", () => {
  const list = read(pull(1), pull(2, { repository: "elif/till", updatedAt: ago(1) }), pull(3, { checks: { FAILURE: 1 } }), pull(4, { updatedAt: ago(2) }));
  assert.deepEqual(groups(list).map((group) => [group.name, group.needs, group.list.map((pr) => pr.number)]), [["deniz/shop", 1, [3, 4, 1]], ["elif/till", 0, [2]]]);
});

test("the ring counts each once, by its checks", () => {
  const list = read(pull(1), pull(2, { checks: { FAILURE: 1 } }), pull(3, { checks: { QUEUED: 1 } }), pull(4, { checks: null }), pull(5));
  assert.deepEqual(ring(list), { failed: 1, running: 1, passed: 2, none: 1 });
});

test("a bar for each day, only of what was chosen", () => {
  const merged = Array.from({ length: 14 }, (_, i) => (i === 13 ? ["deniz/shop", "elif/till"] : i === 12 ? ["elif/till"] : []));
  const all = bars(merged, days(NOW), (name) => name === "deniz/shop");
  assert.deepEqual([all.length, all[12].count, all[13].count, all[13].day], [14, 0, 1, new Date(NOW).getDate()]);
});
