import type { Metadata, Viewport } from "next"
import { CarnivalIntro, type CarnivalAccount } from "@/components/carnival-intro/carnival-intro"
import { CarnivalComingSoon } from "@/components/carnival-intro/coming-soon"
import { getAdminUser } from "@/lib/admin"
import { currentUserId, getKeyQuota, getNotes } from "@/lib/carnival-intro/account"
import { getGtaAccountState, recordVisit } from "@/lib/gta-giveaway/progress"

/** The carnival sample is closed to players for now; admins still see it so it can be tested. */
const SAMPLE_OPEN = false

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: "Μια γεύση από όσα έρχονται | The Hunt" },
  description: "Ένα μικρό δείγμα του The Hunt ετοιμάζεται. Έρχεται σύντομα.",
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
  const phrase = progress?.solved ? (process.env.CARNIVAL_INTRO_PHRASE ?? "").trim().toLocaleUpperCase("el-GR") : undefined
  return { quota, notes, progress: progress ? { ...progress, phrase } : null }
}

export default async function CarnivalIntroPage() {
  const admin = await getAdminUser().catch(() => null)
  if (!SAMPLE_OPEN && !admin) return <CarnivalComingSoon />
  return <CarnivalIntro account={await loadAccount()} isAdmin={!!admin} />
}
