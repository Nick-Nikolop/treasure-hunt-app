export const PROFILE_PATH = "/profile"

export const NAME_MAX = 40
export const BIRTH_YEAR_MIN = 1920

/** Youngest allowed birth year: players are at least 10. */
export function birthYearMax() {
  return new Date().getFullYear() - 10
}
