"use client"

import { Play } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { ReturnsFilmPlayer } from "./player"
import { FILM, filmImagesReady, loadFilmImages } from "./scene"

/** Hero button that opens the «Το TheHunt επιστρέφει» film full screen with sound. */
export function FilmButton() {
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)
  const warm = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    void loadFilmImages()
  }, [])

  const prepare = () => {
    if (!warm.current) {
      warm.current = new Audio(FILM.src)
      warm.current.preload = "auto"
    }
    return warm.current
  }

  const open = () => {
    const a = prepare()
    a.currentTime = 0
    void a.play().catch(() => {})
    // Images still loading: the play() above only unlocks sound inside the click; the player starts it once they are ready.
    if (!filmImagesReady()) a.pause()
    setAudio(a)
    track(EV.landing6Film, { action: "open" })
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        onPointerEnter={prepare}
        onFocus={prepare}
        data-track="landing6-hero-film"
        aria-label="Δες το βίντεο: Το TheHunt επιστρέφει"
        className="group inline-flex h-14 items-center gap-3 rounded-full border border-[var(--l6-gold)]/50 bg-[var(--l6-night)]/40 p-1.5 pr-1.5 font-sans text-sm font-bold uppercase tracking-[0.22em] text-[var(--l6-cream)] backdrop-blur transition duration-500 hover:border-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--l6-night)] active:scale-[0.98] sm:pr-6"
      >
        <span className="relative flex size-11 items-center justify-center rounded-full bg-[var(--l6-gold)] text-[var(--l6-night)]">
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[var(--l6-gold)] motion-safe:animate-ping motion-safe:[animation-duration:2.4s] opacity-30" />
          <Play className="relative size-4 translate-x-px fill-current" aria-hidden="true" />
        </span>
        <span className="hidden sm:inline">Δες το βίντεο</span>
      </button>
      {audio && <ReturnsFilmPlayer audio={audio} onClose={() => setAudio(null)} />}
    </>
  )
}
