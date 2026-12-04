"use client"

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Minus, Pause, Plus, RotateCcw, ScrollText, Undo2, Volume2, X, ZoomIn } from "lucide-react"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { EASE } from "./palette"

/** The user's finished sheet (v2, Dec 4 2026): title, riddle, guards and the seven stones are all in the artwork. */
const SHEET_SRC = "/carnival/guard-sheet.webp"
const SHEET_W = 1122
const SHEET_H = 1402

/** Every image the open sheet paints; decoded before it unrolls so the ink never shows on bare night. */
const SHEET_ASSETS = [SHEET_SRC]

let sheetReady: Promise<void> | null = null
function preloadSheet() {
  sheetReady ??= Promise.all(
    SHEET_ASSETS.map((src) => {
      const img = new Image()
      img.src = src
      return img.decode().catch(() => undefined)
    }),
  ).then(() => undefined)
  return sheetReady
}

const RIDDLE: string[] = [
  "Δύο φρουροί σφράγισαν το μυστικό.",
  "Ο πρώτος ακολούθησε επτά βήματα προς την πύλη.",
  "Ο δεύτερος ακολούθησε τα ίδια ίχνη για να επιστρέψει.",
  "Κανείς τους δεν παρέλειψε βήμα.",
  "Και οι δύο κράτησαν το ίδιο όνομα.",
  "Όμως όποιος ακολούθησε μόνο τον έναν,",
  "έμεινε για πάντα έξω.",
]

