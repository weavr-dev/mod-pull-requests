// What the panel shows. It is given what is known and what a press does, and keeps nothing itself.
import { bars, checksOf, groups, isTicked, need, ring } from "./choose.js";
import { LOOKS, note, sign, small, title, where } from "./bits.js";
import { onePage } from "./card.js";
import { offered } from "./change.js";
import { days } from "./github.js";
import { SIGNS, long } from "./story.js";
import { EVENTS, original } from "./texts.js";
import { byDay, clock } from "./told.js";

const CARDS = 60;
const MARKS = 20;
/** With so many repositories one can look for a name. */
const MANY = 10;
/** A choice holds no more; one of them is "all". */
const CHOICES = 200;
/** No repository is called so. */
const ALL = "*";

const who = (pr, words) => (pr.own ? null : (pr.by ?? words.gone));

// ---- the list ----

function marks({ marks: { failed, running, passed } }) {
  const all = [...Array(Math.min(failed, MARKS)).fill("failed"), ...Array(Math.min(running, MARKS)).fill("running"), ...Array(Math.min(passed, MARKS)).fill("passed")];
  const more = failed + running + passed - MARKS;
  return [all.slice(0, MARKS).map((what) => sign(what, 10)), more > 0 && small(`+${more}`)];
}

function reviewBadge(pr, words) {
  if (pr.review === "CHANGES_REQUESTED") return ui.badge(words.changes, { colour: "warning" });
  if (pr.review === "APPROVED" || pr.approvals > 0) return ui.badge(pr.approvals ? `${words.approved} · ${pr.approvals}` : words.approved, { colour: "working" });
  return pr.review === "REVIEW_REQUIRED" && ui.badge(words.waits);
}

function badges(pr, words) {
  const all = [pr.conflicts && ui.badge(words.conflicts, { colour: "danger" }), pr.draft && ui.badge(words.draft), reviewBadge(pr, words), pr.later && ui.badge(words.later, { colour: "accent" })].filter(Boolean);
  return all.length > 0 && ui.row({ gap: 5, wrap: true }, all);
}

/** What the other mouse button offers: only what can be done now. Whatever changes something at
 * GitHub leads into the card, where it is asked about first. */
function menu(pr, words, does) {
  const start = (what) => ({ title: words[what === "again" ? "againAll" : what], press: () => does.start(pr, what) });
  return [{ title: words.github, press: () => does.page(pr.address) }, { title: words.copy, press: () => does.copy(pr.address) }, ...offered(pr).map(start)];
}

function card(pr, state, does) {
  const { words, now } = state;
  const [lead, level] = need(pr);
  const checks = checksOf(pr);
  return ui.column(
    { gap: 5, pad: 9, back: "raised", border: level === 0 ? LOOKS[lead][1] : "line", radius: 6, tip: pr.title, press: () => does.open(pr), menu: menu(pr, words, does) },
    ui.row({ gap: 7 }, sign(lead), ui.text(pr.title, { weight: "bold", cut: true, grow: true })),
    small([where(pr), who(pr, words), long(Math.max(0, now - pr.created), words)].filter(Boolean).join(" · "), { cut: true }),
    badges(pr, words),
    checks !== "none" && ui.row({ gap: 3, wrap: true, tip: words.marks(pr.marks) }, marks(pr), small(words[checks], { colour: LOOKS[checks][1] })),
  );
}

function group({ name, list, needs }, state, does) {
  const isFolded = state.kept.folds.includes(name);
  const header = ui.row(
    { gap: 6, pad: 3, radius: 4, tip: isFolded ? state.words.unfold : state.words.fold, press: () => does.fold(name) },
    ui.icon(isFolded ? "right" : "down", { size: 12 }),
    ui.text(name, { size: 12, weight: "bold", cut: true, grow: true }),
    needs > 0 && [ui.icon("bell", { size: 12, colour: "warning" }), small(needs, { colour: "warning" })],
    small(list.length),
  );
  return ui.column({ gap: 6 }, header, !isFolded && list.map((pr) => card(pr, state, does)));
}

function head(list, all, { kept, merged, words, now }) {
  const sum = ring(list);
  const kinds = Object.keys(sum).filter((what) => sum[what] > 0);
  const colour = (what) => LOOKS[what][1];
  const isChosen = (name) => isTicked(kept.ticks, name) && (!kept.place || kept.place === name);
  const history = merged ? bars(merged, days(now), isChosen) : [];
  const together = history.reduce((n, one) => n + one.count, 0);
  const needs = list.filter((pr) => need(pr)[1] === 0).length;
  return [
    list.length > 0 && ui.row(
      { gap: 12 },
      ui.ring(kinds.map((what) => ({ value: sum[what], colour: colour(what), label: words[what] })), { size: 68, text: String(all) }),
      ui.column({ grow: true, gap: 3 }, kinds.map((what) => ui.row({ gap: 6 }, sign(what, 11), small(`${sum[what]}`, { colour: "text", weight: "bold" }), small(words[what], { cut: true, grow: true })))),
    ),
    list.length > 0 && kept.view === "mine" && (needs ? note("bell", "warning", words.needs(needs)) : note("check", "muted", words.calm)),
    together > 0 && ui.column(
      { gap: 3 },
      small(words.merged(together)),
      ui.bars(history.map(({ day, month, count }) => ({ value: count, colour: "accent", label: `${day} ${words.months[month]}` })), { height: 26 }),
    ),
  ];
}

