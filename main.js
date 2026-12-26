// Asks GitHub through `gh`, which its owner has logged in: this mod never sees the key. What is
// asked and how it is read is in `github.js`, what may be changed in `change.js`. Nothing at GitHub
// is changed without a press, and right before it everything that was shown is looked at once more.
import { againLine, moved, mergeLine, refusal, updateLine } from "./change.js";
import { ALL_NEW, isTicked, scope, setFresh, tick, tickAll } from "./choose.js";
import { isOther, line, named, news, sentence } from "./events.js";
import { questionOften, questionOne, questionRare, readOften, readOne, readRare, typed } from "./github.js";
import { draw } from "./panel.js";
import { WORDS } from "./words.js";

const OFTEN = 30000;
const SELDOM = 300000;
const RARE = 900000;
const ASIDE = 30000;
/** GitHub needs a moment to work out whether something can be merged. */
const SOON = 3000;
/** The second click of a double click is no answer to a question it did not see. */
const STEADY = 700;
const TOLD = 5;

const words = () => WORDS[weavr.language] ?? WORDS.en;

/** Whose all of this is; `null` until GitHub said so. */
let login = null;
let kept = null;
let found = null;
let repositories = null;
let merged = null;
let rareAt = 0;
let trouble = null;
let isPart = false;
let looked = 0;
let looking = false;
/** Somebody chose something else while an answer was on its way. */
let isWanted = false;
let soon = null;

let page = "list";
let find = "";
let opened = null;
let one = null;
let isGone = false;
let isAskedTwice = false;
const unfolded = new Map();
let way = null;
let remove = false;
/** What the person is asked before it is merged. */
let confirm = null;
let busy = false;
/** The words are looked up when it is drawn: the language can change. */
let outcome = null;

const only = () => named(weavr.settings().only);
const isBlocked = () => login !== null && isOther(only(), login);
const keep = (key, value) => weavr.store.set(key, value).catch(() => {});

/** How somebody looks at the list, by login. */
const keptOf = (name) => ({ ticks: ALL_NEW, folds: [], view: "mine", place: null, ...(name && weavr.store.get(`list ${name}`)) });
function change(more) {
  kept = { ...kept, ...more };
  keep(`list ${login}`, kept);
}

/** What is known of a login. Version 1.0.0 had one memory for all: who answers first takes it over. */
function recall(name) {
  const isOwn = weavr.store.get(`seen ${name}`) !== null;
  const of = isOwn ? ` ${name}` : "";
  return { isOwn, seen: weavr.store.get(`seen${of}`), since: weavr.store.get(`since${of}`) };
}

function close() {
  [page, opened, one, isGone, confirm, outcome, way, remove, isAskedTwice] = ["list", null, null, false, null, null, null, false, false];
  unfolded.clear();
}

/** Of the former login nothing stays, not even a question that waits for a yes. */
function belongsTo(name) {
  if (name === login) return;
  const last = outcome?.why?.[0] === "login" ? outcome : null;
  [login, found, repositories, merged, rareAt, find] = [name, null, null, null, 0, ""];
  close();
  outcome = last;
  kept = keptOf(name);
  if (name) keep("login", name);
}

function known() {
  const own = [found?.mine, found?.asked, found?.everything].flatMap((some) => some?.list ?? []).map((pr) => pr.repository);
  if (kept?.place) own.push(kept.place);
  const written = typed(weavr.settings().also).filter((name) => name.includes("/"));
  const counts = open();
  return [...new Set([...(repositories ?? []).map((place) => place.name), ...own, ...written])].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || (a.toLowerCase() < b.toLowerCase() ? -1 : 1));
}
/** What counts, for a search. Until the repositories are known there is nothing to look in. */
const chosen = ({ ticks, place }) => (repositories ? scope({ ticks, place, known: known(), also: weavr.settings().also }) : "");
const open = () => new Map((repositories ?? []).map((place) => [place.name, place.open]));

/** What went wrong, by the name of its words, and what `gh` said if there are none for it. */
function wrong(said) {
  if (/program .* was not found/i.test(said)) return ["noGh"];
  if (/auth login|not logged|HTTP 401/i.test(said)) return ["noLogin"];
  if (/rate limit/i.test(said)) return ["limit"];
  if (/error connecting|no such host|dial tcp|timeout|network/i.test(said)) return ["noNet"];
  return ["noAnswer", said.split("\n").find(Boolean) ?? ""];
}

