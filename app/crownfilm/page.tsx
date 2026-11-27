import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CrownFilmFrame } from "./frame"

export const metadata: Metadata = { title: "Film frame", robots: { index: false, follow: false } }

/** Dev frame checker for the crown paths film: /crownfilm?at=24&p=1 (p=1 = portrait, play=1 = run). */
/** /crownfilm?grid=5,9.5,15 = contact sheet of several frames on one page (cols=2 sets the columns). */
export default async function CrownFilmFramePage({ searchParams }: { searchParams: Promise<{ at?: string; p?: string; play?: string; grid?: string; cols?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound()
  const { at, p, play, grid, cols } = await searchParams
  const times = grid ? grid.split(",").map(Number).filter((n) => Number.isFinite(n)) : null
  return <CrownFilmFrame at={Number(at ?? 0)} portrait={p === "1"} play={play === "1"} grid={times} cols={Number(cols) || undefined} />
}
