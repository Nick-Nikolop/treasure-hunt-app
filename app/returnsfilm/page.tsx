import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FilmFrame } from "./frame"

export const metadata: Metadata = { title: "Film frame", robots: { index: false, follow: false } }

/** Dev frame checker for the «Το TheHunt επιστρέφει» film: /returnsfilm?at=10.98&p=1 (p=1 = portrait). */
export default async function ReturnsFilmFrame({ searchParams }: { searchParams: Promise<{ at?: string; p?: string; play?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound()
  const { at, p, play } = await searchParams
  return <FilmFrame at={Number(at ?? 0)} portrait={p === "1"} play={play === "1"} />
}