async function ask(query) {
  const { out, err, code } = await weavr.exec("gh", ["api", "graphql", "-f", `query=${query}`]);
  // With a part of the answer missing `gh` fails as well, and still says the rest.
  const answer = out.trim().startsWith("{") ? JSON.parse(out) : {};
  if (!answer.data?.viewer?.login) throw new Error(err);
  return { ...answer, isWhole: code === 0 };
}

/** A fresh answer about the one that is open. */
function take(answer) {
  if (!opened) return;
  one = answer.one;
  isGone = !one;
  if (confirm && moved(confirm.shown, login, answer)) {
    outcome = { why: [moved(confirm.shown, login, answer)] };
    confirm = null;
  }
  if (one?.unknown && !isAskedTwice) {
    isAskedTwice = true;
    setTimeout(lookAtOne, SOON);
  }
}

async function look() {
  if (looking) return void (isWanted = true);
  [looking, isWanted] = [true, false];
  if (soon !== null) clearTimeout(soon);
  let again = false;
  try {
    // Only the answer says whose it is. Until then it is asked for whoever it was the last time.
    const guess = login ?? weavr.store.get("login");
    const before = recall(guess);
    const list = kept ?? keptOf(guess);
    const from = before.since ?? new Date(Date.now() - 3600000).toISOString();
    const asked = new Date(Date.now()).toISOString();
    const [scoped, looksAt] = [chosen(list), opened];
    const answer = await ask(questionOften({ since: from, also: weavr.settings().also, scope: scoped, wantsAll: list.view === "everything", open: looksAt }));
    const got = readOften(answer);
    belongsTo(got.me);
    [trouble, looked, isPart] = [null, Date.now(), !answer.isWhole];
    if (isBlocked()) return void (found = null);
    // For the news of this login it is asked with its own memory.
    again = recall(login).since !== before.since;
    if (again) return;
    found = { ...got, everything: chosen(kept) === scoped ? got.everything : null };
    if (looksAt && looksAt === opened) take(readOne(answer, opened.repository));
    tellNews(got, before, from, asked);
    if (Date.now() - rareAt > RARE) await lookRarely();
    again = kept.view === "everything" && chosen(kept) !== scoped;
  } catch (error) {
    trouble = wrong(error.message);
    if (trouble[0] === "noLogin") belongsTo(null);
  } finally {
    looking = false;
    const isUp = found && (found.mine.all > 0 || found.asked.all > 0 || found.everything?.all > 0 || opened);
    soon = setTimeout(look, again || isWanted ? 0 : isUp && trouble?.[0] !== "limit" ? OFTEN : SELDOM);
  }
}

/** The repositories and the last days change seldom. */
async function lookRarely() {
  const got = readRare(await ask(questionRare(Date.now())));
  if (got.me === login) [repositories, merged, rareAt] = [got.repositories, got.merged, Date.now()];
  else isWanted = true;
}

async function lookAtOne() {
  const asked = opened;
  if (!asked) return;
  try {
    const answer = readOne(await ask(questionOne(asked.repository, asked.number)), asked.repository);
    if (opened !== asked) return;
    if (answer.me !== login) return void look();
    trouble = null;
    take(answer);
  } catch (error) {
    if (opened === asked) trouble = wrong(error.message);
  }
}

function tellNews(got, before, from, asked) {
  const { seen, events } = news(before.seen, { open: got.mine?.list, changed: got.changed }, from);
  // A minute is asked for twice: GitHub's search learns of a change a little later.
  keep(`since ${login}`, new Date(Date.parse(asked) - 60000).toISOString());
  keep(`seen ${login}`, seen);
  if (!before.isOwn && before.seen) ["seen", "since"].forEach((key) => weavr.store.remove(key).catch(() => {}));
  // The first look at a login only learns how things are, but for what an older version knew.
  const isNews = (event) => isTicked(kept.ticks, event.repository) && (before.isOwn || before.seen?.[event.address]);
  const all = events.filter(isNews);
  tell(all);
  all.forEach(tellAgent);
  // The days are another picture now.
  if (events.some((event) => event.what === "merged")) rareAt = 0;
}

/** One notice for all of them: the app does not show a second one right after it. */
function tell(events) {
  if (!events.length || !weavr.settings().tell) return;
  const [first, ...others] = events.map((event) => sentence(event, weavr.language));
  weavr.notify(first, [...others.slice(0, TOLD), others.length > TOLD && `+${others.length - TOLD}`].filter(Boolean).join(" ")).catch(() => {});
}
function tellAgent(event) {
  const said = weavr.settings().agent && line(event);
  if (!said) return;
  const name = event.repository.split("/")[1].toLowerCase();
  const there = weavr.terminals().find((t) => t.agent && t.workspace?.toLowerCase() === name);
  if (there) weavr.send(there, said).catch(() => {});
}

