import assert from "node:assert/strict";
import { test } from "node:test";
import { readOne } from "../github.js";
import { happened, sentences } from "../story.js";
import { WORDS } from "../words.js";
import { NOW, ago, job, one, review } from "./shop.mjs";

const read = (more) => readOne(one(12, more), "deniz/shop").one;
const says = (more, language = "en") => sentences(read({ createdAt: ago(180), ...more }), WORDS[language], NOW);
const jobs = (...states) => states.flatMap(([state, n]) => Array.from({ length: n }, (_, i) => job(`${state} ${i}`, state === "RUNS" ? null : state)));

test("what it is and what it waits for, in a few sentences", () => {
  const asked = { reviewDecision: "REVIEW_REQUIRED", requests: ["elif"], jobs: jobs(["FAILURE", 2], ["SUCCESS", 12], ["SKIPPED", 3]) };
  assert.deepEqual(says(asked), ["You opened it 3 h ago, to go into main. 3 commits, 4 files, +120 −8.", "Waits for a review by elif. 2 of 14 checks failed."]);
  assert.deepEqual(says(asked, "tr"), ["3 sa önce sen açtın; hedefi main. 3 commit, 4 dosya, +120 −8.", "İncelemesi beklenen: elif. 14 kontrolden 2 tanesi kaldı."]);
  assert.match(says({ by: "elif" })[0], /^@elif opened it 3 h ago, to go into main\./);
  assert.match(says({ by: null })[0], /^somebody opened it/);
});

test("each thing it can wait for", () => {
  const second = (more) => says(more)[1];
  assert.equal(second({}), "All 2 checks passed.");
  assert.equal(second({ jobs: [] }), "It has no checks.");
  assert.equal(second({ jobs: jobs(["SUCCESS", 1]) }), "Its check passed.");
  assert.equal(second({ jobs: jobs(["RUNS", 1], ["FAILURE", 1], ["SUCCESS", 1]) }), "1 of 3 checks failed. 1 of 3 checks still runs.");
  assert.equal(second({ jobs: [], isDraft: true, mergeable: "CONFLICTING" }), "It is a draft. It has conflicts with main. It has no checks.");
  assert.equal(second({ jobs: [], reviewDecision: "REVIEW_REQUIRED" }), "It needs a review, and nobody is asked for one. It has no checks.");
  assert.equal(second({ jobs: [], reviews: [review("ada", "CHANGES_REQUESTED"), review("elif")] }), "ada wants changes. Approved by elif. It has no checks.");
  // Who is asked again is waited for.
  assert.equal(second({ jobs: [], reviews: [review("ada", "CHANGES_REQUESTED")], requests: ["ada"] }), "Waits for a review by ada. It has no checks.");
  assert.equal(second({ jobs: [], requests: ["elif", "can", "ada", "mira", "ece"] }), "Waits for a review by elif, can, ada and +2. It has no checks.");
});

test("one that is over waits for nothing", () => assert.equal(says({ state: "MERGED", requests: ["elif"] }).length, 1));

test("each thing that can happen has a sign and words in both languages", () => {
  for (const language of ["en", "tr"]) {
    for (const what of Object.keys(WORDS.en.happened)) {
      const line = happened({ at: NOW - 60000, what, by: "elif", about: what === "commits" ? 2 : ["asked"].includes(what) ? ["can", "ada"] : "x" }, WORDS[language], NOW);
      assert.ok(line.icon && line.text && !/undefined|function|=>/.test(line.text), `${language} ${what}: ${line.text}`);
    }
  }
  const asked = happened({ at: NOW - 60000, what: "asked", by: null, about: [] }, WORDS.en, NOW);
  assert.deepEqual([asked.by, asked.text, asked.ago], ["somebody", "asked somebody for a review", "1 min"]);
});
