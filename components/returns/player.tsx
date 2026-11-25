"use client"

import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { FILM, ReturnsScene, filmImagesReady, loadFilmImages } from "./scene"

export function useStageFit() {
  const [fit, setFit] = useState({ portrait: false, scale: 1 })
  useEffect(() => {
    const update = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const portrait = vh > vw * 1.05
      const W = portrait ? 900 : 1600
      const H = portrait ? 1600 : 900
      setFit({ portrait, scale: Math.min(vw / W, vh / H) })
    }
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])
  return fit
}

export function FilmStage({ t, portrait, scale }: { t: number; portrait: boolean; scale: number }) {
  const W = portrait ? 900 : 1600
  const H = portrait ? 1600 : 900
  return (
    <div style={{ width: W * scale, height: H * scale }} className="relative overflow-hidden">
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <ReturnsScene t={t} portrait={portrait} />
      </div>
    </div>
  )
}

/** Full-screen player. `audio` was created and started inside the click so browsers allow sound. */
export function ReturnsFilmPlayer({ audio, onClose }: { audio: HTMLAudioElement; onClose: () => void }) {
  const { portrait, scale } = useStageFit()
  const [t, setT] = useState(0)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(audio.muted)
  const [ended, setEnded] = useState(false)
  const [ready, setReady] = useState(filmImagesReady)
  const closeRef = useRef<HTMLButtonElement>(null)
  const tRef = useRef(0)
  const silentClock = useRef<{ start: number; offset: number } | null>(null)

  useEffect(() => {
    let raf = 0
    const loop = () => {
      const clock = silentClock.current
      let now = audio.currentTime
      if (clock) now = paused ? tRef.current : clock.offset + (performance.now() - clock.start) / 1000
      now = Math.min(now, FILM.duration)
      tRef.current = now
      setT(now)
      if (clock && now >= FILM.duration && !ended) setEnded(true)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [audio, paused, ended])

  useEffect(() => {
    let cancelled = false
    const onEnded = () => {
      setEnded(true)
      track(EV.landing6Film, { action: "complete" })
    }
    audio.addEventListener("ended", onEnded)
    // Nothing plays until every image is decoded, so no frame ever shows a half-loaded picture.
    void loadFilmImages().then(() => {
      if (cancelled) return
      setReady(true)
      if (!audio.paused) return
      audio.currentTime = 0
      // Sound refused (rare after a click): play the picture on a silent clock instead.
      audio.play().catch(() => {
        silentClock.current = { start: performance.now(), offset: 0 }
        setMuted(true)
      })
    })
    return () => {
      cancelled = true
      audio.removeEventListener("ended", onEnded)
    }
  }, [audio])

  const close = useCallback(() => {
    audio.pause()
    track(EV.landing6Film, { action: "close", at: Math.round(tRef.current), finished: tRef.current >= FILM.duration - 0.5 })
    onClose()
  }, [audio, onClose])

  const togglePause = useCallback(() => {
    if (ended) return
    if (paused) {
      if (silentClock.current) silentClock.current = { start: performance.now(), offset: tRef.current }
      else void audio.play()
      setPaused(false)
    } else {
      audio.pause()
      setPaused(true)
      track(EV.landing6Film, { action: "pause", at: Math.round(tRef.current) })
    }
  }, [audio, paused, ended])

  const replay = useCallback(() => {
    audio.currentTime = 0
    if (silentClock.current) silentClock.current = { start: performance.now(), offset: 0 }
    else void audio.play()
    setEnded(false)
    setPaused(false)
    track(EV.landing6Film, { action: "replay" })
  }, [audio])

  const toggleMute = useCallback(() => {
    audio.muted = !audio.muted
    setMuted(audio.muted)
    track(EV.landing6Film, { action: audio.muted ? "mute" : "unmute", at: Math.round(tRef.current) })
  }, [audio])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
      if (e.key === " " && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault()
        togglePause()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [close, togglePause])

  const progress = t / FILM.duration

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Βίντεο: Το TheHunt επιστρέφει"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-[#0c0907] text-[#f5ecdb]"
    >
      <p className="sr-only">
        Το TheHunt επιστρέφει! Με νέα κυνήγια, μεγαλύτερα χρηματικά έπαθλα, α ναι, και με νέο logo! Τι περιμένεις λοιπόν; Μπες στο thehunt.gr για να μάθεις
        περισσότερα!
      </p>
      <button type="button" onClick={togglePause} aria-label={paused ? "Συνέχεια" : "Παύση"} data-track="returns-film-stage" className="cursor-pointer" tabIndex={-1}>
        <FilmStage t={t} portrait={portrait} scale={scale} />
      </button>

      {!ready && (
        <div role="status" className="absolute inset-0 flex items-center justify-center">
          <span aria-hidden="true" className="size-12 animate-spin rounded-full border-2 border-[#e0b04a]/25 border-t-[#e0b04a]" />
          <span className="sr-only">Φόρτωση βίντεο</span>
        </div>
      )}

      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
        <IconButton onClick={toggleMute} label={muted ? "Ήχος" : "Σίγαση"} track="returns-film-mute">
          {muted ? <VolumeX className="size-5" aria-hidden="true" /> : <Volume2 className="size-5" aria-hidden="true" />}
        </IconButton>
        <IconButton onClick={close} label="Κλείσιμο" track="returns-film-close" buttonRef={closeRef}>
          <X className="size-5" aria-hidden="true" />
        </IconButton>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 pb-4 sm:px-6 sm:pb-6">
        {!ended && (
          <IconButton onClick={togglePause} label={paused ? "Συνέχεια" : "Παύση"} track="returns-film-pause">
            {paused ? <Play className="size-5" aria-hidden="true" /> : <Pause className="size-5" aria-hidden="true" />}
          </IconButton>
        )}
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#f5ecdb]/15" aria-hidden="true">
          <div className="h-full rounded-full bg-[#e0b04a]" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      {ended && (
        <div className="absolute inset-x-0 bottom-16 flex flex-wrap items-center justify-center gap-3 px-4 sm:bottom-20">
          <button
            type="button"
            onClick={replay}
            data-track="returns-film-replay"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-[#e0b04a]/60 px-6 font-sans text-sm font-bold uppercase tracking-[0.2em] text-[#f5ecdb] transition hover:bg-[#e0b04a]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Ξαναδές το
          </button>
          <Link
            href="/hunts"
            onClick={() => track(EV.landing6Film, { action: "cta" })}
            data-track="returns-film-hunts"
            className="inline-flex h-12 items-center rounded-full bg-[#e0b04a] px-7 font-sans text-sm font-bold uppercase tracking-[0.2em] text-[#0c0907] transition hover:bg-[#f6dc96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5ecdb]"
          >
            Δες τα κυνήγια
          </Link>
        </div>
      )}
    </div>,
    document.body,
  )
}

function IconButton({
  onClick,
  label,
  track: trackLabel,
  buttonRef,
  children,
}: {
  onClick: () => void
  label: string
  track: string
  buttonRef?: React.Ref<HTMLButtonElement>
  children: React.ReactNode
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={label}
      data-track={trackLabel}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#f5ecdb]/20 bg-[#0c0907]/60 text-[#f5ecdb] backdrop-blur transition hover:border-[#e0b04a] hover:text-[#e0b04a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
    >
      {children}
    </button>
  )
}