let heard = null;
/** Any program can change the login. This asks the settings of `gh` on this computer, not GitHub,
 * and only starts a look: whose work it is, the answer of GitHub says. */
async function follow() {
  if (looking || trouble?.[0] === "limit") return;
  const said = await weavr.exec("gh", ["config", "get", "user", "-h", "github.com"]).catch(() => null);
  const name = said?.code === 0 ? said.out.trim() : "";
  if (looking || !name || name === heard) return;
  heard = name;
  if (name !== login) look();
}

/** The one way in which something at GitHub is changed, always from a press. `shown`: what the
 * person saw when they decided. */
async function act(what, shown, args) {
  if (busy || isBlocked()) return;
  [busy, confirm, outcome] = [true, null, null];
  const [from, of] = [login, opened];
  let result = { why: ["unasked"] };
  try {
    const answer = readOne(await ask(questionOne(shown.repository, shown.number)), shown.repository);
    const why = refusal(what, shown, from, answer);
    result = why ? { why } : { why: ["unsure"] };
    if (!why) {
      const { code, err } = await weavr.exec("gh", args);
      result = code === 0 ? { did: what.kind } : { why: ["refused"], said: err.split("\n").find(Boolean) ?? "" };
    }
  } catch (error) {
    if (result.why[0] === "unsure") result.said = error.message;
  } finally {
    busy = false;
  }
  if (opened !== of) return;
  outcome = result;
  if (result.why?.[0] !== "login") return lookAtOne();
  // What was open belongs to the former login. Why nothing happened is said all the same.
  close();
  outcome = result;
  look();
}

const said = () => {
  if (!outcome) return null;
  const { did, why, said: raw } = outcome;
  const [first, ...rest] = why ?? [];
  return { isGood: Boolean(did), words: did ? words().did[did] : [words().not[first], ...rest.map((name) => words().why[name]), raw].filter(Boolean).join(" ") };
};

const does = {
  look: () => { rareAt = 0; look(); },
  back() {
    const isStale = page === "places" && kept.view === "everything";
    close();
    if (isStale) look();
  },
  choose: () => { page = "places"; },
  open(pr) {
    close();
    [page, opened] = ["one", pr];
    lookAtOne();
  },
  view(view) {
    change({ view });
    if (view === "everything" && !found?.everything?.list) look();
  },
  place(place) {
    change({ place });
    if (found) found.everything = null;
    if (kept.view === "everything") look();
  },
  fold: (name) => change({ folds: kept.folds.includes(name) ? kept.folds.filter((one) => one !== name) : [...kept.folds, name] }),
  // What was asked for with the other ticks is not what is chosen now.
  ticks(ticks) {
    change({ ticks, place: kept.place && isTicked(ticks, kept.place) ? kept.place : null });
    if (found) found.everything = null;
  },
  tick: (name, isOn) => does.ticks(tick(kept.ticks, name, isOn)),
  tickAll: (isOn) => does.ticks(tickAll(kept.ticks, isOn, known())),
  fresh: (isOn) => does.ticks(setFresh(kept.ticks, isOn, known())),
  find: (text) => { find = text; },
  page: (address) => weavr.open(address),
  log: (address) => weavr.open(address),
  unfold: (key, isOn) => unfolded.set(key, isOn),
  way: (id) => { way = id; },
  remove: (isOn) => { remove = isOn; },
  ask(question) { [confirm, outcome] = [{ ...question, at: Date.now() }, null]; },
  no: () => { confirm = null; },
  yes() {
    if (!confirm || Date.now() - confirm.at < STEADY) return;
    const { shown, way: how, later, remove: goes } = confirm;
    act({ kind: later ? "later" : "merge" }, shown, mergeLine(shown, how, { later, remove: goes }));
  },
  update: (shown) => act({ kind: "update" }, shown, updateLine(shown)),
  again: (shown, run) => act({ kind: "again", run }, shown, againLine(shown, run)),
};

weavr.view(() =>
  draw({
    login, found, kept, known: known(), open: open(), repositories, merged, trouble, isPart, looked, looking, page, find, opened, one, isGone, unfolded, way, remove, confirm, busy,
    outcome: said(), only: only(), isBlocked: isBlocked(), words: words(), now: Date.now(),
  }, does));

weavr.on("command", (command) => command === "look" && does.look());
weavr.on("settings", look);
look();
setInterval(follow, ASIDE);
