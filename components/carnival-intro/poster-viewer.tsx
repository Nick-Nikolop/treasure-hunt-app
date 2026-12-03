"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Flame, Minus, NotebookPen, Plus, Scan, X } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react"
import { createPortal } from "react-dom"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { INK_MARKS } from "@/lib/carnival-intro/poster"
import { cn } from "@/lib/utils"
import { buzz } from "./haptics"
import { Notebook } from "./notebook"
import { EASE, PALETTE } from "./palette"

export const POSTER_SRC = "/carnival/invitation.webp"
/** Width / height of the invitation scan (1638 × 2047). */
export const POSTER_ASPECT = 1638 / 2047
const PAD = 28
const Z_MIN = 1
const Z_MAX = 6
/** Seconds of steady heat right over a mark before the lemon juice has fully browned. */
const HEAT_SECONDS = 1.3
/** Share of the light radius that reveals ink; the visible pool of light ends at the same edge. */
const REVEAL = 0.8
/** Low-res grid of how much the flame has toasted the paper; it slowly goes golden-brown where you linger. */
const TOAST_W = 40
const TOAST_H = Math.round(TOAST_W / (1638 / 2047))
const TOAST_RATE = 0.05
const TOAST_MAX = 0.28
/** Lantern glyph size, and where its flame sits inside it so the light centres on the flame. */
const LANTERN_SRC = "/carnival/lantern-v2.webp"
/** The animated lantern is 168×306 px; its flame sits at (85, 219) and the ring top at (83, 2). */
const LANTERN_SCALE = 56 / 168
const LANTERN_W = 168 * LANTERN_SCALE
const LANTERN_H = 306 * LANTERN_SCALE
const FLAME_X = 85 * LANTERN_SCALE
const FLAME_Y = 219 * LANTERN_SCALE
const HANDLE_X = 83 * LANTERN_SCALE
const HANDLE_Y = 2 * LANTERN_SCALE
/** On screen the lantern is scaled to the viewer: a small hand lantern on phones, never bulky on desktop. */
const lanternScaleFor = (sw: number, sh: number) => clamp(Math.min(sw, sh) * 0.042, 26, 38) / LANTERN_W
/** Fingers would cover the light, so on touch the lantern hangs a little above the fingertip. */
const TOUCH_LIFT = 72
const EMBERS = [
  { dx: -10, delay: 0 },
  { dx: 7, delay: 0.45 },
  { dx: -3, delay: 0.9 },
  { dx: 12, delay: 1.3 },
]

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** Heated lemon juice: a dry brown stroke that bleeds a little into the paper fibres. */
const SCORCH_SHADOW = "0 0 1px rgba(70,30,6,0.9), 0 0 3px rgba(120,55,12,0.55), 0 0 9px rgba(160,80,20,0.25)"

function LemonInk({ refs }: { refs: React.MutableRefObject<(HTMLSpanElement | null)[]> }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {INK_MARKS.map((m, i) => (
        <span
          key={m.code}
          ref={(el) => {
            refs.current[i] = el
          }}
          className="absolute whitespace-nowrap font-serif font-bold italic leading-none text-[var(--ci-scorch)]"
          style={{
            left: `${m.x * 100}%`,
            top: `${m.y * 100}%`,
            fontSize: `${m.size}cqw`,
            opacity: 0,
            transform: `translate(-50%, -50%) rotate(${m.rot}deg)`,
            textShadow: SCORCH_SHADOW,
          }}
        >
          <span
            className="absolute -inset-x-[0.6em] -inset-y-[0.5em] -z-10 rounded-[50%]"
            style={{ background: "radial-gradient(closest-side, rgba(150,72,18,0.32), rgba(150,72,18,0.12) 60%, transparent)" }}
          />
          {m.code}
          <sub className="ml-[0.04em] text-[0.6em] [vertical-align:-0.28em]">({m.sub})</sub>
        </span>
      ))}
    </div>
  )
}

