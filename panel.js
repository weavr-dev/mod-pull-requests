// What the panel shows. It is given what is known and what a press does, and keeps nothing itself.
import { bars, checksOf, groups, isTicked, need, ring } from "./choose.js";
import { canMerge, canWait, isEarly, reasons } from "./change.js";
import { isLogin } from "./events.js";
import { days, lasted, stages } from "./github.js";

const CARDS = 60;
const MARKS = 20;
/** With so many repositories one can look for a name. */
const MANY = 10;
/** A choice holds no more; one of them is "all". */
const CHOICES = 200;
/** No repository is called so. */
const ALL = "*";

// Each with a sign beside its colour.
const LOOKS = {
  failed: ["cross", "danger"], running: ["clock", "warning"], passed: ["check", "working"], none: ["pull-request", "muted"], skipped: ["right", "muted"],
  conflicts: ["cross", "danger"], changes: ["comment", "warning"], waits: ["people", "muted"], draft: ["draft", "muted"], ready: ["pull-request", "accent"],
};
const sign = (what, size = 13) => ui.icon(LOOKS[what][0], { size, colour: LOOKS[what][1] });
const small = (text, how = {}) => ui.text(text, { size: 11, colour: "muted", ...how });
const note = (icon, colour, text) => ui.row({ gap: 7, align: "start" }, ui.icon(icon, { size: 14, colour }), ui.text(text, { colour, grow: true }));

function long(ms, words) {
  const [minutes, hours] = [Math.floor(ms / 60000), Math.floor(ms / 3600000)];
  if (minutes < 1) return `${Math.floor(ms / 1000)} ${words.s}`;
  if (hours < 1) return `${minutes} ${words.min}`;
  return hours < 48 ? `${hours} ${words.h}` : `${Math.floor(hours / 24)} ${words.d}`;
}

const where = (pr) => `${pr.repository} #${pr.number}`;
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

