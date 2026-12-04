import { redirect } from "next/navigation"
import { NEXT_HUNT_PATH } from "@/lib/next-hunt"

// The old "more info soon" teaser was replaced by the carnival hunt page. Source links (`?s=`, `utm_*`) were
// printed with /carnival, so the query string is carried over for source tracking.
export default async function CarnivalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value)
  }
  if (!params.has("via")) params.set("via", "old-link")
  redirect(`${NEXT_HUNT_PATH}?${params.toString()}`)
}
