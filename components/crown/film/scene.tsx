import type { CSSProperties, ReactNode } from "react"
import { crownTitle } from "../fonts"

/**
 * «Δύο διαδρομές, ένα στέμμα» explainer film for the «Διάλεξε πώς θα μπεις» section. Every frame is a pure
 * function of `t` (seconds), driven by the soundtrack's currentTime, so picture and sound cannot drift.
 *
 * Soundtrack public/crown/film/film-v3.mp3 (71.6 s) = Suno "The Treasure Hunt" with its first 3.4 s trimmed,
 * ducked under the ElevenLabs narration (voiceover.mp3), each line placed on its cue by
 * scripts/crown-film-mix.mjs. The narration cues are the `B` table below; the music's first swell lands on
 * `B.reveal` and its last hit on `B.hit`.
 *
 * One map carries the whole story: prologue → fork → two routes → crown → final trial → treasure. The camera
 * only moves twice (prologue close-up → first half → whole map); a soft spotlight follows the narration.
 */
export const CROWN_FILM = {
  src: "/crown/film/film-v3.mp3",
  duration: 71.6,
  title: "Δύο διαδρομές, ένα στέμμα",
}

/** Narration and music cues, in film seconds. */
const B = {
  ask: 0.68,
  how: 2.0,
  reveal: 3.6,
  prologue: 3.8,
  paths: 7.99,
  crown: 10.4,
  team: 14.1,
  teamFree: 16.26,
  points: 20.16,
  teamEnd: 25.7,
  solo: 26.1,
  ticket: 28.36,
  soloEnd: 32.8,
  but: 33.3,
  trial: 36.29,
  treasure: 41.16,
  who: 44.98,
  holders: 46.95,
  anytime: 50.17,
  buy: 53.3,
  share: 56.5,
  shareEnd: 59.6,
  tag1: 60.04,
  tag2: 61.48,
  tag3: 63.04,
  end: 65.32,
  hit: 67.75,
} as const

const IMG = {
  book: "/crown/path-prologue-closed.webp",
  mask: "/crown/path-carnival.webp",
  gate: "/crown/path-full.webp",
  crown: "/crown/crown-velvet.webp",
  coins: "/crown/chance-coins-florin.webp",
  logo: "/brand/th-gold.png",
}

let imagesPromise: Promise<void> | null = null
let imagesDone = false

/** Downloads and decodes every film image once. Gives up after 8 s so a broken image can never block the film. */
export function loadCrownFilmImages(): Promise<void> {
  if (!imagesPromise) {
    const all = Promise.all(
      Object.values(IMG).map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => {
              img.decode().catch(() => {}).finally(() => resolve())
            }
            img.onerror = () => resolve()
            img.src = src
          }),
      ),
    ).then(() => {})
    imagesPromise = Promise.race([all, new Promise<void>((r) => setTimeout(r, 8000))]).then(() => {
      imagesDone = true
    })
  }
  return imagesPromise
}

export const crownFilmImagesReady = () => imagesDone

const GOLD = "#e0b04a"
const GOLD_LIGHT = "#f6dc96"
const GOLD_DEEP = "#a8761f"
const CREAM = "#f5ecdb"
const NIGHT = "#0c0907"
const WINE = "#b0243f"
const WINE_LIGHT = "#d4405f"
const WINE_DEEP = "#2c0911"

type Pt = [number, number]
type Win = readonly [number, number]

