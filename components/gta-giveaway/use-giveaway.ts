"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { getGtaPopupInfo } from "@/app/gta-giveaway/actions"
import { useSession } from "@/lib/auth-client"
import { WINNER_ANNOUNCED } from "@/lib/gta-giveaway/config"
import { REOPENING } from "@/lib/reopening"

/** Same key the /gta-giveaway page saves device progress under. */
const PAGE_STORAGE = "thehunt:carnival-intro:v4"

export type GiveawayVariant = "soon" | "open" | "continue" | "solved" | "closed"

function readDevice(): { started: boolean; solved: boolean } {
  try {
    const p = JSON.parse(window.localStorage.getItem(PAGE_STORAGE) ?? "null")
    if (!p) return { started: false, solved: false }
    const started = (Array.isArray(p.found) && p.found.length > 0) || (p.key?.attempts ?? 0) > 0 || p.key?.solved === true
    return { started, solved: p.phrase?.solved === true }
  } catch {
    return { started: false, solved: false }
  }
}

/** Where this visitor stands in the giveaway, from the account when signed in plus this device's progress. */
export function useGiveaway() {
  const { data: session, isPending } = useSession()
  const userId = session?.user?.id ?? null
  const { data: info, isLoading } = useSWR(isPending ? null : ["gta-popup", userId], () => getGtaPopupInfo(), {
    revalidateOnFocus: false,
  })
  const [device, setDevice] = useState<{ started: boolean; solved: boolean } | null>(null)
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setDevice(readDevice())
    setNow(Date.now())
  }, [])

  const ready = !isPending && !isLoading && device !== null && now !== null
  const account = info?.signedIn ? info : null
  const solved = !!account?.solved || !!device?.solved
  const started = !!account?.started || !!device?.started

  const variant: GiveawayVariant = WINNER_ANNOUNCED
    ? "closed"
    : solved
      ? "solved"
      : now !== null && now < REOPENING.at
        ? "soon"
        : started
          ? "continue"
          : "open"

  return { ready, variant, solved, signedIn: !!account, accountHiddenUntil: account?.hiddenUntil ?? null }
}
