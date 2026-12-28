import assert from "node:assert/strict";
import { test } from "node:test";
import { questionOften, questionOne, questionRare, days, readOften, readOne, readRare, isPlace, stages, lasted } from "../github.js";
import { NOW, ago, changed, commit, event, job, oid, often, one, pull, rare, review, whole } from "./shop.mjs";

const count = (text, what) => text.split(what).length - 1;

test("one question asks for mine, for what waits for me and for the news", () => {
  const text = questionOften({ since: ago(60), also: "", scope: "", wantsAll: false });
  for (const words of ["author:@me", "review-requested:@me", "involves:@me", `updated:>${ago(60)}`]) assert.ok(text.includes(words), words);
  const both = questionOften({ since: ago(60), also: "elif", scope: "" });
  for (const list of ["mine", "news", "others"]) assert.match(both.match(new RegExp(`${list}: .*`))[0], /repository \{ nameWithOwner viewerPermission \}/, list);
  assert.ok(!text.includes("everything:") && !text.includes("others:") && !text.includes("one:"));
});

test("whether each could be merged takes GitHub long, so only the open one is asked for it", () => {
  const text = questionOften({ since: ago(60), scope: "repo:deniz/shop", wantsAll: true });
  assert.ok(!text.includes("mergeStateStatus") && text.includes("mergeable"));
  const open = questionOften({ since: ago(60), scope: "", open: { repository: "deniz/shop", number: 12 } });
  assert.equal(count(open, "mergeStateStatus"), 1);
  assert.ok(open.includes('one: repository(owner: "deniz", name: "shop")') && open.includes("pullRequest(number: 12)"));
});

test("everything in the chosen repositories is only counted while nobody looks at it", () => {
  const ask = (wantsAll) => questionOften({ since: ago(60), scope: "repo:deniz/shop repo:elif/till", wantsAll }).match(/everything:.*/)[0];
  assert.match(ask(false), /first: 1, .*repo:deniz\/shop repo:elif\/till.* \{ issueCount \}$/);
  assert.match(ask(true), /first: 60, .*nodes/);
});

test("nothing that somebody typed or a stranger chose changes a question", () => {
  const text = questionOften({ since: ago(60), also: 'elif, "}{ deniz/shop) -R/x', scope: "repo:elif/till" });
  assert.ok(text.includes('query: "is:pr user:elif updated:>') && !text.includes("}{") && !text.includes("-R"), text);
  for (const [repository, number] of [['deniz/shop") { x }', 1], ["deniz/shop", "1) { x }"], ["-R/x", 1], ["deniz", 1]]) assert.throws(() => questionOne(repository, number), /plain/);
  for (const name of ["deniz/shop", "Deniz-1/shop.rs_2"]) assert.ok(isPlace(name), name);
  for (const name of ["deniz", "-x/shop", "deniz/shop/x", "deniz/shop x", "deniz/..", "deniz/.", "", null, undefined]) assert.ok(!isPlace(name), String(name));
});

test("a pull request is read with its checks, its approvals and its conflicts", () => {
  const node = pull(12, { isDraft: true, mergeable: "CONFLICTING", reviewDecision: "CHANGES_REQUESTED", reviews: [review("elif"), review("can"), review("ada", "CHANGES_REQUESTED")], autoMergeRequest: { mergeMethod: "SQUASH" }, checks: { SUCCESS: 4, NEUTRAL: 1, SKIPPED: 2, FAILURE: 1, TIMED_OUT: 1, IN_PROGRESS: 1, QUEUED: 2 } });
  const { me, mine } = readOften(often({ mine: [node] }));
  assert.equal(me, "deniz");
  assert.equal(mine.all, 1);
  assert.deepEqual(mine.list[0], {
    repository: "deniz/shop", number: 12, title: "Change 12", address: "https://github.com/deniz/shop/pull/12", by: "deniz", own: true, write: true, draft: true,
    created: Date.parse(ago(3000)), updated: Date.parse(ago(72)), oid: oid(1), base: "main", conflicts: true, review: "CHANGES_REQUESTED", approvals: 2, later: true,
    checks: "FAILURE", marks: { failed: 2, running: 3, passed: 4, skipped: 3 },
  });
});

