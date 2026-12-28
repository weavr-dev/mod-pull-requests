import assert from "node:assert/strict";
import { test } from "node:test";
import { againLine, canDraft, canMerge, canReady, canWait, draftLine, failedRuns, mergeLine, moved, offered, peopleLine, reasons, refusal, updateLine } from "../change.js";
import { readOften, readOne } from "../github.js";
import { job, often, oid, one, pull, review } from "./shop.mjs";

const read = (more) => readOne(one(12, more), "deniz/shop").one;

test("it can be merged when GitHub says so, also when a check that is not needed fails", () => {
  for (const mergeStateStatus of ["CLEAN", "HAS_HOOKS", "UNSTABLE"]) assert.deepEqual([reasons(read({ mergeStateStatus })), canMerge(read({ mergeStateStatus }))], [[], true], mergeStateStatus);
});

test("why it cannot be merged, each in a word of its own", () => {
  const why = (more) => { const got = read(more); assert.equal(canMerge(got), false); return reasons(got); };
  assert.deepEqual(why({ state: "MERGED" }), ["merged"]);
  assert.deepEqual(why({ state: "CLOSED" }), ["closed"]);
  assert.deepEqual(why({ repo: { viewerPermission: "TRIAGE" } }), ["noRight"]);
  assert.deepEqual(why({ isMergeQueueEnabled: true }), ["queue"]);
  assert.deepEqual(why({ repo: { squashMergeAllowed: false, mergeCommitAllowed: false } }), ["noWay"]);
  assert.deepEqual(why({ mergeable: "UNKNOWN", mergeStateStatus: "UNKNOWN" }), ["unknown"]);
  assert.deepEqual(why({ mergeable: "CONFLICTING", mergeStateStatus: "DIRTY" }), ["conflicts"]);
  assert.deepEqual(why({ mergeStateStatus: "BEHIND" }), ["behind"]);
  assert.deepEqual(why({ isDraft: true, mergeStateStatus: "BLOCKED" }), ["draft"]);
  assert.deepEqual(why({ mergeStateStatus: "BLOCKED" }), ["blocked"]);
  const needed = { isRequired: true };
  assert.deepEqual(why({ mergeStateStatus: "BLOCKED", reviewDecision: "REVIEW_REQUIRED", jobs: [job("test", "FAILURE", needed), job("docs", null, needed), job("lint", "FAILURE")] }), ["review", "failed", "running"]);
  assert.deepEqual(why({ mergeStateStatus: "BLOCKED", reviewDecision: "CHANGES_REQUESTED" }), ["changes"]);
  // A state of tomorrow is no yes.
  assert.deepEqual(why({ mergeStateStatus: "SOMETHING_NEW" }), ["blocked"]);
});

test("waiting for the checks is only offered where gh would not merge at once", () => {
  const can = (more) => canWait(read({ viewerCanEnableAutoMerge: true, ...more }));
  assert.equal(can({ mergeStateStatus: "BLOCKED" }), true);
  assert.equal(can({ mergeStateStatus: "UNSTABLE" }), false);
  assert.equal(can({ mergeStateStatus: "CLEAN" }), false);
  assert.equal(can({ mergeStateStatus: "UNKNOWN", mergeable: "UNKNOWN" }), false);
  assert.equal(can({ mergeStateStatus: "BLOCKED", viewerCanEnableAutoMerge: false }), false);
  assert.equal(can({ mergeStateStatus: "BLOCKED", autoMergeRequest: { mergeMethod: "SQUASH" } }), false);
  assert.equal(can({ mergeStateStatus: "BLOCKED", isMergeQueueEnabled: true }), false);
  assert.equal(can({ mergeStateStatus: "BLOCKED", isDraft: true }), false);
});