function card(pr, state, does) {
  const { words, now } = state;
  const [lead, level] = need(pr);
  const checks = checksOf(pr);
  return ui.column(
    { gap: 5, pad: 9, back: "raised", border: level === 0 ? LOOKS[lead][1] : "line", radius: 6, tip: pr.title, press: () => does.open(pr) },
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

function tab(what, all, { kept, words }, does) {
  const isOn = kept.view === what;
  return ui.row(
    { gap: 5, pad: 5, radius: 5, back: isOn ? "chosen" : undefined, press: () => does.view(what) },
    ui.text(words[what], { size: 12, colour: isOn ? "text" : "muted" }),
    all !== null && small(all, { weight: "bold", colour: isOn ? "text" : "muted" }),
  );
}

const EMPTY = { mine: "emptyMine", asked: "emptyAsked", everything: "emptyEverything" };

function listPage(state, does) {
  const { found, kept, known, words } = state;
  const { list, all, more, hidden } = shownIn(found[kept.view], kept);
  const ticked = known.filter((name) => isTicked(kept.ticks, name));
  const offered = [...new Set([...(kept.place ? [kept.place] : []), ...ticked])].slice(0, CHOICES - 1);
  const isAsked = kept.view !== "everything" || found.everything?.list || !ticked.length;
  // The cards of folded repositories take no room.
  let room = CARDS;
  const drawn = groups(list).map((one) => ({ ...one, list: one.list.slice(0, kept.folds.includes(one.name) ? undefined : (room -= one.list.length) < 0 ? Math.max(0, room + one.list.length) : undefined) })).filter((one) => one.list.length);
  return [
    head(list, all, state),
    ui.row({ gap: 4, wrap: true }, ["mine", "asked", "everything"].map((what) => tab(what, shownIn(found[what], kept).all, state, does))),
    known.length > 1 && ui.row(
      { gap: 6 },
      ui.column({ grow: true }, ui.choice("repository", { label: words.repository, value: kept.place ?? ALL, choices: [{ id: ALL, title: words.all }, ...offered.map((name) => ({ id: name, title: name }))], change: (id) => does.place(id === ALL ? null : id) })),
      ui.icon("filter", { label: words.choose, press: does.choose }),
    ),
    ticked.length > offered.length && small(words.cut(CHOICES - 1)),
    !isAsked && ui.text(words.first, { colour: "muted" }),
    isAsked && !list.length && note("check", "muted", kept.view === "everything" && !ticked.length ? words.noneTicked : words[EMPTY[kept.view]]),
    drawn.length === 1 && !kept.folds.includes(drawn[0].name) ? drawn[0].list.map((pr) => card(pr, state, does)) : drawn.map((one) => group(one, state, does)),
    more > 0 && small(words.more(more)),
    hidden > 0 && !kept.place && small(words.hidden(hidden)),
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

// ---- one of them ----

function job(one, { words, now }, does) {
  const time = lasted(one, now);
  return ui.row(
    { gap: 6, pad: 3, radius: 4, ...(one.address && { tip: words.log, press: () => does.log(one.address) }) },
    sign(one.state, 11),
    ui.text(one.name, { size: 12, cut: true, grow: true }),
    one.required && one.state !== "passed" && small(words.needed),
    time !== null && one.state !== "skipped" && small(long(time, words)),
  );
}

function stage(one, at, state, does) {
  const { words, busy } = state;
  const key = one.jobs[0].run ?? `- ${one.workflow}`;
  const isOpen = state.unfolded.get(key) ?? (one.state === "failed" || one.state === "running");
  return ui.column(
    { gap: 2 },
    ui.row(
      { gap: 6, pad: 3, radius: 4, press: () => does.unfold(key, !isOpen) },
      sign(one.state, 13),
      ui.text(one.workflow ?? words.others, { size: 12, weight: "bold", cut: true, grow: true }),
      small(one.jobs.length),
      ui.icon(isOpen ? "down" : "right", { size: 12 }),
    ),
    isOpen && one.jobs.map((inner) => job(inner, state, does)),
    one.again && at.write && ui.row({ pad: 3 }, ui.button(words.again, () => does.again(at, one.again), { off: Boolean(busy) })),
  );
}

function reviews({ reviews: all, waits }, words) {
  const row = (icon, colour, login, text) => ui.row({ gap: 6 }, ui.icon(icon, { size: 13, colour }), ui.text(login, { size: 12, cut: true }), small(text, { grow: true }));
  return (all.length > 0 || waits.length > 0) && ui.column(
    { gap: 4 },
    ui.text(words.reviews, { size: 12, weight: "bold" }),
    all.map(({ by, state, old }) => {
      const isYes = state === "APPROVED";
      return row(isYes ? "check" : "cross", isYes ? "working" : "warning", by ? `@${by}` : words.gone, [isYes ? words.saidYes : words.saidNo, old && words.old].filter(Boolean).join(" · "));
    }),
    waits.map((name) => row("clock", "muted", `@${name}`, words.wasAsked)),
  );
}

function question({ shown, way, later, remove }, { words }, does) {
  return ui.column(
    { gap: 7, pad: 10, back: "select", border: "accent", radius: 6 },
    ui.text((later ? words.questionLater : words.question)(shown), { weight: "bold" }),
    small([words.into(shown.base), words.ways[way], words.commit(shown.oid)].join(" · "), { colour: "text" }),
    later ? small(words.waiting) : isEarly(shown) && note("clock", "warning", words.early),
    remove && small(words.isRemoved),
    ui.row({ gap: 6, wrap: true }, ui.button(later ? words.yesLater : words.yes, does.yes, { main: true }), ui.button(words.no, does.no)),
  );
}

function merging(one, state, does) {
  const { words, busy, way, remove } = state;
  const [can, waits] = [canMerge(one), canWait(one)];
  const why = reasons(one);
  const isOver = one.state !== "open";
  const chosen = one.ways.includes(way) ? way : one.ways[0];
  const ask = (later) => does.ask({ shown: one, way: chosen, later, remove: !later && one.canRemove && remove });
  const off = { off: Boolean(busy) };
  return ui.column(
    { gap: 7 },
    can && note("check", "working", words.can),
    can && isEarly(one) && small(words.early, { colour: "warning" }),
    isOver && note(one.state === "merged" ? "merged" : "cross", "accent", words.why[one.state]),
    !can && !isOver && ui.column({ gap: 3 }, note("pause", "warning", words.cannot), why.map((name) => small(words.why[name], { colour: "text" }))),
    one.later && !isOver && note("clock", "accent", words.did.later),
    (can || waits) && one.ways.length > 1 && ui.choice("way", { label: words.way, value: chosen, choices: one.ways.map((id) => ({ id, title: words.ways[id] })), change: does.way }),
    can && one.canRemove && ui.switch(words.remove, remove, does.remove),
    can && one.removes && small(words.removes),
    (can || waits || (one.canUpdate && !isOver)) && ui.row(
      { gap: 6, wrap: true },
      can && ui.button(words.merge, () => ask(false), { main: true, ...off }),
      waits && ui.button(words.mergeLater, () => ask(true), { main: true, ...off }),
      one.canUpdate && !isOver && ui.button(words.update, () => does.update(one), off),
    ),
  );
}

function onePage(state, does) {
  const { opened, one, words, confirm, busy, now, isGone } = state;
  const pr = one ?? opened;
  const all = one ? stages(one.jobs) : [];
  return [
    ui.row({ gap: 6 }, ui.icon("back", { label: words.back, press: does.back }), small(where(pr), { cut: true, grow: true })),
    ui.text(pr.title, { size: 14, weight: "bold" }),
    small([!pr.own && words.by(who(pr, words)), words.into(pr.base), long(Math.max(0, now - pr.created), words)].filter(Boolean).join(" · ")),
    one?.labels.length > 0 && ui.row({ gap: 5, wrap: true }, ui.icon("tag", { size: 12 }), one.labels.map((name) => ui.badge(name))),
    ui.row(ui.button(words.github, () => does.page(pr.address))),
    busy && note("clock", "muted", words.working),
    isGone && note("cross", "warning", words.notThere),
    !one && !isGone && !busy && note("clock", "muted", words.first),
    one && (confirm ? question(confirm, state, does) : merging(one, state, does)),
    all.length > 0 && ui.column({ gap: 5 }, ui.line(), ui.text(words.checks, { size: 12, weight: "bold" }), all.map((inner) => stage(inner, one, state, does)), one.more > 0 && small(words.moreChecks(one.more))),
    one && reviews(one, words),
  ];
}

// ---- all of it ----

export function draw(state, does) {
  const { login, found, trouble, only, isBlocked, isPart, outcome, page, words } = state;
  const pages = { list: listPage, places: placesPage, one: onePage };
  const isShown = !isBlocked && found;
  const minutes = Math.floor((state.now - state.looked) / 60000);
  const when = state.looked ? `${words.looked} ${minutes < 1 ? words.now : `${minutes} ${words.min} ${words.ago}`}` : "";
  return ui.column(
    { grow: true },
    ui.scroll(
      { gap: 11, pad: 12 },
      isShown && page === "list" && ui.row({ gap: 6 }, ui.icon("people", { size: 13 }), ui.text(`@${login}`, { size: 12, cut: true })),
      trouble && note("cross", "warning", [words[trouble[0]], trouble[1]].filter(Boolean).join(" ")),
      isBlocked && ui.text(words.other(login, only), { colour: "warning" }),
      isBlocked && isLogin(only) && ui.text(words.change(only), { colour: "muted" }),
      outcome && note(outcome.isGood ? "check" : "cross", outcome.isGood ? "working" : "warning", outcome.words),
      isShown && isPart && small(words.part, { colour: "warning" }),
      !found && !isBlocked && !trouble && ui.text(words.first, { colour: "muted" }),
      isShown && pages[page](state, does),
    ),
    ui.line(),
    ui.row({ pad: 8, gap: 8 }, small(when, { cut: true, grow: true }), ui.button(words.look, does.look, { off: state.looking })),
  );
}
