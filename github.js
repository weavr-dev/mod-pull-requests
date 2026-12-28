// What GitHub is asked, and how its answers are read. No calls to Weavr here.
//
// Three questions: one that is asked often, one that is asked rarely, and one about a single pull
// request. Whether each of sixty can be merged now takes GitHub up to ten seconds to say, so only
// the one that is open is asked for it; whether it has conflicts is quick and stands on every card.
export const MOST = 60;
/** So many repositories fit into one question. */
export const PLACES = 100;
const DAYS = 14;
/** So many people are offered for a review, and so much of what happened is asked for. */
export const PEOPLE = 100;
const HAPPENED = 60;

// A name of an account or a repository, and nothing that could change a question or a command.
const isName = (name) => /^[A-Za-z0-9_][A-Za-z0-9_-]*(\/(?!\.{1,2}$)[A-Za-z0-9_.-]+)?$/.test(name ?? "");
export const isPlace = (name) => isName(name) && name.includes("/");
const plain = (isGood, what) => {
  if (!isGood) throw new Error(`${what} is not plain`);
  return what;
};
/** Whether it may stand in a line for `gh`, or in one that somebody copies. */
export const isLogin = (name) => /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name ?? "");
export const login = (name) => plain(isLogin(name), name);
export const place = (name) => plain(isPlace(name), name);
export const digits = (number) => plain(/^[1-9]\d{0,15}$/.test(String(number)), String(number));

/** The names in what somebody typed: accounts and repositories. */
export const typed = (also) => (also ?? "").split(/[\s,]+/).filter(isName).slice(0, 10);
const scopeOf = (names) => names.map((name) => (name.includes("/") ? `repo:${name}` : `user:${name}`)).join(" ");

const MARKS = "checkRunCountsByState { state count } statusContextCountsByState { state count }";
const FACTS = `number title url state isDraft createdAt updatedAt headRefOid baseRefName mergeable reviewDecision author { login } repository { nameWithOwner viewerPermission } autoMergeRequest { mergeMethod } latestOpinionatedReviews(first: 20, writersOnly: true) { nodes { state author { login } commit { oid } } } statusCheckRollup { state contexts(first: 1) { ${MARKS} } }`;
const CHANGED = `number title url state merged closedAt repository { nameWithOwner viewerPermission } author { login } comments(last: 5) { nodes { id createdAt author { login } } } reviews(last: 5) { nodes { id submittedAt state author { login } } }`;

// What happened to one, and who did it. Of comments and reviews only that there was one.
const REVIEWER = "requestedReviewer { __typename ... on User { login } ... on Bot { login } ... on Team { name } }";
const EVENTS = {
  PullRequestCommit: "commit { committedDate author { user { login } } }",
  PullRequestReview: "state submittedAt author { login }",
  IssueComment: "createdAt author { login }",
  ReviewRequestedEvent: `createdAt actor { login } ${REVIEWER}`,
  ReviewRequestRemovedEvent: `createdAt actor { login } ${REVIEWER}`,
  LabeledEvent: "createdAt actor { login } label { name }",
  UnlabeledEvent: "createdAt actor { login } label { name }",
  ...Object.fromEntries(["ReadyForReviewEvent", "ConvertToDraftEvent", "HeadRefForcePushedEvent", "AutoMergeEnabledEvent", "MergedEvent", "ClosedEvent", "ReopenedEvent"].map((name) => [name, "createdAt actor { login }"])),
};
/** `PullRequestCommit` is asked for as `PULL_REQUEST_COMMIT`. */
const asKind = (name) => name.replace(/(?<=[a-z])(?=[A-Z])/g, "_").toUpperCase();
const HISTORY = `timelineItems(last: ${HAPPENED}, itemTypes: [${Object.keys(EVENTS).map(asKind).join(", ")}]) { filteredCount nodes { __typename ${Object.entries(EVENTS).map(([name, facts]) => `... on ${name} { ${facts} }`).join(" ")} } }`;

