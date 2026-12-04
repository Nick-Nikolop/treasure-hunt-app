/**
 * The next hunt is kept secret: its name and theme are shown nowhere on the public site.
 * Its pages live under a neutral path and show a «Έρχεται σύντομα» screen to everyone except admins.
 * Flip NEXT_HUNT_OPEN to true on reveal day to open the real pages to every visitor.
 */
export const NEXT_HUNT_OPEN: boolean = false

export const NEXT_HUNT_PATH = "/next-hunt"
/** The real hunt page (admins only). Its code must stay out of every public route. */
export const NEXT_HUNT_PREVIEW_PATH = `${NEXT_HUNT_PATH}/preview`
export const NEXT_HUNT_TEAM_PATH = `${NEXT_HUNT_PATH}/team`
export const NEXT_HUNT_JOIN_PATH = `${NEXT_HUNT_TEAM_PATH}/join`

/** The only public name for it until the reveal. */
export const NEXT_HUNT_LABEL = "Το επόμενο κυνήγι"

// The old public paths carried the name. They redirect here with `?via=old-link` (next.config.mjs and
// app/carnival). Never write them in this file: it ships to the browser, and the path spells the name.

/**
 * Moment the name was taken off the site (UTC). Everything before it counts as "may have seen the name"
 * in the admin exposure report; after it only admins can see it.
 */
export const NAME_HIDDEN_AT = "2026-12-04T18:30:00Z"

function under(path: string, base: string): boolean {
  return path.startsWith(base) && (path.length === base.length || "/?#".includes(path[base.length]))
}

/** The next-hunt pages. */
export function isNextHuntPath(path: string): boolean {
  return under(path, NEXT_HUNT_PATH)
}
