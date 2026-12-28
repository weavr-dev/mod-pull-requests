// Which login the panel is about. No calls to Weavr here.

const isSame = (a, b) => (a ?? null) === (b ?? null) || Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
/** As `gh` writes it; GitHub makes no difference between small and capital letters. */
const inside = (logins, name) => (name ? logins.find((one) => isSame(one, name)) : undefined);

/** The login somebody typed, with or without `@`; `null` if there is none. */
export const named = (typed) => typed?.trim().replace(/^@/, "") || null;

/**
 * `accounts`: what `gh` has. `weavr`: the login that Weavr uses. `first`: the one from the settings.
 * `chosen`: the one that was chosen in the panel, `{login, by}`, which counts for as long as Weavr
 * uses the same one as then. `missing`: the one that would be shown if `gh` had it.
 */
export function whose({ accounts: { logins, active }, weavr, first, chosen }) {
  const picked = chosen && isSame(chosen.by, weavr) ? inside(logins, chosen.login) : undefined;
  if (picked) return { login: picked, missing: null };
  const wanted = [first, weavr].filter(Boolean);
  const there = wanted.map((name) => inside(logins, name)).find(Boolean);
  const login = there ?? inside(logins, active) ?? logins[0] ?? null;
  return { login, missing: wanted.length && !isSame(wanted[0], login) ? wanted[0] : null };
}