const search = (name, words, facts, first = MOST) =>
  `${name}: search(type: ISSUE, first: ${first}, query: ${JSON.stringify(words)}) { issueCount${facts ? ` nodes { ... on PullRequest { ${facts} } }` : ""} }`;

const aboutOne = (repository, number) => {
  const [owner, name] = place(repository).split("/");
  const n = digits(number);
  return `one: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { viewerPermission mergeCommitAllowed squashMergeAllowed rebaseMergeAllowed deleteBranchOnMerge viewerDefaultMergeMethod
    assignableUsers(first: ${PEOPLE}) { totalCount nodes { login } }
    pullRequest(number: ${n}) { ${FACTS} mergeStateStatus isMergeQueueEnabled isInMergeQueue isCrossRepository viewerCanUpdateBranch viewerCanEnableAutoMerge viewerCanDeleteHeadRef
      viewerCanUpdate authorAssociation additions deletions changedFiles commits { totalCount } ${HISTORY}
      labels(first: 20) { nodes { name } }
      reviewRequests(first: 20) { nodes { ${REVIEWER} } }
      statusCheckRollup { stages: contexts(first: 100) { totalCount nodes { __typename
        ... on CheckRun { name status conclusion startedAt completedAt detailsUrl isRequired(pullRequestNumber: ${n}) checkSuite { workflowRun { databaseId event workflow { name } } } }
        ... on StatusContext { context state targetUrl createdAt isRequired(pullRequestNumber: ${n}) } } } } } }`;
};

/** `scope`: the chosen repositories as words of a search. They are only counted unless `wantsAll`. */
export function questionOften({ since, also, scope, wantsAll, open }) {
  const others = scopeOf(typed(also));
  return `query { viewer { login }
    ${search("mine", "is:pr is:open archived:false author:@me sort:updated", FACTS)}
    ${search("asked", "is:pr is:open archived:false review-requested:@me sort:updated", FACTS)}
    ${scope ? search("everything", `is:pr is:open archived:false ${scope} sort:updated`, wantsAll && FACTS, wantsAll ? MOST : 1) : ""}
    ${search("news", `is:pr involves:@me updated:>${since}`, CHANGED, 30)}
    ${others ? search("others", `is:pr ${others} updated:>${since}`, CHANGED, 30) : ""}
    ${open ? aboutOne(open.repository, open.number) : ""} }`;
}

export const questionOne = (repository, number) => `query { viewer { login } ${aboutOne(repository, number)} }`;

/** The last days of the person, today last: `from` and `to` in milliseconds. */
export function days(now) {
  const today = new Date(now);
  const start = (back) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - back).getTime();
  return Array.from({ length: DAYS }, (_, i) => {
    const from = start(DAYS - 1 - i);
    const date = new Date(from);
    return { from, to: start(DAYS - 2 - i), day: date.getDate(), month: date.getMonth() };
  });
}

/** Each day by itself: one day can have as many merged ones as a single search gives. */
export function questionRare(now) {
  const time = (ms) => `${new Date(ms).toISOString().slice(0, 19)}Z`;
  const merged = days(now).map(({ from, to }, i) => search(`d${i}`, `is:pr is:merged author:@me merged:${time(from)}..${time(to - 1000)}`, "repository { nameWithOwner }", 100));
  const kinds = "[OWNER, COLLABORATOR, ORGANIZATION_MEMBER]";
  return `query { viewer { login repositories(first: ${PLACES}, isArchived: false, affiliations: ${kinds}, ownerAffiliations: ${kinds}, orderBy: {field: PUSHED_AT, direction: DESC}) { nodes { nameWithOwner pullRequests(states: OPEN) { totalCount } } } }
    ${merged.join("\n    ")} }`;
}

// ---- answers ----

