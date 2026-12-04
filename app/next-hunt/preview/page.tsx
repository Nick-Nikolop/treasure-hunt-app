import type { Metadata, Viewport } from "next"
import { redirect } from "next/navigation"
import { CrownPage } from "@/components/crown/crown-page"
import { canSeeNextHunt } from "@/lib/next-hunt-access"
import { NEXT_HUNT_LABEL, NEXT_HUNT_PATH } from "@/lib/next-hunt"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: `${NEXT_HUNT_LABEL} · Προεπισκόπηση | The Hunt` },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#0c0907",
}

/** The real hunt page, admins only until NEXT_HUNT_OPEN. Others are redirected before any HTML or JS is sent. */
export default async function NextHuntPreviewPage() {
  if (!(await canSeeNextHunt())) redirect(NEXT_HUNT_PATH)
  return <CrownPage />
}
