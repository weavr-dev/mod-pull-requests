import assert from "node:assert/strict";
import { test } from "node:test";
import { MOST, byDay, clock, remember } from "../told.js";

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(26, 12);
const event = (number, when, more = {}) => ({ repository: "deniz/shop", number, address: `https://github.com/deniz/shop/pull/${number}`, title: `Change ${number}`, write: true, what: "merged", by: null, at: when && new Date(when).toISOString(), ...more });
const numbers = (list) => list.map((one) => one.number);

test("the newest stands first, whenever it was told", () => {
  const first = remember([], [event(1, at(26, 9)), event(2, at(26, 11))], NOW);
  assert.deepEqual(numbers(first), [2, 1]);
  // Told later, but it happened between them.
  assert.deepEqual(numbers(remember(first, [event(3, at(26, 10))], NOW)), [2, 3, 1]);
});

test("without a time, or with one that is still to come, it happened now", () => {
  assert.deepEqual(remember([], [event(1, null), event(2, NOW + 60000)], NOW).map((one) => one.at), [NOW, NOW]);
});

test("it keeps what a line needs and no more, and has an end", () => {
  const [one] = remember([], [event(1, at(26, 9), { title: "x".repeat(900), by: "elif" })], NOW);
  assert.deepEqual(Object.keys(one).sort(), ["address", "at", "by", "isNew", "number", "repository", "title", "what"]);
  assert.deepEqual([one.title.length, one.by, one.isNew], [200, "elif", true]);
  const many = remember([event(0, at(1, 1))].map((old) => ({ ...old, at: at(1, 1) })), Array.from({ length: MOST }, (_, i) => event(i + 1, at(26, 9))), NOW);
  assert.deepEqual([many.length, numbers(many).includes(0)], [MOST, false], "the oldest goes");
});

test("a day begins at midnight where one is", () => {
  const list = [at(26, 0), at(25, 23, 59), at(25, 0), at(24, 23, 59)].map((when, number) => ({ number, at: when }));
  const days = byDay(list, NOW);
  assert.deepEqual(days.map((day) => [day.ago, day.day, day.month, day.year, numbers(day.list)]), [[0, 26, 11, null, [0]], [1, 25, 11, null, [1, 2]], [2, 24, 11, null, [3]]]);
  const [last] = byDay([{ number: 1, at: new Date(2025, 11, 31, 8).getTime() }], NOW);
  assert.equal(last.year, 2025, "another year is said");
});

test("the time has two numbers each", () => assert.deepEqual([clock(at(26, 9, 5)), clock(at(26, 0))], ["09:05", "00:00"]));