/** A bronze hand lantern with a live flame. The light pool is drawn separately, centred on its flame. */
function LanternGlyph() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- animated webp, must not be re-encoded
    <img
      src={LANTERN_SRC}
      alt=""
      width={LANTERN_W}
      height={LANTERN_H}
      loading="eager"
      decoding="async"
      draggable={false}
      className="block select-none drop-shadow-[0_8px_12px_rgba(0,0,0,0.7)]"
    />
  )
}

function ToolButton({
  label,
  onClick,
  disabled,
  children,
  className,
  pressed,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
  className?: string
  pressed?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "grid size-11 place-items-center rounded-full text-[var(--ci-cream)]/80 transition hover:bg-[var(--ci-cream)]/10 hover:text-[var(--ci-cream)] disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]",
        className,
      )}
    >
      {children}
    </button>
  )
}

export function PosterViewer({
  found,
  onFound,
  notes,
  onNotes,
  notesSynced = false,
  onClose,
  onLantern,
}: {
  found: number[]
  onFound: (index: number) => void
  onLantern?: () => void
  notes: string
  onNotes: (v: string) => void
  notesSynced?: boolean
  onClose: () => void
}) {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const posterRef = useRef<HTMLDivElement>(null)
  const lightRef = useRef<HTMLDivElement>(null)
  const flameRef = useRef<HTMLSpanElement>(null)
  const inkRefs = useRef<(HTMLSpanElement | null)[]>([])

  const size = useRef({ w: 0, h: 0 })
  const target = useRef({ x: 0.5, y: 0.35 })
  const cur = useRef({ x: 0.5, y: 0.35 })
  const zoom = useRef(Z_MIN)
  const zoomCur = useRef(Z_MIN)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; z: number } | null>(null)
  const miniRef = useRef<HTMLSpanElement>(null)
  const miniShown = useRef(false)
  const onFoundRef = useRef(onFound)
  onFoundRef.current = onFound

  /** Seconds-of-light per mark, 0..1; only used to report a mark as found. */
  const heat = useRef<number[]>(INK_MARKS.map(() => 0))
  /** How strongly the lantern lights each mark this frame, and what is shown (eased toward it). Ink is only visible under the flame. */
  const lit = useRef<number[]>(INK_MARKS.map(() => 0))
  const glow = useRef<number[]>(INK_MARKS.map(() => 0))
  const reported = useRef(new Set(found))
  /** Lantern position in stage pixels; null = centre of the stage (keyboard or before the first move). */
  const flame = useRef<{ x: number; y: number } | null>(null)
  /** Where the lantern actually is: it trails the pointer a little, like something carried. */
  const flameCur = useRef<{ x: number; y: number } | null>(null)
  const swing = useRef({ a: 0, v: 0 })
  /** 0 = dark, 1 = fully lit. Eases both ways so the flame catches and dies instead of blinking. */
  const ignite = useRef(0)
  /** Brief flare when a mark finishes browning. */
  const flare = useRef(0)
  const toastRef = useRef<HTMLCanvasElement>(null)
  const toast = useRef(new Float32Array(TOAST_W * TOAST_H))
  const toastDirty = useRef(false)
  const toastImg = useRef<ImageData | null>(null)

  const [lantern, setLantern] = useState(false)
  const lanternRef = useRef(false)
  lanternRef.current = lantern
  const lanternUsed = useRef(false)
  const [lanternSeen, setLanternSeen] = useState(false)
  const [revealed, setRevealed] = useState<string | null>(null)
  const [heatedNow, setHeatedNow] = useState(0)
  const maxZoom = useRef(Z_MIN)
  const [zoomUi, setZoomUi] = useState(Z_MIN)
  const [notesOpen, setNotesOpen] = useState(false)
  const [touch, setTouch] = useState(false)
  const openedAt = useRef(0)

  const layout = (z: number) => {
    const { w: sw, h: sh } = size.current
    let h0 = sh - PAD * 2
    let w0 = h0 * POSTER_ASPECT
    if (w0 > sw - PAD * 2) {
      w0 = sw - PAD * 2
      h0 = w0 / POSTER_ASPECT
    }
    return { sw, sh, W: w0 * z, H: h0 * z }
  }

  const offset = (view: number, len: number, p: number) => (len <= view - PAD * 2 ? (view - len) / 2 : PAD + (view - PAD * 2 - len) * p)

  const focusFromScreen = (clientX: number, clientY: number) => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    const { sw, sh, W, H } = layout(zoom.current)
    const x = clientX - rect.left
    const y = clientY - rect.top
    const inv = (pos: number, view: number, len: number) =>
      len <= view - PAD * 2 ? (pos - (view - len) / 2) / len : (pos - PAD) / (view - PAD * 2)
    target.current = { x: clamp(inv(x, sw, W)), y: clamp(inv(y, sh, H)) }
  }

  const moveFlame = (clientX: number, clientY: number, finger = false) => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    flame.current = { x: clientX - rect.left, y: clientY - rect.top - (finger ? TOUCH_LIFT : 0) }
  }

  const setZoom = (z: number) => {
    const next = clamp(z, Z_MIN, Z_MAX)
    zoom.current = next
    maxZoom.current = Math.max(maxZoom.current, next)
    setZoomUi(next)
  }

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches)
    openedAt.current = performance.now()
    document.documentElement.style.overflow = "hidden"
    track(EV.carnivalPosterOpen, { fullscreen: false })
    return () => {
      document.documentElement.style.overflow = ""
      track(
        EV.carnivalPosterClose,
        { lantern: lanternUsed.current, zoomed: maxZoom.current > 1.2 },
        { durationMs: Math.round(performance.now() - openedAt.current) },
      )
    }
  }, [])

  const last = useRef({ W: 0, H: 0, left: NaN, top: NaN })
  const lastLight = useRef("")

  const paint = () => {
    const el = posterRef.current
    if (!el) return
    const { sw, sh, W, H } = layout(zoomCur.current)
    if (W <= 0 || H <= 0) return
    const p = cur.current
    const left = offset(sw, W, p.x)
    const top = offset(sh, H, p.y)
    const prev = last.current
    // Skip style writes when the camera is at rest, so an idle invitation costs nothing per frame.
    if (Math.abs(prev.W - W) < 0.1 && Math.abs(prev.H - H) < 0.1 && Math.abs(prev.left - left) < 0.1 && Math.abs(prev.top - top) < 0.1) return
    last.current = { W, H, left, top }
    el.style.width = `${W}px`
    el.style.height = `${H}px`
    el.style.transform = `translate3d(${left}px, ${top}px, 0)`
    const mini = miniRef.current
    if (mini) {
      const vw = Math.min(1, sw / W)
      const vh = Math.min(1, sh / H)
      mini.style.left = `${clamp(-left / W, 0, 1 - vw) * 100}%`
      mini.style.top = `${clamp(-top / H, 0, 1 - vh) * 100}%`
      mini.style.width = `${vw * 100}%`
      mini.style.height = `${vh * 100}%`
    }
  }

  const paintInk = () => {
    for (let i = 0; i < INK_MARKS.length; i++) {
      const el = inkRefs.current[i]
      if (!el) continue
      const g = glow.current
      const goal = lit.current[i]
      g[i] = reduce ? goal : g[i] + (goal - g[i]) * (goal > g[i] ? 0.18 : 0.08)
      if (g[i] < 0.002) g[i] = 0
      const v = (g[i] * INK_MARKS[i].ink).toFixed(3)
      if (el.style.opacity !== v) el.style.opacity = v
    }
  }

  const paintToast = () => {
    if (!toastDirty.current) return
    const ctx = toastRef.current?.getContext("2d")
    if (!ctx) return
    toastDirty.current = false
    const img = toastImg.current ?? (toastImg.current = ctx.createImageData(TOAST_W, TOAST_H))
    const t = toast.current
    for (let i = 0; i < t.length; i++) {
      const o = i * 4
      img.data[o] = 150
      img.data[o + 1] = 82
      img.data[o + 2] = 24
      img.data[o + 3] = Math.round(t[i] * 255)
    }
    ctx.putImageData(img, 0, 0)
  }

  /** The paper slowly goes golden where the flame lingers. Bounded, so it never burns through. */
  const toastPaper = (dt: number, pos: { x: number; y: number }, R: number) => {
    const { W, H, left, top } = last.current
    if (!(W > 0)) return
    const fx = (pos.x - left) / W
    const fy = (pos.y - top) / H
    const rx = (R * 0.55) / W
    const ry = (R * 0.55) / H
    const x0 = Math.max(0, Math.floor((fx - rx) * TOAST_W))
    const x1 = Math.min(TOAST_W - 1, Math.ceil((fx + rx) * TOAST_W))
    const y0 = Math.max(0, Math.floor((fy - ry) * TOAST_H))
    const y1 = Math.min(TOAST_H - 1, Math.ceil((fy + ry) * TOAST_H))
    const t = toast.current
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const dx = ((gx + 0.5) / TOAST_W - fx) / rx
        const dy = ((gy + 0.5) / TOAST_H - fy) / ry
        const d2 = dx * dx + dy * dy
        if (d2 >= 1) continue
        const i = gy * TOAST_W + gx
        if (t[i] >= TOAST_MAX) continue
        t[i] = Math.min(TOAST_MAX, t[i] + dt * TOAST_RATE * (1 - d2))
        toastDirty.current = true
      }
    }
  }

  /** Carries the lantern, draws its pool of light and warms the marks under it. */
  const warm = (dt: number, t: number) => {
    const { w: sw, h: sh } = size.current
    const light = lightRef.current
    const flameEl = flameRef.current
    const goal = flame.current ?? { x: sw / 2, y: sh / 2 }
    const prev = flameCur.current ?? goal
    const follow = reduce ? 1 : 0.32
    const pos = { x: prev.x + (goal.x - prev.x) * follow, y: prev.y + (goal.y - prev.y) * follow }
    flameCur.current = pos

    // A carried lantern swings against the direction it's moved, then settles.
    const s = swing.current
    if (reduce) s.a = 0
    else {
      const aim = clamp(-(pos.x - prev.x) * 1.4, -26, 26)
      s.v = (s.v + (aim - s.a) * 0.12) * 0.82
      s.a += s.v
    }

    const ig = ignite.current
    flare.current *= 0.93
    const fl = flare.current
    const flicker = reduce ? 1 : 1 + Math.sin(t * 0.011) * 0.03 + Math.sin(t * 0.027 + 1.3) * 0.02 + Math.sin(t * 0.061 + 0.4) * 0.012
    const R = clamp(Math.min(sw, sh) * 0.2, 90, 170) * flicker * (0.3 + 0.7 * ig) * (1 + fl * 0.22)

    if (flameEl) {
      // Scaled around the handle, so shift by the scaled handle→flame distance to keep the flame on the light.
      const k = lanternScaleFor(sw, sh)
      const tx = pos.x - HANDLE_X - k * (FLAME_X - HANDLE_X)
      const ty = pos.y - HANDLE_Y - k * (FLAME_Y - HANDLE_Y)
      flameEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${s.a.toFixed(2)}deg) scale(${k.toFixed(3)})`
      flameEl.style.opacity = Math.min(1, ig * 1.6).toFixed(3)
    }
    if (light) {
      const a = (v: number) => (v * ig).toFixed(3)
      const bg =
        ig < 0.005
          ? "none"
          : `radial-gradient(circle at ${pos.x.toFixed(0)}px ${pos.y.toFixed(0)}px, rgba(255,190,115,${a(0.28 + fl * 0.14)}) 0px, rgba(255,150,70,${a(0.13 + fl * 0.08)}) ${(R * 0.5).toFixed(0)}px, rgba(8,5,3,0) ${(R * REVEAL * 0.92).toFixed(0)}px, rgba(8,5,3,${a(0.66)}) ${(R * REVEAL * 1.2).toFixed(0)}px, rgba(8,5,3,${a(0.8)}) ${(R * 2.4).toFixed(0)}px)`
      if (bg !== lastLight.current) {
        lastLight.current = bg
        light.style.background = bg
      }
    }

    const { W, H, left, top } = last.current
    if (!(W > 0)) return
    for (let i = 0; i < INK_MARKS.length; i++) {
      const m = INK_MARKS[i]
      const d = Math.hypot(left + m.x * W - pos.x, top + m.y * H - pos.y)
      lit.current[i] = d >= R * REVEAL ? 0 : Math.pow(clamp((1 - d / (R * REVEAL)) * 1.8), 0.7) * clamp((ig - 0.3) / 0.5)
    }

    // The flame needs to have properly caught before it counts as heating anything.
    if (!lanternRef.current || ig < 0.6) return
    toastPaper(dt, pos, R)
    const finished: number[] = []
    for (let i = 0; i < INK_MARKS.length; i++) {
      if (heat.current[i] >= 1 || lit.current[i] <= 0) continue
      heat.current[i] = Math.min(1, heat.current[i] + (dt / HEAT_SECONDS) * lit.current[i])
      if (heat.current[i] >= 1) finished.push(i)
    }
    for (const i of finished) {
      if (reported.current.has(i)) continue
      reported.current.add(i)
      onFoundRef.current(i)
      flare.current = 1
      buzz("found")
      setHeatedNow((n) => n + 1)
      setRevealed(`${INK_MARKS[i].code}(${INK_MARKS[i].sub})`)
    }
  }

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const measure = () => {
      const r = stage.getBoundingClientRect()
      size.current = { w: r.width, h: r.height }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setZoom(zoom.current * Math.exp(-e.deltaY * 0.0018))
      focusFromScreen(e.clientX, e.clientY)
    }
    stage.addEventListener("wheel", onWheel, { passive: false })
    const onMouseMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return
      focusFromScreen(e.clientX, e.clientY)
      moveFlame(e.clientX, e.clientY)
    }
    window.addEventListener("pointermove", onMouseMove, { passive: true })

    let raf = 0
    let prevT = performance.now()
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - prevT) / 1000)
      prevT = t
      const k = reduce ? 1 : 0.22
      cur.current.x += (target.current.x - cur.current.x) * k
      cur.current.y += (target.current.y - cur.current.y) * k
      zoomCur.current += (zoom.current - zoomCur.current) * (reduce ? 1 : 0.2)
      paint()
      const on = lanternRef.current ? 1 : 0
      ignite.current = reduce ? on : ignite.current + (on - ignite.current) * (on ? 0.07 : 0.09)
      if (ignite.current < 0.002 && !on) ignite.current = 0
      lit.current.fill(0)
      if (on || ignite.current > 0 || lastLight.current !== "none") warm(dt, t)
      paintInk()
      paintToast()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      stage.removeEventListener("wheel", onWheel)
      window.removeEventListener("pointermove", onMouseMove)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleLantern = () => {
    const next = !lanternRef.current
    const first = next && !lanternUsed.current
    setLantern(next)
    if (next) lanternUsed.current = true
    if (first) setLanternSeen(true)
    if (next) onLantern?.()
    track(EV.carnivalLantern, { on: next, first })
  }

  const openNotes = () => {
    setNotesOpen(true)
    track(EV.carnivalNotesOpen, { where: "poster" })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT")) return
      if (e.key === "Escape") {
        if (notesOpen) setNotesOpen(false)
        else onClose()
        return
      }
      if (e.key === "l" || e.key === "L" || e.key === "λ" || e.key === "Λ") {
        toggleLantern()
        return
      }
      if (e.key === "+" || e.key === "=") return setZoom(zoom.current * 1.4)
      if (e.key === "-" || e.key === "_") return setZoom(zoom.current / 1.4)
      const step = e.shiftKey ? 0.12 : 0.04
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step / 2], ArrowDown: [0, step / 2] }[e.key]
      if (!d) return
      e.preventDefault()
      // Keyboard users carry the lantern at the centre of the screen and move the paper under it.
      flame.current = null
      if (zoom.current < 1.6) setZoom(2.2)
      target.current = { x: clamp(target.current.x + d[0]), y: clamp(target.current.y + d[1]) }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [notesOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Touch panning: the paper follows the finger, like a photo viewer (drag down = see higher up). */
  const panFrom = useRef<{ x: number; y: number } | null>(null)
  const panBy = (dx: number, dy: number) => {
    const { sw, sh, W, H } = layout(zoom.current)
    const rangeX = sw - PAD * 2 - W
    const rangeY = sh - PAD * 2 - H
    target.current = {
      x: rangeX < 0 ? clamp(target.current.x + dx / rangeX) : target.current.x,
      y: rangeY < 0 ? clamp(target.current.y + dy / rangeY) : target.current.y,
    }
  }
  const midpoint = () => {
    const [a, b] = [...pointers.current.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Capturing on the stage would retarget the click away from overlaid controls (the close button).
    if ((e.target as HTMLElement).closest("button, a, [data-viewer-ui]")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom.current }
      panFrom.current = midpoint()
      return
    }
    if (e.pointerType === "touch") {
      panFrom.current = { x: e.clientX, y: e.clientY }
      if (lanternRef.current) moveFlame(e.clientX, e.clientY, true)
      return
    }
    focusFromScreen(e.clientX, e.clientY)
    moveFlame(e.clientX, e.clientY)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      setZoom(pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d))
      const m = midpoint()
      if (panFrom.current) panBy(m.x - panFrom.current.x, m.y - panFrom.current.y)
      panFrom.current = m
      return
    }
    if (e.pointerType !== "touch" || !pointers.current.has(e.pointerId)) return
    // With the lantern lit, one finger carries the light; two fingers still pan and zoom.
    if (lanternRef.current) {
      moveFlame(e.clientX, e.clientY, true)
      return
    }
    if (panFrom.current) panBy(e.clientX - panFrom.current.x, e.clientY - panFrom.current.y)
    panFrom.current = { x: e.clientX, y: e.clientY }
  }

  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, [data-viewer-ui]")) return
    setZoom(zoom.current > 1.6 ? Z_MIN : 2.5)
    focusFromScreen(e.clientX, e.clientY)
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    // Carry on panning smoothly with the finger that stays down.
    const rest = [...pointers.current.values()][0]
    panFrom.current = rest ? { ...rest } : null
  }

  if (typeof document === "undefined") return null

  // Separate show/hide thresholds so a pinch hovering near one value doesn't make the minimap blink.
  if (zoomUi > 1.3) miniShown.current = true
  else if (zoomUi < 1.15) miniShown.current = false
  const showMini = miniShown.current

  const hint = !lanternSeen
    ? "Κάτι είναι γραμμένο με αόρατο μελάνι. Άναψε το φανάρι από κάτω."
    : lantern && heatedNow === 0
      ? touch
        ? "Σύρε το φανάρι αργά πάνω στο χαρτί."
        : "Πέρνα το φανάρι αργά πάνω από το χαρτί."
      : touch
        ? "Τσίμπησε για ζουμ, σύρε για να κινηθείς, διπλό πάτημα για κοντινό"
        : "Ροδέλα για ζουμ, κίνησε το ποντίκι για να κινηθείς, διπλό κλικ για κοντινό"

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Η πρόσκληση σε πλήρη οθόνη"
      style={{ ...PALETTE, colorScheme: "dark" } as CSSProperties}
      className="fixed inset-x-0 top-0 z-[70] flex h-[100dvh] flex-col overflow-hidden overscroll-none bg-[var(--ci-night)] font-sans text-[var(--ci-cream)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 60% 70% at 50% 45%, rgba(224,176,74,0.12) 0%, transparent 75%)" }}
      />

      <div
        ref={stageRef}
        className={cn(
          "relative min-h-0 flex-1 touch-none select-none overflow-hidden [contain:paint] [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
          lantern && !touch && "cursor-none",
        )}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      >
        <div
          ref={posterRef}
          role="img"
          aria-label={lantern ? "Η πρόσκληση στο φως του φαναριού" : "Η πρόσκληση του The Hunt για το Καλαματιανό Καρναβάλι"}
          className="absolute left-0 top-0 overflow-hidden rounded-[2px] shadow-[0_50px_120px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(224,176,74,0.12)] will-change-transform"
          style={{ containerType: "inline-size" } as CSSProperties}
        >
          <Image src={POSTER_SRC} alt="" fill priority unoptimized draggable={false} className="pointer-events-none object-cover" />
          <canvas
            ref={toastRef}
            width={TOAST_W}
            height={TOAST_H}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full mix-blend-multiply"
          />
          <LemonInk refs={inkRefs} />
        </div>

        {/* The room goes dark around the flame; only the paper under it is warm and readable. */}
        <div ref={lightRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <span
          ref={flameRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 block opacity-0 will-change-transform"
          style={{ width: LANTERN_W, height: LANTERN_H, transformOrigin: `${HANDLE_X}px ${HANDLE_Y}px` }}
        >
          <span
            className="absolute rounded-full"
            style={{
              left: FLAME_X - 26,
              top: FLAME_Y - 26,
              width: 52,
              height: 52,
              background: "radial-gradient(closest-side, rgba(255,200,120,0.55), rgba(255,150,70,0.18) 60%, transparent)",
            }}
          />
          {lantern &&
            EMBERS.map((e) => (
              <span
                key={e.delay}
                className="ci-ember absolute size-1 rounded-full bg-[var(--ci-flame)] shadow-[0_0_6px_1px_rgba(255,170,80,0.9)]"
                style={{ left: FLAME_X - 2, top: FLAME_Y - 12, animationDelay: `${e.delay}s`, "--ember-dx": `${e.dx}px` } as CSSProperties}
              />
            ))}
          <span className="relative block">
            <LanternGlyph />
          </span>
        </span>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-gradient-to-b from-[var(--ci-night)] via-[var(--ci-night)]/60 to-transparent px-4 pb-10 pt-4 sm:px-6 sm:pt-5">
          <div className="flex flex-col gap-1">
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.35em] text-[var(--ci-gold)]">Η πρόσκληση</p>
            <AnimatePresence mode="wait">
              <motion.p
                key={hint}
                className="max-w-[46ch] font-sans text-sm text-[var(--ci-cream)]/70"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.3 }}
              >
                {hint}
              </motion.p>
            </AnimatePresence>
            <p className="sr-only" aria-live="polite">
              {revealed ? `Φάνηκε ένα κρυμμένο σημάδι: ${revealed}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              data-track="carnival-poster-close"
              data-viewer-ui
              aria-label="Κλείσιμο πρόσκλησης"
              className="pointer-events-auto relative z-10 inline-flex h-12 cursor-pointer items-center gap-3 rounded-full bg-[var(--ci-cream)] pl-4 pr-2 font-sans text-sm font-bold text-[var(--ci-night)] shadow-[0_10px_40px_-8px_rgba(0,0,0,0.8)] transition hover:bg-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)] sm:h-14 sm:pl-5 sm:pr-2.5 sm:text-base"
            >
              <X className="size-5" aria-hidden="true" />
              <span>Κλείσιμο</span>
              <kbd className="hidden h-8 items-center rounded-full bg-[var(--ci-night)]/10 px-3 font-sans text-xs font-bold uppercase tracking-widest text-[var(--ci-night)]/70 sm:inline-flex">
                Esc
              </kbd>
            </button>
          </div>
        </div>

        <div
          data-viewer-ui
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute bottom-4 right-4 z-10 aspect-[4/5] w-16 overflow-hidden rounded-md border border-[var(--ci-cream)]/20 bg-[var(--ci-night)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] transition-all duration-300 sm:w-20",
            showMini ? "opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <Image src={POSTER_SRC} alt="" fill sizes="80px" className="object-cover opacity-60" />
          <span ref={miniRef} className="absolute rounded-[2px] border-2 border-[var(--ci-gold)] shadow-[0_0_0_999px_rgba(12,9,7,0.45)]" />
        </div>
      </div>

      <div className="relative z-10 flex justify-center bg-[var(--ci-night)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 [transform:translateZ(0)]">
        <div className="flex items-center gap-1 rounded-full border border-[var(--ci-gold)]/20 bg-[var(--ci-ash)] p-1.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)]">
          <ToolButton label="Σμίκρυνση" onClick={() => setZoom(zoom.current / 1.5)} disabled={zoomUi <= Z_MIN + 0.01}>
            <Minus className="size-5" aria-hidden="true" />
          </ToolButton>
          <input
            type="range"
            min={Z_MIN}
            max={Z_MAX}
            step={0.1}
            value={zoomUi}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Επίπεδο ζουμ"
            className="hidden h-1 w-28 cursor-pointer accent-[var(--ci-gold)] sm:block"
          />
          <span className="w-9 text-center font-sans text-xs font-bold tabular-nums text-[var(--ci-cream)]/60 sm:w-11" aria-live="polite">
            {zoomUi.toFixed(1)}×
          </span>
          <ToolButton label="Μεγέθυνση" onClick={() => setZoom(zoom.current * 1.5)} disabled={zoomUi >= Z_MAX - 0.01}>
            <Plus className="size-5" aria-hidden="true" />
          </ToolButton>
          <ToolButton label="Ολόκληρη η πρόσκληση" onClick={() => setZoom(Z_MIN)} disabled={zoomUi <= Z_MIN + 0.01}>
            <Scan className="size-5" aria-hidden="true" />
          </ToolButton>

          <span aria-hidden="true" className="mx-1 h-7 w-px bg-[var(--ci-cream)]/12" />

          <button
            type="button"
            onClick={toggleLantern}
            aria-pressed={lantern}
            aria-label={lantern ? "Φανάρι: αναμμένο. Πάτα για να το σβήσεις" : "Φανάρι: σβηστό. Πάτα για να το ανάψεις"}
            data-track={lantern ? "carnival-lantern-off" : "carnival-lantern-on"}
            className={cn(
              "relative inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 font-sans text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)] sm:gap-2.5 sm:px-5",
              lantern
                ? "bg-[var(--ci-flame)] text-[var(--ci-night)] shadow-[0_0_34px_-2px_var(--ci-flame)]"
                : "bg-[var(--ci-gold)] text-[var(--ci-night)] hover:brightness-110",
            )}
          >
            {!lanternSeen && !reduce && (
              <span aria-hidden="true" className="absolute -inset-1.5 animate-ping rounded-full ring-2 ring-[var(--ci-gold)]/70 [animation-duration:1.8s]" />
            )}
            <AnimatePresence>
              {!lanternSeen && (
                <motion.span
                  key="lantern-cta"
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full left-1/2 mb-4 flex -translate-x-1/2 flex-col items-center"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: reduce ? 0 : 0.9, duration: 0.5, ease: EASE } }}
                  exit={{ opacity: 0, y: 6, transition: { duration: 0.2 } }}
                >
                  <motion.span
                    className="flex flex-col items-center"
                    animate={reduce ? undefined : { y: [0, -6, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: 1.4 }}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap rounded-full bg-[var(--ci-flame)] px-4 py-2.5 font-sans text-sm font-bold text-[var(--ci-night)] shadow-[0_0_36px_-4px_var(--ci-flame)]">
                      <Flame className="size-4" aria-hidden="true" />
                      Άναψε το φανάρι
                    </span>
                    <span className="-mt-1.5 size-3 rotate-45 bg-[var(--ci-flame)]" />
                  </motion.span>
                </motion.span>
              )}
            </AnimatePresence>
            <Flame className="relative size-5" aria-hidden="true" />
            <span className="relative sm:hidden">{lantern ? "Σβήσε" : "Άναψε"}</span>
            <span className="relative hidden sm:inline">{lantern ? "Σβήσε το φανάρι" : "Άναψε το φανάρι"}</span>
          </button>

          <span aria-hidden="true" className="mx-1 h-7 w-px bg-[var(--ci-cream)]/12" />

          <ToolButton label="Σημειωματάριο" onClick={openNotes} pressed={notesOpen}>
            <NotebookPen className="size-5" aria-hidden="true" />
          </ToolButton>
        </div>
      </div>

      <AnimatePresence>{notesOpen && <Notebook value={notes} onChange={onNotes} synced={notesSynced} onClose={() => setNotesOpen(false)} />}</AnimatePresence>
    </motion.div>,
    document.body,
  )
}
