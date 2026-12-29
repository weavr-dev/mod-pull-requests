// Asks GitHub through `gh`, which its owner has logged in: this mod never sees the key. Every start
// of `gh` is for the one login that is shown. What is asked and how it is read is in `github.js`,
// what may be changed in `change.js`. Nothing at GitHub is changed without a press, and right before
// it everything that was shown is looked at once more.
import { named, whose } from "./account.js";
import { againLine, canAsk, canMerge, canReady, draftLine, failedRuns, moved, mergeLine, peopleLine, refusal, updateLine } from "./change.js";
import { ALL_NEW, isTicked, scope, setFresh, tick, tickAll } from "./choose.js";
import { line, news, sentence } from "./events.js";
import { questionOften, questionOne, questionRare, readOften, readOne, readRare, typed } from "./github.js";
import { NEW, options, task } from "./hand.js";
import { draw } from "./panel.js";
import { remember } from "./told.js";
import { original, problem, usable } from "./texts.js";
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

/** What `gh` has, and whether that has to be asked again. */
let accounts = null;
let isStale = true;
/** Whose all of this is, and the login that would be here if `gh` had it. */
let login = null;
let missing = null;
let kept = null;
let found = null;
/** What its owner was told of this login. */
let told = [];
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

/** What its owner says in the place of our texts, for every account. */
let own = usable(weavr.store.get("texts"));
/** What somebody typed there and cannot be used; and a number, so that a field begins anew. */
let typing = {};
let fields = 0;

let page = "list";
let find = "";
let opened = null;
let one = null;
let isGone = false;
let isAskedTwice = false;
/** What was pressed on the card, until GitHub said how things are. */
let wanted = null;
let form = null;
const picks = new Set();
let personFind = "";
/** To whom it goes, and what is said; and how that went. */
let hand = null;
let hands = 0;
let handed = null;
const unfolded = new Map();
let way = null;
let remove = false;
/** What the person is asked before it is merged. */
let confirm = null;
let busy = false;
/** The words are looked up when it is drawn: the language can change. */
let outcome = null;

const first = () => named(weavr.settings().only);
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
  [wanted, form, hand, handed, personFind] = [null, null, null, null, ""];
  unfolded.clear();
  picks.clear();
}

/** Of the former login nothing stays, not even a question that waits for a yes. */
function belongsTo(name) {
  if (name === login) return;
  [login, found, repositories, merged, rareAt, looked, find] = [name, null, null, null, 0, 0, ""];
  close();
  kept = keptOf(name);
  told = name ? weavr.store.get(`told ${name}`, []) : [];
}

const wouldBe = (chosen) => whose({ accounts, weavr: weavr.login(), first: first(), chosen });
function decide() {
  if (!accounts) return;
  const is = wouldBe(weavr.store.get("account"));
  missing = is.missing;
  belongsTo(is.login);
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
  if (/auth login|not logged|no such login|HTTP 401/i.test(said)) return ["noLogin"];
  if (/rate limit/i.test(said)) return ["limit"];
  if (/error connecting|no such host|dial tcp|timeout|network/i.test(said)) return ["noNet"];
  return ["noAnswer", said.split("\n").find(Boolean) ?? ""];
}

/** `as`: for which login. The answer says whose it is, and only that is believed. */
async function ask(query, as) {
  const { out, err, code } = await weavr.exec("gh", ["api", "graphql", "-f", `query=${query}`], { as });
  // With a part of the answer missing `gh` fails as well, and still says the rest.
  const answer = out.trim().startsWith("{") ? JSON.parse(out) : {};
  const by = answer.data?.viewer?.login;
  if (!by) throw new Error(err);
  if (by.toLowerCase() !== as.toLowerCase()) throw new Error("not logged in as the one that is shown");
  return { ...answer, isWhole: code === 0 };
}

/** A fresh answer about the one that is open. */
function take(answer) {
  if (!opened) return;
  one = answer.one;
  isGone = !one;
  const why = confirm && moved(confirm.shown, login, answer, confirm.kind);
  if (why) [outcome, confirm] = [{ why: [why] }, null];
  const isSoon = one?.unknown && !isAskedTwice;
  if (isSoon) {
    isAskedTwice = true;
    setTimeout(lookAtOne, SOON);
  }
  if (!one || !wanted || (wanted === "merge" && isSoon)) return;
  const what = wanted;
  wanted = null;
  begin(what);
}

/** Leads to a question or a form; where it cannot be done, it is said why. */
function begin(what) {
  [confirm, form, outcome] = [null, null, null];
  if (what === "agent") return beginHand();
  if (!one) return void (wanted = what);
  const cannot = (why) => { outcome = { why: [why] }; };
  if (what === "people") return canAsk(one) ? void (form = "people") : cannot("noPeople");
  if (what === "ready") return canReady(one) ? question({ kind: "ready" }) : cannot("noReady");
  if (what === "again") return failedRuns(one).length ? question({ kind: "again", runs: failedRuns(one) }) : cannot("noAgain");
  // Why it cannot be merged stands there without this.
  if (canMerge(one)) question({ kind: "merge", way: one.ways[0], remove: false });
}
function question(about) { confirm = { shown: one, ...about, at: Date.now() }; }