test("the older kind of checks counts as well, and none at all is not a failure", () => {
  const node = pull(1, { statusCheckRollup: { state: "FAILURE", contexts: { checkRunCountsByState: [{ state: "SUCCESS", count: 1 }], statusContextCountsByState: [{ state: "ERROR", count: 1 }, { state: "PENDING", count: 1 }] } } });
  assert.deepEqual(readOften(often({ mine: [node] })).mine.list[0].marks, { failed: 1, running: 1, passed: 1, skipped: 0 });
  assert.deepEqual([null, undefined].map((statusCheckRollup) => readOften(often({ mine: [pull(1, { statusCheckRollup })] })).mine.list[0].checks), [null, null]);
});

test("what GitHub's search still calls open but was merged is left out, and what is not plain too", () => {
  const { mine, everything } = readOften(often({ mine: [pull(1, { state: "MERGED" }), pull(2), {}, null, pull(3, { repository: "deniz/shop x" })], everything: 7 }));
  assert.deepEqual(mine.list.map((pr) => pr.number), [2]);
  assert.deepEqual(everything, { all: 7, list: null });
  assert.equal(readOften(often({})).everything, null);
});

test("an author who is gone has no name", () => {
  assert.equal(readOften(often({ asked: [pull(1, { by: null })] })).asked.list[0].by, null);
});

test("what changed is read without what one did oneself", () => {
  const said = (id, login) => ({ id, createdAt: ago(1), author: { login } });
  const { changed: all } = readOften(often({ news: [changed(1, { comments: { nodes: [said("a", "deniz"), said("b", "elif")] }, reviews: { nodes: [{ id: "c", submittedAt: ago(1), state: "APPROVED", author: { login: "elif" } }] } })], others: [changed(1), changed(2, { merged: true, state: "MERGED", by: "elif" })] }));
  assert.deepEqual(all.map((pr) => [pr.number, pr.state, pr.own, pr.said.length]), [[1, "open", true, 0], [2, "merged", false, 0]]);
});

test("the days are those of the person, fourteen of them, today last", () => {
  const all = days(NOW);
  assert.equal(all.length, 14);
  const today = new Date(NOW);
  assert.deepEqual([all[13].day, all[13].month], [today.getDate(), today.getMonth()]);
  assert.equal(new Date(all[13].from).getHours(), 0);
  all.slice(1).forEach((one, i) => assert.equal(one.from, all[i].to));
  const text = questionRare(NOW);
  assert.equal(count(text, "is:merged author:@me"), 14);
  // The end of a day belongs to it, and the next one begins a second later.
  assert.ok(text.includes(`merged:${new Date(all[13].from).toISOString().slice(0, 19)}Z..${new Date(all[13].to - 1000).toISOString().slice(0, 19)}Z`));
});

test("the repositories come with their number of open ones, and the days with where it was", () => {
  const { me, repositories, merged } = readRare(rare({ repositories: { "deniz/shop": 3, "elif/till": 0 }, merged: [["deniz/shop", "deniz/shop"], [], ["elif/till"]] }));
  assert.equal(me, "deniz");
  assert.deepEqual(repositories, [{ name: "deniz/shop", open: 3 }, { name: "elif/till", open: 0 }]);
  assert.deepEqual([merged.length, merged[0], merged[2]], [14, ["deniz/shop", "deniz/shop"], ["elif/till"]]);
});

