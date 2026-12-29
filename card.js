// One pull request, opened: what it is and waits for, what can be done, its checks and its history.
import { note, sign, small, title, where } from "./bits.js";
import { canAsk, canDraft, canMerge, canReady, canWait, failedRuns, isEarly, reasons } from "./change.js";
import { lasted, PEOPLE, stages } from "./github.js";
import { LONGEST, NEW } from "./hand.js";
import { happened, long, sentences } from "./story.js";

/** With so many people one can look for a name. */
const MANY = 8;
/** So many lines of its history are seen at first. */
const LAST = 5;

/** What is asked or chosen before something happens. */
const box = (...of) => ui.column({ gap: 7, pad: 10, back: "select", border: "accent", radius: 6 }, ...of);

// ---- checks and reviews ----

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
    title(words.reviews),
    all.map(({ by, state, old }) => {
      const isYes = state === "APPROVED";
      return row(isYes ? "check" : "cross", isYes ? "working" : "warning", by ? `@${by}` : words.gone, [isYes ? words.saidYes : words.saidNo, old && words.old].filter(Boolean).join(" · "));
    }),
    waits.map((name) => row("clock", "muted", `@${name}`, words.wasAsked)),
  );
}

// ---- what is asked first ----

function question({ kind, shown, way, remove }, { words }, does) {
  const at = where(shown);
  const answers = (yes) => ui.row({ gap: 6, wrap: true }, ui.button(yes, does.yes, { main: true }), ui.button(words.no, does.no));
  const ask = (text) => ui.text(text, { weight: "bold" });
  if (kind === "ready") return box(ask(words.readyFor(at)), small(words.readyWhat), answers(words.yesReady));
  if (kind === "again") return box(ask(words.againFor(at)), answers(words.yesAgain));
  const isLater = kind === "later";
  return box(
    ask((isLater ? words.questionLater : words.question)(shown)),
    small([words.into(shown.base), words.ways[way], words.commit(shown.oid)].join(" · "), { colour: "text" }),
    isLater ? small(words.waiting) : isEarly(shown) && note("clock", "warning", words.early),
    remove && small(words.isRemoved),
    answers(isLater ? words.yesLater : words.yes),
  );
}

function peopleForm(one, { words, picks, personFind, busy }, does) {
  const fitting = one.people.filter(({ login }) => login.toLowerCase().includes(personFind.trim().toLowerCase()));
  const picked = one.people.filter(({ login }) => picks.has(login)).length;
  return box(
    ui.text(words.peopleFor(where(one)), { weight: "bold" }),
    !one.people.length && small(words.peopleNone),
    one.people.length > MANY && ui.field("find a person", { label: words.findPerson, hint: words.findPerson, change: does.findPerson }),
    fitting.map(({ login, again }) => ui.switch(again ? `@${login} · ${words.askAgain}` : `@${login}`, picks.has(login), (isOn) => does.pick(login, isOn))),
    one.isCut && small(words.peopleCut(PEOPLE)),
    ui.row({ gap: 6, wrap: true }, ui.button(picked ? words.askThem(picked) : words.askNobody, () => does.askPeople(one), { main: true, off: Boolean(busy) || !picked }), ui.button(words.no, does.no)),
  );
}

function agentForm(pr, one, { words, hand }, does) {
  const { to, agent, place, running, agents, places, canStart } = hand;
  const isNew = to === NEW;
  const targets = [...(canStart ? [{ id: NEW, title: words.newTerminal }] : []), ...running.map((t) => ({ id: t.id, title: [t.workspace, t.name].filter(Boolean).join(" · ") }))].slice(0, 200);
  const no = ui.button(words.no, does.no);
  if (to === null) return box(ui.text(words.agentFor(where(pr)), { weight: "bold" }), small(agents.length ? words.noWorkspace : words.noAgent), ui.row(no));
  const isGood = hand.text.trim() !== "" && hand.text.length <= LONGEST;
  return box(
    ui.text(words.agentFor(where(pr)), { weight: "bold" }),
    ui.choice("hand to", { label: words.agentTo, value: to, choices: targets, change: (id) => does.hand({ to: id }) }),
    isNew && ui.choice("which agent", { label: words.which, value: agent, choices: agents.map(({ id, name }) => ({ id, title: name })), change: (id) => does.hand({ agent: id }) }),
    isNew && ui.choice("in which workspace", { label: words.inWhich, value: place, choices: places.slice(0, 200).map((name) => ({ id: name, title: name })), change: (id) => does.hand({ place: id }) }),
    small(words.agentLine),
    ui.field(`line ${hand.id}`, { wrap: true, label: words.agentLine, value: hand.first, change: (text) => does.hand({ text }) }),
    small(hand.text, { colour: "text" }),
    ui.row(ui.button(words.changeText, does.texts)),
    one?.isStranger && note("people", "warning", words.stranger),
    ui.row({ gap: 6, wrap: true }, ui.button(words.handOver, does.handOver, { main: true, off: !isGood }), no),
  );
}

