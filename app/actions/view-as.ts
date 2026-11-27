"use server"

import { requireBootstrapAdmin } from "@/lib/admin"
import { logActivity } from "@/lib/activity"
import { beginViewAs, endViewAs, getViewAsState, type ViewAsResult } from "@/lib/view-as"

/** Founder-only: start seeing the site as the account with this email. */
export async function startViewAs(email: string): Promise<ViewAsResult> {
  const admin = await requireBootstrapAdmin()
  const res = await beginViewAs(email, admin.id)
  if (res.ok) {
    await logActivity({
      category: "admin",
      action: "admin.view_as_started",
      actorId: admin.id,
      actorName: admin.name,
      actorRole: admin.role,
      targetUserName: res.name,
      summary: `${admin.name} started viewing the site as ${res.name}`,
    })
  }
  return res
}

/** Back to the founder's own account. Only works while a view-as is active. */
export async function stopViewAs(): Promise<{ ok: boolean }> {
  const state = await getViewAsState()
  const res = await endViewAs()
  if (res.ok && state) {
    await logActivity({
      category: "admin",
      action: "admin.view_as_stopped",
      targetUserName: state.name,
      summary: `Founder stopped viewing the site as ${state.name}`,
    })
  }
  return res
}
