"use client"

import { useEffect, useState } from "react"
import { CrownFilmStage } from "@/components/crown/film/player"
import { CROWN_FILM } from "@/components/crown/film/scene"

export function CrownFilmFrame({ at, portrait, play, grid, cols: wanted }: { at: number; portrait: boolean; play: boolean; grid: number[] | null; cols?: number }) {
  if (grid) {
    const cols = wanted || (portrait ? 5 : 3)
    const W = portrait ? 900 : 1600
    const scale = (portrait ? 1600 : 1560) / cols / W
    return (
      <main className="flex flex-wrap gap-1 bg-[#333] p-1">
        {grid.map((g) => (
          <div key={g} className="relative">
            <CrownFilmStage t={g} portrait={portrait} scale={scale} />
            <span className="absolute left-1 top-1 bg-black px-1 font-mono text-xs text-white">{g}</span>
          </div>
        ))}
      </main>
    )
  }
  return <SingleFrame at={at} portrait={portrait} play={play} />
}

function SingleFrame({ at, portrait, play }: { at: number; portrait: boolean; play: boolean }) {
  const [t, setT] = useState(at)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const W = portrait ? 900 : 1600
    const H = portrait ? 1600 : 900
    const update = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H))
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [portrait])
  useEffect(() => {
    const w = window as unknown as { __filmSetT?: (v: number) => void }
    w.__filmSetT = setT
    return () => {
      delete w.__filmSetT
    }
  }, [])
  useEffect(() => {
    if (!play) return
    const start = performance.now() - at * 1000
    let raf = 0
    const loop = () => {
      setT(Math.min(CROWN_FILM.duration, (performance.now() - start) / 1000))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [play, at])
  return (
    <main className="flex min-h-svh items-center justify-center bg-[#0c0907]">
      {scale > 0 && <CrownFilmStage t={t} portrait={portrait} scale={scale} />}
    </main>
  )
}