const HANDED = { asked: ["clock", "muted"], done: ["check", "working"], not: ["cross", "warning"] };
const handedNote = ({ state, said }, words) => note(...HANDED[state], [words.handed[state], said].filter(Boolean).join(" "));

/** Each leads to a question or a form, but for what can be taken back with one press. */
function actions(pr, one, { words, busy }, does) {
  const off = { off: Boolean(busy) };
  return ui.row(
    { gap: 6, wrap: true },
    ui.button(words.github, () => does.page(pr.address)),
    one && canAsk(one) && ui.button(words.people, () => does.begin("people"), off),
    ui.button(words.agent, () => does.begin("agent")),
    one && canReady(one) && ui.button(words.ready, () => does.begin("ready"), off),
    one && canDraft(one) && ui.button(words.toDraft, () => does.toDraft(one), off),
    one && failedRuns(one).length > 1 && ui.button(words.againAll, () => does.begin("again"), off),
  );
}

function merging(one, state, does) {
  const { words, busy, way, remove } = state;
  const [can, waits] = [canMerge(one), canWait(one)];
  const why = reasons(one);
  const isOver = one.state !== "open";
  const chosen = one.ways.includes(way) ? way : one.ways[0];
  const ask = (later) => does.ask({ kind: later ? "later" : "merge", shown: one, way: chosen, remove: !later && one.canRemove && remove });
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

// ---- what happened ----

function historyPart({ history: { lines, older } }, { words, now, unfolded }, does) {
  const isWhole = unfolded.get("history") ?? false;
  const shown = isWhole || lines.length <= LAST + 1 ? lines : lines.slice(0, LAST);
  return ui.column(
    { gap: 4 },
    ui.line(),
    title(words.history),
    shown.map((line) => {
      const { icon, colour, by, text, ago } = happened(line, words, now);
      return ui.row({ gap: 6, align: "start" }, ui.icon(icon, { size: 13, colour }), ui.text(`${by} ${text}`, { size: 12, grow: true }), small(ago));
    }),
    shown.length < lines.length && ui.row(ui.button(words.moreHistory(lines.length - shown.length), () => does.unfold("history", true))),
    shown.length === lines.length && older > 0 && small(words.olderHistory(older)),
  );
}

// ---- all of it ----

function what(one, state, does) {
  const { form, confirm } = state;
  if (confirm) return question(confirm, state, does);
  if (form === "people") return peopleForm(one, state, does);
  return merging(one, state, does);
}

export function onePage(state, does) {
  const { opened, one, words, busy, now, isGone, login, logins, form, handed } = state;
  const pr = one ?? opened;
  const all = one ? stages(one.jobs) : [];
  return [
    ui.row({ gap: 6 }, ui.icon("back", { label: words.back, press: does.back }), small(where(pr), { cut: true, grow: true }), logins.length > 1 && small(`@${login}`, { cut: true })),
    ui.text(pr.title, { size: 14, weight: "bold" }),
    one ? sentences(one, words, now).map((text, i) => ui.text(text, { size: 12, colour: i ? "text" : "muted" })) : pr.base && small([words.into(pr.base), long(Math.max(0, now - pr.created), words)].join(" · ")),
    one?.labels.length > 0 && ui.row({ gap: 5, wrap: true }, ui.icon("tag", { size: 12 }), one.labels.map((name) => ui.badge(name))),
    actions(pr, one, state, does),
    busy && note("clock", "muted", words.working),
    isGone && note("cross", "warning", words.notThere),
    !one && !isGone && !busy && note("clock", "muted", words.first),
    form === "agent" && agentForm(pr, one, state, does),
    handed && handedNote(handed, words),
    one && what(one, state, does),
    all.length > 0 && ui.column({ gap: 5 }, ui.line(), title(words.checks), all.map((inner) => stage(inner, one, state, does)), one.more > 0 && small(words.moreChecks(one.more))),
    one && reviews(one, words),
    one && historyPart(one, state, does),
  ];
}
