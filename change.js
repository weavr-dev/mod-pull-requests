// What may be changed at GitHub, and the line for `gh` that does it. No calls to Weavr here.
import { digits, place, stages } from "./github.js";
import { checksOf } from "./choose.js";

/** With one of these GitHub merges at once. */
const NOW = ["CLEAN", "HAS_HOOKS", "UNSTABLE"];

/** Why it cannot be merged now; nothing where it can. */
export function reasons(one) {
  if (one.state !== "open") return [one.state];
  if (!one.write) return ["noRight"];
  if (one.queue) return ["queue"];
  if (!one.ways.length) return ["noWay"];
  if (one.draft) return ["draft"];
  if (one.conflicts || one.status === "DIRTY") return ["conflicts"];
  if (one.unknown || one.status === "UNKNOWN") return ["unknown"];
  if (NOW.includes(one.status)) return [];
  if (one.status === "BEHIND") return ["behind"];
  const needed = (state) => one.jobs.some((job) => job.required && job.state === state);
  const known = [one.review === "REVIEW_REQUIRED" && "review", one.review === "CHANGES_REQUESTED" && "changes", needed("failed") && "failed", needed("running") && "running"].filter(Boolean);
  return known.length ? known : ["blocked"];
}

export const canMerge = (one) => reasons(one).length === 0;

/** "Merge when the checks pass". Where it could be merged already, `gh` would do so at once and
 * wait for nothing: there it is not offered. */
export const canWait = (one) => one.canWait && !one.later && one.state === "open" && !one.queue && !one.draft && !one.unknown && one.ways.length > 0 && !NOW.includes(one.status) && one.status !== "UNKNOWN";

/** It can be merged, but a check that is not needed for it failed or still runs. */
export const isEarly = (one) => ["failed", "running"].includes(checksOf(one));

/** What is different now from what the person saw, right before something is changed. */
export function moved(shown, login, { me, one }) {
  if (!login || me !== login) return "login";
  if (!one || one.state !== "open") return "ended";
  if (one.oid !== shown.oid) return "commit";
  return one.base === shown.base ? null : "target";
}

const commit = (oid) => {
  if (!/^[0-9a-f]{40,64}$/.test(oid)) throw new Error("the commit is not plain");
  return oid;
};
const WAYS = ["squash", "merge", "rebase"];

/** Never past the rules of a branch, and only the commit that was shown. */
export function mergeLine(one, way, { later = false, remove = false }) {
  if (!WAYS.includes(way)) throw new Error("the way is not plain");
  const line = ["pr", "merge", digits(one.number), "-R", place(one.repository), `--${way}`, "--match-head-commit", commit(one.oid)];
  // `gh` forgets about the branch when it does not merge at once.
  return [...line, ...(later ? ["--auto"] : remove ? ["--delete-branch"] : [])];
}

export const updateLine = (one) => ["api", "--method", "PUT", `repos/${place(one.repository)}/pulls/${digits(one.number)}/update-branch`, "-f", `expected_head_sha=${commit(one.oid)}`];
export const againLine = (one, run) => ["run", "rerun", digits(run), "-R", place(one.repository), "--failed"];

/** What stands against a change, asked right before it: the words for it, or nothing. */
export function refusal({ kind, run }, shown, login, answer) {
  const why = moved(shown, login, answer);
  if (why) return [why];
  const { one } = answer;
  if (kind === "update") return one.canUpdate ? null : ["noUpdate"];
  if (kind === "again") return one.write && stages(one.jobs).some((stage) => stage.again === run) ? null : ["noAgain"];
  if (kind === "later" && canWait(one)) return null;
  const all = reasons(one);
  if (all.length) return ["cannot", ...all];
  // A yes was given to what was shown then.
  return isEarly(one) && !(kind === "merge" && isEarly(shown)) || (kind === "later" && one.status === "UNSTABLE") ? ["early"] : null;
}