const c01 = (x: number) => Math.min(1, Math.max(0, x))
const prog = (t: number, a: number, b: number) => c01((t - a) / (b - a))
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const invEaseInOut = (u: number) => (u < 0.5 ? Math.cbrt(u / 4) : 1 - Math.cbrt(2 * (1 - u)) / 2)
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeBack = (x: number) => {
  const c1 = 1.7
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
const lerp = (a: number, b: number, x: number) => a + (b - a) * x
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const mix = (a: Pt, b: Pt, x: number): Pt => [lerp(a[0], b[0], x), lerp(a[1], b[1], x)]
/** 1 at the hit, decaying after it. */
const pulse = (t: number, at: number, k = 5) => (t < at ? 0 : Math.exp(-(t - at) * k))
/** 0 → 1 over [a, a + fin], 1 → 0 over [b - fout, b]. */
const win = (t: number, a: number, b: number, fin = 0.45, fout = 0.4) => Math.min(easeOut(prog(t, a, a + fin)), 1 - prog(t, b - fout, b))
/** When an eased move over `w` reaches the fraction `x` of its way. */
const timeAt = (w: Win, x: number) => w[0] + (w[1] - w[0]) * invEaseInOut(x)

function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function mixHex(a: string, b: string, x: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], c01(x)))).join(",")})`
}

const abs = (x: number, y: number, extra?: CSSProperties): CSSProperties => ({ position: "absolute", left: x, top: y, ...extra })

function At({ x, y, style, children }: { x: number; y: number; style?: CSSProperties; children: ReactNode }) {
  return <div style={abs(x, y, { transform: "translate(-50%, -50%)", ...style })}>{children}</div>
}

const display: CSSProperties = { fontFamily: "inherit", fontWeight: 600, lineHeight: 1.05 }
const sans: CSSProperties = { fontFamily: "var(--font-sans)", fontWeight: 800, whiteSpace: "nowrap", lineHeight: 1 }
const goldText: CSSProperties = {
  color: GOLD,
  backgroundImage: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
}

/** `*words*` in a headline are set in gold. */
function rich(text: string) {
  return text.split("*").map((part, i) =>
    i % 2 ? (
      <span key={i} style={goldText}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** Letters rising in one by one between a and a + span. */
function Letters({ text, t, a, span, style, gold }: { text: string; t: number; a: number; span: number; style?: CSSProperties; gold?: boolean }) {
  const chars = [...text]
  return (
    <span style={{ display: "inline-flex", flexWrap: "nowrap", ...style }}>
      {chars.map((ch, i) => {
        const x = easeOut(prog(t, a + (i / chars.length) * span, a + (i / chars.length) * span + 0.34))
        return (
          <span key={i} style={{ ...(gold ? goldText : null), display: "inline-block", opacity: x, transform: `translateY(${(1 - x) * 22}px)`, filter: `blur(${(1 - x) * 5}px)`, whiteSpace: "pre" }}>
            {ch}
          </span>
        )
      })}
    </span>
  )
}

function Ring({ t, at, x, y, max, dur = 1, color = GOLD, width = 8 }: { t: number; at: number; x: number; y: number; max: number; dur?: number; color?: string; width?: number }) {
  const p = prog(t, at, at + dur)
  if (p <= 0 || p >= 1) return null
  const s = 60 + easeOut(p) * max
  return (
    <At x={x} y={y} style={{ opacity: 1 - p }}>
      <div style={{ width: s, height: s, borderRadius: 999, border: `${width * (1 - p) + 1}px solid ${color}` }} />
    </At>
  )
}

function Burst({ t, at, x, y, n, seed, spread, color = GOLD_LIGHT, life = 1.4 }: { t: number; at: number; x: number; y: number; n: number; seed: number; spread: number; color?: string; life?: number }) {
  const dt = t - at
  if (dt < 0 || dt > life) return null
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const ang = rand(seed + i) * Math.PI * 2
        const dist = spread * (0.35 + rand(seed + i + 100) * 0.65) * (1 - Math.exp(-dt * 4.5))
        const s = 4 + rand(seed + i + 7) * 6
        return (
          <div
            key={i}
            style={abs(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist + dt * dt * 70, {
              width: s * 3,
              height: s * 0.55 + 1.5,
              background: color,
              borderRadius: 99,
              opacity: c01(1 - dt / life),
              transform: `translate(-50%, -50%) rotate(${ang}rad)`,
              boxShadow: `0 0 10px ${color}`,
            })}
          />
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ map geometry */

type NodeId = "P" | "F" | "M" | "T" | "C" | "D" | "X"
type Side = "below" | "above" | "right" | "left" | "left-up" | "left-down"

interface Route {
  pts: Pt[]
  cum: number[]
  total: number
  d: string
}

interface CamKey {
  t: number
  dur: number
  c: Pt
  z: number
}

/** A riddle stop on a road: lights up when the first traveller walks past it. */
interface Mark {
  p: Pt
  u: number
  lit: number
  on: "up" | "dn" | "dx"
}

interface Layout {
  W: number
  H: number
  portrait: boolean
  n: Record<NodeId, Pt>
  side: Partial<Record<NodeId, Side>>
  label: Partial<Record<NodeId, { title: string; alt?: string; chip?: string }>>
  /** Where the camera's focus point sits on screen. */
  screen: Pt
  cams: CamKey[]
  trunk: Route
  upFull: Route
  dnFull: Route
  upB: Route
  dnB: Route
  cx: Route
  cd: Route
  dx: Route
  /** Where the final trial sits along crown → treasure. */
  uD: number
  gate: Pt
  marks: Mark[]
  /** Off-screen direction the crowd walks in from. */
  enter: Pt
  crowdArc: Win
  board: Pt
  teamSpots: Pt[]
  soloSpots: Pt[]
  prizeSolo: Pt[]
  prizeConvert: Pt[]
  compass: Pt
  medal: number
  big: number
  ticketW: number
  pawn: number
  labelFs: number
}

const STEPS = 40

function catmull(points: Pt[]): Pt[] {
  const p = [points[0], ...points, points[points.length - 1]]
  const out: Pt[] = []
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < STEPS; s++) {
      const u = s / STEPS
      const u2 = u * u
      const u3 = u2 * u
      const f = (k: 0 | 1) =>
        0.5 * (2 * p[i][k] + (-p[i - 1][k] + p[i + 1][k]) * u + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * u2 + (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * u3)
      out.push([f(0), f(1)])
    }
  }
  out.push(points[points.length - 1])
  return out
}

function makeRoute(pts: Pt[]): Route {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, cum, total: cum[cum.length - 1], d: pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" ") }
}

const part = (r: Route, a: number, b: number) => makeRoute(r.pts.slice(a, b + 1))

function pointAt(r: Route, u: number): Pt {
  const target = c01(u) * r.total
  let i = 1
  while (i < r.cum.length - 1 && r.cum[i] < target) i++
  const seg = r.cum[i] - r.cum[i - 1] || 1
  const k = (target - r.cum[i - 1]) / seg
  return [lerp(r.pts[i - 1][0], r.pts[i][0], k), lerp(r.pts[i - 1][1], r.pts[i][1], k)]
}

/* ------------------------------------------------------------------ cast and their timings */

const CROWD = 12
/** Teams need at least 3 players, so everyone moves in threes: a carnival team (who later buy individual tickets too) and a ticket team. */
const TEAM = [1, 5, 9]
const SOLOS = [3, 7, 11]

const TEAM_WALK: Win = [B.teamFree + 0.25, B.teamFree + 3.55]
const TEAM_LAG = 0.2
const SOLO_LAG = 0.2
const SOLO_WALK: Win = [B.ticket + 0.15, B.ticket + 3.85]
const SOLO_CD: Win = [B.holders + 0.15, B.holders + 1.35]
const SOLO_DX: Win = [B.holders + 1.35, B.holders + 2.45]
const FLY: Win = [B.anytime + 0.85, B.anytime + 2.5]
const FLY_LAG = 0.22
const CONV_CD: Win = [B.buy + 0.1, B.buy + 1.4]
const CONV_DX: Win = [B.buy + 1.4, B.buy + 2.5]
const COUNT: Win = [B.points + 0.8, B.teamEnd - 0.7]
const GATE_U = 0.53

const layouts: { land?: Layout; port?: Layout } = {}

function getLayout(portrait: boolean): Layout {
  const key = portrait ? "port" : "land"
  const cached = layouts[key]
  if (cached) return cached
  const n: Record<NodeId, Pt> = portrait
    ? { P: [450, 1285], F: [450, 1195], M: [330, 1030], T: [570, 1030], C: [450, 800], D: [270, 600], X: [610, 440] }
    : { P: [170, 490], F: [370, 490], M: [640, 300], T: [640, 680], C: [930, 490], D: [1180, 490], X: [1420, 490] }
  const upFull = makeRoute(catmull([n.P, n.F, n.M, n.C]))
  const dnFull = makeRoute(catmull([n.P, n.F, n.T, n.C]))
  const upB = part(upFull, STEPS, 3 * STEPS)
  const dnB = part(dnFull, STEPS, 3 * STEPS)
  const cx = makeRoute(catmull([n.C, n.D, n.X]))
  const cd = part(cx, 0, STEPS)
  const dx = part(cx, STEPS, 2 * STEPS)

  const stops = (full: Route, branch: Route, w: Win, on: "up" | "dn", first: number[], second: number[]): Mark[] => {
    const mid = branch.cum[STEPS] / branch.total
    return [...first.map((f) => f * mid), ...second.map((f) => mid + f * (1 - mid))].map((u) => ({
      p: pointAt(branch, u),
      u,
      on,
      lit: timeAt(w, (full.cum[STEPS] + u * branch.total) / full.total),
    }))
  }

  const L: Layout = {
    W: portrait ? 900 : 1600,
    H: portrait ? 1600 : 900,
    portrait,
    n,
    side: portrait ? { P: "right", M: "left", T: "right", C: "right", D: "right", X: "left" } : { P: "below", M: "left-up", T: "left-down", C: "below", D: "above", X: "below" },
    label: portrait
      ? {
          P: { title: "ΠΡΟΛΟΓΟΣ", chip: "ΔΩΡΕΑΝ\nΓΙΑ ΟΛΟΥΣ" },
          M: { title: "ΚΑΡΝΑΒΑΛΙΚΗ\nΟΜΑΔΑ", chip: "ΔΩΡΕΑΝ\nΩΣ ΤΟ ΣΤΕΜΜΑ" },
          T: { title: "ΑΤΟΜΙΚΗ\nΕΙΣΟΔΟΣ", chip: "ΟΛΟ ΤΟ\nΠΑΙΧΝΙΔΙ" },
          C: { title: "ΤΟ ΣΤΕΜΜΑ\nΤΗΣ ΙΖΑΜΠΩΣ" },
          D: { title: "ΤΕΛΕΥΤΑΙΑ\nΔΟΚΙΜΑΣΙΑ" },
          X: { title: "Ο ΘΗΣΑΥΡΟΣ", alt: "ΤΟ ΜΕΡΙΔΙΟ ΣΟΥ", chip: "2.000 €" },
        }
      : {
          P: { title: "ΠΡΟΛΟΓΟΣ", chip: "ΔΩΡΕΑΝ · ΓΙΑ ΟΛΟΥΣ" },
          M: { title: "ΚΑΡΝΑΒΑΛΙΚΗ ΟΜΑΔΑ", chip: "ΔΩΡΕΑΝ ΩΣ ΤΟ ΣΤΕΜΜΑ" },
          T: { title: "ΑΤΟΜΙΚΗ ΕΙΣΟΔΟΣ", chip: "ΟΛΟ ΤΟ ΠΑΙΧΝΙΔΙ" },
          C: { title: "ΤΟ ΣΤΕΜΜΑ ΤΗΣ ΙΖΑΜΠΩΣ" },
          D: { title: "ΤΕΛΕΥΤΑΙΑ ΔΟΚΙΜΑΣΙΑ" },
          X: { title: "Ο ΘΗΣΑΥΡΟΣ", alt: "ΤΟ ΜΕΡΙΔΙΟ ΣΟΥ", chip: "2.000 €" },
        },
    screen: portrait ? [450, 860] : [800, 484],
    cams: portrait
      ? [
          { t: 0, dur: 0, c: [n.P[0] + 60, n.P[1]], z: 1.28 },
          { t: 0.01, dur: 5.4, c: [n.P[0] + 60, n.P[1]], z: 1.42 },
          { t: B.paths - 0.1, dur: 2.4, c: [450, 1010], z: 1 },
          { t: B.but, dur: 2.0, c: [450, 860], z: 1 },
          { t: B.tag1 - 0.15, dur: 5.5, c: [450, 860], z: 0.95 },
        ]
      : [
          { t: 0, dur: 0, c: n.P, z: 1.5 },
          { t: 0.01, dur: 5.4, c: n.P, z: 1.7 },
          { t: B.paths - 0.1, dur: 2.4, c: [600, 490], z: 1.1 },
          { t: B.but, dur: 2.0, c: [795, 490], z: 1 },
          { t: B.tag1 - 0.15, dur: 5.5, c: [795, 490], z: 0.94 },
        ],
    trunk: makeRoute([n.P, n.F]),
    upFull,
    dnFull,
    upB,
    dnB,
    cx,
    cd,
    dx,
    uD: cx.cum[STEPS] / cx.total,
    gate: pointAt(cd, GATE_U),
    marks: [
      ...stops(upFull, upB, TEAM_WALK, "up", portrait ? [0.3] : [0.42, 0.72], [0.36, 0.6]),
      ...stops(dnFull, dnB, SOLO_WALK, "dn", portrait ? [0.3] : [0.34, 0.6], [0.42, 0.64]),
      { p: pointAt(dx, 0.47), u: 0.47, on: "dx", lit: timeAt(SOLO_DX, 0.47) },
    ],
    enter: portrait ? [0, 460] : [-460, 0],
    crowdArc: portrait ? [140, 300] : [150, 390],
    board: portrait ? [450, 598] : [650, 490],
    teamSpots: portrait
      ? [
          [-104, 48],
          [-114, 6],
          [-108, -36],
        ]
      : [
          [-100, -38],
          [-76, -78],
          [-38, -100],
        ],
    soloSpots: portrait
      ? [
          [70, 90],
          [104, 70],
          [138, 64],
        ]
      : [
          [88, 56],
          [108, 18],
          [54, 86],
        ],
    prizeSolo: portrait
      ? [
          [106, 44],
          [118, 6],
          [86, 80],
        ]
      : [
          [52, -96],
          [16, -110],
          [84, -74],
        ],
    prizeConvert: portrait
      ? [
          [50, 104],
          [10, 116],
          [-30, 114],
        ]
      : [
          [110, -38],
          [120, 2],
          [110, 42],
        ],
    compass: portrait ? [96, 1292] : [1502, 768],
    medal: portrait ? 132 : 124,
    big: portrait ? 160 : 156,
    ticketW: portrait ? 158 : 186,
    pawn: portrait ? 23 : 20,
    labelFs: portrait ? 21 : 18,
  }
  layouts[key] = L
  return L
}

/* ------------------------------------------------------------------ camera and spotlight */

type Focus = "all" | NodeId | [NodeId, NodeId]

function camera(t: number, L: Layout) {
  const keys = L.cams
  let k = 0
  while (k < keys.length - 1 && keys[k + 1].t <= t) k++
  const to = keys[k]
  const from = keys[Math.max(0, k - 1)]
  const x = k === 0 ? 1 : easeInOut(prog(t, to.t, to.t + to.dur))
  return { x: lerp(from.c[0], to.c[0], x), y: lerp(from.c[1], to.c[1], x), z: lerp(from.z, to.z, x) }
}

function focusPoint(L: Layout, f: Focus): Pt {
  if (f === "all") {
    const xs = Object.values(L.n).map((p) => p[0])
    const ys = Object.values(L.n).map((p) => p[1])
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  }
  if (typeof f === "string") return L.n[f]
  return mix(L.n[f[0]], L.n[f[1]], 0.5)
}

/** The part of the map the narration is on; everything else sinks a little into the dark. */
const SPOT: { t: number; f: Focus; a: number }[] = [
  { t: 0, f: "P", a: 0 },
  { t: B.team, f: ["M", "C"], a: 0.34 },
  { t: B.solo, f: ["T", "C"], a: 0.34 },
  { t: B.but, f: "C", a: 0.5 },
  { t: B.trial, f: ["C", "D"], a: 0.42 },
  { t: B.treasure, f: "X", a: 0.42 },
  { t: B.who, f: ["C", "D"], a: 0.42 },
  { t: B.holders + 0.9, f: ["D", "X"], a: 0.4 },
  { t: B.anytime, f: ["T", "C"], a: 0.4 },
  { t: B.buy, f: "D", a: 0.36 },
  { t: B.share, f: "X", a: 0.4 },
  { t: B.tag1 - 0.3, f: "all", a: 0 },
]

function Spotlight({ L, t, cam }: { L: Layout; t: number; cam: { x: number; y: number; z: number } }) {
  let k = 0
  while (k < SPOT.length - 1 && SPOT[k + 1].t <= t) k++
  const to = SPOT[k]
  const from = SPOT[Math.max(0, k - 1)]
  const x = k === 0 ? 1 : easeInOut(prog(t, to.t, to.t + 1.1))
  const a = lerp(from.a, to.a, x)
  if (a <= 0.01) return null
  const m = mix(focusPoint(L, from.f), focusPoint(L, to.f), x)
  const sx = L.screen[0] + (m[0] - cam.x) * cam.z
  const sy = L.screen[1] + (m[1] - cam.y) * cam.z
  const r = L.portrait ? 340 : 390
  return <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at ${sx.toFixed(1)}px ${sy.toFixed(1)}px, rgba(8,5,4,0) ${r * 0.6}px, rgba(8,5,4,${a.toFixed(3)}) ${r * 1.5}px)` }} />
}