const nowFor = (chosen) => ({ ...chosen, ...options(chosen, { terminals: weavr.terminals(), agents: weavr.agents(), open: weavr.workspace(), repository: opened.repository }) });
function beginHand() {
  const text = task(opened, words(), own);
  hand = { id: ++hands, to: NEW, agent: kept.agent, place: null, text, first: text };
  form = "agent";
}
/** Weavr shows the line and where it goes before anything happens, unless its owner chose otherwise. */
async function handOver() {
  const { to, agent, place, text } = nowFor(hand);
  if (to === null) return;
  const is = { state: "asked" };
  [handed, form] = [is, null];
  if (to === NEW) change({ agent });
  try {
    await (to === NEW ? weavr.start({ agent, workspace: place, name: words().taskName(opened.number), task: text }) : weavr.send(to, text));
    is.state = "done";
  } catch (error) {
    [is.state, is.said] = ["not", error.message];
  }
}

async function look() {
  if (looking) return void (isWanted = true);
  [looking, isWanted] = [true, false];
  if (soon !== null) clearTimeout(soon);
  let again = false;
  try {
    if (isStale) {
      accounts = await weavr.logins();
      isStale = false;
      decide();
    }
    if (!login) return void (trouble = ["noLogin"]);
    const [as, before, list] = [login, recall(login), kept];
    const from = before.since ?? new Date(Date.now() - 3600000).toISOString();
    const asked = new Date(Date.now()).toISOString();
    const [scoped, looksAt] = [chosen(list), opened];
    const answer = await ask(questionOften({ since: from, also: weavr.settings().also, scope: scoped, wantsAll: list.view === "everything", open: looksAt }), as);
    if (login !== as) return void (isWanted = true);
    const got = readOften(answer);
    [trouble, looked, isPart] = [null, Date.now(), !answer.isWhole];
    found = { ...got, everything: chosen(kept) === scoped ? got.everything : null };
    if (looksAt && looksAt === opened) take(readOne(answer, opened.repository));
    tellNews(got, before, from, asked);
    if (Date.now() - rareAt > RARE) await lookRarely(as);
    again = kept.view === "everything" && chosen(kept) !== scoped;
  } catch (error) {
    trouble = wrong(error.message);
    if (trouble[0] === "noLogin") [found, isStale] = [null, true];
  } finally {
    looking = false;
    const isUp = found && (found.mine.all > 0 || found.asked.all > 0 || found.everything?.all > 0 || opened);
    soon = setTimeout(look, again || isWanted ? 0 : isUp && trouble?.[0] !== "limit" ? OFTEN : SELDOM);
  }
}

/** The repositories and the last days change seldom. */
async function lookRarely(as) {
  const got = readRare(await ask(questionRare(Date.now()), as));
  if (login === as) [repositories, merged, rareAt] = [got.repositories, got.merged, Date.now()];
  else isWanted = true;
}

