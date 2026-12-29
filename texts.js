// The texts that this mod says, and what their owner has put in the place of ours. No calls to
// Weavr here.
export const EVENTS = ["approved", "changes", "comment", "failed", "opened", "merged", "closed"];
export const KEYS = ["task", ...EVENTS];
export const LONGEST_TEXT = 3000;

const known = (key) => (key === "task" ? ["repository", "number"] : ["repository", "number", "who"]);
export const original = (key, words) => (key === "task" ? words.task : words.says[key]);

/** Why a text cannot be used, by the name of the words for it. An empty one means ours. */
export function problem(key, text) {
  if (text.length > LONGEST_TEXT) return "long";
  if (/[\u0000-\u001f\u007f]/.test(text)) return "line";
  return [...text.matchAll(/\{([^{}]*)\}/g)].every(([, word]) => known(key).includes(word)) ? null : "word";
}

/** Of what was kept only what can be used. */
export function usable(kept) {
  const isGood = (key) => typeof kept?.[key] === "string" && kept[key].trim() !== "" && !problem(key, kept[key]);
  return Object.fromEntries(KEYS.filter(isGood).map((key) => [key, kept[key]]));
}

/** `somebody`: for a name that is not known or not said; in brackets it goes with them. */
export function fill(text, { repository, number, who = null }, somebody) {
  const values = { repository, number: String(number), who: who ?? somebody };
  return (who === null ? text.replace(/\s*\(\{who\}\)/g, "") : text).replace(/\{(repository|number|who)\}/g, (_, word) => values[word]);
}