/** The number in it is what is shown; GitHub may have more than it was asked for. */
function shownIn(found, kept) {
  if (!found) return { list: [], all: null, more: 0, hidden: 0 };
  const isChosen = (pr) => isTicked(kept.ticks, pr.repository) && (!kept.place || kept.place === pr.repository);
  const list = found.list?.filter(isChosen) ?? [];
  const more = found.list && !kept.place ? Math.max(0, found.all - found.list.length) : 0;
  return { list, all: found.list ? list.length + more : found.all, more, hidden: (found.list ?? []).filter((pr) => !isTicked(kept.ticks, pr.repository)).length };
}

function tab(what, all, { kept, words, told }, does) {
  const isOn = kept.view === what;
  const fresh = what === "told" && !isOn ? told.filter((one) => one.isNew && isShown(one, kept)).length : 0;
  return ui.row(
    { gap: 5, pad: 5, radius: 5, back: isOn ? "chosen" : undefined, press: () => does.view(what) },
    ui.text(words[what], { size: 12, colour: isOn ? "text" : "muted" }),
    all !== null && small(all, { weight: "bold", colour: isOn ? "text" : "muted" }),
    fresh > 0 && [ui.icon("bell", { size: 12, colour: "warning" }), small(fresh, { weight: "bold", colour: "warning" })],
  );
}

// ---- what was told ----

const FAILED = LOOKS.failed;
const isShown = (one, kept) => isTicked(kept.ticks, one.repository) && (!kept.place || kept.place === one.repository);

function toldRow(one, { says, words }, does) {
  const [icon, colour] = SIGNS[one.what] ?? FAILED;
  return ui.row(
    {
      gap: 7, pad: 7, radius: 6, align: "start", back: one.isNew ? "raised" : undefined, border: one.isNew ? "accent" : undefined, tip: one.title, press: () => does.open(one),
      menu: [{ title: words.github, press: () => does.page(one.address) }, { title: words.copy, press: () => does.copy(one.address) }],
    },
    ui.icon(icon, { size: 13, colour }),
    ui.column({ grow: true, gap: 2 }, ui.text(says(one), { size: 12, weight: one.isNew ? "bold" : undefined }), small(one.title, { cut: true })),
    small(clock(one.at)),
  );
}

function toldPart(state, does) {
  const { told, kept, words, now } = state;
  const name = ({ ago, day, month, year }) => [words.today, words.yesterday][ago] ?? [day, words.months[month], year].filter(Boolean).join(" ");
  const days = byDay(told.filter((one) => isShown(one, kept)), now);
  if (!days.length) return note("bell", "muted", words.emptyTold);
  return days.map((day) => ui.column({ gap: 4 }, small(name(day), { weight: "bold" }), day.list.map((one) => toldRow(one, state, does))));
}

const EMPTY = { mine: "emptyMine", asked: "emptyAsked", everything: "emptyEverything" };

/** The cards of the chosen view. */
function openPart({ list, more, hidden }, ticked, state, does) {
  const { found, kept, words } = state;
  const isAsked = kept.view !== "everything" || found.everything?.list || !ticked.length;
  // The cards of folded repositories take no room.
  let room = CARDS;
  const drawn = groups(list).map((one) => ({ ...one, list: one.list.slice(0, kept.folds.includes(one.name) ? undefined : (room -= one.list.length) < 0 ? Math.max(0, room + one.list.length) : undefined) })).filter((one) => one.list.length);
  return [
    !isAsked && ui.text(words.first, { colour: "muted" }),
    isAsked && !list.length && note("check", "muted", kept.view === "everything" && !ticked.length ? words.noneTicked : words[EMPTY[kept.view]]),
    drawn.length === 1 && !kept.folds.includes(drawn[0].name) ? drawn[0].list.map((pr) => card(pr, state, does)) : drawn.map((one) => group(one, state, does)),
    more > 0 && small(words.more(more)),
    hidden > 0 && !kept.place && small(words.hidden(hidden)),
  ];
}

function listPage(state, does) {
  const { found, kept, known, words } = state;
  const isTold = kept.view === "told";
  const shown = shownIn(found?.[kept.view], kept);
  const ticked = known.filter((name) => isTicked(kept.ticks, name));
  const offered = [...new Set([...(kept.place ? [kept.place] : []), ...ticked])].slice(0, CHOICES - 1);
  return [
    !isTold && head(shown.list, shown.all, state),
    ui.row({ gap: 4, wrap: true }, ["mine", "asked", "everything", "told"].map((what) => tab(what, shownIn(found?.[what], kept).all, state, does))),
    known.length > 1 && ui.row(
      { gap: 6 },
      ui.column({ grow: true }, ui.choice("repository", { label: words.repository, value: kept.place ?? ALL, choices: [{ id: ALL, title: words.all }, ...offered.map((name) => ({ id: name, title: name }))], change: (id) => does.place(id === ALL ? null : id) })),
      ui.icon("filter", { label: words.choose, press: does.choose }),
    ),
    ticked.length > offered.length && small(words.cut(CHOICES - 1)),
    isTold ? toldPart(state, does) : openPart(shown, ticked, state, does),
  ];
}