const KINDS = {
  failed: ["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "STARTUP_FAILURE", "ACTION_REQUIRED"],
  passed: ["SUCCESS", "COMPLETED"],
  skipped: ["SKIPPED", "NEUTRAL"],
};
/** What is none of these still goes on. */
const kindOf = (state) => Object.keys(KINDS).find((kind) => KINDS[kind].includes(state)) ?? "running";

function readMarks(contexts) {
  const marks = { failed: 0, running: 0, passed: 0, skipped: 0 };
  for (const { state, count } of [...(contexts?.checkRunCountsByState ?? []), ...(contexts?.statusContextCountsByState ?? [])]) marks[kindOf(state)] += count;
  return marks;
}

const time = (text) => (text ? Date.parse(text) : null);
const WRITERS = ["ADMIN", "MAINTAIN", "WRITE"];
const mayWrite = (repository) => WRITERS.includes(repository.viewerPermission);
const reviewsOf = (pr) => (pr.latestOpinionatedReviews?.nodes ?? []).filter((one) => ["APPROVED", "CHANGES_REQUESTED"].includes(one?.state));
const isGood = (pr) => Number.isInteger(pr?.number) && isPlace(pr.repository?.nameWithOwner);

const readPull = (pr, me) => ({
  repository: pr.repository.nameWithOwner, number: pr.number, title: pr.title, address: pr.url,
  by: pr.author?.login ?? null, own: pr.author?.login === me, write: mayWrite(pr.repository), draft: pr.isDraft,
  created: time(pr.createdAt), updated: time(pr.updatedAt), oid: pr.headRefOid, base: pr.baseRefName,
  conflicts: pr.mergeable === "CONFLICTING", review: pr.reviewDecision ?? null,
  approvals: reviewsOf(pr).filter((one) => one.state === "APPROVED").length, later: Boolean(pr.autoMergeRequest),
  checks: pr.statusCheckRollup?.state ?? null, marks: readMarks(pr.statusCheckRollup?.contexts),
});

function readChanged(pr, me) {
  const said = [
    ...pr.comments.nodes.map((c) => ({ id: c.id, at: c.createdAt, what: "comment", by: c.author?.login })),
    ...pr.reviews.nodes.map((r) => ({ id: r.id, at: r.submittedAt, what: r.state === "APPROVED" ? "approved" : r.state === "CHANGES_REQUESTED" ? "changes" : "comment", by: r.author?.login })),
  ];
  return {
    repository: pr.repository.nameWithOwner, number: pr.number, title: pr.title, address: pr.url,
    state: pr.merged ? "merged" : pr.state.toLowerCase(), closed: pr.closedAt, own: pr.author?.login === me, write: mayWrite(pr.repository),
    // An agent that writes a comment must not wake itself.
    said: said.filter((one) => one.by !== me),
  };
}

/** `null` where GitHub was not asked or did not say; without `list` it was only counted. */
const readFound = (found, me) =>
  found
    ? {
        all: found.issueCount,
        // The search learns a little later that one was merged.
        list: found.nodes ? found.nodes.filter((pr) => isGood(pr) && pr.state === "OPEN").map((pr) => readPull(pr, me)) : null,
      }
    : null;

export function readOften({ data }) {
  const me = data.viewer.login;
  const changed = new Map();
  for (const pr of [...(data.news?.nodes ?? []), ...(data.others?.nodes ?? [])]) if (isGood(pr)) changed.set(pr.url, readChanged(pr, me));
  return { me, mine: readFound(data.mine, me), asked: readFound(data.asked, me), everything: readFound(data.everything, me), changed: [...changed.values()] };
}

export function readRare({ data }) {
  const repositories = (data.viewer.repositories?.nodes ?? []).filter((one) => isPlace(one?.nameWithOwner)).map((one) => ({ name: one.nameWithOwner, open: one.pullRequests?.totalCount ?? 0 }));
  const merged = Array.from({ length: DAYS }, (_, i) => (data[`d${i}`]?.nodes ?? []).map((one) => one?.repository?.nameWithOwner).filter(isPlace));
  return { me: data.viewer.login, repositories, merged };
}

const link = (address) => (/^https:\/\/[^\s"'<>\\]+$/.test(address ?? "") ? address : null);

function readJob(node) {
  if (node.__typename === "StatusContext") {
    const state = kindOf(node.state);
    return { name: node.context, workflow: null, event: null, run: null, state, from: time(node.createdAt), to: null, address: link(node.targetUrl), required: node.isRequired === true };
  }
  const run = node.checkSuite?.workflowRun;
  return {
    name: node.name, workflow: run?.workflow?.name ?? null, event: run?.event ?? null, run: run?.databaseId ? digits(run.databaseId) : null,
    state: node.status === "COMPLETED" ? kindOf(node.conclusion) : "running", from: time(node.startedAt), to: time(node.completedAt),
    address: link(node.detailsUrl), required: node.isRequired === true,
  };
}

/** A job can run several times for one commit. The last time counts. */
function newest(jobs) {
  const last = new Map();
  const start = (job) => job.from ?? Infinity;
  for (const job of jobs) {
    const key = JSON.stringify([job.workflow, job.event, job.name]);
    if (!last.has(key) || start(job) >= start(last.get(key))) last.set(key, job);
  }
  return [...last.values()];
}

const reviewer = (who) => who?.login ?? who?.name;

const PLAIN = { IssueComment: "comment", ReadyForReviewEvent: "ready", ConvertToDraftEvent: "draft", HeadRefForcePushedEvent: "forced", AutoMergeEnabledEvent: "later", MergedEvent: "merged", ClosedEvent: "closed", ReopenedEvent: "reopened" };
const REVIEWS = { APPROVED: "approved", CHANGES_REQUESTED: "changes", COMMENTED: "reviewed", DISMISSED: "reviewed" };

/** What GitHub calls it, as `{at, what, by, about}`; nothing for what is not said here. */
function readEvent(node) {
  const by = (node.actor ?? node.author)?.login ?? null;
  const of = (what, more) => ({ at: time(node.createdAt ?? node.submittedAt), what, by, ...more });
  switch (node.__typename) {
    case "PullRequestCommit": return { at: time(node.commit?.committedDate), what: "commits", by: node.commit?.author?.user?.login ?? null, about: 1 };
    case "PullRequestReview": return REVIEWS[node.state] ? of(REVIEWS[node.state]) : null;
    case "ReviewRequestedEvent": return of("asked", { about: reviewer(node.requestedReviewer) ?? null });
    case "ReviewRequestRemovedEvent": return of("unasked", { about: reviewer(node.requestedReviewer) ?? null });
    case "LabeledEvent": return of("labelled", { about: node.label?.name });
    case "UnlabeledEvent": return of("unlabelled", { about: node.label?.name });
    default: return PLAIN[node.__typename] ? of(PLAIN[node.__typename]) : null;
  }
}

/** The newest first. Commits of one person that follow each other are one line, and so are requests
 * to several people. What is merged is closed as well, and nobody needs to read that. */
export function history(pr) {
  const nodes = (pr.timelineItems?.nodes ?? []).filter(Boolean).map(readEvent).filter((one) => one?.at);
  const isMerged = nodes.some((one) => one.what === "merged");
  const all = nodes.filter((one) => !(isMerged && one.what === "closed")).sort((a, b) => a.at - b.at);
  const lines = [];
  for (const one of all) {
    const last = lines.at(-1);
    const goesOn = last?.what === one.what && last.by === one.by;
    if (goesOn && one.what === "commits") [last.about, last.at] = [last.about + 1, one.at];
    else if (goesOn && one.what === "asked" && one.about) [last.about, last.at] = [[...last.about, one.about], one.at];
    else lines.push(one.what === "asked" ? { ...one, about: one.about ? [one.about] : [] } : one);
  }
  const first = { at: time(pr.createdAt), what: "opened", by: pr.author?.login ?? null };
  return { lines: [...lines.reverse(), first], older: Math.max(0, (pr.timelineItems?.filteredCount ?? 0) - (pr.timelineItems?.nodes?.length ?? 0)) };
}

/** Who may be asked for a review and has not approved. `again`: who asked for changes. */
function askable(of, pr, me) {
  const waits = pr.reviewRequests.nodes.map(({ requestedReviewer: who }) => who?.login);
  const said = (state) => reviewsOf(pr).filter((one) => one.state === state).map((one) => one.author?.login);
  const [yes, no] = [said("APPROVED"), said("CHANGES_REQUESTED")];
  const some = of.assignableUsers?.nodes ?? [];
  const isOut = (name) => name === me || name === pr.author?.login || waits.includes(name) || yes.includes(name);
  const all = [...new Set([...no, ...some.map((one) => one?.login)])].filter((name) => isLogin(name) && !isOut(name));
  return { people: all.map((name) => ({ login: name, again: no.includes(name) })), isCut: (of.assignableUsers?.totalCount ?? 0) > some.length };
}

const MEMBERS = ["OWNER", "MEMBER", "COLLABORATOR"];
const WAYS = { squash: "squashMergeAllowed", merge: "mergeCommitAllowed", rebase: "rebaseMergeAllowed" };

export function readOne({ data }, repository) {
  const me = data.viewer.login;
  const [of, pr] = [data.one, data.one?.pullRequest];
  if (!isGood(pr)) return { me, one: null };
  const usual = of.viewerDefaultMergeMethod?.toLowerCase();
  const nodes = pr.statusCheckRollup?.stages;
  return {
    me,
    one: {
      ...readPull(pr, me), asked: repository, state: pr.state.toLowerCase(), status: pr.mergeStateStatus, unknown: pr.mergeable === "UNKNOWN",
      ways: Object.keys(WAYS).filter((way) => of[WAYS[way]]).sort((a, b) => (b === usual) - (a === usual)),
      write: mayWrite(of), queue: pr.isMergeQueueEnabled === true, canUpdate: pr.viewerCanUpdateBranch === true, canWait: pr.viewerCanEnableAutoMerge === true,
      canRemove: pr.viewerCanDeleteHeadRef === true && pr.isCrossRepository === false && !of.deleteBranchOnMerge, removes: of.deleteBranchOnMerge === true,
      labels: pr.labels.nodes.map((one) => one.name),
      // Somebody whom GitHub does not name is still waited for, but there is nothing to show.
      waits: pr.reviewRequests.nodes.map(({ requestedReviewer: who }) => reviewer(who)).filter(Boolean),
      ...askable(of, pr, me), history: history(pr), canEdit: pr.viewerCanUpdate === true, isStranger: pr.author?.login !== me && !MEMBERS.includes(pr.authorAssociation),
      size: { commits: pr.commits?.totalCount ?? 0, files: pr.changedFiles ?? 0, plus: pr.additions ?? 0, minus: pr.deletions ?? 0 },
      reviews: reviewsOf(pr).map((one) => ({ by: one.author?.login ?? null, state: one.state, old: one.commit?.oid !== pr.headRefOid })),
      jobs: newest((nodes?.nodes ?? []).filter(Boolean).map(readJob)), more: Math.max(0, (nodes?.totalCount ?? 0) - (nodes?.nodes.length ?? 0)),
    },
  };
}

const ORDER = ["failed", "running", "passed", "skipped"];
const worst = (jobs) => ORDER.find((state) => jobs.some((job) => job.state === state));

/** The jobs by the run they belong to, what failed first. `again`: the run whose failed jobs can be
 * started again; GitHub does that only when all of them have ended. */
export function stages(jobs) {
  const runs = new Map();
  for (const job of jobs) {
    const key = job.run ?? `- ${job.workflow}`;
    runs.set(key, [...(runs.get(key) ?? []), job]);
  }
  const all = [...runs.values()].map((of) => {
    const state = worst(of);
    const ended = !of.some((job) => job.state === "running");
    return { workflow: of[0].workflow, state, again: state === "failed" && ended ? of[0].run : null, jobs: of.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)) };
  });
  return all.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
}

/** In milliseconds; `null` where nobody knows. Clocks of different machines can say less than nothing. */
export function lasted({ from, to, state }, now) {
  const end = to ?? (state === "running" ? now : null);
  return from === null || end === null || end < from ? null : end - from;
}