test("the line for gh names the repository, the number, the way and the commit that was shown", () => {
  const shown = read({});
  assert.deepEqual(mergeLine(shown, "squash", {}), ["pr", "merge", "12", "-R", "deniz/shop", "--squash", "--match-head-commit", oid(1)]);
  assert.deepEqual(mergeLine(shown, "merge", { remove: true }).slice(-1), ["--delete-branch"]);
  assert.deepEqual(mergeLine(shown, "rebase", { later: true, remove: true }).slice(-2), [oid(1), "--auto"]);
  for (const line of [mergeLine(shown, "squash", {}), mergeLine(shown, "merge", { remove: true }), mergeLine(shown, "rebase", { later: true })]) assert.ok(!line.includes("--admin"));
  assert.deepEqual(updateLine(shown), ["api", "--method", "PUT", "repos/deniz/shop/pulls/12/update-branch", "-f", `expected_head_sha=${oid(1)}`]);
  assert.deepEqual(againLine(shown, "501"), ["run", "rerun", "501", "-R", "deniz/shop", "--failed"]);
});

test("what is not plain never reaches gh", () => {
  const shown = read({});
  assert.throws(() => mergeLine(shown, "admin", {}), /plain/);
  assert.throws(() => mergeLine({ ...shown, oid: "--admin" }, "squash", {}), /plain/);
  assert.throws(() => mergeLine({ ...shown, repository: "--admin" }, "squash", {}), /plain/);
  assert.throws(() => mergeLine({ ...shown, number: "--admin" }, "squash", {}), /plain/);
  assert.throws(() => againLine(shown, "--job"), /plain/);
  assert.throws(() => updateLine({ ...shown, oid: "" }), /plain/);
});

test("what moved since it was shown: the login, the commit, the target, or it is closed", () => {
  const shown = read({});
  const now = (more, me = "deniz") => moved(shown, "deniz", { me, one: read(more) });
  assert.equal(now({}), null);
  assert.equal(now({}, "elif"), "login");
  assert.equal(now({ headRefOid: oid(2) }), "commit");
  assert.equal(now({ baseRefName: "release" }), "target");
  assert.equal(now({ state: "MERGED" }), "ended");
  assert.equal(moved(shown, "deniz", { me: "deniz", one: null }), "ended");
  assert.equal(moved(shown, null, { me: null, one: read({}) }), "login");
});

test("right before a change everything is looked at once more", () => {
  const shown = read({ viewerCanEnableAutoMerge: true, mergeStateStatus: "BLOCKED" });
  const ask = (what, more, was = shown) => refusal(what, was, "deniz", { me: "deniz", one: read({ viewerCanEnableAutoMerge: true, ...more }) });
  assert.equal(ask({ kind: "merge" }, {}), null);
  assert.deepEqual(ask({ kind: "merge" }, { headRefOid: oid(3) }), ["commit"]);
  assert.deepEqual(ask({ kind: "merge" }, { mergeStateStatus: "BLOCKED" }), ["cannot", "blocked"]);
  // They said yes while every check had passed, or knew that one had not.
  const fails = { mergeStateStatus: "UNSTABLE", jobs: [job("docs", "FAILURE")] };
  assert.deepEqual(ask({ kind: "merge" }, fails), ["early"]);
  assert.equal(ask({ kind: "merge" }, fails, read(fails)), null);
  // gh would merge at once here, although a check still runs.
  assert.deepEqual(ask({ kind: "later" }, { mergeStateStatus: "UNSTABLE" }), ["early"]);
  assert.equal(ask({ kind: "later" }, { mergeStateStatus: "BLOCKED" }), null);
  assert.equal(ask({ kind: "later" }, { mergeStateStatus: "CLEAN" }), null);
  assert.deepEqual(ask({ kind: "later" }, { mergeStateStatus: "DIRTY", mergeable: "CONFLICTING", viewerCanEnableAutoMerge: false }), ["cannot", "conflicts"]);
  assert.deepEqual([ask({ kind: "update" }, {}), ask({ kind: "update" }, { viewerCanUpdateBranch: true })], [["noUpdate"], null]);
  const failed = { jobs: [job("test", "FAILURE", { run: 8 })] };
  assert.deepEqual([ask({ kind: "again", runs: ["8"] }, failed), ask({ kind: "again", runs: ["8", "9"] }, failed)], [null, ["noAgain"]]);
  assert.deepEqual(refusal({ kind: "merge" }, shown, "deniz", { me: "elif", one: read({}) }), ["login"]);
});

