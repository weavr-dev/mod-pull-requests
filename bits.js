// The small parts that every page of the panel has.

// Each with a sign beside its colour.
export const LOOKS = {
  failed: ["cross", "danger"], running: ["clock", "warning"], passed: ["check", "working"], none: ["pull-request", "muted"], skipped: ["right", "muted"],
  conflicts: ["cross", "danger"], changes: ["comment", "warning"], waits: ["people", "muted"], draft: ["draft", "muted"], ready: ["pull-request", "accent"],
};
export const sign = (what, size = 13) => ui.icon(LOOKS[what][0], { size, colour: LOOKS[what][1] });
export const small = (text, how = {}) => ui.text(text, { size: 11, colour: "muted", ...how });
export const note = (icon, colour, text) => ui.row({ gap: 7, align: "start" }, ui.icon(icon, { size: 14, colour }), ui.text(text, { colour, grow: true }));
export const title = (text) => ui.text(text, { size: 12, weight: "bold" });
export const where = (pr) => `${pr.repository} #${pr.number}`;