/* ------------------------------------------------------------------ travellers */

function crowdHome(L: Layout, i: number): Pt {
  const ang = ((L.crowdArc[0] + ((i + 0.5) / CROWD) * (L.crowdArc[1] - L.crowdArc[0])) * Math.PI) / 180
  const r = L.medal / 2 + 24 + (i % 2) * 22
  return [L.n.P[0] + Math.cos(ang) * r, L.n.P[1] + Math.sin(ang) * r]
}

/** Walks a road, stepping onto it from `from` and off it to `to`, so nobody stands on a medallion. */
function along(r: Route, u: number, from: Pt, to: Pt): Pt {
  return mix(mix(from, pointAt(r, u), easeInOut(prog(u, 0, 0.14))), to, easeInOut(prog(u, 0.84, 1)))
}

/** Crown → final trial (a short stop there) → treasure. */
function finalLeg(L: Layout, t: number, cd: Win, dx: Win, from: Pt, to: Pt): Pt {
  const u = L.uD * easeInOut(prog(t, cd[0], cd[1])) + (1 - L.uD) * easeInOut(prog(t, dx[0], dx[1]))
  return mix(mix(from, pointAt(L.cx, u), easeInOut(prog(u, 0, 0.16))), to, easeInOut(prog(u, 0.84, 1)))
}

interface Traveller {
  p: Pt
  show: number
  wine: number
  gold: number
  ticket: number
  lead: boolean
}

function traveller(L: Layout, i: number, t: number): Traveller {
  const home = crowdHome(L, i)
  const a0 = B.prologue + 0.05 + i * 0.11
  const inP = easeOut(prog(t, a0, a0 + 1.5))
  let p: Pt = [home[0] + L.enter[0] * (1 - inP), home[1] + L.enter[1] * (1 - inP)]
  let wine = 0
  let gold = 0
  let ticket = 0
  const slot = TEAM.indexOf(i)
  const solo = SOLOS.indexOf(i)

  if (slot >= 0) {
    wine = prog(t, B.team + 0.25, B.team + 0.95)
    const a = TEAM_WALK[0] + slot * TEAM_LAG
    const rest = add(L.n.C, L.teamSpots[slot])
    if (t >= a) p = along(L.upFull, easeInOut(prog(t, a, TEAM_WALK[1] + slot * TEAM_LAG)), home, rest)
    const fly = FLY[1] + slot * FLY_LAG
    ticket = prog(t, fly - 0.1, fly + 0.45)
    const lag = slot * TEAM_LAG
    const cd: Win = [CONV_CD[0] + lag, CONV_CD[1] + lag]
    const dx: Win = [CONV_DX[0] + lag, CONV_DX[1] + lag]
    if (t >= cd[0]) p = finalLeg(L, t, cd, dx, rest, add(L.n.X, L.prizeConvert[slot]))
  } else if (solo >= 0) {
    gold = prog(t, B.solo + 0.3, B.solo + 1.0)
    ticket = gold
    const lag = solo * SOLO_LAG
    const rest = add(L.n.C, L.soloSpots[solo])
    const a = SOLO_WALK[0] + lag
    if (t >= a) p = along(L.dnFull, easeInOut(prog(t, a, SOLO_WALK[1] + lag)), home, rest)
    const cd: Win = [SOLO_CD[0] + lag, SOLO_CD[1] + lag]
    const dx: Win = [SOLO_DX[0] + lag, SOLO_DX[1] + lag]
    if (t >= cd[0]) p = finalLeg(L, t, cd, dx, rest, add(L.n.X, L.prizeSolo[solo]))
  }
  return { p, show: prog(t, a0, a0 + 0.3), wine, gold, ticket, lead: slot >= 0 || solo >= 0 }
}

/** A game-piece figure. Ticket holders carry a small gold ticket over their head. */
function Pawn({ x, y, s, color, ticket, glow, opacity }: { x: number; y: number; s: number; color: string; ticket: number; glow: number; opacity: number }) {
  if (opacity <= 0) return null
  return (
    <At x={x} y={y} style={{ opacity }}>
      <div style={{ position: "relative", width: s, height: s * 1.42 }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: s * 0.86,
            background: color,
            border: `2px solid ${NIGHT}`,
            borderRadius: `${s * 0.5}px ${s * 0.5}px ${s * 0.2}px ${s * 0.2}px`,
            boxShadow: glow > 0 ? `0 0 ${6 + 14 * glow}px ${color}` : undefined,
          }}
        />
        <div style={{ position: "absolute", left: s * 0.17, top: 0, width: s * 0.66, height: s * 0.66, background: color, border: `2px solid ${NIGHT}`, borderRadius: 999 }} />
        {ticket > 0 && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: -s * 0.66,
              width: s * 0.96,
              height: s * 0.52,
              marginLeft: -s * 0.48,
              background: `linear-gradient(160deg, ${GOLD_LIGHT}, ${GOLD})`,
              border: `1.5px solid ${NIGHT}`,
              borderRadius: 3,
              boxShadow: `0 0 10px rgba(224,176,74,0.8)`,
              transformOrigin: "50% 100%",
              transform: `scale(${easeBack(c01(ticket))})`,
            }}
          />
        )}
      </div>
    </At>
  )
}

/* ------------------------------------------------------------------ map pieces */

