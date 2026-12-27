// What changed since the last time, and how it is said. No calls to Weavr here.
import { isPlace } from "./github.js";

/** The login somebody typed, with or without `@`; `null`: the one `gh` uses. */
export const named = (typed) => typed?.trim().replace(/^@/, "") || null;
/** Whether it may stand in a command that somebody copies. */
export const isLogin = (name) => /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name);
export const isOther = (only, login) => only !== null && only.toLowerCase() !== login?.toLowerCase();

const MOST = 400;

/**
 * What is new against `before`, the memory of one login, and what to compare with the next time.
 * What happened before `since` is no news, also where the memory does not know it: another login
 * was looked at then.
 */
export function news(before, { open, changed }, since) {
  const known = new Map(Object.entries(before ?? {}));
  const events = [];
  const add = (pr, what, by = null) => events.push({ repository: pr.repository, number: pr.number, address: pr.address, write: pr.write, what, by });
  const late = (time) => !time || time > since;
  for (const pr of changed) {
    const old = known.get(pr.address);
    if (!old && pr.state === "open" && !pr.own) add(pr, "opened");
    if (pr.state !== "open" && old?.state !== pr.state && (old || late(pr.closed))) add(pr, pr.state);
    for (const one of pr.said) if (!old?.said?.includes(one.id) && late(one.at)) add(pr, one.what, one.by);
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

const SAYS = {
  en: { opened: "was opened", merged: "was merged", closed: "was closed without merging", comment: "has a new comment", approved: "was approved", changes: "needs changes, says a review", failed: "has failing checks" },
  tr: { opened: "açıldı", merged: "birleşti", closed: "birleşmeden kapandı", comment: "yeni bir yorum aldı", approved: "onaylandı", changes: "için değişiklik istendi", failed: "kontrollerinden kaldı" },
};

export function sentence({ repository, number, what, by }, language) {
  const says = (SAYS[language] ?? SAYS.en)[what];
  const who = by ? ` (${by})` : "";
  return language === "tr" ? `${repository} #${number} ${says}${who}.` : `Pull request ${repository} #${number} ${says}${who}.`;
}

/** For an agent: only what happened. A login and the name of a repository are words that strangers
 * chose, so the one is left out, and without a plain name there is no line. It hears only of a
 * repository in which its owner may write. */
export const line = (event) => (event.write && isPlace(event.repository) ? sentence({ ...event, by: null }, "en") : null);