async function lookAtOne() {
  const asked = opened;
  if (!asked) return;
  try {
    const answer = readOne(await ask(questionOne(asked.repository, asked.number), login), asked.repository);
    if (opened !== asked) return;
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
  if (all.length) keepTold(remember(told, all, Date.now()));
  tell(all);
  all.forEach(tellAgent);
  // The days are another picture now.
  if (events.some((event) => event.what === "merged")) rareAt = 0;
}

function keepTold(list) {
  told = list;
  keep(`told ${login}`, told);
}

/** One notice for all of them: the app does not show a second one right after it. */
function tell(events) {
  if (!events.length || !weavr.settings().tell) return;
  const [first, ...others] = events.map((event) => sentence(event, words(), own));
  weavr.notify(first, [...others.slice(0, TOLD), others.length > TOLD && `+${others.length - TOLD}`].filter(Boolean).join(" ")).catch(() => {});
}
function tellAgent(event) {
  const said = weavr.settings().agent && line(event, own);
  if (!said) return;
  const name = event.repository.split("/")[1].toLowerCase();
  const there = weavr.terminals().find((t) => t.agent && t.workspace?.toLowerCase() === name);
  if (there) weavr.send(there, said).catch(() => {});
}

let heard = null;
/** Any program can log in or out, or change the active one. This asks the settings of `gh` on this
 * computer, not GitHub, and only starts a look, which then asks for the logins. */
async function follow() {
  if (looking || trouble?.[0] === "limit") return;
  const said = await weavr.exec("gh", ["config", "get", "user", "-h", "github.com"]).catch(() => null);
  const name = said?.code === 0 ? said.out.trim() : "";
  if (looking || !name || name === heard) return;
  heard = name;
  if (name === accounts?.active) return;
  isStale = true;
  look();
}

/** The one way in which something at GitHub is changed, always from a press. `shown`: what the
 * person saw when they decided. `lines`: for `gh`, one after the other. */
async function act(what, shown, lines) {
  if (busy) return;
  [busy, confirm, form, outcome] = [true, null, null, null];
  const [as, of] = [login, opened];
  let result = { why: ["unasked"] };
  try {
    const answer = readOne(await ask(questionOne(shown.repository, shown.number), as), shown.repository);
    const why = login === as ? refusal(what, shown, as, answer) : ["login"];
    result = why ? { why } : { why: ["unsure"] };
    for (let at = 0; !why && at < lines.length; at += 1) {
      result = { why: ["unsure"] };
      const { code, err } = await weavr.exec("gh", lines[at], { as });
      result = code === 0 ? { did: what.kind } : { why: [at ? "part" : "refused"], said: err.split("\n").find(Boolean) ?? "" };
      if (code !== 0) break;
    }
  } catch (error) {
    if (result.why?.[0] === "unsure") result.said = error.message;
  } finally {
    busy = false;
  }
  // What was open belonged to the former login. Why nothing happened is said all the same.
  if (opened === of || result.why?.[0] === "login") outcome = result;
  if (opened === of) lookAtOne();
}

const said = () => {
  if (!outcome) return null;
  const { did, why, said: raw } = outcome;
  const [first, ...rest] = why ?? [];
  return { isGood: Boolean(did), words: did ? words().did[did] : [words().not[first], ...rest.map((name) => words().why[name]), raw].filter(Boolean).join(" ") };
};

const does = {
  look: () => { [rareAt, isStale] = [0, true]; look(); },
  /** It counts until Weavr uses another account. What is so without a choice needs none. */
  account(name) {
    const isUsual = wouldBe(null).login === name;
    (isUsual ? weavr.store.remove("account") : weavr.store.set("account", { login: name, by: weavr.login() })).catch(() => {});
    decide();
    look();
  },
  back() {
    const isStale = page === "places" && kept.view === "everything";
    close();
    if (isStale) look();
  },
  choose: () => { page = "places"; },
  texts() {
    close();
    [page, typing] = ["texts", {}];
    fields += 1;
  },
  text(key, text) {
    const why = problem(key, text);
    typing = { ...typing, [key]: why };
    if (why) return;
    own = usable({ ...own, [key]: text === original(key, words()) ? "" : text });
    keep("texts", own);
  },
  original(key) {
    fields += 1;
    does.text(key, "");
  },
  open(pr) {
    close();
    [page, opened] = ["one", pr];
    lookAtOne();
  },
  /** From the menu of a card: inside, with the question already asked. */
  start(pr, what) {
    does.open(pr);
    begin(what);
  },
  begin,
  copy: (address) => weavr.copy(address).then(() => { outcome = { did: "copied" }; }, () => {}),
  pick: (name, isOn) => { if (isOn) picks.add(name); else picks.delete(name); },
  findPerson: (text) => { personFind = text; },
  askPeople(shown) {
    const people = shown.people.map((person) => person.login).filter((name) => picks.has(name));
    if (!people.length) return;
    picks.clear();
    act({ kind: "people", people }, shown, [peopleLine(shown, people)]);
  },
  hand: (more) => { hand = { ...hand, ...more }; },
  handOver,
  toDraft: (shown) => act({ kind: "draft" }, shown, [draftLine(shown, true)]),
  view(view) {
    // Whoever leaves the history has seen it.
    if (kept.view === "told" && view !== "told" && told.some((one) => one.isNew)) keepTold(told.map((one) => ({ ...one, isNew: false })));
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
  ask(about) { [outcome, form] = [null, null]; question(about); },
  no: () => { [confirm, form] = [null, null]; },
  yes() {
    if (!confirm || Date.now() - confirm.at < STEADY) return;
    const { kind, shown, runs, way: how, remove: goes } = confirm;
    if (kind === "ready") return act({ kind }, shown, [draftLine(shown, false)]);
    if (kind === "again") return act({ kind, runs }, shown, runs.map((run) => againLine(shown, run)));
    return act({ kind }, shown, [mergeLine(shown, how, { later: kind === "later", remove: goes })]);
  },
  update: (shown) => act({ kind: "update" }, shown, [updateLine(shown)]),
  again: (shown, run) => act({ kind: "again", runs: [run] }, shown, [againLine(shown, run)]),
};

weavr.view(() =>
  draw({
    login, logins: accounts?.logins ?? [], missing, found, kept, told, own, typing, fields, says: (event) => sentence(event, words(), own), known: known(), open: open(), repositories, merged, trouble, isPart, looked, looking, page, find,
    opened, one, isGone, unfolded, way, remove, confirm, busy, form, picks, personFind, handed, hand: form === "agent" ? nowFor(hand) : null,
    outcome: said(), words: words(), now: Date.now(),
  }, does));

weavr.on("command", (command) => command === "look" && does.look());
let was = first();
weavr.on("settings", () => {
  // Who names one there means that one, whatever was chosen in the panel.
  if (first() !== was) weavr.store.remove("account").catch(() => {});
  was = first();
  decide();
  look();
});
weavr.on("login", () => {
  decide();
  // It may have been added to `gh` just now.
  if (missing) isStale = true;
  look();
});
look();
setInterval(follow, ASIDE);
