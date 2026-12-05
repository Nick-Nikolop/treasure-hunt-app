/** The founding superadmin. Safe to import on the client (no server deps). */
export const BOOTSTRAP_SUPERADMIN_EMAIL = "nick_nikol@hotmail.gr"

export function isBootstrapEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase() === BOOTSTRAP_SUPERADMIN_EMAIL
}
