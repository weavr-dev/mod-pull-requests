// Handing a pull request to an agent: to whom it can go, and what the agent is told. No calls to
// Weavr here.
import { digits, place } from "./github.js";
import { fill, original } from "./texts.js";

/** No terminal is called so. */
export const NEW = "new";
/** The longest task that Weavr takes. */
export const LONGEST = 4000;

const isSame = (a, b) => a?.toLowerCase() === b?.toLowerCase();
const nameOf = (repository) => repository.split("/")[1];

/** The terminals in which an agent runs, first those of the workspace that is named like the
 * repository. */
export function there(terminals, repository) {
  const isHere = (one) => isSame(one.workspace, nameOf(repository));
  return terminals.filter((one) => one.agent).sort((a, b) => isHere(b) - isHere(a));
}

/** The workspaces a new terminal can open in: the one that is named like the repository, the open
 * one, and the others that have a terminal. */
export function workspaces(terminals, open, repository) {
  const all = [...new Set([open?.name, ...terminals.map((one) => one.workspace)].filter(Boolean))];
  return all.sort((a, b) => isSame(b, nameOf(repository)) - isSame(a, nameOf(repository)));
}

/** What the agent is told. Its owner can change it before it goes. Of what strangers wrote nothing
 * is in it but the name of the repository and the number, and both are plain. */
export const task = (one, words, own = {}) => fill(own.task ?? original("task", words), { repository: place(one.repository), number: digits(one.number) }, words.gone);

/** What can be chosen now, and what is chosen of it: a terminal can close and an agent can go while
 * somebody reads the form. */
export function options(chosen, { terminals, agents, open, repository }) {
  const [running, places] = [there(terminals, repository), workspaces(terminals, open, repository)];
  const canStart = agents.length > 0 && places.length > 0;
  const targets = [...(canStart ? [NEW] : []), ...running.map((one) => one.id)];
  const among = (all, one) => (all.includes(one) ? one : (all[0] ?? null));
  return {
    running, agents, places, canStart, targets,
    to: among(targets, chosen.to), agent: among(agents.map((one) => one.id), chosen.agent), place: among(places, chosen.place),
  };
}