function RoutePath({ r, draw, color, width, opacity, glow = 0 }: { r: Route; draw: number; color: string; width: number; opacity: number; glow?: number }) {
  if (draw <= 0 || opacity <= 0) return null
  const head = draw < 1 ? pointAt(r, draw) : null
  return (
    <g opacity={opacity}>
      {glow > 0 && <path d={r.d} stroke={color} strokeOpacity={0.35 * glow} strokeWidth={width * 5} strokeLinecap="round" fill="none" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} style={{ filter: "blur(6px)" }} />}
      <path d={r.d} stroke={NIGHT} strokeOpacity={0.7} strokeWidth={width + 6} strokeLinecap="round" fill="none" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
      <path d={r.d} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
      {head && (
        <>
          <circle cx={head[0]} cy={head[1]} r={16} fill={GOLD_LIGHT} opacity={0.35} style={{ filter: "blur(6px)" }} />
          <circle cx={head[0]} cy={head[1]} r={6} fill={GOLD_LIGHT} />
        </>
      )}
    </g>
  )
}

/** The unknown road past the crown: dots that creep outward before the real road is drawn. */
function HintPath({ r, draw, opacity }: { r: Route; draw: number; opacity: number }) {
  if (draw <= 0 || opacity <= 0) return null
  const n = Math.round(r.total / 22)
  return (
    <g opacity={opacity}>
      {Array.from({ length: n }, (_, i) => {
        const u = (i + 0.5) / n
        const o = prog(draw, u - 0.04, u + 0.04)
        if (o <= 0) return null
        const [x, y] = pointAt(r, u)
        return <circle key={i} cx={x} cy={y} r={3} fill={CREAM} opacity={0.55 * o} />
      })}
    </g>
  )
}

function Medallion({ x, y, size, src, pos = "50% 50%", show, glow, dim = 0 }: { x: number; y: number; size: number; src: string; pos?: string; show: number; glow: number; dim?: number }) {
  if (show <= 0) return null
  const s = easeBack(c01(show))
  return (
    <At x={x} y={y} style={{ transform: `translate(-50%, -50%) scale(${s})`, opacity: c01(show * 2) }}>
      <div
        style={{
          position: "relative",
          width: size,
          height: size,
          borderRadius: 999,
          overflow: "hidden",
          border: `3px solid ${GOLD}`,
          boxShadow: `0 0 0 6px ${NIGHT}, 0 0 0 7px rgba(224,176,74,0.45), 0 0 ${30 + 50 * glow}px rgba(224,176,74,${0.15 + 0.45 * glow})`,
          filter: `brightness(${1 - dim * 0.6}) saturate(${1 - dim * 0.5})`,
        }}
      >
        <img src={src} alt="" draggable={false} decoding="sync" loading="eager" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos }} />
      </div>
    </At>
  )
}

/** A stop nobody has seen yet. */
function Mystery({ x, y, size, show }: { x: number; y: number; size: number; show: number }) {
  if (show <= 0) return null
  return (
    <At x={x} y={y} style={{ transform: `translate(-50%, -50%) scale(${easeBack(c01(show))})`, opacity: c01(show * 2) }}>
      <div style={{ width: size, height: size, borderRadius: 999, border: `2px dashed rgba(224,176,74,0.6)`, background: "rgba(12,9,7,0.82)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ ...display, fontSize: size * 0.46, ...goldText }}>?</span>
      </div>
    </At>
  )
}

/** The individual ticket: same cut as the cards on the page, with the tear line and punched holes. */
function TicketNode({ x, y, w, h, show, glow, dim = 0 }: { x: number; y: number; w: number; h: number; show: number; glow: number; dim?: number }) {
  if (show <= 0) return null
  const s = easeBack(c01(show))
  return (
    <At x={x} y={y} style={{ transform: `translate(-50%, -50%) scale(${s}) rotate(${(1 - c01(show)) * -14 - 4}deg)`, opacity: c01(show * 2), filter: `brightness(${1 - dim * 0.6})` }}>
      <TicketShape w={w} h={h} glow={glow} />
    </At>
  )
}

function TicketShape({ w, h, glow }: { w: number; h: number; glow: number }) {
  const stub = w * 0.3
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        background: `linear-gradient(160deg, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`,
        borderRadius: 10,
        boxShadow: `0 0 ${24 + 50 * glow}px rgba(224,176,74,${0.2 + 0.5 * glow}), 0 18px 30px -18px rgba(0,0,0,0.9)`,
        display: "flex",
        alignItems: "center",
      }}
    >
      <div style={{ width: w - stub, display: "flex", flexDirection: "column", alignItems: "center", gap: h * 0.06 }}>
        <span style={{ ...sans, fontSize: h * 0.13, letterSpacing: "0.3em", color: NIGHT, opacity: 0.75 }}>ΑΤΟΜΙΚΗ</span>
        <span style={{ ...display, fontSize: h * 0.3, color: NIGHT }}>Είσοδος</span>
      </div>
      <div style={{ position: "absolute", left: w - stub, top: h * 0.1, bottom: h * 0.1, borderLeft: `2px dashed ${NIGHT}`, opacity: 0.45 }} />
      <div style={{ width: stub, display: "flex", justifyContent: "center" }}>
        <svg width={stub * 0.5} height={stub * 0.5} viewBox="0 0 24 24" fill={NIGHT} aria-hidden="true" style={{ opacity: 0.8 }}>
          <path d="M3 18h18l-1.5-9-4.5 4-3-7-3 7-4.5-4z" />
        </svg>
      </div>
      {[-1, 1].map((sgn) => (
        <span key={sgn} style={{ position: "absolute", left: w - stub - h * 0.09, top: sgn < 0 ? -h * 0.09 : h - h * 0.09, width: h * 0.18, height: h * 0.18, borderRadius: 99, background: NIGHT }} />
      ))}
    </div>
  )
}

/** Name plate (and an optional gold chip) next to a stop. Plates are opaque, so a road can pass under one. */
function NodeLabel({ L, id, hw, hh, show, chipShow = 0, gold, dim = 0, alt }: { L: Layout; id: NodeId; hw: number; hh: number; show: number; chipShow?: number; gold?: boolean; dim?: number; alt?: boolean }) {
  const info = L.label[id]
  if (!info || show <= 0) return null
  const [x, y] = L.n[id]
  const side = L.side[id] ?? "below"
  const gap = L.portrait ? 20 : 20
  const fs = L.labelFs
  const title = alt && info.alt ? info.alt : info.title
  const lefty = side === "left" || side === "left-up" || side === "left-down"
  const align = lefty ? "flex-end" : side === "right" ? "flex-start" : "center"
  const textAlign = lefty ? "right" : side === "right" ? "left" : "center"
  const o = easeOut(show) * (1 - dim * 0.55)
  const style: CSSProperties =
    side === "below"
      ? abs(x, y + hh + gap, { transform: "translateX(-50%)" })
      : side === "above"
        ? abs(x, y - hh - gap, { transform: "translate(-50%, -100%)" })
        : side === "right"
          ? abs(x + hw + gap, y, { transform: "translateY(-50%)" })
          : side === "left"
            ? abs(x - hw - gap, y, { transform: "translate(-100%, -50%)" })
            : side === "left-up"
              ? abs(x - hw - gap, y - 12, { transform: "translate(-100%, -100%)" })
              : abs(x - hw - gap, y + 12, { transform: "translateX(-100%)" })
  return (
    <div style={style}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: fs * 0.42, opacity: o, transform: `translateY(${(1 - easeOut(show)) * 10}px)` }}>
        <span
          style={{
            ...sans,
            whiteSpace: "pre",
            textAlign,
            lineHeight: 1.3,
            fontSize: fs,
            letterSpacing: "0.16em",
            color: gold ? GOLD : CREAM,
            background: "rgba(12,9,7,0.88)",
            border: `1px solid rgba(224,176,74,${gold ? 0.55 : 0.3})`,
            borderRadius: title.includes("\n") ? fs * 0.8 : 999,
            padding: `${fs * 0.42}px ${fs * 0.72}px ${fs * 0.36}px ${fs * 0.88}px`,
          }}
        >
          {title}
        </span>
        {info.chip && chipShow > 0 && (
          <span
            style={{
              ...sans,
              whiteSpace: "pre",
              textAlign,
              lineHeight: 1.25,
              fontSize: fs * 0.84,
              letterSpacing: "0.12em",
              color: NIGHT,
              background: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD})`,
              borderRadius: info.chip.includes("\n") ? fs * 0.7 : 999,
              padding: `${fs * 0.4}px ${fs * 0.66}px ${fs * 0.34}px ${fs * 0.78}px`,
              opacity: easeOut(c01(chipShow)),
              transformOrigin: lefty ? "100% 50%" : side === "right" ? "0 50%" : "50% 50%",
              transform: `scale(${easeBack(c01(chipShow))})`,
            }}
          >
            {info.chip}
          </span>
        )}
      </div>
    </div>
  )
}

/** Carnival games table: the team's points climb and their row rises to first place. */
function Board({ L, t }: { L: Layout; t: number }) {
  const show = win(t, B.points + 0.15, B.teamEnd + 0.3, 0.5, 0.45)
  if (show <= 0) return null
  const k = L.portrait ? 1.4 : 1.16
  const TOP = 1200
  const pts = Math.round(easeOut(prog(t, COUNT[0], COUNT[1])) * (TOP / 10)) * 10
  const reach = (v: number) => COUNT[0] + (COUNT[1] - COUNT[0]) * (1 - Math.cbrt(1 - v / TOP))
  const pass2 = smooth(prog(t, reach(760), reach(760) + 0.45))
  const pass1 = smooth(prog(t, reach(980), reach(980) + 0.45))
  const rows = [
    { name: "ΟΜΑΔΑ Α", pts: 980, pos: pass1, you: false },
    { name: "ΟΜΑΔΑ Β", pts: 760, pos: 1 + pass2, you: false },
    { name: "ΤΟ GROUP ΣΟΥ", pts, pos: 2 - pass2 - pass1, you: true },
  ]
  const w = 236 * k
  const pad = 14 * k
  const rowH = 30 * k
  const gap = 6 * k
  const head = 26 * k
  const [x, y] = L.board
  return (
    <At x={x} y={y} style={{ opacity: show, transform: `translate(-50%, -50%) translateY(${(1 - show) * 16}px)` }}>
      <div style={{ position: "relative", width: w, height: pad * 2 + head + rowH * 3 + gap * 2, borderRadius: 16 * k, background: "rgba(22,8,11,0.94)", border: `1.5px solid rgba(212,64,95,0.75)`, boxShadow: "0 20px 40px -20px rgba(0,0,0,0.9)" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: pad, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 * k }}>
          <svg width={15 * k} height={15 * k} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
          <span style={{ ...sans, fontSize: 12.5 * k, letterSpacing: "0.14em", color: GOLD }}>ΚΑΡΝΑΒΑΛΙΚΑ ΠΑΙΧΝΙΔΙΑ</span>
        </div>
        {rows.map((r) => (
          <div
            key={r.name}
            style={{
              position: "absolute",
              left: pad,
              right: pad,
              top: pad + head + r.pos * (rowH + gap),
              height: rowH,
              borderRadius: 8 * k,
              overflow: "hidden",
              background: "rgba(245,236,219,0.07)",
              border: r.you ? `1px solid ${GOLD}` : "1px solid transparent",
              zIndex: r.you ? 2 : 1,
            }}
          >
            <div style={{ position: "absolute", inset: 0, width: `${(r.pts / TOP) * 100}%`, background: r.you ? `linear-gradient(90deg, ${WINE}, ${WINE_LIGHT})` : "rgba(245,236,219,0.13)" }} />
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${9 * k}px` }}>
              <span style={{ ...sans, fontSize: 12.5 * k, letterSpacing: "0.08em", color: CREAM, opacity: r.you ? 1 : 0.72 }}>{r.name}</span>
              <span style={{ ...sans, fontSize: 14.5 * k, color: r.you ? GOLD_LIGHT : CREAM, opacity: r.you ? 1 : 0.72, fontVariantNumeric: "tabular-nums" }}>{r.pts.toLocaleString("el-GR")}</span>
            </div>
          </div>
        ))}
      </div>
    </At>
  )
}

