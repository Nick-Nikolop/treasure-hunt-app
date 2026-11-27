import { redirect } from "next/navigation"

// The old "more info soon" teaser was replaced by the carnival hunt page. Source links (`?s=`, `utm_*`) were
// printed with /carnival, so the query string is carried over for source tracking.
export default async function CarnivalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value)
  }
  const qs = params.toString()
  redirect(qs ? `/themissingcrown?${qs}` : "/themissingcrown")
}
