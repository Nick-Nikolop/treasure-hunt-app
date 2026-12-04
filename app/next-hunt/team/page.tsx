import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getMyCrew } from "./actions"
import { Shell } from "@/components/landing6/shell"
import { CROWN, CROWN_BAR } from "@/components/landing6/data"
import { CrownBrand } from "@/components/crown/brand"
import { TEAM } from "@/components/crown/content"
import { TeamsView } from "@/components/pythea/teams-view"
import { CrewApiProvider } from "@/components/pythea/crew-api"
import { CROWN_TEAM_PATH } from "@/lib/crown-team"
import { getMyPastCrews } from "@/lib/past-crews"
import { PastCrews } from "@/components/landing6/past-crews"
import { NextHuntComingSoon } from "@/components/next-hunt/coming-soon"
import { canSeeNextHunt } from "@/lib/next-hunt-access"
import { NEXT_HUNT_LABEL } from "@/lib/next-hunt"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: `Η ομάδα σου · ${NEXT_HUNT_LABEL}`,
  robots: { index: false, follow: false },
}

export default async function CrownTeamPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await canSeeNextHunt())) {
    const via = (await searchParams).via
    return <NextHuntComingSoon page="team" via={typeof via === "string" ? via : null} />
  }
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(`/sign-in?redirect=${CROWN_TEAM_PATH}`)

  const [crew, pastCrews] = await Promise.all([getMyCrew(), getMyPastCrews(session.user.id)])

  return (
    <Shell brand={<CrownBrand />} brandLabel="Το χαμένο στέμμα" brandHref={CROWN} bar={CROWN_BAR}>
      <CrewApiProvider hunt="crown">
        <TeamsView crew={crew} maxSize={TEAM.max} rostersLocked={false} />
      </CrewApiProvider>
      <PastCrews crews={pastCrews} />
    </Shell>
  )
}