/** «+10» sparks rising from the team at the crown while the table counts. */
function PointFloats({ L, t }: { L: Layout; t: number }) {
  if (t < COUNT[0] || t > COUNT[1] + 1.4) return null
  const items = []
  for (let k = 0; k < 8; k++) {
    const a = COUNT[0] + 0.1 + k * 0.48
    const dt = t - a
    if (dt < 0 || dt > 1.3) continue
    const [x, y] = add(L.n.C, L.teamSpots[k % TEAM.length])
    items.push(
      <At key={k} x={x} y={y - 26 - dt * 60} style={{ opacity: c01(1 - dt / 1.3) }}>
        <span style={{ ...sans, fontSize: L.portrait ? 25 : 21, color: GOLD_LIGHT, textShadow: `0 0 12px rgba(224,176,74,0.8), 0 0 3px ${NIGHT}` }}>+10</span>
      </At>,
    )
  }
  return <>{items}</>
}

/** Tickets that fly from the ticket stall to each carnival player once the team decides to buy them. */
function FlyingTicket({ L, t }: { L: Layout; t: number }) {
  return (
    <>
      {TEAM.map((_, slot) => {
        const a = FLY[0] + slot * FLY_LAG
        const b = FLY[1] + slot * FLY_LAG
        const p = prog(t, a, b)
        if (p <= 0 || t > b + 0.6) return null
        const from = L.n.T
        const to = add(L.n.C, L.teamSpots[slot])
        const k = easeInOut(p)
        const x = lerp(from[0], to[0], k)
        const y = lerp(from[1], to[1], k) - Math.sin(k * Math.PI) * 130
        return (
          <At key={slot} x={x} y={y} style={{ opacity: 1 - prog(t, b, b + 0.5), transform: `translate(-50%, -50%) scale(${lerp(0.85, 0.3, k)}) rotate(${k * 360 - 4}deg)` }}>
            <TicketShape w={150} h={92} glow={1} />
          </At>
        )
      })}
    </>
  )
}

/** Each ticket holder's share: coins that fly from the treasure to them. */
function Shares({ L, t }: { L: Layout; t: number }) {
  if (t < B.share || t > B.share + 2.2) return null
  const holders = [...L.prizeSolo, ...L.prizeConvert].map((o) => add(L.n.X, o))
  const size = L.portrait ? 17 : 15
  return (
    <>
      {holders.flatMap((to, h) =>
        [0, 1].map((j) => {
          const a = B.share + 0.35 + h * 0.08 + j * 0.24
          const p = prog(t, a, a + 0.75)
          if (p <= 0 || p >= 1) return null
          const k = easeInOut(p)
          const x = lerp(L.n.X[0], to[0], k)
          const y = lerp(L.n.X[1], to[1], k) - Math.sin(k * Math.PI) * 46
          return <div key={`${h}-${j}`} style={abs(x, y, { width: size, height: size, borderRadius: 99, transform: "translate(-50%, -50%)", background: `radial-gradient(circle at 35% 30%, ${GOLD_LIGHT}, ${GOLD} 60%, ${GOLD_DEEP})`, border: `1.5px solid ${NIGHT}`, boxShadow: "0 0 12px rgba(224,176,74,0.9)" })} />
        }),
      )}
    </>
  )
}

/** Gate on the road from the crown to the final trial: only ticket holders pass. */
function TicketGate({ L, t, fade }: { L: Layout; t: number; fade: number }) {
  const show = easeOut(prog(t, B.who + 0.15, B.who + 0.75)) * (1 - fade)
  if (show <= 0) return null
  const [x, y] = L.gate
  const open = Math.max(pulse(t, timeAt(SOLO_CD, GATE_U), 2.5), pulse(t, timeAt(CONV_CD, GATE_U), 2.5))
  const s = L.portrait ? 60 : 52
  return (
    <At x={x} y={y} style={{ opacity: show, transform: `translate(-50%, -50%) scale(${easeBack(c01(show)) * (1 + 0.12 * open)})` }}>
      <div style={{ width: s, height: s, borderRadius: 999, background: NIGHT, border: `2px solid ${GOLD}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 0 5px ${NIGHT}, 0 0 ${12 + 40 * open}px rgba(224,176,74,${0.3 + 0.6 * open})` }}>
        <svg width={s * 0.5} height={s * 0.5} viewBox="0 0 24 24" fill="none" stroke={open > 0.3 ? GOLD_LIGHT : GOLD} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2" />
          <path d="M13 17v2" />
          <path d="M13 11v2" />
        </svg>
      </div>
    </At>
  )
}

