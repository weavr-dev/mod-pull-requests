import assert from "node:assert/strict";
import { test } from "node:test";
import { KEYS, LONGEST_TEXT, fill, original, problem, usable } from "../texts.js";
import { WORDS } from "../words.js";

const about = { repository: "deniz/shop", number: 7, who: "elif" };

test("every text has an original in both languages, in which every word is known", () => {
  for (const language of ["en", "tr"]) for (const key of KEYS) {
    assert.equal(problem(key, original(key, WORDS[language])), null, `${language} ${key}`);
    const text = fill(original(key, WORDS[language]), about, "somebody");
    assert.ok(text.includes("deniz/shop") && text.includes("7") && !/[{}]/.test(text), text);
  }
});

test("without a name the brackets around it go, and elsewhere somebody stands there", () => {
  assert.equal(fill("{repository} #{number} was approved ({who}).", { ...about, who: null }, "somebody"), "deniz/shop #7 was approved.");
  assert.equal(fill("{who} approved #{number}.", { ...about, who: null }, "somebody"), "somebody approved #7.");
  // What is filled in is not looked at again.
  assert.equal(fill("{who} #{number}", { ...about, who: "{number}" }, "somebody"), "{number} #7");
});

test("what cannot be used is named", () => {
  assert.deepEqual([problem("merged", "Done: {repository}"), problem("merged", "{title}"), problem("task", "Ask {who}"), problem("task", "x".repeat(LONGEST_TEXT + 1)), problem("merged", "two\nlines"), problem("merged", "")], [null, "word", "word", "long", "line", null]);
});

test("of what was kept only what can be used counts", () => {
  assert.deepEqual(usable({ merged: "Hooray", closed: "{title}", opened: 5, failed: "  ", other: "x" }), { merged: "Hooray" });
  for (const wrong of [null, "text", []]) assert.deepEqual(usable(wrong), {});
});
