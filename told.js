// What its owner was told, kept so that it can be read later. No calls to Weavr here.
export const MOST = 200;
/** Of a title, which strangers write. */
const LETTERS = 200;

/** `list` with these on top: by when it happened, and with no time of its own that is now. */
export function remember(list, events, now) {
  const added = events.map(({ repository, number, address, title, what, by, at }) => ({
    repository, number, address, title: title.slice(0, LETTERS), what, by: by ?? null, at: Math.min(now, Date.parse(at ?? "") || now), isNew: true,
  }));
  return [...added, ...list].sort((a, b) => b.at - a.at).slice(0, MOST);
}

/** By day, today first. `ago`: how many days; `year` only if it is another one. */
export function byDay(list, now) {
  const midnight = (time, back = 0) => {
    const date = new Date(time);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() - back).getTime();
  };
  const days = new Map();
  for (const one of list) {
    const from = midnight(one.at);
    if (!days.has(from)) days.set(from, []);
    days.get(from).push(one);
  }
  return [...days].map(([from, list]) => {
    const date = new Date(from);
    const year = date.getFullYear();
    return { ago: from === midnight(now) ? 0 : from === midnight(now, 1) ? 1 : 2, day: date.getDate(), month: date.getMonth(), year: year === new Date(now).getFullYear() ? null : year, list };
  });
}

export function clock(time) {
  const date = new Date(time);
  return [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
}
