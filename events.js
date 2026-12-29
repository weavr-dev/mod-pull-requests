// What changed since the last time, and how it is said. No calls to Weavr here.
import { isPlace } from "./github.js";
import { fill, original } from "./texts.js";
import { WORDS } from "./words.js";

const MOST = 400;

/**
 * What is new against `before`, the memory of one login, and what to compare with the next time.
 * What happened before `since` is no news, also where the memory does not know it: another login
 * was looked at then.
 */
export function news(before, { open, changed }, since) {
  const known = new Map(Object.entries(before ?? {}));
  const events = [];
  const add = (pr, what, by = null, at = null) => events.push({ repository: pr.repository, number: pr.number, address: pr.address, title: pr.title, write: pr.write, what, by, at });
  const late = (time) => !time || time > since;
  for (const pr of changed) {
    const old = known.get(pr.address);
    if (!old && pr.state === "open" && !pr.own) add(pr, "opened");
    if (pr.state !== "open" && old?.state !== pr.state && (old || late(pr.closed))) add(pr, pr.state, null, pr.closed);
    for (const one of pr.said) if (!old?.said?.includes(one.id) && late(one.at)) add(pr, one.what, one.by, one.at);
    known.delete(pr.address);
    known.set(pr.address, { ...old, state: pr.state, said: pr.said.map((one) => one.id) });
  }
  for (const pr of open ?? []) {
    const old = known.get(pr.address);
    const failed = pr.checks === "FAILURE" || pr.checks === "ERROR";
    if (failed && old && old.checks !== pr.checks) add(pr, "failed");
    known.set(pr.address, { state: "open", said: [], ...old, checks: pr.checks });
  }
  return { seen: Object.fromEntries([...known].slice(-MOST)), events };
}

/** `own`: what its owner has put in the place of our texts. */
export function sentence(event, words, own = {}) {
  return fill(own[event.what] ?? original(event.what, words), { ...event, who: event.by }, words.gone);
}

/** For an agent: only what happened. A login and the name of a repository are words that strangers
 * chose, so the one is left out, and without a plain name there is no line. It hears only of a
 * repository in which its owner may write. Ours is in English, whatever its owner speaks. */
export const line = (event, own = {}) => (event.write && isPlace(event.repository) ? sentence({ ...event, by: null }, WORDS.en, own) : null);