test("an open one says how it may be merged, who looked at it and its labels", () => {
  const answer = one(12, { mergeStateStatus: "UNSTABLE", labels: ["ready"], requests: ["can", null], reviews: [review("elif"), review("ada", "CHANGES_REQUESTED", oid(9)), { ...review("x"), state: "DISMISSED" }] });
  answer.data.one.pullRequest.reviewRequests.nodes.push({ requestedReviewer: { __typename: "Team", name: "till" } });
  const { me, one: got } = readOne(answer, "deniz/shop");
  assert.equal(me, "deniz");
  assert.deepEqual([got.state, got.status, got.ways, got.write, got.labels, got.waits], ["open", "UNSTABLE", ["squash", "merge"], true, ["ready"], ["can", "till"]]);
  assert.deepEqual(got.reviews, [{ by: "elif", state: "APPROVED", old: false }, { by: "ada", state: "CHANGES_REQUESTED", old: true }]);
  assert.deepEqual([got.canUpdate, got.canWait, got.canRemove, got.removes, got.queue], [false, false, true, false, false]);
  assert.equal(readOne({ data: { viewer: { login: "deniz" }, one: null } }, "deniz/shop").one, null);
  assert.equal(readOne(one(12, { repo: { viewerPermission: "READ" } }), "deniz/shop").one.write, false);
  assert.equal(readOne(one(12, { isCrossRepository: true }), "deniz/shop").one.canRemove, false);
});

test("of a job that ran twice for the same commit only the last run counts", () => {
  const jobs = [job("test", "FAILURE", { from: 50, to: 45, run: 1 }), job("test", "SUCCESS", { from: 20, to: 15, run: 2 }), job("test", "SUCCESS", { workflow: "nightly", from: 60, to: 50, run: 3 })];
  const { one: got } = readOne(one(12, { jobs }), "deniz/shop");
  assert.deepEqual(got.jobs.map((one) => [one.workflow, one.run, one.state]), [["ci", "2", "passed"], ["nightly", "3", "passed"]]);
  // One that waits for its turn has no start yet and is the newest.
  const waits = [job("test", "FAILURE", { run: 1 }), { ...job("test", null, { run: 2 }), status: "QUEUED", startedAt: null }];
  assert.deepEqual(readOne(one(12, { jobs: waits }), "deniz/shop").one.jobs.map((one) => one.state), ["running"]);
});

test("the stages: failed first, then those that run, each run by itself", () => {
  const status = { __typename: "StatusContext", context: "preview", state: "SUCCESS", targetUrl: "http://example.com/x", createdAt: ago(5), isRequired: false };
  const jobs = [job("lint"), job("build", "SKIPPED"), job("docs", null, { workflow: "docs", run: 7 }), job("windows", "FAILURE", { workflow: "tests", run: 8 }), job("linux", "SUCCESS", { workflow: "tests", run: 8 }), status];
  const all = stages(readOne(one(12, { jobs }), "deniz/shop").one.jobs);
  assert.deepEqual(all.map((stage) => [stage.workflow, stage.state, stage.jobs.map((one) => one.name)]), [
    ["tests", "failed", ["windows", "linux"]], ["docs", "running", ["docs"]], ["ci", "passed", ["lint", "build"]], [null, "passed", ["preview"]],
  ]);
  assert.deepEqual(all.map((stage) => stage.again), ["8", null, null, null]);
  // An address that is not https is not opened.
  assert.equal(all[3].jobs[0].address, null);
});

test("a run whose jobs still go on is not started again", () => {
  const jobs = [job("windows", "FAILURE", { run: 8 }), job("linux", null, { run: 8 })];
  assert.equal(stages(readOne(one(12, { jobs }), "deniz/shop").one.jobs)[0].again, null);
});

test("how long a job took is never less than nothing", () => {
  assert.equal(lasted({ from: 1000, to: 61000 }, NOW), 60000);
  assert.equal(lasted({ from: 61000, to: 1000 }, NOW), null);
  assert.equal(lasted({ from: NOW - 5000, to: null, state: "running" }, NOW), 5000);
  assert.equal(lasted({ from: null, to: null, state: "running" }, NOW), null);
});