function MapLayer({ L, t }: { L: Layout; t: number }) {
  const { n } = L
  const teamFocus = win(t, B.team, B.teamEnd + 0.2, 0.8, 0.6)
  const soloFocus = win(t, B.solo, B.soloEnd + 0.3, 0.8, 0.5)
  /** After «Όμως...» the first half of the map steps back; the ticket stall lights up again whenever tickets matter. */
  const later = prog(t, B.but, B.but + 0.9)
  const ticketCall = Math.max(win(t, B.holders, B.holders + 2.6, 0.5, 0.5), win(t, B.anytime, FLY[1] + 0.5, 0.5, 0.5))
  const tag = prog(t, B.tag1 - 0.15, B.tag1 + 0.5)
  const hit1 = pulse(t, B.tag1, 2.2)
  const hit2 = pulse(t, B.tag2, 2.2)
  const hit3 = pulse(t, B.tag3, 2.2)
  const endFade = prog(t, B.end - 0.15, B.end + 0.6)

  const drawTrunk = easeInOut(prog(t, B.paths + 0.1, B.paths + 0.9))
  const drawBranch = easeInOut(prog(t, B.paths + 0.7, B.crown + 0.5))
  const hint = easeInOut(prog(t, B.but + 0.7, B.but + 2.2))
  const drawCD = easeInOut(prog(t, B.trial + 0.2, B.trial + 1.8))
  const drawDX = easeInOut(prog(t, B.treasure - 0.1, B.treasure + 0.9))

  const showP = prog(t, B.reveal - 0.25, B.reveal + 0.45)
  const showC = prog(t, B.crown + 0.1, B.crown + 0.8)
  const showM = prog(t, B.team + 0.2, B.team + 0.9)
  const showT = prog(t, B.solo + 0.2, B.solo + 0.9)
  const showD = prog(t, B.trial + 1.2, B.trial + 1.9)
  const showX = prog(t, B.treasure + 0.15, B.treasure + 0.8)

  const upColor = mixHex(GOLD, WINE_LIGHT, prog(t, B.team + 0.1, B.team + 0.9))
  const trunkOp = c01(0.9 - 0.4 * later - 0.25 * tag + 0.5 * hit1)
  const upOp = c01(0.95 - 0.55 * soloFocus - 0.4 * later - 0.25 * tag + 0.7 * hit1)
  const dnOp = c01(0.95 - 0.55 * teamFocus - 0.4 * later * (1 - ticketCall) - 0.25 * tag + 0.7 * hit1)
  const cxOp = c01(0.95 - 0.25 * tag + hit3)

  const dimP = Math.max(0.4 * Math.max(teamFocus, soloFocus), 0.55 * later)
  const dimM = Math.max(0.5 * soloFocus, 0.5 * later)
  const dimT = 0.5 * later * (1 - ticketCall)
  const share = t >= B.share && t < B.shareEnd + 0.25
  const ticketH = L.medal * 0.92

  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - endFade }}>
      <svg width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
        <RoutePath r={L.trunk} draw={drawTrunk} color={GOLD} width={5} opacity={trunkOp} />
        <RoutePath r={L.upB} draw={drawBranch} color={upColor} width={5} opacity={upOp} glow={Math.max(teamFocus, hit1)} />
        <RoutePath r={L.dnB} draw={drawBranch} color={GOLD} width={5} opacity={dnOp} glow={Math.max(soloFocus, 0.6 * ticketCall, hit1)} />
        <HintPath r={L.cx} draw={hint} opacity={1 - drawDX} />
        <RoutePath r={L.cd} draw={drawCD} color={GOLD} width={5} opacity={cxOp} glow={Math.max(pulse(t, SOLO_CD[0], 1.5), pulse(t, CONV_CD[0], 1.5), hit3)} />
        <RoutePath r={L.dx} draw={drawDX} color={GOLD} width={5} opacity={cxOp} glow={Math.max(pulse(t, SOLO_DX[0], 1.5), pulse(t, CONV_DX[0], 1.5), hit3)} />
        {drawTrunk > 0.9 && <circle cx={n.F[0]} cy={n.F[1]} r={9} fill={NIGHT} stroke={GOLD} strokeWidth={3} opacity={prog(drawTrunk, 0.9, 1) * trunkOp} />}
        {L.marks.map((m, i) => {
          const vis = m.on === "dx" ? prog(drawDX, m.u, m.u + 0.06) * cxOp : prog(drawBranch, m.u, m.u + 0.05) * (m.on === "up" ? upOp : dnOp)
          if (vis <= 0) return null
          const lit = prog(t, m.lit, m.lit + 0.25)
          const pop = pulse(t, m.lit, 4)
          const s = 7 + 2 * lit + 5 * pop
          return (
            <rect
              key={i}
              x={m.p[0] - s}
              y={m.p[1] - s}
              width={s * 2}
              height={s * 2}
              transform={`rotate(45 ${m.p[0]} ${m.p[1]})`}
              fill={lit > 0 ? mixHex(NIGHT, GOLD_LIGHT, lit) : NIGHT}
              stroke={m.on === "up" ? upColor : GOLD}
              strokeWidth={2.5}
              opacity={vis}
            />
          )
        })}
      </svg>

      <Ring t={t} at={B.reveal} x={n.P[0]} y={n.P[1]} max={280} dur={1.1} />
      <Medallion x={n.P[0]} y={n.P[1]} size={L.medal} src={IMG.book} show={showP} glow={win(t, B.reveal, B.paths)} dim={dimP} />
      <NodeLabel L={L} id="P" hw={L.medal / 2} hh={L.medal / 2} show={prog(t, B.prologue + 0.3, B.prologue + 0.9)} chipShow={prog(t, B.prologue + 1.2, B.prologue + 1.7) * (1 - later)} dim={dimP} />

      <Medallion x={n.M[0]} y={n.M[1]} size={L.medal} src={IMG.mask} pos="62% 40%" show={showM} glow={teamFocus} dim={dimM} />
      <NodeLabel L={L} id="M" hw={L.medal / 2} hh={L.medal / 2} show={showM} chipShow={prog(t, B.teamFree + 0.1, B.teamFree + 0.6) * (1 - later)} dim={dimM} />

      <TicketNode x={n.T[0]} y={n.T[1]} w={L.ticketW} h={ticketH} show={showT} glow={Math.max(soloFocus, ticketCall)} dim={dimT} />
      <NodeLabel L={L} id="T" hw={L.ticketW / 2} hh={ticketH / 2} show={showT} chipShow={prog(t, B.ticket + 0.2, B.ticket + 0.7) * (1 - later * (1 - ticketCall))} dim={dimT} gold />

      <Ring t={t} at={B.crown + 0.6} x={n.C[0]} y={n.C[1]} max={260} />
      <Ring t={t} at={TEAM_WALK[1]} x={n.C[0]} y={n.C[1]} max={200} color={WINE_LIGHT} width={6} />
      <Ring t={t} at={SOLO_WALK[1]} x={n.C[0]} y={n.C[1]} max={200} width={6} />
      <Ring t={t} at={B.tag2} x={n.C[0]} y={n.C[1]} max={320} dur={1.2} />
      <Medallion x={n.C[0]} y={n.C[1]} size={L.big} src={IMG.crown} pos="66% 48%" show={showC} glow={Math.max(win(t, B.crown + 0.2, B.team), 0.5 * win(t, B.but, B.trial + 1), hit2)} />
      <NodeLabel L={L} id="C" hw={L.big / 2} hh={L.big / 2} show={prog(t, B.crown + 0.7, B.crown + 1.3)} gold />

      <Mystery x={n.D[0]} y={n.D[1]} size={L.medal * 0.74} show={prog(t, B.but + 1.3, B.but + 1.9) * (1 - showD)} />
      <Mystery x={n.X[0]} y={n.X[1]} size={L.medal * 0.74} show={prog(t, B.but + 1.8, B.but + 2.4) * (1 - showX)} />

      <Ring t={t} at={B.trial + 1.5} x={n.D[0]} y={n.D[1]} max={220} />
      <Medallion x={n.D[0]} y={n.D[1]} size={L.medal} src={IMG.gate} show={showD} glow={Math.max(win(t, B.trial + 1.2, B.treasure), pulse(t, SOLO_CD[1], 1.5), pulse(t, CONV_CD[1], 1.5))} />
      <NodeLabel L={L} id="D" hw={L.medal / 2} hh={L.medal / 2} show={prog(t, B.trial + 1.7, B.trial + 2.3)} />

      <Ring t={t} at={B.treasure + 0.35} x={n.X[0]} y={n.X[1]} max={340} dur={1.2} />
      <Burst t={t} at={B.treasure + 0.35} x={n.X[0]} y={n.X[1]} n={26} seed={11} spread={260} />
      <Burst t={t} at={SOLO_DX[1]} x={n.X[0]} y={n.X[1]} n={14} seed={31} spread={170} />
      <Burst t={t} at={CONV_DX[1]} x={n.X[0]} y={n.X[1]} n={14} seed={51} spread={170} />
      <Ring t={t} at={B.share + 0.3} x={n.X[0]} y={n.X[1]} max={260} />
      <Ring t={t} at={B.tag3} x={n.X[0]} y={n.X[1]} max={360} dur={1.2} />
      <Burst t={t} at={B.tag3} x={n.X[0]} y={n.X[1]} n={22} seed={71} spread={240} />
      <Medallion x={n.X[0]} y={n.X[1]} size={L.big} src={IMG.coins} pos="72% 52%" show={showX} glow={Math.max(win(t, B.treasure + 0.15, B.who), 0.5 * prog(t, B.holders, B.holders + 0.7), hit3)} />
      <NodeLabel L={L} id="X" hw={L.big / 2} hh={L.big / 2} show={prog(t, B.treasure + 0.6, B.treasure + 1.2)} chipShow={prog(t, B.treasure + 1.0, B.treasure + 1.5)} alt={share} gold />

      <TicketGate L={L} t={t} fade={0.6 * tag} />
      <Ring t={t} at={timeAt(SOLO_CD, GATE_U)} x={L.gate[0]} y={L.gate[1]} max={110} dur={0.8} width={5} />
      <Ring t={t} at={timeAt(CONV_CD, GATE_U)} x={L.gate[0]} y={L.gate[1]} max={110} dur={0.8} width={5} />
      <Board L={L} t={t} />

      {Array.from({ length: CROWD }, (_, i) => {
        const d = traveller(L, i, t)
        if (d.show <= 0) return null
        const base = d.wine > 0 ? mixHex(CREAM, WINE_LIGHT, d.wine) : d.gold > 0 ? mixHex(CREAM, GOLD, d.gold) : CREAM
        const fade = d.lead ? 1 : 0.85 - 0.4 * prog(t, B.team, B.team + 0.8) - 0.15 * later
        return <Pawn key={i} x={d.p[0]} y={d.p[1]} s={L.pawn} color={base} ticket={d.ticket} glow={Math.max(d.wine * 0.5, d.gold, d.ticket)} opacity={d.show * fade} />
      })}
      <PointFloats L={L} t={t} />
      <FlyingTicket L={L} t={t} />
      <Shares L={L} t={t} />
    </div>
  )
}

