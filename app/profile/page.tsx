import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { Shell } from "@/components/landing6/shell"
import { ProfileView } from "@/components/profile/profile-view"
import { getMyCrew } from "@/app/themissingcrown/team/actions"
import { TEAM } from "@/components/crown/content"
import { getMyPastCrews } from "@/lib/past-crews"
import { getPrologueStatus } from "@/lib/carnival-intro/account"
import { PROFILE_PATH } from "@/lib/profile"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Το προφίλ μου",
  description: "Τα στοιχεία του λογαριασμού σου, η ομάδα σου και η ασφάλεια του λογαριασμού.",
  robots: { index: false, follow: false },
}

export default async function ProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect(`/sign-in?redirect=${PROFILE_PATH}`)
  const u = session.user

  const [crew, pastCrews, prologue] = await Promise.all([
    getMyCrew().catch(() => null),
    getMyPastCrews(u.id).catch(() => []),
    getPrologueStatus(u.id).catch(() => ({ found: false, attempts: 0 })),
  ])

  return (
    <Shell>
      <ProfileView
        user={{
          name: u.name,
          firstName: u.firstName ?? "",
          lastName: u.lastName ?? "",
          email: u.email,
          emailVerified: u.emailVerified,
          yearOfBirth: u.yearOfBirth ?? null,
          role: u.role ?? "user",
          createdAt: new Date(u.createdAt).toISOString(),
        }}
        crew={
          crew && {
            name: crew.name,
            isOwner: crew.isOwner,
            members: crew.members.map((m) => ({
              name: [m.firstName, m.lastName].filter(Boolean).join(" ") || m.name || "Εξερευνητής",
              isYou: m.isYou,
              isOwner: m.role === "owner",
            })),
          }
        }
        maxCrew={TEAM.max}
        prologue={prologue}
        pastCrews={pastCrews}
      />
    </Shell>
  )
}
