import "server-only"

import { getAdminUser } from "@/lib/admin"
import { NEXT_HUNT_OPEN } from "@/lib/next-hunt"

/** True when this request may see the real next-hunt pages (name, theme, teams). Admins only until the reveal. */
export async function canSeeNextHunt(): Promise<boolean> {
  if (NEXT_HUNT_OPEN) return true
  return (await getAdminUser().catch(() => null)) !== null
}
