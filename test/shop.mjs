// A GitHub of made-up people: deniz is logged in, elif and a stranger work with them on a shop.
// The answers have the form of the real ones.
export const NOW = Date.parse("2026-12-26T12:00:00Z");
export const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();
export const oid = (n) => String(n).padStart(40, "a");

const states = (all, names) => names.map((state) => ({ state, count: all[state] ?? 0 }));
const RUNS = ["ACTION_REQUIRED", "CANCELLED", "COMPLETED", "FAILURE", "IN_PROGRESS", "NEUTRAL", "PENDING", "QUEUED", "SKIPPED", "STALE", "STARTUP_FAILURE", "SUCCESS", "TIMED_OUT", "WAITING"];
const STATUSES = ["EXPECTED", "ERROR", "FAILURE", "PENDING", "SUCCESS"];

export function rollup(all, statuses = {}) {
  if (!all) return null;
  const failed = ["FAILURE", "TIMED_OUT", "CANCELLED", "STARTUP_FAILURE"].some((name) => all[name]) || statuses.FAILURE || statuses.ERROR;
  const runs = ["IN_PROGRESS", "QUEUED", "PENDING", "WAITING"].some((name) => all[name]) || statuses.PENDING;
  return {
    state: failed ? "FAILURE" : runs ? "PENDING" : "SUCCESS",
    contexts: { checkRunCountsByState: states(all, RUNS), statusContextCountsByState: states(statuses, STATUSES) },
  };
}

export const review = (login, state = "APPROVED", at = oid(1)) => ({ state, author: login && { login }, commit: { oid: at } });

/** One of a list, as the search gives it. */
export function pull(number, more = {}) {
  const { repository = "deniz/shop", may = "ADMIN", by = "deniz", checks = { SUCCESS: 3 }, reviews = [], ...rest } = more;
  return {
    number, title: `Change ${number}`, url: `https://github.com/${repository}/pull/${number}`, state: "OPEN", isDraft: false,
    createdAt: ago(3000), updatedAt: ago(60 + number), headRefOid: oid(1), baseRefName: "main", mergeable: "MERGEABLE", reviewDecision: null,
    author: by && { login: by }, repository: { nameWithOwner: repository, viewerPermission: may }, autoMergeRequest: null,
    latestOpinionatedReviews: { nodes: reviews }, statusCheckRollup: rollup(checks), ...rest,
  };
}

export const changed = (number, more = {}) => {
  const { repository = "deniz/shop", may = "ADMIN", by = "deniz", ...rest } = more;
  return {
    number, title: `Change ${number}`, url: `https://github.com/${repository}/pull/${number}`, state: "OPEN", merged: false, closedAt: null,
    repository: { nameWithOwner: repository, viewerPermission: may }, author: { login: by }, comments: { nodes: [] }, reviews: { nodes: [] }, ...rest,
  };
};

const found = (nodes, all = nodes.length) => ({ issueCount: all, nodes });

export const often = ({ login = "deniz", mine = [], asked = [], everything, news = [], others, one } = {}) => ({
  data: {
    viewer: { login }, mine: found(mine), asked: found(asked), news: found(news),
    ...(everything && { everything: Array.isArray(everything) ? found(everything) : { issueCount: everything } }),
    ...(others && { others: found(others) }), ...(one !== undefined && { one }),
  },
});

export const rare = ({ login = "deniz", repositories = { "deniz/shop": 2 }, merged = [] } = {}) => ({
  data: {
    viewer: { login, repositories: { nodes: Object.entries(repositories).map(([nameWithOwner, totalCount]) => ({ nameWithOwner, pullRequests: { totalCount } })) } },
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`d${i}`, found((merged[i] ?? []).map((name) => ({ repository: { nameWithOwner: name } })))])),
  },
});

export const job = (name, conclusion = "SUCCESS", more = {}) => {
  const { workflow = "ci", run = 501, from = 20, to = 15, ...rest } = more;
  return {
    __typename: "CheckRun", name, status: conclusion ? "COMPLETED" : "IN_PROGRESS", conclusion, startedAt: ago(from), completedAt: conclusion ? ago(to) : null,
    detailsUrl: `https://github.com/deniz/shop/actions/runs/${run}/job/${name.length}`, isRequired: false,
    checkSuite: { workflowRun: run && { databaseId: run, event: "pull_request", workflow: { name: workflow } } }, ...rest,
  };
};

/** Something in the history of one, so many minutes ago. */
export const event = (kind, login, minutes, more = {}) => ({ __typename: kind, createdAt: ago(minutes), actor: login && { login }, ...more });
export const commit = (login, minutes) => ({ __typename: "PullRequestCommit", commit: { committedDate: ago(minutes), author: { user: login && { login } } } });

/** One pull request with everything, as it is asked when somebody opens it. */
export function whole(number, more = {}) {
  const { jobs = [job("build"), job("test")], requests = [], labels = [], repo = {}, people = [], events = [], ...rest } = more;
  const list = pull(number, rest);
  const failed = jobs.some((one) => one.conclusion === "FAILURE");
  const runs = jobs.some((one) => one.status !== "COMPLETED" && one.__typename === "CheckRun");
  return {
    viewerPermission: "ADMIN", mergeCommitAllowed: true, squashMergeAllowed: true, rebaseMergeAllowed: false, deleteBranchOnMerge: false, viewerDefaultMergeMethod: "SQUASH",
    assignableUsers: { totalCount: people.length, nodes: people.map((login) => ({ login })) }, ...repo,
    pullRequest: {
      mergeStateStatus: "CLEAN", isMergeQueueEnabled: false, isInMergeQueue: false, isCrossRepository: false, viewerCanUpdateBranch: false, viewerCanEnableAutoMerge: false, viewerCanDeleteHeadRef: true,
      viewerCanUpdate: true, authorAssociation: "MEMBER", additions: 120, deletions: 8, changedFiles: 4, commits: { totalCount: 3 }, timelineItems: { filteredCount: events.length, nodes: events },
      ...list,
      labels: { nodes: labels.map((name) => ({ name })) },
      reviewRequests: { nodes: requests.map((login) => ({ requestedReviewer: login && { __typename: "User", login } })) },
      statusCheckRollup: jobs.length ? { ...list.statusCheckRollup, state: failed ? "FAILURE" : runs ? "PENDING" : "SUCCESS", stages: { totalCount: jobs.length, nodes: jobs } } : null,
    },
  };
}

export const one = (number, more = {}, login = "deniz") => ({ data: { viewer: { login }, one: whole(number, more) } });