/* ------------------------------------------------------------------ text tracks */

const HEADLINES: { a: number; b: number; text: string }[] = [
  { a: B.prologue - 0.05, b: B.paths - 0.14, text: "Ξεκινάς με έναν *δωρεάν* πρόλογο" },
  { a: B.paths, b: B.team - 0.15, text: "*Δύο διαδρομές* ως το στέμμα" },
  { a: B.team, b: B.teamFree - 0.11, text: "Είσαι σε καρναβαλική ομάδα;" },
  { a: B.teamFree, b: B.points - 0.11, text: "Συνεχίζεις *δωρεάν* ως το στέμμα" },
  { a: B.points, b: B.solo - 0.15, text: "Και μαζεύεις *πόντους* για την ομάδα σου" },
  { a: B.solo, b: B.ticket - 0.11, text: "Δεν είσαι σε καρναβαλική ομάδα;" },
  { a: B.ticket, b: B.but - 0.15, text: "Με ατομική είσοδο παίζεις *όλο το παιχνίδι*" },
  { a: B.but, b: B.trial - 0.14, text: "Όμως…" },
  { a: B.trial, b: B.treasure - 0.16, text: "Μια *τελευταία δοκιμασία*" },
  { a: B.treasure, b: B.who - 0.13, text: "Ένας θησαυρός *2.000 €*" },
  { a: B.who, b: B.holders - 0.15, text: "Ποιος μπορεί να τον διεκδικήσει;" },
  { a: B.holders, b: B.anytime - 0.17, text: "Όσοι έχουν *ατομική είσοδο*" },
  { a: B.anytime, b: B.share - 0.15, text: "Ατομική είσοδος, *όποτε θέλεις*" },
  { a: B.share, b: B.tag1 - 0.2, text: "Και διεκδικείς *το μερίδιό σου*" },
]

const SUBS: { a: number; b: number; text: string }[] = [
  { a: 3.8, b: 7.75, text: "Η περιπέτεια ξεκινά με έναν δωρεάν πρόλογο, ανοιχτό σε όλους!" },
  { a: 7.99, b: 10.4, text: "Από εκεί και πέρα, δύο διαφορετικές διαδρομές" },
  { a: 10.4, b: 13.1, text: "οδηγούν στο χαμένο στέμμα της Ιζαμπώς." },
  { a: 14.1, b: 16.05, text: "Είσαι μέλος καρναβαλικής ομάδας;" },
  { a: 16.26, b: 19.5, text: "Συνεχίζεις δωρεάν μέχρι την ανακάλυψη του στέμματος!" },
  { a: 20.16, b: 22.58, text: "Παράλληλα, βοηθάς το καρναβαλικό σου group" },
  { a: 22.58, b: 25.5, text: "να διεκδικήσει το έπαθλο των καρναβαλικών παιχνιδιών." },
  { a: 26.1, b: 28.15, text: "Δεν είσαι μέλος καρναβαλικής ομάδας;" },
  { a: 28.36, b: 32.5, text: "Με την ατομική σου είσοδο, αποκτάς πρόσβαση σε ολόκληρο το παιχνίδι!" },
  { a: 33.32, b: 36.05, text: "Όμως... η ιστορία δεν τελειώνει εκεί." },
  { a: 36.29, b: 40.6, text: "Μετά την ανακάλυψη του στέμματος, σε περιμένει μια τελευταία δοκιμασία." },
  { a: 41.16, b: 44.4, text: "Και ένας θησαυρός αξίας δύο χιλιάδων ευρώ!" },
  { a: 44.98, b: 46.42, text: "Ποιος μπορεί να τον διεκδικήσει;" },
  { a: 46.95, b: 49.8, text: "Όλοι όσοι έχουν αποκτήσει την ατομική τους είσοδο!" },
  { a: 50.17, b: 53.3, text: "Ακόμα κι αν συμμετέχεις με την καρναβαλική σου ομάδα," },
  { a: 53.3, b: 56.5, text: "μπορείς να αποκτήσεις την ατομική σου είσοδο οποιαδήποτε στιγμή" },
  { a: 56.5, b: 58.9, text: "και να διεκδικήσεις το μερίδιό σου από τον θησαυρό!" },
]

/** Full narration text, for screen readers. */
export const CROWN_FILM_TRANSCRIPT = [
  "Θέλεις να μπεις στο κυνήγι; Πάμε να δούμε πώς...",
  ...SUBS.map((s) => s.text),
  "Δύο διαδρομές. Ένα χαμένο στέμμα. Ένας μεγάλος θησαυρός. Το κυνήγι σε περιμένει!",
].join(" ")

