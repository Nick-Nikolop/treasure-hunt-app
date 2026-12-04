import "server-only"

import { headers } from "next/headers"
import { getAdminUser } from "@/lib/admin"
import { isSiteMaintenanceOn } from "@/lib/maintenance"

// The film frame pages are recorded by scripts/render-film.mjs without a session. They already 404 in
// production, so keeping them reachable everywhere else does not open anything on the live site.
const DEV_FRAME_PAGES = ["/announcefilm", "/crownfilm", "/returnsfilm", "/gta6film"]

function isDevFramePage(pathname: string | null): boolean {
  if (process.env.VERCEL_ENV === "production" || !pathname) return false
  return DEV_FRAME_PAGES.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

/**
 * True when the current request must see the maintenance screen. While the switch is on EVERY page is
 * held, with no public exceptions. Only superadmins get through (the founder is promoted on the fly by
 * `getAdminUser`); every other visitor, signed in or not, is held at the screen.
 */
export async function isHeldByMaintenance(): Promise<boolean> {
  if (!isSiteMaintenanceOn()) return false
  if (isDevFramePage((await headers()).get("x-pathname"))) return false
  return (await getAdminUser()) === null
}
