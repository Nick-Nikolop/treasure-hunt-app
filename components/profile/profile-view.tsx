"use client"

import type { PastCrew } from "@/lib/past-crews"
import type { PrologueStatus } from "@/lib/carnival-intro/account"
import { PastCrews } from "@/components/landing6/past-crews"
import { ProfileHero } from "./profile-hero"
import { HuntCard, PrologueCard } from "./profile-hunt"
import { DetailsCard } from "./profile-details"
import { SecurityCard } from "./profile-security"

export type ProfileUser = {
  name: string
  firstName: string
  lastName: string
  email: string
  emailVerified: boolean
  yearOfBirth: number | null
  role: string
  createdAt: string
}

export type ProfileCrew = {
  name: string
  isOwner: boolean
  members: { name: string; isYou: boolean; isOwner: boolean }[]
}

export function ProfileView({
  user,
  crew,
  maxCrew,
  prologue,
  pastCrews,
}: {
  user: ProfileUser
  crew: ProfileCrew | null
  maxCrew: number
  prologue: PrologueStatus
  pastCrews: PastCrew[]
}) {
  return (
    <main className="relative isolate overflow-hidden pb-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[38rem]"
        style={{ background: "radial-gradient(60% 55% at 50% 0%, rgba(224,176,74,0.13), transparent 70%)" }}
      />
      <ProfileHero user={user} crew={crew} prologue={prologue} huntCount={pastCrews.length + (crew ? 1 : 0)} />
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-8">
        <div className="flex flex-col gap-6 lg:gap-8">
          <HuntCard crew={crew} maxCrew={maxCrew} index={0} />
          <PrologueCard prologue={prologue} index={1} />
        </div>
        <div className="flex flex-col gap-6 lg:gap-8">
          <DetailsCard user={user} index={2} />
          <SecurityCard index={3} />
        </div>
      </div>
      <PastCrews crews={pastCrews} />
    </main>
  )
}
