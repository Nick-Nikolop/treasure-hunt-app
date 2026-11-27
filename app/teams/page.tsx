import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getMyCrew } from "@/app/teams/actions"
import { Shell } from "@/components/landing6/shell"
import { TeamsView } from "@/components/pythea/teams-view"
import { MAX_CREW_SIZE } from "@/lib/teams"
import { areRostersLocked } from "@/lib/phase-guard"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Η Ομάδα σου",
  description: "Φτιάξε ή διαχειρίσου την ομάδα σου στο The Hunt.",
  robots: { index: false, follow: false },
}

export default async function TeamsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/sign-in?redirect=/teams")

  const [crew, rostersLocked] = await Promise.all([getMyCrew(), areRostersLocked()])

  return (
    <Shell>
      <TeamsView crew={crew} maxSize={MAX_CREW_SIZE} rostersLocked={rostersLocked} />
    </Shell>
  )
}
