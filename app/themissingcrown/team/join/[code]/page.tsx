import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getCrewPreviewByCode, getMyCrew } from "../../actions"
import { Shell } from "@/components/landing6/shell"
import { CROWN, CROWN_BAR } from "@/components/landing6/data"
import { CrownBrand } from "@/components/crown/brand"
import { JoinView } from "@/components/pythea/join-view"
import { CrewApiProvider } from "@/components/pythea/crew-api"
import { CROWN_JOIN_PATH, CROWN_TEAM_PATH } from "@/lib/crown-team"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Πρόσκληση σε ομάδα · Το χαμένο στέμμα",
  robots: { index: false, follow: false },
}

export default async function CrownJoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(`/sign-in?redirect=${CROWN_JOIN_PATH}/${encodeURIComponent(code)}`)

  const [preview, myCrew] = await Promise.all([getCrewPreviewByCode(code), getMyCrew()])
  if (preview && myCrew && myCrew.id === preview.id) redirect(CROWN_TEAM_PATH)

  return (
    <Shell brand={<CrownBrand />} brandLabel="Το χαμένο στέμμα" brandHref={CROWN} bar={CROWN_BAR}>
      <CrewApiProvider hunt="crown">
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-16">
          <JoinView
            code={code}
            crewName={preview?.name ?? null}
            isFull={preview?.isFull ?? false}
            alreadyInOtherCrew={Boolean(myCrew)}
            rostersLocked={false}
          />
        </div>
      </CrewApiProvider>
    </Shell>
  )
}
