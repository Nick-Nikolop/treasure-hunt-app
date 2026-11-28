import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AnnounceFilmFrame } from "./frame"

export const metadata: Metadata = { title: "Film frame", robots: { index: false, follow: false } }

/**
 * Dev frame page for the Instagram announcement «The Hunt × Καλαματιανό Καρναβάλι» (9:16 only).
 * /announcefilm?at=12 = one frame, &play=1 = run, ?grid=2.5,9,16&cols=3 = contact sheet. Recorded by scripts/render-film.mjs.
 */
export default async function AnnounceFilmPage({ searchParams }: { searchParams: Promise<{ at?: string; play?: string; grid?: string; cols?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound()
  const { at, play, grid, cols } = await searchParams
  const times = grid ? grid.split(",").map(Number).filter((n) => Number.isFinite(n)) : null
  return <AnnounceFilmFrame at={Number(at ?? 0)} play={play === "1"} grid={times} cols={Number(cols) || undefined} />
}
