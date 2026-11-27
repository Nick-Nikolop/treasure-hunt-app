"use client"

import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { LEGAL_ORG } from "@/lib/legal"
import { useStageFit } from "@/components/returns/player"
import { CROWN_FILM, CROWN_FILM_TRANSCRIPT, CrownFilmScene, crownFilmImagesReady, loadCrownFilmImages } from "./scene"

const STEP = 5
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

export function CrownFilmStage({ t, portrait, scale }: { t: number; portrait: boolean; scale: number }) {
  const W = portrait ? 900 : 1600
  const H = portrait ? 1600 : 900
  return (
    <div style={{ width: W * scale, height: H * scale }} className="relative overflow-hidden">
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <CrownFilmScene t={t} portrait={portrait} />
      </div>
    </div>
  )
}

/** Opens the film from a click: creates and starts the audio inside the click so browsers allow sound. */
export function useCrownFilm(where: string) {
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)
  const warm = useRef<HTMLAudioElement | null>(null)

  const prepare = useCallback(() => {
    void loadCrownFilmImages()
    if (!warm.current) {
      warm.current = new Audio(CROWN_FILM.src)
      warm.current.preload = "auto"
    }
    return warm.current
  }, [])

  const open = useCallback(() => {
    const a = prepare()
    a.currentTime = 0
    void a.play().catch(() => {})
    if (!crownFilmImagesReady()) a.pause()
    setAudio(a)
    track(EV.crownFilm, { action: "open", where })
  }, [prepare, where])

  const player = audio ? <CrownFilmPlayer audio={audio} onClose={() => setAudio(null)} /> : null
  return { open, prepare, player }
}

