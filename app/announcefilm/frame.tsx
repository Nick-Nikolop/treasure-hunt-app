"use client"

import { useEffect, useState } from "react"
import { ANNOUNCE_FILM, ANNOUNCE_IMAGES, AnnounceScene } from "@/components/films/carnival-announce/scene"

const { width: W, height: H, duration } = ANNOUNCE_FILM

function Stage({ t, scale }: { t: number; scale: number }) {
  return (
    <div style={{ width: W * scale, height: H * scale, overflow: "hidden" }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <AnnounceScene t={t} />
      </div>
    </div>
  )
}

function useImagesReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    Promise.all(
      ANNOUNCE_IMAGES.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => void img.decode().catch(() => {}).finally(resolve)
            img.onerror = () => resolve()
            img.src = src
          }),
      ),
    ).then(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])
  return ready
}

export function AnnounceFilmFrame({ at, play, grid, cols: wanted }: { at: number; play: boolean; grid: number[] | null; cols?: number }) {
  const ready = useImagesReady()
  if (!ready) return <main className="min-h-svh bg-[#0f0706]" />
  if (grid) {
    const cols = wanted || 5
    const scale = 1560 / cols / W
    return (
      <main className="flex flex-wrap gap-1 bg-[#333] p-1">
        {grid.map((g) => (
          <div key={g} className="relative">
            <Stage t={g} scale={scale} />
            <span className="absolute left-1 top-1 bg-black px-1 font-mono text-xs text-white">{g}</span>
          </div>
        ))}
      </main>
    )
  }
  return <SingleFrame at={at} play={play} />
}

function SingleFrame({ at, play }: { at: number; play: boolean }) {
  const [t, setT] = useState(at)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H))
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])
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
      setT(Math.min(duration, (performance.now() - start) / 1000))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [play, at])
  return <main className="flex min-h-svh items-center justify-center bg-[#0f0706]">{scale > 0 && <Stage t={t} scale={scale} />}</main>
}