// ---- which repositories count ----

function placesPage({ kept, known, open, find, repositories, words }, does) {
  const fitting = known.filter((name) => name.toLowerCase().includes(find.trim().toLowerCase()));
  const title = ui.text(words.choose, { weight: "bold", cut: true, grow: true });
  return [
    ui.row({ gap: 6 }, ui.icon("back", { label: words.back, press: does.back }), title),
    small(words.chooseWhat),
    ui.switch(words.fresh, kept.ticks.fresh, does.fresh),
    ui.row({ gap: 6, wrap: true }, ui.button(words.tickAll, () => does.tickAll(true)), ui.button(words.tickNone, () => does.tickAll(false))),
    known.length > MANY && ui.field("find a repository", { label: words.find, hint: words.find, change: does.find }),
    ui.line(),
    !repositories && small(words.askingPlaces),
    fitting.map((name) => ui.switch(`${name} · ${open.get(name) ?? 0}`, isTicked(kept.ticks, name), (isOn) => does.tick(name, isOn))),
  ];
}

// ---- ready texts ----

function textPart(key, { own, typing, fields, words }, does) {
  const names = ["{repository}", "{number}", ...(key === "task" ? [] : ["{who}"])];
  const together = `${names.slice(0, -1).join(", ")} ${words.and} ${names.at(-1)}`;
  const why = typing[key];
  return ui.column(
    { gap: 4 },
    title(words.textOf[key]),
    ui.field(`text ${key} ${fields}`, { wrap: true, label: words.textOf[key], value: own[key] ?? original(key, words), change: (text) => does.text(key, text) }),
    Boolean(why) && note("cross", "warning", typeof words.textNot[why] === "function" ? words.textNot[why](together) : words.textNot[why]),
    // The field is one line; all of it stands here.
    key === "task" && [small(own.task ?? original("task", words), { colour: "text" }), small(words.textsWords(together)), small(words.textsCare)],
    Boolean(own[key] || why) && ui.row(ui.button(words.textsBack, () => does.original(key))),
  );
}

const textsPage = (state, does) => [
  ui.row({ gap: 6 }, ui.icon("back", { label: state.words.back, press: does.back }), ui.text(state.words.texts, { weight: "bold", cut: true, grow: true })),
  small(state.words.textsWhat),
  textPart("task", state, does),
  ui.line(),
  small(state.words.textsLine), small(state.words.textsWords("{repository}, {number}, {who}")),
  EVENTS.map((key) => textPart(key, state, does)),
];

// ---- all of it ----

/** Whose work this is. With several logins one can be chosen; what is remembered is of each. */
function account({ login, logins, missing, words }, does) {
  return [
    login && ui.row(
      { gap: 6 },
      ui.icon("people", { size: 13 }),
      logins.length > 1
        ? ui.column({ grow: true }, ui.choice("account", { label: words.account, value: login, choices: logins.map((name) => ({ id: name, title: `@${name}` })), change: does.account }))
        : ui.text(`@${login}`, { size: 12, cut: true }),
    ),
    missing && small(words.missing(missing), { colour: "warning" }),
  ];
}

export function draw(state, does) {
  const { found, trouble, isPart, outcome, page, words } = state;
  // The history is here, whatever GitHub says.
  const isTold = page === "list" && state.login && state.kept.view === "told";
  const pages = { list: listPage, places: placesPage, one: onePage, texts: textsPage };
  const minutes = Math.floor((state.now - state.looked) / 60000);
  const when = state.looked ? `${words.looked} ${minutes < 1 ? words.now : `${minutes} ${words.min} ${words.ago}`}` : "";
  return ui.column(
    { grow: true },
    ui.scroll(
      { gap: 11, pad: 12 },
      page === "list" && account(state, does),
      trouble && note("cross", "warning", [words[trouble[0]], trouble[1]].filter(Boolean).join(" ")),
      outcome && note(outcome.isGood ? "check" : "cross", outcome.isGood ? "working" : "warning", outcome.words),
      found && isPart && small(words.part, { colour: "warning" }),
      !found && !trouble && !isTold && page !== "texts" && ui.text(words.first, { colour: "muted" }),
      (found || isTold || page === "texts") && pages[page](state, does),
    ),
    ui.line(),
    ui.row({ pad: 8, gap: 8 }, small(when, { cut: true, grow: true }), ui.icon("settings", { label: words.texts, press: does.texts }), ui.button(words.look, does.look, { off: state.looking })),
  );
}
