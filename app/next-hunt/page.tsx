import type { Metadata, Viewport } from "next"
import { redirect } from "next/navigation"
import { NextHuntComingSoon } from "@/components/next-hunt/coming-soon"
import { canSeeNextHunt } from "@/lib/next-hunt-access"
import { NEXT_HUNT_LABEL, NEXT_HUNT_PREVIEW_PATH } from "@/lib/next-hunt"

export const dynamic = "force-dynamic"

// This module must never import the real hunt page: whatever it imports ships to every visitor's browser.
// The real page lives at /next-hunt/preview, which redirects everyone but admins back here before rendering.
export const metadata: Metadata = {
  title: { absolute: `${NEXT_HUNT_LABEL} · Έρχεται σύντομα | The Hunt` },
  description: "Ένα νέο κυνήγι θησαυρού στην Καλαμάτα έρχεται σύντομα.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#0c0907",
}

export default async function NextHuntPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await canSeeNextHunt()) redirect(NEXT_HUNT_PREVIEW_PATH)
  const via = (await searchParams).via
  return <NextHuntComingSoon page="home" via={typeof via === "string" ? via : null} />
}
