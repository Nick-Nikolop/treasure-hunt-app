import type { Metadata, Viewport } from "next"
import { CarnivalIntro, type CarnivalAccount } from "@/components/carnival-intro/carnival-intro"
import { CarnivalComingSoon } from "@/components/carnival-intro/coming-soon"
import { getAdminUser } from "@/lib/admin"
import { currentUserId, getKeyQuota, getNotes } from "@/lib/carnival-intro/account"
import { solvedPhrase } from "@/lib/carnival-intro/key"
import { GTA_COPY } from "@/lib/gta-giveaway/config"
import { getGtaAccountState, recordVisit } from "@/lib/gta-giveaway/progress"
import { REOPENING } from "@/lib/reopening"

/** The giveaway opens to players at the countdown target (same moment maintenance ends); admins see it earlier. */
const isOpen = () => Date.now() >= REOPENING.at

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: "GTA VI Giveaway | The Hunt" },
  description: GTA_COPY.prize,
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#16020a",
}

async function loadAccount(): Promise<CarnivalAccount | null> {
  const userId = await currentUserId()
  if (!userId) return null
  const [quota, notes, progress] = await Promise.all([
    getKeyQuota(userId),
    getNotes(userId),
    getGtaAccountState(userId).catch(() => null),
    recordVisit(userId).catch((err) => console.error("[gta] visit record failed:", (err as Error)?.message)),
  ])
  const phrase = progress?.solved ? solvedPhrase() : undefined
  return { quota, notes, progress: progress ? { ...progress, phrase } : null }
}

export default async function CarnivalIntroPage() {
  const admin = await getAdminUser().catch(() => null)
  if (!isOpen() && !admin) return <CarnivalComingSoon />
  // Admins get the real message so they can preview the final animation exactly as a winner sees it.
  return <CarnivalIntro account={await loadAccount()} isAdmin={!!admin} adminPhrase={admin ? solvedPhrase() : undefined} />
}
