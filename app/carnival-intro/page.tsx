import type { Metadata, Viewport } from "next"
import { CarnivalIntro, type CarnivalAccount } from "@/components/carnival-intro/carnival-intro"
import { CarnivalComingSoon } from "@/components/carnival-intro/coming-soon"
import { getAdminUser } from "@/lib/admin"
import { currentUserId, getKeyQuota, getNotes } from "@/lib/carnival-intro/account"

/** The carnival sample is closed to players for now; admins still see it so it can be tested. */
const SAMPLE_OPEN = false

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: "Μια γεύση από όσα έρχονται | The Hunt × Καλαματιανό Καρναβάλι" },
  description: "Ένα μικρό δείγμα του The Hunt ετοιμάζεται. Έρχεται σύντομα.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#16020a",
}

async function loadAccount(): Promise<CarnivalAccount | null> {
  const userId = await currentUserId()
  if (!userId) return null
  const [quota, notes] = await Promise.all([getKeyQuota(userId), getNotes(userId)])
  return { quota, notes }
}

export default async function CarnivalIntroPage() {
  const admin = SAMPLE_OPEN ? null : await getAdminUser().catch(() => null)
  if (!SAMPLE_OPEN && !admin) return <CarnivalComingSoon />
  return <CarnivalIntro account={await loadAccount()} />
}
