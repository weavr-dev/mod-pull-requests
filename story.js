// What a pull request is and what it waits for, in a few sentences, and what happened to it, a line
// each. No calls to Weavr here; the words are given.

export function long(ms, words) {
  const [minutes, hours] = [Math.floor(ms / 60000), Math.floor(ms / 3600000)];
  if (minutes < 1) return `${Math.floor(ms / 1000)} ${words.s}`;
  if (hours < 1) return `${minutes} ${words.min}`;
  return hours < 48 ? `${hours} ${words.h}` : `${Math.floor(hours / 24)} ${words.d}`;
}

/** A few names, and how many more there are. */
const FEW = 3;
const names = (all, { and }) => {
  const shown = all.length > FEW ? [...all.slice(0, FEW), `+${all.length - FEW}`] : all;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} ${and} ${shown.at(-1)}`;
};

/** Checks that were skipped count for nothing. */
function checks({ jobs, more, marks }) {
  const count = (state) => (more > 0 ? marks[state] : jobs.filter((job) => job.state === state).length);
  const [failed, running, passed] = ["failed", "running", "passed"].map(count);
  return { failed, running, all: failed + running + passed };
}

/** What it waits for, the most pressing first. */
function waits(one, words) {
  const by = (state) => one.reviews.filter((review) => review.state === state && review.by && !one.waits.includes(review.by)).map((review) => review.by);
  const [no, yes] = [by("CHANGES_REQUESTED"), by("APPROVED")];
  return [
    one.draft && words.isDraft,
    one.conflicts && words.conflict(one.base),
    no.length > 0 && words.wants(names(no, words), no.length),
    one.waits.length > 0 && words.waitsFor(names(one.waits, words)),
    one.review === "REVIEW_REQUIRED" && !one.waits.length && !no.length && words.noneAsked,
    yes.length > 0 && words.yesBy(names(yes, words)),
  ];
}

/** What it is, and, while it is open, what it waits for and how its checks stand. */
export function sentences(one, words, now) {
  const { failed, running, all } = checks(one);
  const about = [words.opened(one.own ? null : one.by ? `@${one.by}` : words.gone, long(Math.max(0, now - one.created), words), one.base), words.size(one.size)];
  if (one.state !== "open") return [about.join(" ")];
  const checked = !all
    ? [words.noChecks]
    : failed || running
      ? [failed > 0 && words.failedOf(failed, all), running > 0 && words.runningOf(running, all)]
      : [words.allPassed(all)];
  return [about.join(" "), [...waits(one, words), ...checked].filter(Boolean).join(" ")];
}

export const SIGNS = {
  opened: ["pull-request", "accent"], commits: ["branch", "muted"], forced: ["branch", "warning"], comment: ["comment", "muted"], reviewed: ["comment", "muted"],
  approved: ["check", "working"], changes: ["cross", "warning"], asked: ["people", "muted"], unasked: ["people", "muted"], labelled: ["tag", "muted"], unlabelled: ["tag", "muted"],
  ready: ["pull-request", "accent"], draft: ["draft", "muted"], later: ["clock", "accent"], merged: ["merged", "accent"], closed: ["cross", "danger"], reopened: ["pull-request", "accent"],
};

/** One line of its history: its sign, who and what, and how long ago. */
export function happened({ at, what, by, about }, words, now) {
  const said = words.happened[what];
  const told = Array.isArray(about) ? names(about, words) || words.gone : (about ?? words.gone);
  const [icon, colour] = SIGNS[what];
  return { icon, colour, by: by ? `@${by}` : words.gone, text: typeof said === "function" ? said(told) : said, ago: long(Math.max(0, now - at), words) };
}