test("people are asked, and it goes out of draft and back, with plain names only", () => {
  const shown = read({ people: ["elif", "can"] });
  assert.deepEqual(peopleLine(shown, ["elif", "can"]), ["api", "--method", "POST", "repos/deniz/shop/pulls/12/requested_reviewers", "-f", "reviewers[]=elif", "-f", "reviewers[]=can"]);
  assert.throws(() => peopleLine(shown, ["elif --admin"]), /plain/);
  assert.throws(() => peopleLine(shown, []));
  assert.deepEqual([draftLine(shown, false), draftLine(shown, true)], [["pr", "ready", "12", "-R", "deniz/shop"], ["pr", "ready", "12", "-R", "deniz/shop", "--undo"]]);
});

test("a request for a review and a draft stand when there are new commits, but not when somebody approved meanwhile", () => {
  const shown = read({ people: ["elif", "can"], isDraft: true });
  const ask = (what, more, me = "deniz") => refusal(what, shown, "deniz", { me, one: read({ people: ["elif", "can"], headRefOid: oid(2), ...more }) });
  const people = { kind: "people", people: ["elif"] };
  assert.equal(ask(people, {}), null);
  assert.deepEqual(ask(people, { reviews: [review("elif")] }), ["noPeople"]);
  assert.deepEqual(ask(people, { requests: ["elif"] }), ["noPeople"]);
  assert.deepEqual(ask(people, { repo: { viewerPermission: "READ" } }), ["noPeople"]);
  assert.deepEqual(ask(people, {}, "elif"), ["login"]);
  assert.deepEqual(ask(people, { state: "CLOSED" }), ["ended"]);
  assert.deepEqual([ask({ kind: "ready" }, { isDraft: true }), ask({ kind: "ready" }, {}), ask({ kind: "draft" }, {}), ask({ kind: "draft" }, { isDraft: true })], [null, ["noReady"], null, ["noDraft"]]);
  assert.deepEqual(ask({ kind: "again", runs: [] }, {}), ["commit"]);
});

test("out of draft or back only who may edit it, and only while it is open", () => {
  const can = (more) => [canReady(read(more)), canDraft(read(more))];
  assert.deepEqual([can({}), can({ isDraft: true }), can({ isDraft: true, viewerCanUpdate: false }), can({ state: "MERGED" })], [[false, true], [true, false], [false, false], [false, false]]);
});

test("the runs that can start again are those that failed and have ended", () => {
  const jobs = [job("a", "FAILURE", { run: 8 }), job("b", "SUCCESS", { run: 9 }), job("c", "FAILURE", { run: 10 }), job("d", null, { run: 10 }), job("e", "FAILURE", { run: 11 })];
  assert.deepEqual(failedRuns(read({ jobs })), ["8", "11"]);
  assert.deepEqual(failedRuns(read({ jobs, repo: { viewerPermission: "READ" } })), []);
});

test("a card offers what can be done with it now", () => {
  const card = (more) => offered(readOften(often({ mine: [pull(1, more)] })).mine.list[0]);
  assert.deepEqual(card({}), ["people", "agent", "merge"]);
  assert.deepEqual(card({ isDraft: true, checks: { FAILURE: 1 } }), ["people", "agent", "ready", "again"]);
  assert.deepEqual(card({ may: "READ", by: "elif", isDraft: true, checks: { FAILURE: 1 } }), ["agent"]);
  assert.deepEqual(card({ may: "READ", isDraft: true }), ["agent", "ready"], "one of mine");
  for (const more of [{ mergeable: "CONFLICTING" }, { reviewDecision: "REVIEW_REQUIRED" }, { reviewDecision: "CHANGES_REQUESTED" }, { autoMergeRequest: { mergeMethod: "SQUASH" } }]) assert.ok(!card(more).includes("merge"), JSON.stringify(more));
});