function RolledScroll({ reduce }: { reduce: boolean }) {
  return (
    <motion.div
      key="rolled"
      initial={reduce ? false : { opacity: 0, scaleY: 0.6, y: -20 }}
      animate={{ opacity: 1, scaleY: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.55, scaleX: 1.04, transition: { duration: 0.45, ease: EASE } }}
      transition={{ duration: 0.7, ease: EASE }}
      className="relative mx-auto w-full max-w-[36rem] origin-top"
    >
      <motion.div
        className="relative"
        animate={reduce ? { rotate: 0, y: 0 } : { rotate: [-0.6, 0.6, -0.6], y: [0, -4, 0] }}
        transition={reduce ? { duration: 0.2 } : { duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <img
          src="/carnival/scroll-rolled-seal-v3.webp"
          alt="Ένας παλιός πάπυρος, τυλιγμένος και δεμένος με σπάγκο, σφραγισμένος με κόκκινο κερί που φέρει το σήμα του The Hunt."
          width={1418}
          height={368}
          draggable={false}
          className="h-auto w-full select-none [filter:drop-shadow(0_18px_22px_rgba(0,0,0,0.75))]"
        />
      </motion.div>
    </motion.div>
  )
}

function SheetBody({ id }: { id?: string }) {
  return (
    <div id={id} className="relative" style={{ aspectRatio: `${SHEET_W} / ${SHEET_H}` }}>
      <img
        src={SHEET_SRC}
        alt=""
        width={SHEET_W}
        height={SHEET_H}
        draggable={false}
        className="absolute inset-0 size-full select-none"
      />
      <div className="sr-only">
        <h3>Η Πύλη των Δύο Φρουρών</h3>
        {RIDDLE.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>Δύο φρουροί στέκονται αντικριστά, με επτά πέτρινα βήματα ανάμεσά τους.</p>
      </div>
    </div>
  )
}

function OpenSheet({ reduce, onZoom }: { reduce: boolean; onZoom: () => void }) {
  const unroll = reduce ? 0 : 1.7
  return (
    <motion.div
      key="sheet"
      initial={reduce ? false : { clipPath: "inset(0% 0% 100% 0%)", rotateX: 18, opacity: 0.6 }}
      animate={{ clipPath: "inset(0% 0% 0% 0%)", rotateX: 0, opacity: 1 }}
      exit={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)", opacity: 0.7, transition: { duration: 0.9, ease: EASE } }}
      transition={{ duration: unroll, ease: EASE }}
      style={{ transformPerspective: 1200, transformOrigin: "50% 0%" }}
      className="relative mx-auto w-full max-w-[38rem] [filter:drop-shadow(0_22px_28px_rgba(0,0,0,0.75))]"
    >
      <div onClick={onZoom} data-track="carnival-scroll-zoom-sheet" className="cursor-zoom-in">
        <SheetBody id="ci-guard-scroll" />
      </div>
      <button
        type="button"
        onClick={onZoom}
        aria-label="Άνοιξε τον πάπυρο σε μεγέθυνση"
        data-track="carnival-scroll-zoom"
        className="absolute right-[6%] top-[4%] grid size-10 place-items-center rounded-full bg-[var(--ci-night)]/75 text-[var(--ci-cream)] backdrop-blur-sm transition hover:bg-[var(--ci-night)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
      >
        <ZoomIn className="size-4" aria-hidden="true" />
      </button>

      {!reduce && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[2%] h-10 rounded-[50%] bg-[url('/carnival/guard-sheet.webp')] bg-[length:100%_2400%] bg-bottom brightness-75 [box-shadow:0_10px_18px_-6px_rgba(0,0,0,0.8),inset_0_-8px_12px_rgba(40,18,4,0.6),inset_0_6px_8px_rgba(255,230,190,0.25)]"
          initial={{ top: "0%", opacity: 1 }}
          animate={{ top: "100%", opacity: [1, 1, 0] }}
          transition={{ duration: unroll, ease: EASE, opacity: { duration: unroll, times: [0, 0.85, 1] } }}
          style={{ translateY: "-60%" }}
        />
      )}
    </motion.div>
  )
}

const MIN_ZOOM = 1
const MAX_ZOOM = 5

function ZoomViewer({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const stageRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; s: number; x: number; y: number; mx: number; my: number } | null>(null)
  const lastTap = useRef(0)
  const moved = useRef(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  const clamp = (s: number, x: number, y: number) => {
    const stage = stageRef.current?.getBoundingClientRect()
    const sheet = sheetRef.current
    if (!stage || !sheet) return { s, x, y }
    const maxX = Math.max(0, (sheet.offsetWidth * s - stage.width) / 2) + 24
    const maxY = Math.max(0, (sheet.offsetHeight * s - stage.height) / 2) + 24
    return { s, x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) }
  }

  /** Zoom keeping the point (px, py), relative to the stage centre, fixed on screen. */
  const zoomAt = (next: number, px: number, py: number, from = view) => {
    const s = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next))
    const k = s / from.s
    return clamp(s, px - (px - from.x) * k, py - (py - from.y) * k)
  }

  const centre = (clientX: number, clientY: number) => {
    const r = stageRef.current!.getBoundingClientRect()
    return { px: clientX - r.left - r.width / 2, py: clientY - r.top - r.height / 2 }
  }

  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = "hidden"
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "+" || e.key === "=") setView((v) => zoomAt(v.s * 1.4, 0, 0, v))
      if (e.key === "-") setView((v) => zoomAt(v.s / 1.4, 0, 0, v))
    }
    const stage = stageRef.current
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const { px, py } = centre(e.clientX, e.clientY)
      setView((v) => (e.ctrlKey || Math.abs(e.deltaY) > 0 ? zoomAt(v.s * Math.exp(-e.deltaY * 0.0018), px, py, v) : v))
    }
    window.addEventListener("keydown", onKey)
    stage?.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      root.style.overflow = prev
      window.removeEventListener("keydown", onKey)
      stage?.removeEventListener("wheel", onWheel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startGesture = () => {
    const pts = [...pointers.current.values()]
    if (pts.length === 0) return (gesture.current = null)
    const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length
    const my = pts.reduce((a, p) => a + p.y, 0) / pts.length
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0
    gesture.current = { dist, s: view.s, x: view.x, y: view.y, mx, my }
  }

  const onDown = (e: ReactPointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved.current = false
    startGesture()
  }

  const onMove = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    const pts = [...pointers.current.values()]
    const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length
    const my = pts.reduce((a, p) => a + p.y, 0) / pts.length
    if (Math.hypot(mx - g.mx, my - g.my) > 4) moved.current = true
    if (pts.length > 1 && g.dist > 0) {
      moved.current = true
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const { px, py } = centre(g.mx, g.my)
      const zoomed = zoomAt(g.s * (dist / g.dist), px, py, { s: g.s, x: g.x, y: g.y })
      setView(clamp(zoomed.s, zoomed.x + (mx - g.mx), zoomed.y + (my - g.my)))
    } else {
      setView(clamp(g.s, g.x + (mx - g.mx), g.y + (my - g.my)))
    }
  }

  const onUp = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (!moved.current && pointers.current.size === 0) {
      const now = performance.now()
      if (now - lastTap.current < 320) {
        const { px, py } = centre(e.clientX, e.clientY)
        setView((v) => (v.s > 1.5 ? clamp(1, 0, 0) : zoomAt(2.6, px, py, v)))
        lastTap.current = 0
      } else lastTap.current = now
    }
    startGesture()
  }

  const step = (factor: number) => setView((v) => zoomAt(v.s * factor, 0, 0, v))

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Ο πάπυρος σε μεγέθυνση"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[200] flex flex-col bg-[#0b0806]/95 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="font-sans text-xs uppercase tracking-[0.2em] text-[#f3e6cc]/60">
          <span className="hidden sm:inline">Κύλισε ή πάτα δύο φορές για μεγέθυνση</span>
          <span className="sm:hidden">Τσίμπησε ή πάτα δύο φορές</span>
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Κλείσιμο μεγέθυνσης"
          data-track="carnival-scroll-zoom-close"
          className="grid size-11 place-items-center rounded-full bg-[#f3e6cc]/10 text-[#f3e6cc] transition hover:bg-[#f3e6cc]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b54a]"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={stageRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className={`relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden ${view.s > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
      >
        <div
          ref={sheetRef}
          className="w-[min(94vw,40rem)] shrink-0 [filter:drop-shadow(0_22px_28px_rgba(0,0,0,0.75))]"
          style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` }}
        >
          <SheetBody />
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 px-4 pb-5 pt-3">
        <ZoomButton label="Σμίκρυνση" onClick={() => step(1 / 1.4)} disabled={view.s <= MIN_ZOOM}>
          <Minus className="size-5" aria-hidden="true" />
        </ZoomButton>
        <span className="w-14 text-center font-sans text-sm tabular-nums text-[#f3e6cc]/80" aria-live="polite">
          {Math.round(view.s * 100)}%
        </span>
        <ZoomButton label="Μεγέθυνση" onClick={() => step(1.4)} disabled={view.s >= MAX_ZOOM}>
          <Plus className="size-5" aria-hidden="true" />
        </ZoomButton>
        <ZoomButton label="Επαναφορά" onClick={() => setView({ s: 1, x: 0, y: 0 })} disabled={view.s === 1 && view.x === 0 && view.y === 0}>
          <RotateCcw className="size-5" aria-hidden="true" />
        </ZoomButton>
      </div>
    </motion.div>,
    document.body,
  )
}

function ZoomButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-[#f3e6cc]/10 text-[#f3e6cc] transition hover:bg-[#f3e6cc]/20 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b54a]"
    >
      {children}
    </button>
  )
}

export function GuardScroll() {
  const reduce = useReducedMotion() ?? false
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(false)

  const [preparing, setPreparing] = useState(false)

  useEffect(() => {
    void preloadSheet()
  }, [])

  const openScroll = () => {
    if (preparing) return
    track(EV.carnivalScroll, { action: "open" })
    setPreparing(true)
    preloadSheet().then(() => {
      setPreparing(false)
      setOpen(true)
    })
  }

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [narrating, setNarrating] = useState(false)

  useEffect(() => () => audioRef.current?.pause(), [])

  const stopNarration = () => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    audio.currentTime = 0
    setNarrating(false)
  }

  const toggleNarration = () => {
    let audio = audioRef.current
    if (!audio) {
      audio = new Audio("/carnival/scroll-narration.mp3")
      audio.preload = "auto"
      audio.addEventListener("ended", () => {
        setNarrating(false)
        track(EV.carnivalScroll, { action: "narrate_end" })
      })
      audioRef.current = audio
    }
    if (audio.paused) {
      audio.play().then(
        () => setNarrating(true),
        () => setNarrating(false),
      )
      track(EV.carnivalScroll, { action: "narrate_play", from: Math.round(audio.currentTime) })
    } else {
      audio.pause()
      setNarrating(false)
      track(EV.carnivalScroll, { action: "narrate_pause", at: Math.round(audio.currentTime) })
    }
  }

  const closeScroll = () => {
    stopNarration()
    setOpen(false)
    track(EV.carnivalScroll, { action: "close" })
  }

  const openZoom = () => {
    setZoom(true)
    track(EV.carnivalScroll, { action: "zoom" })
  }

  return (
    <div className="relative w-full">
      <AnimatePresence mode="wait" initial={false}>
        {open ? <OpenSheet key="sheet" reduce={reduce} onZoom={openZoom} /> : <RolledScroll key="rolled" reduce={reduce} />}
      </AnimatePresence>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:mt-8">
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduce ? 0 : 1.9, duration: 0.6 }}
            className="flex flex-wrap items-center justify-center gap-2"
          >
            <button
              type="button"
              onClick={toggleNarration}
              aria-pressed={narrating}
              data-track="carnival-scroll-narrate"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#f2cf7a] to-[var(--ci-gold)] px-5 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--ci-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)]"
            >
              {narrating ? <Pause className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
              {narrating ? "Παύση" : "Άκου τον πάπυρο"}
            </button>
            <button
              type="button"
              onClick={openZoom}
              data-track="carnival-scroll-zoom"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--ci-gold)]/50 px-5 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--ci-gold)] transition hover:bg-[var(--ci-gold)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
            >
              <ZoomIn className="size-4" aria-hidden="true" />
              Μεγέθυνση
            </button>
            <button
              type="button"
              onClick={closeScroll}
              aria-controls="ci-guard-scroll"
              aria-expanded={open}
              data-track="carnival-scroll-close"
              className="inline-flex h-11 items-center gap-2 rounded-full px-4 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--ci-cream)]/60 transition hover:text-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
            >
              <Undo2 className="size-4" aria-hidden="true" />
              Τύλιξε τον πάπυρο
            </button>
          </motion.div>
        ) : (
          <motion.button
            type="button"
            onClick={openScroll}
            aria-controls="ci-guard-scroll"
            aria-expanded={open}
            aria-busy={preparing}
              data-track="carnival-scroll-open"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6, ease: EASE }}
            whileTap={{ scale: 0.97 }}
            className="relative inline-flex h-14 items-center gap-3 rounded-full bg-gradient-to-b from-[#f2cf7a] to-[var(--ci-gold)] px-7 font-sans text-sm font-bold uppercase tracking-[0.18em] text-[var(--ci-night)] shadow-[0_0_40px_-8px_var(--ci-gold)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)]"
          >
              {!reduce && <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-[var(--ci-gold)]/25 [animation-duration:2.4s]" />}
              <ScrollText className="relative size-5" aria-hidden="true" />
              <span className="relative">{preparing ? "Ο πάπυρος ξετυλίγεται…" : "Άνοιξε τον πάπυρο"}</span>
          </motion.button>
        )}
      </div>

      <AnimatePresence>{zoom && <ZoomViewer key="zoom" onClose={() => setZoom(false)} />}</AnimatePresence>
    </div>
  )
}
