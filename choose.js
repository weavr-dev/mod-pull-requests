// Which repositories count, and in what order things are shown. No calls to Weavr here.
import { PLACES, typed } from "./github.js";

/** Of one login: which repositories are left out, and whether a new one counts by itself. `on` is
 * only needed while new ones do not. */
export const ALL_NEW = Object.freeze({ fresh: true, on: [], off: [] });

const without = (list, names) => list.filter((name) => !names.includes(name));
export const isTicked = ({ fresh, on, off }, name) => !off.includes(name) && (fresh || on.includes(name));

const set = ({ fresh, on, off }, isOn, names) => ({ fresh, on: isOn ? [...without(on, names), ...names] : without(on, names), off: isOn ? without(off, names) : [...without(off, names), ...names] });
export const tick = (ticks, name, isOn) => set(ticks, isOn, [name]);
export const tickAll = (ticks, isOn, known) => set(ticks, isOn, known);
/** What is chosen now stays as it is; the rule is for what comes later. */
export const setFresh = (ticks, fresh, known) => {
  const isOn = known.filter((name) => isTicked(ticks, name));
  return { fresh, on: isOn, off: without(known, isOn) };
};

/** The chosen ones as words of a search. */
export function scope({ ticks, known, place, also }) {
  if (place) return `repo:${place}`;
  const names = typed(also);
  const owners = names.filter((name) => !name.includes("/"));
  const isUnder = (name) => owners.includes(name.split("/")[0]);
  const all = [...new Set([...known, ...names.filter((name) => name.includes("/"))])];
  const chosen = all.filter((name) => isTicked(ticks, name) && !isUnder(name)).map((name) => `repo:${name}`);
  const left = all.filter((name) => !isTicked(ticks, name) && isUnder(name)).map((name) => `-repo:${name}`);
  return [...chosen, ...owners.map((name) => `user:${name}`), ...left].slice(0, PLACES).join(" ");
}

export const checksOf = ({ checks }) => (checks === null ? "none" : ["FAILURE", "ERROR"].includes(checks) ? "failed" : checks === "SUCCESS" ? "passed" : "running");

const OWN = { conflicts: 0, failed: 0, changes: 0, ready: 1, running: 2, waits: 3, draft: 4 };
const THEIRS = { ready: 1, waits: 1, running: 2, changes: 2, failed: 3, conflicts: 3, draft: 4 };

/** What is said first about a pull request, and how pressing that is: 0 is for the person to do. */
export function need(pr) {
  const checks = checksOf(pr);
  const lead = pr.draft ? "draft" : pr.conflicts ? "conflicts" : checks === "failed" ? "failed" : pr.review === "CHANGES_REQUESTED" ? "changes" : checks === "running" ? "running" : pr.review === "REVIEW_REQUIRED" ? "waits" : "ready";
  return [lead, (pr.own ? OWN : THEIRS)[lead]];
}

const byNeed = (a, b) => need(a)[1] - need(b)[1] || b.updated - a.updated;

/** By repository, first the one where somebody is needed. */
export function groups(list) {
  const all = new Map();
  for (const pr of [...list].sort(byNeed)) all.set(pr.repository, [...(all.get(pr.repository) ?? []), pr]);
  return [...all].map(([name, of]) => ({ name, list: of, needs: of.filter((pr) => need(pr)[1] === 0).length }));
}

export function ring(list) {
  const sum = { failed: 0, running: 0, passed: 0, none: 0 };
  for (const pr of list) sum[checksOf(pr)] += 1;
  return sum;
}

export const bars = (merged, days, isChosen) => days.map(({ day, month }, i) => ({ day, month, count: (merged[i] ?? []).filter(isChosen).length }));