/** The film's running title: sits above everything from the first frame to the tagline. */
function Kicker({ L, t }: { L: Layout; t: number }) {
  const o = easeOut(prog(t, 0.25, 1.0)) * (1 - prog(t, B.tag1 - 0.35, B.tag1 + 0.05))
  if (o <= 0) return null
  const rule: CSSProperties = { width: L.portrait ? 46 : 64, height: 1, background: GOLD, opacity: 0.5 }
  return (
    <At x={L.W / 2} y={L.portrait ? 150 : 54} style={{ opacity: o * 0.9 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <span style={rule} />
        <span style={{ ...sans, fontSize: L.portrait ? 18 : 15, letterSpacing: "0.5em", marginRight: "-0.5em", color: GOLD }}>ΤΟ ΧΑΜΕΝΟ ΣΤΕΜΜΑ</span>
        <span style={rule} />
      </div>
    </At>
  )
}

function Headline({ L, t }: { L: Layout; t: number }) {
  const h = HEADLINES.find((x) => t >= x.a && t < x.b)
  if (!h) return null
  const o = win(t, h.a, h.b, 0.45, 0.3)
  return (
    <div style={abs(L.W / 2, L.portrait ? 182 : 80, { transform: "translateX(-50%)", width: L.portrait ? 820 : 1400, textAlign: "center", opacity: o })}>
      <div style={{ ...display, fontSize: L.portrait ? 54 : 60, lineHeight: 1.1, color: CREAM, textWrap: "balance", transform: `translateY(${(1 - o) * 12}px)` }}>{rich(h.text)}</div>
    </div>
  )
}

function Subtitle({ L, t }: { L: Layout; t: number }) {
  const s = SUBS.find((x) => t >= x.a && t < x.b + 0.15)
  if (!s) return null
  const o = win(t, s.a, s.b + 0.15, 0.18, 0.18)
  return (
    <div style={abs(L.W / 2, L.portrait ? 1455 : 836, { transform: "translate(-50%, -50%)", width: L.portrait ? 800 : 1240, display: "flex", justifyContent: "center", opacity: o })}>
      <span
        style={{
          fontFamily: "var(--font-sans)",
          fontWeight: 600,
          fontSize: L.portrait ? 32 : 28,
          lineHeight: 1.35,
          color: CREAM,
          background: "rgba(12,9,7,0.74)",
          padding: "8px 18px",
          borderRadius: 10,
          textAlign: "center",
          textWrap: "balance",
        }}
      >
        {s.text}
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ intro / outro */

/** The opening question over the crown. It lifts away as the map comes up underneath, on the music's first swell. */
function Intro({ L, t }: { L: Layout; t: number }) {
  if (t > B.reveal + 0.9) return null
  const out = easeInOut(prog(t, B.reveal - 0.5, B.reveal + 0.15))
  const image = easeOut(prog(t, 0, 0.9)) * (1 - easeInOut(prog(t, B.reveal - 0.7, B.reveal + 0.6)))
  const fs = L.portrait ? 96 : 100
  const textY = L.portrait ? 520 : L.H / 2 + 10
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", inset: 0, opacity: image * 0.6, overflow: "hidden" }}>
        <img
          src={IMG.crown}
          alt=""
          draggable={false}
          decoding="sync"
          loading="eager"
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: L.portrait ? "66% 50%" : "60% 50%", transform: `${L.portrait ? "translateY(9%)" : "translateX(7%)"} scale(${1.2 + t * 0.014 + out * 0.07})` }}
        />
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 50%, rgba(12,9,7,0.25) 10%, ${NIGHT} 82%)` }} />
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: image, background: `radial-gradient(ellipse ${L.portrait ? "78% 26%" : "46% 44%"} at 50% ${((textY / L.H) * 100).toFixed(1)}%, rgba(12,9,7,0.78), rgba(12,9,7,0) 100%)` }} />
      <At
        x={L.W / 2}
        y={textY}
        style={{ opacity: 1 - out, width: L.portrait ? 860 : 1400, textAlign: "center", transform: `translate(-50%, -50%) translateY(${-out * 44}px) scale(${1 - out * 0.05})`, filter: out > 0 ? `blur(${out * 7}px)` : undefined }}
      >
        <Letters text="Θέλεις να μπεις" t={t} a={B.ask - 0.08} span={0.5} style={{ ...display, fontSize: fs, color: CREAM, justifyContent: "center" }} />
        <br />
        <Letters text="στο κυνήγι;" t={t} a={B.ask + 0.42} span={0.45} gold style={{ ...display, fontSize: fs, justifyContent: "center" }} />
        <div style={{ marginTop: L.portrait ? 44 : 34, opacity: easeOut(prog(t, B.how, B.how + 0.5)), transform: `translateY(${(1 - easeOut(prog(t, B.how, B.how + 0.5))) * 14}px)` }}>
          <span style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: L.portrait ? 44 : 40, color: CREAM, whiteSpace: "nowrap" }}>Πάμε να δούμε πώς…</span>
        </div>
      </At>
    </div>
  )
}

const TAGLINE = [
  { at: B.tag1, text: "Δύο διαδρομές." },
  { at: B.tag2, text: "Ένα χαμένο στέμμα." },
  { at: B.tag3, text: "Ένας μεγάλος θησαυρός." },
]

function Tagline({ L, t }: { L: Layout; t: number }) {
  const o = prog(t, B.tag1 - 0.15, B.tag1 + 0.2) * (1 - prog(t, B.end - 0.4, B.end + 0.05))
  if (o <= 0) return null
  const fs = L.portrait ? 74 : 72
  return (
    <div style={{ position: "absolute", inset: 0, opacity: o }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(12,9,7,0.82)" }} />
      <div style={abs(L.W / 2, L.H / 2, { transform: "translate(-50%, -50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: L.portrait ? 26 : 18 })}>
        {TAGLINE.map((line, i) => (
          <Letters key={line.text} text={line.text} t={t} a={line.at} span={0.45} gold={i === 2} style={{ ...display, fontSize: fs, color: CREAM, transform: `scale(${1 + 0.06 * pulse(t, line.at + 0.3, 4)})` }} />
        ))}
      </div>
    </div>
  )
}

function EndCard({ L, t }: { L: Layout; t: number }) {
  const o = prog(t, B.end - 0.17, B.end + 0.5)
  if (o <= 0) return null
  const logo = L.portrait ? 180 : 150
  const cy = L.H / 2
  return (
    <div style={{ position: "absolute", inset: 0, opacity: o }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: 0.3 }}>
        <img src={IMG.crown} alt="" draggable={false} decoding="sync" loading="eager" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: L.portrait ? "66% 50%" : "60% 50%", transform: `scale(${1.1 + (t - B.end) * 0.01})` }} />
      </div>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 55%, rgba(107,16,36,0.5), ${NIGHT} 72%)` }} />
      <Ring t={t} at={B.hit} x={L.W / 2} y={cy} max={L.portrait ? 900 : 1100} dur={1.4} width={10} />
      <Burst t={t} at={B.hit} x={L.W / 2} y={cy} n={34} seed={91} spread={L.portrait ? 420 : 520} life={1.8} />
      <At x={L.W / 2} y={cy - (L.portrait ? 250 : 190)} style={{ opacity: easeOut(prog(t, B.end + 0.2, B.end + 1.0)), transform: `translate(-50%, -50%) scale(${1 + 0.08 * pulse(t, B.hit, 3)})` }}>
        <img src={IMG.logo} alt="" draggable={false} decoding="sync" loading="eager" style={{ width: logo, height: "auto", display: "block" }} />
      </At>
      <At x={L.W / 2} y={cy} style={{ textAlign: "center", width: L.portrait ? 860 : 1400, transform: `translate(-50%, -50%) scale(${1 + 0.05 * pulse(t, B.hit, 3)})` }}>
        <Letters text="Το κυνήγι" t={t} a={B.end} span={0.5} style={{ ...display, fontSize: L.portrait ? 104 : 96, color: CREAM, justifyContent: "center", marginRight: L.portrait ? 0 : "0.25em" }} />
        {L.portrait && <br />}
        <Letters text="σε περιμένει!" t={t} a={B.end + 0.6} span={0.6} gold style={{ ...display, fontSize: L.portrait ? 104 : 96, justifyContent: "center" }} />
      </At>
      <At x={L.W / 2} y={cy + (L.portrait ? 260 : 170)} style={{ opacity: easeOut(prog(t, B.hit + 0.3, B.hit + 1.1)), textAlign: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <span style={{ ...sans, fontSize: L.portrait ? 22 : 18, letterSpacing: "0.3em", color: GOLD }}>ΝΕΑ ΣΥΝΤΟΜΑ ΣΤΟ INSTAGRAM</span>
          <span style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: L.portrait ? 38 : 32, color: CREAM }}>@thehuntkalamata</span>
        </div>
      </At>
    </div>
  )
}

/* ------------------------------------------------------------------ backdrop */

function Compass({ x, y, r, t }: { x: number; y: number; r: number; t: number }) {
  return (
    <svg width={r * 2} height={r * 2} viewBox="-50 -50 100 100" style={abs(x - r, y - r, { opacity: 0.3 })} aria-hidden="true">
      <circle r="47" fill="none" stroke={GOLD} strokeWidth="1" />
      <circle r="39" fill="none" stroke={GOLD} strokeWidth="1" strokeDasharray="1 5" />
      <g transform={`rotate(${(Math.sin(t * 0.6) * 6).toFixed(2)})`}>
        <polygon points="0,-36 6,-6 0,0 -6,-6" fill={GOLD} />
        <polygon points="0,36 6,6 0,0 -6,6" fill="none" stroke={GOLD} strokeWidth="1" />
        <polygon points="36,0 6,6 0,0 6,-6" fill="none" stroke={GOLD} strokeWidth="1" />
        <polygon points="-36,0 -6,6 0,0 -6,-6" fill="none" stroke={GOLD} strokeWidth="1" />
      </g>
    </svg>
  )
}

function Backdrop({ L, t }: { L: Layout; t: number }) {
  const m = L.portrait ? 20 : 22
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 60%, ${WINE_DEEP}, ${NIGHT} 72%)` }} />
      <svg width={L.W} height={L.H} style={{ position: "absolute", inset: 0, opacity: 0.07 }} aria-hidden="true">
        <defs>
          <pattern id="crown-film-diamonds" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect x="0" y="0" width="56" height="56" fill="none" stroke={GOLD} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#crown-film-diamonds)" />
      </svg>
      {Array.from({ length: 26 }, (_, i) => {
        const speed = 8 + rand(i + 3) * 14
        const x = rand(i) * L.W
        const y = (((rand(i + 50) * L.H - t * speed) % L.H) + L.H) % L.H
        const s = 2 + rand(i + 9) * 3
        return <div key={i} style={abs(x, y, { width: s, height: s, borderRadius: 99, background: GOLD_LIGHT, opacity: 0.12 + 0.25 * (0.5 + 0.5 * Math.sin(t * 1.3 + i)), boxShadow: `0 0 8px ${GOLD}` })} />
      })}
      <Compass x={L.compass[0]} y={L.compass[1]} r={L.portrait ? 46 : 44} t={t} />
      <div style={{ position: "absolute", inset: 0, boxShadow: `inset 0 0 ${L.portrait ? 260 : 220}px rgba(0,0,0,0.85)` }} />
      <div style={{ position: "absolute", inset: m, border: "1px solid rgba(224,176,74,0.26)", borderRadius: 3 }} />
      <div style={{ position: "absolute", inset: m + 7, border: "1px solid rgba(224,176,74,0.1)" }} />
    </>
  )
}

export function CrownFilmScene({ t, portrait }: { t: number; portrait: boolean }) {
  const L = getLayout(portrait)
  const cam = camera(t, L)
  const mapIn = easeOut(prog(t, B.reveal - 0.7, B.reveal + 0.3))
  // No fade to black at the end: the last card stays up behind the player's «Ξαναδές το» / Instagram buttons.
  const black = 1 - prog(t, 0, 0.45)
  return (
    <div className={crownTitle.className} style={{ position: "relative", width: L.W, height: L.H, overflow: "hidden", background: NIGHT, color: CREAM }}>
      <Backdrop L={L} t={t} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: mapIn,
          transformOrigin: "0 0",
          transform: `translate(${L.screen[0]}px, ${L.screen[1]}px) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)`,
        }}
      >
        <MapLayer L={L} t={t} />
      </div>
      <Spotlight L={L} t={t} cam={cam} />
      <Intro L={L} t={t} />
      <Kicker L={L} t={t} />
      <Headline L={L} t={t} />
      <Subtitle L={L} t={t} />
      <Tagline L={L} t={t} />
      <EndCard L={L} t={t} />
      {black > 0 && <div style={{ position: "absolute", inset: 0, background: NIGHT, opacity: black }} />}
    </div>
  )
}
