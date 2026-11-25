"use client"

import { useEffect, useState } from "react"
import { FilmStage } from "@/components/returns/player"
import { FILM } from "@/components/returns/scene"

export function FilmFrame({ at, portrait, play }: { at: number; portrait: boolean; play: boolean }) {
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
      setT(Math.min(FILM.duration, (performance.now() - start) / 1000))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [play, at])
  return (
    <main className="flex min-h-svh items-center justify-center bg-[#0c0907]">
      {scale > 0 && <FilmStage t={t} portrait={portrait} scale={scale} />}
    </main>
  )
}