test("the made-up answers have what the questions ask for", () => {
  const node = whole(1).pullRequest;
  const text = questionOne("deniz/shop", 1);
  for (const name of Object.keys(node)) assert.ok(text.includes(name), name);
});

test("who may be asked for a review: not the author, not oneself, nobody who approved or is asked already", () => {
  const read = (more) => readOne(one(12, { by: "elif", ...more }), "deniz/shop").one;
  const all = ["deniz", "elif", "can", "ada", "mira", "not plain"];
  const got = read({ people: all, reviews: [review("can"), review("ada", "CHANGES_REQUESTED")], requests: ["mira"] });
  assert.deepEqual(got.people, [{ login: "ada", again: true }]);
  assert.deepEqual(read({ people: all }).people.map((person) => person.login), ["can", "ada", "mira"]);
  // Who asked for changes and is asked already again is waited for.
  assert.deepEqual(read({ reviews: [review("ada", "CHANGES_REQUESTED")], requests: ["ada"] }).people, []);
  assert.equal(read({ repo: { assignableUsers: { totalCount: 101, nodes: [{ login: "can" }] } } }).isCut, true);
});

test("an author from outside is known as one", () => {
  const read = (more) => readOne(one(12, { by: "elif", ...more }), "deniz/shop").one.isStranger;
  assert.deepEqual(["OWNER", "MEMBER", "COLLABORATOR", "CONTRIBUTOR", "NONE"].map((authorAssociation) => read({ authorAssociation })), [false, false, false, true, true]);
  assert.equal(read({ by: "deniz", authorAssociation: "NONE" }), false);
});

test("its history, the newest first: commits and requests of one person are one line", () => {
  const ask = (login, who, minutes) => event("ReviewRequestedEvent", login, minutes, { requestedReviewer: { __typename: "User", login: who } });
  const events = [
    commit("deniz", 100), commit("deniz", 99), commit("elif", 98), ask("deniz", "elif", 90), ask("deniz", "can", 90), event("LabeledEvent", "deniz", 80, { label: { name: "ready" } }),
    { __typename: "PullRequestReview", state: "APPROVED", submittedAt: ago(20), author: { login: "elif" } }, { __typename: "PullRequestReview", state: "PENDING", submittedAt: null, author: { login: "deniz" } },
    { __typename: "IssueComment", createdAt: ago(15), author: null }, event("MergedEvent", "deniz", 10), event("ClosedEvent", "deniz", 10), { __typename: "SomethingNew", createdAt: ago(1) }, null,
  ];
  const { history } = readOne(one(12, { events, createdAt: ago(95) }), "deniz/shop").one;
  assert.deepEqual(history.lines.map(({ what, by, about }) => [what, by, about].filter((x) => x !== undefined)), [
    ["merged", "deniz"], ["comment", null], ["approved", "elif"], ["labelled", "deniz", "ready"], ["asked", "deniz", ["elif", "can"]], ["commits", "elif", 1], ["commits", "deniz", 2], ["opened", "deniz"],
  ]);
  assert.equal(history.older, 0);
  const closed = readOne(one(12, { events: [event("ClosedEvent", "deniz", 10)], timelineItems: { filteredCount: 70, nodes: [event("ClosedEvent", "deniz", 10)] } }), "deniz/shop").one.history;
  assert.deepEqual([closed.lines[0].what, closed.older], ["closed", 69]);
});

test("of the words of others the question about one asks only for its title and its labels", () => {
  const text = questionOne("deniz/shop", 12);
  assert.ok(!/\b(body|bodyText|headline|message|headRefName)\b/.test(text), text);
  assert.ok(text.includes("PULL_REQUEST_COMMIT, PULL_REQUEST_REVIEW, ISSUE_COMMENT, REVIEW_REQUESTED_EVENT"));
});