export function CrownFilmPlayer({ audio, onClose }: { audio: HTMLAudioElement; onClose: () => void }) {
  const { portrait, scale } = useStageFit()
  const [t, setT] = useState(0)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(audio.muted)
  const [ended, setEnded] = useState(false)
  const [ready, setReady] = useState(crownFilmImagesReady)
  const [idle, setIdle] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const tRef = useRef(0)
  const silentClock = useRef<{ start: number; offset: number } | null>(null)
  const idleTimer = useRef<number | null>(null)
  const drag = useRef<{ from: number } | null>(null)

  /** The controls step aside while the film plays and come back on any movement, tap or key. */
  const wake = useCallback(() => {
    setIdle(false)
    if (idleTimer.current) window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => setIdle(true), 2600)
  }, [])

  useEffect(() => {
    wake()
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current)
    }
  }, [wake])

  useEffect(() => {
    let raf = 0
    const loop = () => {
      const silent = silentClock.current
      let now = audio.currentTime
      if (silent) now = paused ? tRef.current : silent.offset + (performance.now() - silent.start) / 1000
      now = Math.min(now, CROWN_FILM.duration)
      tRef.current = now
      setT(now)
      if (silent && now >= CROWN_FILM.duration && !ended) {
        setEnded(true)
        track(EV.crownFilm, { action: "complete" })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [audio, paused, ended])

  useEffect(() => {
    let cancelled = false
    const onEnded = () => {
      setEnded(true)
      track(EV.crownFilm, { action: "complete" })
    }
    audio.addEventListener("ended", onEnded)
    void loadCrownFilmImages().then(() => {
      if (cancelled) return
      setReady(true)
      if (!audio.paused) return
      audio.currentTime = 0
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
    track(EV.crownFilm, { action: "close", at: Math.round(tRef.current), finished: tRef.current >= CROWN_FILM.duration - 0.5 })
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
      track(EV.crownFilm, { action: "pause", at: Math.round(tRef.current) })
    }
  }, [audio, paused, ended])

  const replay = useCallback(() => {
    audio.currentTime = 0
    if (silentClock.current) silentClock.current = { start: performance.now(), offset: 0 }
    else void audio.play()
    setEnded(false)
    setPaused(false)
    track(EV.crownFilm, { action: "replay" })
  }, [audio])

  const toggleMute = useCallback(() => {
    audio.muted = !audio.muted
    setMuted(audio.muted)
    track(EV.crownFilm, { action: audio.muted ? "mute" : "unmute", at: Math.round(tRef.current) })
  }, [audio])

  const seekTo = useCallback(
    (seconds: number) => {
      const to = Math.min(Math.max(seconds, 0), CROWN_FILM.duration - 0.2)
      if (ended && to >= CROWN_FILM.duration - 1) return
      if (silentClock.current) silentClock.current = { start: performance.now(), offset: to }
      else audio.currentTime = to
      tRef.current = to
      setT(to)
      if (ended) {
        setEnded(false)
        setPaused(false)
        if (!silentClock.current) void audio.play()
      }
    },
    [audio, ended],
  )

  const jump = useCallback(
    (to: number) => {
      const from = Math.round(tRef.current)
      seekTo(to)
      track(EV.crownFilm, { action: "seek", from, at: Math.round(tRef.current) })
    },
    [seekTo],
  )

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    // Focus rests on the dialog, not on a button, so Space pauses instead of pressing «Κλείσιμο».
    dialogRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      // Opened from the «Είναι ακόμα νωρίς» dialog, the captured value can be that dialog's own scroll lock.
      document.body.style.overflow = overflow === "hidden" ? "" : overflow
      previous?.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      wake()
      const target = e.target as HTMLElement | null
      if (e.key === "Escape") close()
      else if (e.key === " " && target?.tagName !== "BUTTON") {
        e.preventDefault()
        togglePause()
      } else if (e.key === "ArrowRight") jump(tRef.current + STEP)
      else if (e.key === "ArrowLeft") jump(tRef.current - STEP)
      else if (target?.getAttribute("role") === "slider" && e.key === "Home") jump(0)
      else if (target?.getAttribute("role") === "slider" && e.key === "End") jump(CROWN_FILM.duration)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [close, togglePause, jump, wake])

  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    seekTo(((e.clientX - box.left) / box.width) * CROWN_FILM.duration)
  }

  const progress = t / CROWN_FILM.duration
  const chrome = !idle || paused || ended || !ready
  const chromeClass = `transition-opacity duration-300 ${chrome ? "opacity-100" : "pointer-events-none opacity-0"}`

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Βίντεο: ${CROWN_FILM.title}`}
      onPointerMove={wake}
      onPointerDown={wake}
      onFocusCapture={wake}
      className={`fixed inset-0 z-[200] flex items-center justify-center bg-[#0c0907] text-[#f5ecdb] outline-none ${chrome ? "" : "cursor-none"}`}
    >
      <p className="sr-only">{CROWN_FILM_TRANSCRIPT}</p>
      <button type="button" onClick={togglePause} aria-hidden={ended || undefined} aria-label={paused ? "Συνέχεια" : "Παύση"} data-track="crown-film-stage" className={ended ? "cursor-default" : chrome ? "cursor-pointer" : "cursor-none"} tabIndex={-1}>
        <CrownFilmStage t={t} portrait={portrait} scale={scale} />
      </button>

      {!ready && (
        <div role="status" className="absolute inset-0 flex items-center justify-center">
          <span aria-hidden="true" className="size-12 animate-spin rounded-full border-2 border-[#e0b04a]/25 border-t-[#e0b04a]" />
          <span className="sr-only">Φόρτωση βίντεο</span>
        </div>
      )}

      {paused && !ended && ready && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex size-20 items-center justify-center rounded-full border border-[#e0b04a]/60 bg-[#0c0907]/70 text-[#e0b04a] backdrop-blur">
            <Play className="size-8 translate-x-0.5" />
          </span>
        </div>
      )}

      <div className={`absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6 ${chromeClass}`}>
        <IconButton onClick={toggleMute} label={muted ? "Ήχος" : "Σίγαση"} track="crown-film-mute">
          {muted ? <VolumeX className="size-5" aria-hidden="true" /> : <Volume2 className="size-5" aria-hidden="true" />}
        </IconButton>
        <IconButton onClick={close} label="Κλείσιμο" track="crown-film-close">
          <X className="size-5" aria-hidden="true" />
        </IconButton>
      </div>

      <div className={`absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-[#0c0907]/85 to-transparent px-4 pb-3 pt-8 sm:px-6 sm:pb-5 ${chromeClass}`}>
        {ended ? (
          <IconButton onClick={replay} label="Ξαναδές το" track="crown-film-replay-bar">
            <RotateCcw className="size-5" aria-hidden="true" />
          </IconButton>
        ) : (
          <IconButton onClick={togglePause} label={paused ? "Συνέχεια" : "Παύση"} track="crown-film-pause">
            {paused ? <Play className="size-5" aria-hidden="true" /> : <Pause className="size-5" aria-hidden="true" />}
          </IconButton>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Θέση στο βίντεο"
          aria-valuemin={0}
          aria-valuemax={Math.round(CROWN_FILM.duration)}
          aria-valuenow={Math.round(t)}
          aria-valuetext={`${clock(t)} από ${clock(CROWN_FILM.duration)}`}
          data-no-track
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { from: Math.round(tRef.current) }
            scrub(e)
          }}
          onPointerMove={(e) => {
            if (drag.current) scrub(e)
          }}
          onPointerUp={() => {
            if (!drag.current) return
            track(EV.crownFilm, { action: "seek", from: drag.current.from, at: Math.round(tRef.current) })
            drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
          className="group relative h-11 flex-1 cursor-pointer touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
        >
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-[#f5ecdb]/20 transition-[height] group-hover:h-1.5">
            <div className="h-full rounded-full bg-[#e0b04a]" style={{ width: `${progress * 100}%` }} />
          </div>
          <span aria-hidden="true" className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f6dc96] shadow-[0_0_10px_rgba(224,176,74,0.8)]" style={{ left: `${progress * 100}%` }} />
        </div>
        <span className="shrink-0 font-sans text-sm font-semibold tabular-nums text-[#f5ecdb]/80" aria-hidden="true">
          {clock(t)} / {clock(CROWN_FILM.duration)}
        </span>
      </div>

      {ended && (
        <div className="absolute inset-x-0 bottom-20 flex flex-wrap items-center justify-center gap-3 px-4 sm:bottom-24">
          <button
            type="button"
            onClick={replay}
            data-track="crown-film-replay"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-[#e0b04a]/60 px-6 font-sans text-sm font-bold uppercase tracking-[0.2em] text-[#f5ecdb] transition hover:bg-[#e0b04a]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Ξαναδές το
          </button>
          <a
            href={LEGAL_ORG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(EV.crownFilm, { action: "instagram" })}
            data-track="crown-film-instagram"
            className="inline-flex h-12 items-center rounded-full bg-[#e0b04a] px-7 font-sans text-sm font-bold uppercase tracking-[0.2em] text-[#0c0907] transition hover:bg-[#f6dc96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5ecdb]"
          >
            Ακολούθησέ μας στο Instagram
          </a>
        </div>
      )}
    </div>,
    document.body,
  )
}

function IconButton({ onClick, label, track: trackLabel, children }: { onClick: () => void; label: string; track: string; children: React.ReactNode }) {
  return (
    <button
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
