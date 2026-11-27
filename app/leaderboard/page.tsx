import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getMyCrew } from "@/app/teams/actions"
import { getLeaderboard } from "@/lib/hunt"
import { LEADERBOARD_VISIBLE } from "@/lib/clues"
import { getLeadDefs } from "@/lib/leads"
import { Shell } from "@/components/landing6/shell"
import { LeaderboardView } from "@/components/pythea/leaderboard-view"
import { getPhaseContext } from "@/lib/phase-guard"

// Standings change with every scan, so never cache this page.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Κατάταξη",
  description: "Δες ποιος προηγείται στο The Hunt.",
  robots: { index: false, follow: false },
}

export default async function LeaderboardPage() {
  // Hunt closed: the standings are frozen and everyone belongs on the
  // celebration landing. Checked FIRST (even before the visibility flag) so the
  // ended state is authoritative if the board is ever flipped back on after the
  // deadline. Superadmins bypass (huntClosed is false for them).
  const phaseCtx = await getPhaseContext()
  if (phaseCtx.huntClosed) redirect("/?ended=1")

  // The board is hidden for now. This runs BEFORE the session lookup on purpose,
  // so it applies to admins and superadmins too: nobody sees it while the flag
  // is off. The page below is left intact and comes back the moment it flips.
  if (!LEADERBOARD_VISIBLE) redirect("/")

  // Phase gate: phase 1 seals the site, phase 2 locks the leaderboard.
  // Superadmins bypass. Locked visitors are bounced home with the modal flag.
  if (phaseCtx.siteLocked) redirect("/")
  if (phaseCtx.journalLocked) redirect("/?locked=leaderboard")

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/sign-in?redirect=/leaderboard")

  const [entries, myCrew, leadDefs] = await Promise.all([
    getLeaderboard(),
    getMyCrew(),
    getLeadDefs(),
  ])

  // My row is my crew (if I'm in one) or my solo entry, keyed by the same id
  // the leaderboard uses, so the view can highlight it.
  const myEntryId = myCrew?.id ?? session.user.id

  // The map reveals ports only up to MY own furthest lead, so the leaderboard
  // can never spoil a location I have not reached yet, no matter how far ahead
  // someone else is.
  const viewerProgress = entries.find((e) => e.id === myEntryId)?.progress ?? 1

  // Only the ports I have personally reached are named for the client; the
  // rest never leave the server, exactly like the journal map.
  const revealedPorts = leadDefs.slice(0, viewerProgress).map((c) => ({
    order: c.order,
    country: c.country,
    countryEn: c.countryEn,
  }))

  // Strip the country off anyone who is further along than me so their current
  // location is never shipped to my browser, only the fact that they are ahead.
  const safeEntries = entries.map((e) =>
    e.progress > viewerProgress ? { ...e, country: null, countryEn: null } : e,
  )

  return (
    <Shell>
      <div className="flex flex-col">
        <LeaderboardView
          entries={safeEntries}
          total={leadDefs.length}
          myEntryId={myEntryId}
          viewerProgress={viewerProgress}
          revealedPorts={revealedPorts}
        />
      </div>
    </Shell>
  )
}
