import { Fragment, type CSSProperties, type ReactNode } from "react"
import {
  ArrowUp,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  Clapperboard,
  Grid3x3,
  Heart,
  Link as LinkIcon,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Repeat2,
  Send,
  SquareUserRound,
  UserPlus,
  UserRound,
} from "lucide-react"
import { gtaCondensed, igSans } from "./fonts"

/**
 * Instagram reel «GTA VI Giveaway» by The Hunt (9:16, admin downloads only, not on the site).
 * Every frame is a pure function of `t` (seconds). Stage 900 × 1600, recorded at 1080 × 1920.
 *
 * Sound: assets/films/gta6-giveaway/mix.mp3 (scripts/gta6-giveaway-mix.mjs) = the user's music bed, no voice.
 * It is a steady 126 BPM groove: first kick at 0.2 s, a beat is 0.476 s, a bar (4 beats) is 1.905 s.
 * The film is 0.2 s + 20 bars. Every scene starts on a bar or a half bar, every accent inside a scene sits on
 * a beat, and each line stays up long enough to be read (about 0.35 s per word plus the time it takes to arrive).
 * Story-safe area: key content stays between y 200 and y 1340.
 */
export const GTA_FILM = { duration: 38.3, width: 900, height: 1600 }

const BEAT = 60 / 126
const FIRST = 0.2
const beat = (n: number) => FIRST + n * BEAT

/** Scene starts, in film seconds. Lengths in beats: hook 10, luck 10, steps 28, date 8, first 8, cash 8, end 8. */
const S = {
  hook: beat(0),
  luck: beat(10),
  steps: beat(20),
  date: beat(48),
  first: beat(56),
  cash: beat(64),
  end: beat(72),
  out: GTA_FILM.duration,
} as const

const IMG = {
  cover: "/gta6/cover.webp",
  spine: "/gta6/spine.webp",
  couple: "/gta6/couple.webp",
  logo: "/gta6/logo-vi.webp",
  palm: "/gta6/palm.webp",
  city6: "/gta6/city6.webp",
  city11: "/gta6/city11.webp",
  city22: "/gta6/city22.webp",
  city24: "/gta6/city24.webp",
  city27: "/gta6/city27.webp",
  mark: "/brand/th-gold.png",
  postReveal: "/gta6/post-reveal.webp",
  postPrize: "/gta6/post-prize.webp",
  emojiPuzzle: "/gta6/emoji-puzzle.svg",
  emojiTrophy: "/gta6/emoji-trophy.svg",
  emojiBooks: "/gta6/emoji-books.svg",
}

export const GTA_IMAGES = Object.values(IMG)

/** Vice City sunset: night purple, hot pink, sunset orange, cream. */
const C = { night: "#160926", pink: "#ff4fa3", orange: "#ffb35c", cream: "#fff3e2" }
const MUTED = "rgba(255,243,226,0.68)"
const SUNSET = `linear-gradient(180deg, ${C.pink} 0%, #ff7a7a 50%, ${C.orange} 100%)`
const FONT = gtaCondensed.style.fontFamily
const HANDLE = "@thehuntkalamata"

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const easeIn = (x: number) => x * x
const easeOut = (x: number) => 1 - (1 - x) ** 3
const easeOutQuint = (x: number) => 1 - (1 - x) ** 5
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
/** 1 on every kick, decaying before the next one. Used only for glows, never for position. */
const pulse = (t: number) => (t < FIRST ? 0 : Math.exp(-(((t - FIRST) % BEAT) / BEAT) * 4))

const cond = (size: number, color: string = C.cream, extra?: CSSProperties): CSSProperties => ({
  fontFamily: FONT,
  fontSize: size,
  fontWeight: 900,
  lineHeight: 0.95,
  color,
  letterSpacing: "0.01em",
  textWrap: "balance",
  ...extra,
})
/** Cream letters with a hard pink drop, the poster look. */
const posterShadow = `0 6px 0 ${C.pink}, 0 14px 40px rgba(0,0,0,0.6)`
const softShadow = "0 4px 24px rgba(0,0,0,0.75)"
const gradientText: CSSProperties = { backgroundImage: SUNSET, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }
const centered: CSSProperties = { position: "absolute", left: 50, right: 50, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }
const row: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" }

/**
 * One scene. It is fully gone 0.1 s before the next bar, and the next one starts arriving just ahead of the
 * bar so it lands with the kick. Two scenes are never on screen together.
 */
function Scene({ t, a, b, children }: { t: number; a: number; b: number; children: ReactNode }) {
  const opens = a <= FIRST
  const closes = b >= GTA_FILM.duration
  if (t < a - 0.14 || t > b) return null
  const enter = opens ? 1 : easeOut(prog(t, a - 0.12, a + 0.4))
  const exit = closes ? 0 : easeInOut(prog(t, b - 0.55, b - 0.1))
  const blur = (1 - enter) * 6
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: enter * (1 - exit),
        transform: `translateY(${(1 - enter) * 28 - exit * 28}px)`,
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
      }}
    >
      {children}
    </div>
  )
}

/** Settles in from slightly bigger, on a beat. Keeps its place in the layout while hidden. */
function Pop({ t, at, children, style, from = 1.2 }: { t: number; at: number; children: ReactNode; style?: CSSProperties; from?: number }) {
  const k = prog(t, at - 0.06, at + 0.5)
  const e = easeOutQuint(k)
  return <div style={{ opacity: clamp(k * 4), transform: `scale(${lerp(from, 1, e)})`, filter: e < 0.99 ? `blur(${(1 - e) * 9}px)` : undefined, ...style }}>{children}</div>
}

function Rise({ t, at, children, style, dur = 0.55 }: { t: number; at: number; children: ReactNode; style?: CSSProperties; dur?: number }) {
  const k = easeOut(prog(t, at - 0.05, at - 0.05 + dur))
  return <div style={{ opacity: k, transform: `translateY(${(1 - k) * 28}px)`, filter: k < 0.99 ? `blur(${(1 - k) * 7}px)` : undefined, ...style }}>{children}</div>
}

function Words({ t, at, text, style, step = 0.08, accent }: { t: number; at: number; text: string; style?: CSSProperties; step?: number; accent?: number[] }) {
  return (
    <div style={style}>
      {text.split(" ").map((word, i) => {
        const k = easeOut(prog(t, at + i * step, at + i * step + 0.5))
        return (
          <Fragment key={i}>
            <span
              style={{
                display: "inline-block",
                opacity: k,
                transform: `translateY(${(1 - k) * 26}px)`,
                filter: k < 0.99 ? `blur(${(1 - k) * 6}px)` : undefined,
                ...(accent?.includes(i) ? { color: C.orange } : null),
              }}
            >
              {word}
            </span>{" "}
          </Fragment>
        )
      })}
    </div>
  )
}

function Chip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        padding: "10px 26px",
        borderRadius: 999,
        background: C.pink,
        color: C.night,
        fontFamily: FONT,
        fontSize: 28,
        fontWeight: 800,
        letterSpacing: "0.22em",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </span>
  )
}

/**
 * Sunset-gradient letters with a soft glow that breathes with the kick. The glow is a blurred copy behind the
 * letters: a filter on the clipped text itself leaves a visible box while a parent is fading or settling.
 */
function Sunset({ t, children, glow = C.pink, spread = 26 }: { t: number; children: ReactNode; glow?: string; spread?: number }) {
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span aria-hidden="true" style={{ position: "absolute", inset: 0, color: glow, filter: `blur(${spread}px)`, opacity: 0.5 + pulse(t) * 0.25 }}>
        {children}
      </span>
      <span style={{ position: "relative", ...gradientText }}>{children}</span>
    </span>
  )
}

/** Solid block with a hard pink drop: the film's one "button" shape. */
function Slab({ children, color = C.cream, style }: { children: ReactNode; color?: string; style?: CSSProperties }) {
  return <div style={{ ...row, gap: 20, padding: "18px 40px", borderRadius: 20, background: color, color: C.night, boxShadow: `0 10px 0 ${C.pink}, 0 26px 50px rgba(0,0,0,0.45)`, ...style }}>{children}</div>
}

/* ── Backdrop ───────────────────────────────────────────────────────────── */

type Plate = { src: string; a: number; pos: string; dark: number; blur?: number; pan?: number }

/** One plate per scene (two for the long steps scene). Each fades in over the one before it, around the bar. */
const PLATES: Plate[] = [
  { src: IMG.city27, a: -2, pos: "55% 50%", dark: 0.42, pan: -14 },
  { src: IMG.couple, a: S.luck, pos: "50% 28%", dark: 0.46, pan: 0 },
  { src: IMG.city22, a: S.steps, pos: "42% 50%", dark: 0.62, blur: 5, pan: 16 },
  { src: IMG.city6, a: beat(34), pos: "50% 50%", dark: 0.64, blur: 6, pan: -16 },
  { src: IMG.city11, a: S.date, pos: "38% 50%", dark: 0.5, blur: 2, pan: 14 },
  { src: IMG.city24, a: S.first, pos: "42% 50%", dark: 0.52, blur: 1, pan: -14 },
  { src: IMG.city22, a: S.cash, pos: "60% 50%", dark: 0.52, blur: 2, pan: 14 },
  { src: IMG.city27, a: S.end, pos: "36% 50%", dark: 0.46, pan: -12 },
]

function Backdrop({ t }: { t: number }) {
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.night} 0%, #3a0f45 55%, #7a2357 100%)` }} />
      {PLATES.map((p, i) => {
        const next = PLATES[i + 1]
        const opacity = easeInOut(prog(t, p.a - 0.45, p.a + 0.45))
        if (opacity <= 0.001 || (next && t > next.a + 0.5)) return null
        const age = t - Math.max(p.a, 0)
        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.src}
              alt=""
              style={{
                position: "absolute",
                left: -30,
                top: -30,
                width: 960,
                height: 1660,
                maxWidth: "none",
                objectFit: "cover",
                objectPosition: p.pos,
                transform: `translateX(${(p.pan ?? 0) * (age / 8)}px) scale(${1.06 + age * 0.007})`,
                filter: p.blur ? `blur(${p.blur}px)` : undefined,
              }}
            />
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, rgba(22,9,38,${p.dark + 0.22}) 0%, rgba(84,20,78,${p.dark * 0.82}) 46%, rgba(22,9,38,${p.dark + 0.3}) 100%)` }} />
          </div>
        )
      })}
      <Palms t={t} opacity={1 - easeInOut(prog(t, S.luck - 0.45, S.luck + 0.45)) + easeInOut(prog(t, S.end - 0.45, S.end + 0.45))} />
    </>
  )
}

/** One palm silhouette per side, swaying very slightly. Only on the first and the last scene. */
function Palms({ t, opacity }: { t: number; opacity: number }) {
  if (opacity <= 0.001) return null
  const sway = Math.sin(t * 0.9) * 1.2
  const palm = (style: CSSProperties) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={IMG.palm} alt="" style={{ position: "absolute", width: 560, height: 622, maxWidth: "none", filter: "brightness(0.3) saturate(1.4)", ...style }} />
  )
  return (
    <div style={{ position: "absolute", inset: 0, opacity, pointerEvents: "none" }}>
      {palm({ left: -260, bottom: -50, transform: `rotate(${-6 + sway}deg)`, transformOrigin: "50% 100%" })}
      {palm({ right: -260, bottom: -70, transform: `scaleX(-1) rotate(${-4 - sway}deg)`, transformOrigin: "50% 100%" })}
    </div>
  )
}

/** Short lift of light on the three biggest hits. */
function Flash({ t, at, strength = 0.3 }: { t: number; at: number; strength?: number }) {
  const k = prog(t, at, at + 0.45)
  if (k <= 0 || k >= 1) return null
  return <div style={{ position: "absolute", inset: 0, background: C.cream, opacity: (1 - k) ** 2 * strength, mixBlendMode: "screen", pointerEvents: "none" }} />
}

/** Dark pool in the middle, for legibility over the photos. */
function Shade({ strength = 0.78 }: { strength?: number }) {
  return <div style={{ position: "absolute", inset: 0, background: `radial-gradient(92% 58% at 50% 50%, rgba(14,5,24,${strength}) 0%, rgba(14,5,24,${strength * 0.7}) 55%, rgba(14,5,24,${strength * 0.22}) 100%)` }} />
}

/* ── Shared pieces ──────────────────────────────────────────────────────── */

/** The small label at the top, on screen for the whole film. */
function Header({ t }: { t: number }) {
  const inK = easeOut(prog(t, 0, 0.5))
  const swap = easeInOut(prog(t, S.luck - 0.35, S.luck + 0.35))
  const label = (text: string, opacity: number, shift: number) => (
    <div style={{ ...centered, top: 166, opacity, transform: `translateY(${shift}px)` }}>
      <Chip>{text}</Chip>
    </div>
  )
  return (
    <>
      {swap < 1 && label("Η ΟΜΑΔΑ ΤΟΥ THE HUNT ΠΑΡΟΥΣΙΑΖΕΙ", inK * (1 - swap), (1 - inK) * -16 - swap * 14)}
      {swap > 0 && label("GTA VI GIVEAWAY", swap, (1 - swap) * 14)}
    </>
  )
}

/** The GTA VI box: front cover with the spine turned towards us, floating a little. */
function GameBox({ t, width, turn, tilt = 3 }: { t: number; width: number; turn: number; tilt?: number }) {
  const h = width / 0.7305
  const depth = width * 0.13
  return (
    <div style={{ width, height: h, perspective: 1600, transform: `translateY(${Math.sin(t * 1.5) * 7}px)` }}>
      <div style={{ position: "relative", width, height: h, transformStyle: "preserve-3d", transform: `rotateY(${turn}deg) rotateX(${tilt}deg)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.cover} alt="" style={{ position: "absolute", inset: 0, width, height: h, maxWidth: "none", borderRadius: 6, transform: `translateZ(${depth / 2}px)`, boxShadow: "0 40px 80px rgba(0,0,0,0.6)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.spine} alt="" style={{ position: "absolute", left: -depth / 2, top: 0, width: depth, height: h, maxWidth: "none", transform: "rotateY(-90deg)", filter: "brightness(0.75)" }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translateZ(${depth / 2 + 1}px)`,
            borderRadius: 6,
            background: `linear-gradient(${115 + turn * 2}deg, rgba(255,255,255,0) 30%, rgba(255,255,255,0.2) 45%, rgba(255,255,255,0) 60%)`,
          }}
        />
      </div>
    </div>
  )
}

/** The official GTA VI logo, at the file's own ratio (812 × 615). */
const LOGO = { w: 560, h: 424 }

/** The logo lands on the kick, and its pink glow breathes with the beat. */
function GtaLogo({ t, at }: { t: number; at: number }) {
  const k = prog(t, at - 0.06, at + 0.6)
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={IMG.logo}
      alt=""
      style={{
        display: "block",
        width: LOGO.w,
        height: LOGO.h,
        maxWidth: "none",
        opacity: clamp(k * 4),
        transform: `scale(${lerp(1.35, 1, easeOutQuint(k))})`,
        filter: `drop-shadow(0 0 ${28 + pulse(t) * 16}px rgba(255,79,163,0.5)) drop-shadow(0 18px 30px rgba(0,0,0,0.55))`,
      }}
    />
  )
}

/* ── 1. Hook (10 beats) ─────────────────────────────────────────────────── */

/** The logo lands on the first kick, «GIVEAWAY» two beats later. After one bar they move up and the box asks the question. */
function Hook({ t }: { t: number }) {
  const ask = beat(4)
  const up = easeInOut(prog(t, ask - 0.3, ask + 0.5))
  const turn = lerp(-36, -16, easeOut(prog(t, ask - 0.2, ask + 1.6))) + Math.sin(t * 1.2) * 2
  return (
    <Scene t={t} a={S.hook} b={S.luck}>
      <div style={{ position: "absolute", left: 450, top: lerp(650, 420, up), width: 0, height: 0 }}>
        <div style={{ position: "absolute", left: -LOGO.w / 2, top: -LOGO.h / 2, transform: `scale(${lerp(1, 0.64, up)})` }}>
          <GtaLogo t={t} at={S.hook} />
        </div>
      </div>
      <div style={{ ...centered, top: lerp(905, 578, up) }}>
        <div style={{ transform: `scale(${lerp(1, 0.6, up)})`, transformOrigin: "50% 0%" }}>
          <Pop t={t} at={beat(2)} from={1.3}>
            <div style={{ ...cond(190, C.cream, { whiteSpace: "nowrap" }), textShadow: posterShadow }}>GIVEAWAY</div>
          </Pop>
        </div>
      </div>
      <div style={{ ...centered, top: 712, opacity: up, transform: `translateY(${(1 - up) * 150}px)` }}>
        <GameBox t={t} width={290} turn={turn} tilt={4} />
      </div>
      <div style={{ ...centered, top: 1168 }}>
        <Words t={t} at={ask + 0.2} step={0.06} text="Θες να κάνεις το GTA VI δικό σου;" accent={[4, 5]} style={{ ...cond(62, C.cream, { fontWeight: 800, lineHeight: 1.02 }), textShadow: softShadow }} />
      </div>
      <Flash t={t} at={S.hook} strength={0.4} />
    </Scene>
  )
}

/* ── 2. Luck is not enough (10 beats) ───────────────────────────────────── */

function Luck({ t }: { t: number }) {
  const a = S.luck
  const strike = easeInOut(prog(t, a + BEAT * 3 - 0.05, a + BEAT * 3 + 0.4))
  return (
    <Scene t={t} a={a} b={S.steps}>
      <Shade strength={0.72} />
      <div style={{ ...centered, top: 470 }}>
        <div style={{ ...cond(52, C.cream, { fontWeight: 700, letterSpacing: "0.14em" }), textShadow: softShadow }}>ΑΥΤΗ ΤΗ ΦΟΡΑ</div>
        <Pop t={t} at={a + BEAT} style={{ marginTop: 26 }}>
          <div style={{ ...cond(150, C.cream, { whiteSpace: "nowrap" }), textShadow: posterShadow }}>
            Η{" "}
            <span style={{ position: "relative", display: "inline-block" }}>
              ΤΥΧΗ
              <span style={{ position: "absolute", left: -14, right: -14, top: "50%", height: 16, borderRadius: 4, background: C.pink, transform: `scaleX(${strike}) rotate(-5deg)`, transformOrigin: "0 50%", boxShadow: "0 4px 0 rgba(0,0,0,0.35)" }} />
            </span>
          </div>
        </Pop>
        <Pop t={t} at={a + BEAT * 2} style={{ marginTop: 8 }}>
          <div style={{ ...cond(150, C.cream, { whiteSpace: "nowrap" }), textShadow: posterShadow }}>ΔΕΝ ΑΡΚΕΙ</div>
        </Pop>
        <Rise t={t} at={a + BEAT * 4} style={{ marginTop: 84 }}>
          <div style={{ ...cond(42, C.orange, { fontWeight: 800, letterSpacing: "0.16em" }), textShadow: softShadow }}>ΤΟ THE HUNT ΣΕ ΠΡΟΚΑΛΕΙ</div>
        </Rise>
        <Pop t={t} at={a + BEAT * 5} style={{ marginTop: 26 }}>
          <Slab color={C.orange} style={{ padding: "22px 46px" }}>
            <span style={{ ...cond(84, C.night, { whiteSpace: "nowrap" }) }}>ΛΥΣΕ ΤΟΝ ΓΡΙΦΟ</span>
          </Slab>
        </Pop>
      </div>
    </Scene>
  )
}

/* ── 3. The four conditions, shown inside Instagram (28 beats: 6, 8, 6, 8) ── */

const STEP_AT = [beat(20), beat(26), beat(34), beat(40)]
const stepEnd = (i: number) => STEP_AT[i + 1] ?? S.date

/** Instagram in dark mode. The screens are drawn 390 pt wide and doubled, so the sizes below are the app's own. */
const IG = { bg: "#000000", text: "#f5f5f5", sub: "#a8a8a8", sheet: "#262626", field: "#363636", raised: "#3a3a3a", blue: "#4a5df9", link: "#85a1ff", like: "#ff3040" }
const IG_FONT = igSans.style.fontFamily
const STORY_RING = "linear-gradient(45deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)"
const US = "thehuntkalamata"
const SCREEN = { w: 390, h: 380 }

const ig = (size: number, weight: 400 | 500 | 700 = 400, color: string = IG.text, extra?: CSSProperties): CSSProperties => ({
  fontFamily: IG_FONT,
  fontSize: size,
  fontWeight: weight,
  lineHeight: 1.3,
  letterSpacing: 0,
  color,
  whiteSpace: "nowrap",
  ...extra,
})
const icon = { color: IG.text, strokeWidth: 1.9, "aria-hidden": true } as const

function HuntAvatar({ size, ring = true }: { size: number; ring?: boolean }) {
  const pad = ring ? Math.max(2, Math.round(size * 0.04)) : 0
  return (
    <span style={{ ...row, flexShrink: 0, width: size, height: size, borderRadius: 999, backgroundImage: ring ? STORY_RING : undefined }}>
      <span style={{ ...row, width: size - pad * 2, height: size - pad * 2, borderRadius: 999, background: "#1b0f2a", border: ring ? `${pad}px solid ${IG.bg}` : undefined, boxSizing: "border-box" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.mark} alt="" style={{ width: size * 0.36, height: size * 0.36 * 1.226, maxWidth: "none" }} />
      </span>
    </span>
  )
}

/** Instagram's default grey profile picture. */
function UserAvatar({ size }: { size: number }) {
  return (
    <span style={{ ...row, flexShrink: 0, width: size, height: size, borderRadius: 999, background: IG.raised, overflow: "hidden" }}>
      <UserRound size={size * 0.62} strokeWidth={2} color="#9a9a9a" aria-hidden="true" />
    </span>
  )
}

/** The finger: a soft dot that rests on its parent, presses on beat `at` and leaves a ring. */
function Touch({ b, at, size = 44 }: { b: number; at: number; size?: number }) {
  const show = prog(b, at - 1, at - 0.55) * (1 - prog(b, at + 0.4, at + 0.9))
  if (show <= 0) return null
  const press = Math.sin(prog(b, at - 0.25, at + 0.35) * Math.PI)
  const ring = prog(b, at, at + 0.9)
  const dot: CSSProperties = { position: "absolute", left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: 999 }
  return (
    <span style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0, pointerEvents: "none", zIndex: 5 }}>
      <span style={{ ...dot, background: "rgba(255,255,255,0.34)", border: "1.5px solid rgba(255,255,255,0.8)", boxShadow: "0 2px 10px rgba(0,0,0,0.45)", opacity: show, transform: `scale(${1 - press * 0.24})` }} />
      {ring > 0 && ring < 1 && <span style={{ ...dot, border: "2px solid #ffffff", opacity: (1 - ring) * 0.85, transform: `scale(${0.7 + easeOut(ring) * 1.2})` }} />}
    </span>
  )
}

function PostHeader() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, height: 52, padding: "0 12px" }}>
      <HuntAvatar size={34} />
      <span style={{ ...ig(14, 500), flex: 1 }}>{US}</span>
      <MoreHorizontal size={22} {...icon} />
    </div>
  )
}

/**
 * Like, comment, repost, send and save. `liked` and `reposted` (0 to 1) switch the heart and the repost arrows on,
 * `likeTouch` and `repostTouch` put the finger on them.
 */
function PostActions({ liked = 0, reposted = 0, likeTouch, repostTouch }: { liked?: number; reposted?: number; likeTouch?: ReactNode; repostTouch?: ReactNode }) {
  const item = (glyph: ReactNode, count: string) => (
    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
      {glyph}
      <span style={ig(14, 500)}>{count}</span>
    </span>
  )
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, height: 46, padding: "0 14px" }}>
      {item(
        <span style={{ position: "relative", display: "flex" }}>
          <Heart size={25} {...icon} color={liked > 0 ? IG.like : IG.text} fill={liked > 0 ? IG.like : "none"} style={{ transform: `scale(${1 + Math.sin(liked * Math.PI) * 0.38})` }} />
          {likeTouch}
        </span>,
        liked > 0 ? "1,205" : "1,204",
      )}
      {item(<MessageCircle size={25} {...icon} style={{ transform: "scaleX(-1)" }} />, "318")}
      {item(
        <span style={{ position: "relative", display: "flex" }}>
          <Repeat2 size={25} {...icon} strokeWidth={reposted > 0 ? 2.7 : 1.9} style={{ transform: `scale(${1 + Math.sin(reposted * Math.PI) * 0.3})` }} />
          {repostTouch}
        </span>,
        reposted > 0 ? "58" : "57",
      )}
      {item(<Send size={24} {...icon} />, "96")}
      <span style={{ flex: 1 }} />
      <Bookmark size={25} {...icon} />
    </div>
  )
}

/** The giveaway post as it sits in the feed. */
function PostArt({ height }: { height: number }) {
  return (
    <div style={{ position: "relative", height, overflow: "hidden", background: C.night }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={IMG.city27} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 60%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(22,9,38,0.25) 0%, rgba(22,9,38,0.62) 100%)" }} />
      <div style={{ position: "absolute", inset: 0, ...row, gap: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.cover} alt="" style={{ width: 104, height: 142, maxWidth: "none", borderRadius: 4, transform: "rotate(-5deg)", boxShadow: "0 10px 24px rgba(0,0,0,0.6)" }} />
        <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <span style={{ ...cond(52, C.cream, { fontStyle: "italic", lineHeight: 0.9 }), ...gradientText, padding: "0 6px 0 0" }}>GTA VI</span>
          <span style={{ ...cond(38, C.cream, { lineHeight: 0.95 }), textShadow: `0 3px 0 ${C.pink}` }}>GIVEAWAY</span>
        </span>
      </div>
    </div>
  )
}

const BIO = [
  [IMG.emojiPuzzle, "Γρίφοι"],
  [IMG.emojiTrophy, "Χρηματικά έπαθλα"],
  [IMG.emojiBooks, "Ιστορίες"],
] as const

/** Profile grid tiles are 3:4. Only their top part fits above the bottom edge of the screen, as on a real phone. */
const GRID_CELL_H = 173

/** The mark Instagram puts on a reel in the profile grid. */
function ReelBadge() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" style={{ position: "absolute", right: 8, top: 8, filter: "drop-shadow(0 0 2px rgba(0,0,0,0.5))" }}>
      <rect x="0.5" y="0.5" width="15" height="15" rx="4.5" fill="#ffffff" />
      <path d="M6.4 4.9v6.2L11.4 8z" fill="#1a1a1a" />
    </svg>
  )
}

/* Step 1: the profile, and the Follow button that turns into Following. */
function ProfileScreen({ b }: { b: number }) {
  const at = 2.5
  const followed = b >= at + 0.05
  const press = Math.sin(prog(b, at - 0.25, at + 0.35) * Math.PI)
  const stat = (n: string, label: string) => (
    <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      <span style={ig(16, 700)}>{n}</span>
      <span style={ig(13)}>{label}</span>
    </span>
  )
  const grey: CSSProperties = { ...row, height: 34, borderRadius: 8, background: IG.field }
  return (
    <div style={{ position: "absolute", inset: 0, background: IG.bg }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, height: 44, padding: "0 12px 0 8px" }}>
        <ChevronLeft size={30} {...icon} />
        <span style={{ ...ig(17, 700), flex: 1 }}>{US}</span>
        <Bell size={24} {...icon} />
        <MoreHorizontal size={24} {...icon} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 24, padding: "6px 16px 0" }}>
        <HuntAvatar size={86} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={ig(15, 700)}>The Hunt</span>
          <div style={{ display: "flex", gap: 30 }}>
            {stat("7", "posts")}
            {stat(followed ? "851" : "850", "followers")}
            {stat("1,321", "following")}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 1, padding: "10px 16px 0" }}>
        <span style={{ ...ig(14), display: "flex", alignItems: "center", gap: 4 }}>
          {BIO.map(([emoji, word]) => (
            <Fragment key={word}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={emoji} alt="" style={{ width: 15, height: 15, maxWidth: "none" }} />
              <span>{word}</span>
            </Fragment>
          ))}
        </span>
        <span style={ig(14)}>Κάτι νέο έρχεται σύντομα.</span>
        <span style={{ ...ig(14, 500, IG.link), display: "flex", alignItems: "center", gap: 6 }}>
          <LinkIcon size={14} strokeWidth={2.4} aria-hidden="true" />
          thehunt.gr
        </span>
      </div>
      <div style={{ display: "flex", gap: 6, padding: "12px 16px 0" }}>
        <span style={{ ...grey, position: "relative", flex: 1, gap: 4, background: followed ? IG.field : IG.blue, transform: `scale(${1 - press * 0.05})`, ...ig(14, 500, followed ? IG.text : "#ffffff") }}>
          {followed ? "Following" : "Follow"}
          {followed && <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" />}
          <Touch b={b} at={at} />
        </span>
        <span style={{ ...grey, flex: 1, ...ig(14, 500) }}>Message</span>
        <span style={{ ...grey, width: 34 }}>
          <UserPlus size={16} {...icon} strokeWidth={2.2} />
        </span>
      </div>
      <div style={{ display: "flex", height: 44, marginTop: 14 }}>
        {[<Grid3x3 key="g" size={24} {...icon} />, <Clapperboard key="r" size={24} {...icon} color={IG.sub} />, <SquareUserRound key="t" size={24} {...icon} color={IG.sub} />].map((glyph, i) => (
          <span key={i} style={{ ...row, flex: 1, borderBottom: `1.5px solid ${i === 0 ? IG.text : "transparent"}` }}>
            {glyph}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", gap: 1.5 }}>
        {[IMG.cover, IMG.postReveal, IMG.postPrize].map((src, i) => (
          <span key={src} style={{ position: "relative", flex: 1, height: GRID_CELL_H, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 0%" }} />
            {i === 0 ? (
              <Pin size={16} color="#ffffff" fill="#ffffff" strokeWidth={2} aria-hidden="true" style={{ position: "absolute", right: 8, top: 8, transform: "rotate(45deg)" }} />
            ) : (
              <ReelBadge />
            )}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Beats, inside step 2, on which the heart and then the repost arrows are tapped. */
const LIKE_AT = 1.5
const REPOST_AT = 3.5

/* Step 2: the heart under the post is tapped, then the repost arrows. Both counts go up and Instagram confirms the repost. */
function LikeRepostScreen({ b }: { b: number }) {
  const at = REPOST_AT
  const liked = prog(b, LIKE_AT, LIKE_AT + 0.6)
  const reposted = prog(b, at, at + 0.6)
  const bubble = easeOutQuint(prog(b, at + 0.1, at + 0.8))
  const banner = easeOut(prog(b, at + 1.4, at + 2.1))
  return (
    <div style={{ position: "absolute", inset: 0, background: IG.bg, overflow: "hidden" }}>
      <PostHeader />
      <PostArt height={196} />
      <PostActions liked={liked} reposted={reposted} likeTouch={<Touch b={b} at={LIKE_AT} size={40} />} repostTouch={<Touch b={b} at={at} size={40} />} />
      <div style={{ opacity: lerp(1, 0.22, banner) }}>
        <div style={{ padding: "0 14px", ...ig(14, 400, IG.text, { whiteSpace: "normal", lineHeight: "19px" }) }}>
          <span style={{ fontWeight: 700 }}>{US}</span> GTA VI GIVEAWAY. Θες να κάνεις το GTA VI δικό σου;<span style={{ color: IG.sub }}> … more</span>
        </div>
        <div style={{ padding: "4px 14px 0", ...ig(14, 400, IG.sub) }}>View all 318 comments</div>
      </div>

      <div style={{ position: "absolute", left: 178, top: 200, width: 0, ...row, opacity: clamp(bubble * 3), transform: `scale(${lerp(0.6, 1, bubble)})`, transformOrigin: "50% 100%" }}>
        <span style={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", gap: 7, height: 36, padding: "0 13px 0 5px", borderRadius: 18, background: "#ffffff", boxShadow: "0 6px 18px rgba(0,0,0,0.5)" }}>
          <UserAvatar size={26} />
          <span style={ig(13, 700, "#000000")}>You reposted</span>
          <span style={{ position: "absolute", left: "50%", bottom: -5, width: 12, height: 12, marginLeft: -6, background: "#ffffff", transform: "rotate(45deg)" }} />
        </span>
      </div>

      <div style={{ position: "absolute", left: 10, right: 10, bottom: 10, display: "flex", alignItems: "center", gap: 12, height: 56, padding: "0 12px", borderRadius: 14, background: IG.sheet, boxShadow: "0 8px 24px rgba(0,0,0,0.6)", opacity: clamp(banner * 3), transform: `translateY(${(1 - banner) * 76}px)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.cover} alt="" style={{ width: 36, height: 36, maxWidth: "none", flexShrink: 0, borderRadius: 6, objectFit: "cover", objectPosition: "50% 20%" }} />
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={ig(14, 700)}>Reposted</span>
          <span style={ig(12, 400, IG.sub)}>Now in the Reposts tab on your profile</span>
        </span>
        <Repeat2 size={22} {...icon} strokeWidth={2.4} />
      </div>
    </div>
  )
}

type Comment = { user: string; time: string; tags: string[]; likes?: number }

const COMMENTS: Comment[] = [
  { user: "eleni.dim", time: "12m", tags: ["@katerina_v", "@sofia.m"], likes: 3 },
  { user: "panos_k", time: "25m", tags: ["@nikos.tz", "@dimitris_a"], likes: 1 },
  { user: "anna.geo", time: "41m", tags: ["@christina.l", "@thanos_m"], likes: 2 },
]
const MY_TAGS = ["@maria_k", "@giorgos.p"]
const COMMENT_H = 66

function CommentRow({ user, time, tags, likes }: Comment) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, height: COMMENT_H, padding: "0 16px" }}>
      <UserAvatar size={34} />
      <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 1 }}>
        <span style={{ display: "flex", gap: 6 }}>
          <span style={ig(13, 500)}>{user}</span>
          <span style={ig(13, 400, IG.sub)}>{time}</span>
        </span>
        <span style={ig(14, 400, IG.link)}>{tags.join(" ")}</span>
        <span style={ig(12, 500, IG.sub)}>Reply</span>
      </span>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, paddingTop: 8 }}>
        <Heart size={16} {...icon} color={IG.sub} />
        {likes ? <span style={ig(11, 400, IG.sub)}>{likes}</span> : null}
      </span>
    </div>
  )
}

/* Step 3: the comments sheet. Two friends are typed, the arrow is tapped, the comment lands on top. */
function CommentsScreen({ b }: { b: number }) {
  const postAt = 3.3
  const typed = (text: string, from: number, to: number) => text.slice(0, Math.round(text.length * prog(b, from, to)))
  const posted = b >= postAt + 0.05
  const text = posted ? "" : [typed(MY_TAGS[0], 0.4, 1.3), typed(MY_TAGS[1], 1.5, 2.5)].filter(Boolean).join(" ")
  const landed = easeOut(prog(b, postAt + 0.05, postAt + 0.7))
  const caret = Math.sin(b * Math.PI * 2) > -0.3
  return (
    <div style={{ position: "absolute", inset: 0, background: IG.sheet, overflow: "hidden" }}>
      <div style={{ width: 36, height: 4, margin: "8px auto 0", borderRadius: 2, background: "#5c5c5c" }} />
      <div style={{ ...row, height: 40, ...ig(16, 700) }}>Comments</div>
      <div style={{ height: 1, background: IG.raised }} />
      <div style={{ paddingTop: 14 }}>
        <div style={{ height: COMMENT_H * landed, opacity: landed, overflow: "hidden" }}>
          <CommentRow user="to.onoma.sou" time="1s" tags={MY_TAGS} />
        </div>
        {COMMENTS.map((c) => (
          <CommentRow key={c.user} {...c} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", alignItems: "center", gap: 10, height: 62, padding: "0 14px", background: IG.sheet, borderTop: `1px solid ${IG.raised}` }}>
        <UserAvatar size={34} />
        <span style={{ flex: 1, display: "flex", alignItems: "center", height: 42, padding: "0 6px 0 16px", borderRadius: 21, border: "1px solid #555555" }}>
          {text ? <span style={ig(15, 400, IG.link)}>{text}</span> : <span style={ig(14, 400, IG.sub)}>{posted ? "Add a comment…" : `Add a comment for ${US}…`}</span>}
          {text && <span style={{ width: 2, height: 20, marginLeft: 2, borderRadius: 1, background: IG.blue, opacity: caret ? 1 : 0 }} />}
          <span style={{ flex: 1 }} />
          {text && (
            <span style={{ ...row, position: "relative", width: 32, height: 32, borderRadius: 999, background: IG.blue }}>
              <ArrowUp size={19} color="#ffffff" strokeWidth={2.6} aria-hidden="true" />
              <Touch b={b} at={postAt} size={40} />
            </span>
          )}
        </span>
      </div>
    </div>
  )
}

/* Step 4: the poster post. Its riddle sits behind a lock: the finger tries it and it stays shut. The link is in the bio. */
function RiddleScreen({ b }: { b: number }) {
  const at = 2.5
  const k = prog(b, at, at + 1.3)
  const rattle = Math.sin(k * Math.PI * 6) * (1 - k) * 11
  return (
    <div style={{ position: "absolute", inset: 0, background: IG.bg, overflow: "hidden" }}>
      <PostHeader />
      <div style={{ position: "relative", height: 194, overflow: "hidden", background: C.night }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.couple} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 24%", transform: "scale(1.1)", filter: "blur(5px) brightness(0.42)" }} />
        <div style={{ position: "absolute", inset: 0, ...row }}>
          <span style={{ position: "relative", display: "flex" }}>
            <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
              <defs>
                <linearGradient id="gta-lock-sunset" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="22">
                  <stop offset="0" stopColor={C.pink} />
                  <stop offset="0.5" stopColor="#ff7a7a" />
                  <stop offset="1" stopColor={C.orange} />
                </linearGradient>
              </defs>
            </svg>
            <Lock size={128} stroke="url(#gta-lock-sunset)" strokeWidth={2.2} aria-hidden="true" style={{ transform: `rotate(${rattle}deg)`, filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.6))" }} />
            <Touch b={b} at={at} />
          </span>
        </div>
      </div>
      <PostActions />
      <div style={{ padding: "0 14px", ...ig(14, 400, IG.text, { whiteSpace: "normal", lineHeight: "19px" }) }}>
        <div>
          <span style={{ fontWeight: 700 }}>{US}</span> Λύσε τον γρίφο και το GTA VI είναι δικό σου.
        </div>
        <div>Το link του γρίφου είναι στο bio.</div>
      </div>
      <div style={{ padding: "4px 14px 0", ...ig(12, 400, IG.sub) }}>2 hours ago</div>
    </div>
  )
}

type Step = { title: string; sub?: string; shut?: boolean; doneAt: number; screen: (b: number) => ReactNode }

/** `doneAt` is the beat, inside the step, on which its action is tapped. The last one is still locked. */
const STEPS: Step[] = [
  { title: "Κάνε μας follow στο Instagram", doneAt: 2.6, screen: (b) => <ProfileScreen b={b} /> },
  { title: "Κάνε like και αναδημοσίευσε το post", doneAt: REPOST_AT + 0.1, screen: (b) => <LikeRepostScreen b={b} /> },
  { title: "Κάνε tag 2 φίλους σου στα σχόλια", doneAt: 3.4, screen: (b) => <CommentsScreen b={b} /> },
  { title: "Λύσε τον γρίφο", sub: "Το link είναι στο bio", shut: true, doneAt: 2.7, screen: (b) => <RiddleScreen b={b} /> },
]

/** Every step title is one line at the same size; this is the largest that fits the longest one beside its number. */
const STEP_TITLE_SIZE = 45

/** One Instagram screen per step, story-style progress on top, the instruction underneath. */
function Steps({ t }: { t: number }) {
  return (
    <Scene t={t} a={S.steps} b={S.date}>
      <Shade strength={0.84} />
      <div style={{ ...centered, top: 262 }}>
        <div style={{ ...cond(66, C.cream, { whiteSpace: "nowrap" }), textShadow: `0 5px 0 ${C.pink}, 0 14px 40px rgba(0,0,0,0.6)` }}>ΠΡΟΫΠΟΘΕΣΕΙΣ ΣΥΜΜΕΤΟΧΗΣ</div>
      </div>

      <div style={{ position: "absolute", left: 60, right: 60, top: 370, display: "flex", gap: 8 }}>
        {STEPS.map((_, i) => (
          <span key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: "rgba(255,243,226,0.26)", overflow: "hidden" }}>
            <span style={{ display: "block", width: `${prog(t, STEP_AT[i], stepEnd(i)) * 100}%`, height: "100%", borderRadius: 4, background: C.cream }} />
          </span>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          left: 60,
          top: 396,
          width: SCREEN.w * 2,
          height: SCREEN.h * 2,
          borderRadius: 44,
          overflow: "hidden",
          background: IG.bg,
          boxShadow: `0 0 0 3px rgba(255,255,255,0.16), 0 0 ${50 + pulse(t) * 18}px rgba(255,79,163,0.36), 0 30px 60px rgba(0,0,0,0.5)`,
        }}
      >
        {STEPS.map((s, i) => {
          const start = STEP_AT[i]
          const end = stepEnd(i)
          if (t < start - 0.12 || t > end) return null
          const enter = i === 0 ? 1 : easeOut(prog(t, start - 0.08, start + 0.4))
          const exit = i === STEPS.length - 1 ? 0 : easeIn(prog(t, end - 0.38, end - 0.08))
          return (
            <div key={i} style={{ position: "absolute", inset: 0, opacity: enter * (1 - exit), transform: `translateX(${(1 - enter) * 120 - exit * 120}px)` }}>
              <div style={{ position: "relative", width: SCREEN.w, height: SCREEN.h, overflow: "hidden", fontFamily: IG_FONT, transform: "scale(2)", transformOrigin: "0 0" }}>{s.screen((t - start) / BEAT)}</div>
            </div>
          )
        })}
      </div>

      {STEPS.map((s, i) => {
        const start = STEP_AT[i]
        const end = stepEnd(i)
        if (t < start - 0.12 || t > end) return null
        const enter = i === 0 ? 1 : easeOut(prog(t, start - 0.08, start + 0.45))
        const exit = i === STEPS.length - 1 ? 0 : easeIn(prog(t, end - 0.4, end - 0.08))
        const done = prog(t, start + s.doneAt * BEAT, start + s.doneAt * BEAT + 0.45)
        const pop = lerp(0.3, 1, easeOutQuint(done))
        return (
          <div key={i} style={{ position: "absolute", left: 60, right: 60, top: 1178, height: 156, display: "flex", alignItems: "center", gap: 28, opacity: enter * (1 - exit), transform: `translateY(${(1 - enter) * 24 - exit * 16}px)` }}>
            <span style={{ ...row, flexShrink: 0, width: 104, height: 104, borderRadius: 999, background: done > 0 ? (s.shut ? C.pink : C.orange) : C.cream, boxShadow: `0 8px 0 ${done > 0 && s.shut ? C.orange : C.pink}`, ...cond(70, C.night, { lineHeight: 1 }) }}>
              {done > 0 ? s.shut ? <Lock size={56} strokeWidth={2.8} aria-hidden="true" style={{ transform: `scale(${pop})` }} /> : <Check size={64} strokeWidth={3.4} aria-hidden="true" style={{ transform: `scale(${pop})` }} /> : i + 1}
            </span>
            <span style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, textAlign: "left" }}>
              <span style={{ ...cond(STEP_TITLE_SIZE, C.cream, { fontWeight: 800, lineHeight: 1.02, whiteSpace: "nowrap" }), textShadow: softShadow }}>{s.title}</span>
              {s.sub && <span style={{ ...cond(34, MUTED, { fontWeight: 600, lineHeight: 1.05 }), textShadow: softShadow }}>{s.sub}</span>}
            </span>
          </div>
        )
      })}
    </Scene>
  )
}

/* ── 4. The riddle is still shut, and when it opens (2 bars) ────────────── */

function OpenDate({ t }: { t: number }) {
  const a = S.date
  const opens = a + BEAT * 2
  const flip = easeOutQuint(prog(t, opens + 0.05, opens + 0.7))
  const rattle = Math.sin(prog(t, a + BEAT, a + BEAT + 0.8) * Math.PI * 6) * (1 - prog(t, a + BEAT, a + BEAT + 0.8)) * 10
  return (
    <Scene t={t} a={a} b={S.first}>
      <Shade strength={0.8} />
      <div style={{ ...centered, top: 288 }}>
        <div style={{ ...cond(46, C.cream, { fontWeight: 700, letterSpacing: "0.1em", whiteSpace: "nowrap" }), textShadow: softShadow }}>Ο ΓΡΙΦΟΣ ΕΙΝΑΙ</div>
        <Pop t={t} at={a + BEAT} style={{ marginTop: 14 }}>
          <div style={{ ...row, gap: 22 }}>
            <Lock size={112} color={C.pink} strokeWidth={2.8} aria-hidden="true" style={{ flexShrink: 0, transform: `rotate(${rattle}deg)`, filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.6))" }} />
            <div style={{ ...cond(150, C.cream, { whiteSpace: "nowrap" }), textShadow: posterShadow }}>ΚΛΕΙΣΤΟΣ</div>
          </div>
        </Pop>
        <Pop t={t} at={opens} style={{ marginTop: 40 }}>
          <Slab color={C.orange} style={{ padding: "12px 40px" }}>
            <span style={{ ...cond(66, C.night, { whiteSpace: "nowrap", letterSpacing: "0.06em" }) }}>ΑΝΟΙΓΕΙ</span>
          </Slab>
        </Pop>
        <div style={{ marginTop: 40, perspective: 1400 }}>
          <div
            style={{
              width: 330,
              borderRadius: 28,
              overflow: "hidden",
              background: C.cream,
              boxShadow: `0 12px 0 ${C.pink}, 0 34px 60px rgba(0,0,0,0.5)`,
              opacity: clamp(flip * 4),
              transform: `rotateX(${(1 - flip) * -75}deg) rotate(-3deg)`,
              transformOrigin: "50% 0%",
            }}
          >
            <div style={{ ...row, height: 70, background: C.pink, ...cond(42, C.night, { letterSpacing: "0.16em" }) }}>ΔΕΚΕΜΒΡΙΟΣ</div>
            <div style={{ ...cond(200, C.night, { lineHeight: 0.92, fontVariantNumeric: "tabular-nums" }), paddingTop: 6 }}>4</div>
            <div style={{ ...cond(48, C.night, { letterSpacing: "0.12em" }), paddingBottom: 18 }}>ΠΑΡΑΣΚΕΥΗ</div>
          </div>
        </div>
        <Pop t={t} at={a + BEAT * 3} style={{ marginTop: 34 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <span style={{ ...cond(60, C.cream, { fontWeight: 800 }), textShadow: softShadow }}>ΣΤΙΣ</span>
            <span style={{ ...cond(160, C.cream, { fontStyle: "italic", lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }) }}>
              <Sunset t={t} glow={C.orange}>
                <span style={{ padding: "0 16px" }}>17:00</span>
              </Sunset>
            </span>
          </div>
        </Pop>
        <Rise t={t} at={a + BEAT * 4} style={{ marginTop: 26 }}>
          <div style={{ ...cond(40, C.orange, { fontWeight: 800, letterSpacing: "0.1em", whiteSpace: "nowrap" }), textShadow: softShadow }}>ΚΑΝΕ ΤΑ 3 ΠΡΩΤΑ ΒΗΜΑΤΑ ΑΠΟ ΤΩΡΑ</div>
        </Rise>
      </div>
      <Flash t={t} at={a + BEAT * 3} strength={0.18} />
    </Scene>
  )
}

/* ── 5. First correct answer wins (2 bars) ──────────────────────────────── */

function FirstWins({ t }: { t: number }) {
  const a = S.first
  return (
    <Scene t={t} a={a} b={S.cash}>
      <Shade strength={0.76} />
      <div style={{ ...centered, top: 470 }}>
        <div style={{ ...cond(196, C.cream, { whiteSpace: "nowrap" }), textShadow: posterShadow }}>Ο ΠΡΩΤΟΣ</div>
        <Rise t={t} at={a + BEAT} style={{ marginTop: 26 }}>
          <div style={{ ...cond(60, C.cream, { fontWeight: 700 }), textShadow: softShadow }}>με τη σωστή λύση</div>
        </Rise>
        <Pop t={t} at={a + BEAT * 2} from={1.3} style={{ marginTop: 18 }}>
          <div style={{ ...cond(200, C.cream, { fontStyle: "italic", whiteSpace: "nowrap" }) }}>
            <Sunset t={t}>
              <span style={{ padding: "0 24px" }}>ΚΕΡΔΙΖΕΙ</span>
            </Sunset>
          </div>
        </Pop>
        <div style={{ display: "flex", gap: 18, marginTop: 64 }}>
          <Pop t={t} at={a + BEAT * 3}>
            <Chip style={{ background: C.cream, fontSize: 36, padding: "14px 30px", letterSpacing: "0.14em" }}>ΧΩΡΙΣ ΚΛΗΡΩΣΗ</Chip>
          </Pop>
          <Pop t={t} at={a + BEAT * 4}>
            <Chip style={{ background: C.cream, fontSize: 36, padding: "14px 30px", letterSpacing: "0.14em" }}>ΧΩΡΙΣ ΤΥΧΗ</Chip>
          </Pop>
        </div>
      </div>
      <Flash t={t} at={a + BEAT * 2} strength={0.26} />
    </Scene>
  )
}

/* ── 6. Or 80 euro cash (2 bars) ────────────────────────────────────────── */

function Cash({ t }: { t: number }) {
  const a = S.cash
  const n = Math.round(80 * easeOut(prog(t, a + BEAT * 3, a + BEAT * 3 + 0.6)))
  return (
    <Scene t={t} a={a} b={S.end}>
      <Shade strength={0.76} />
      <div style={{ ...centered, top: 430 }}>
        <div style={{ ...cond(88, C.cream, { fontWeight: 800, whiteSpace: "nowrap" }), textShadow: softShadow }}>Δεν θες το GTA VI;</div>
        <Rise t={t} at={a + BEAT * 2} style={{ marginTop: 40 }}>
          <div style={{ ...cond(54, MUTED, { fontWeight: 700 }) }}>Σου δίνουμε</div>
        </Rise>
        <Pop t={t} at={a + BEAT * 3} from={1.3}>
          <div style={{ ...cond(400, C.cream, { fontStyle: "italic", lineHeight: 0.92, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }) }}>
            <Sunset t={t} glow={C.orange} spread={34}>
              <span style={{ padding: "0 36px" }}>{n}€</span>
            </Sunset>
          </div>
        </Pop>
        <Pop t={t} at={a + BEAT * 4} style={{ marginTop: 6 }}>
          <Slab style={{ padding: "16px 48px" }}>
            <span style={{ ...cond(100, C.night) }}>ΜΕΤΡΗΤΑ</span>
          </Slab>
        </Pop>
      </div>
      <Flash t={t} at={a + BEAT * 3} strength={0.22} />
    </Scene>
  )
}

/* ── 7. End card (2 bars, holds) ────────────────────────────────────────── */

function EndCard({ t }: { t: number }) {
  const a = S.end
  const turn = lerp(34, 14, easeOut(prog(t, a - 0.1, a + 1.8))) + Math.sin(t * 1.2) * 2
  return (
    <Scene t={t} a={a} b={S.out}>
      <Shade strength={0.7} />
      <div style={{ ...centered, top: 262 }}>
        <GameBox t={t} width={280} turn={turn} />
        <Pop t={t} at={a + BEAT} style={{ marginTop: 48 }}>
          <div style={{ ...cond(124, C.cream), textShadow: posterShadow }}>ΕΣΥ ΘΑ ΠΡΟΛΑΒΕΙΣ;</div>
        </Pop>
        <Pop t={t} at={a + BEAT * 2} style={{ marginTop: 60, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
          <div style={{ ...row, gap: 12, ...cond(38, C.cream, { fontWeight: 800, letterSpacing: "0.14em", whiteSpace: "nowrap" }), textShadow: softShadow }}>
            <Lock size={36} color={C.pink} strokeWidth={3} aria-hidden="true" />Ο ΓΡΙΦΟΣ ΑΝΟΙΓΕΙ
          </div>
          <Slab color={C.orange} style={{ padding: "16px 34px", gap: 16 }}>
            <span style={{ ...cond(46, C.night, { whiteSpace: "nowrap" }) }}>ΠΑΡΑΣΚΕΥΗ 4 ΔΕΚΕΜΒΡΙΟΥ</span>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: C.night }} />
            <span style={{ ...cond(46, C.night, { fontVariantNumeric: "tabular-nums" }) }}>17:00</span>
          </Slab>
        </Pop>
        <Rise t={t} at={a + BEAT * 3} style={{ marginTop: 66 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "14px 36px 14px 18px", borderRadius: 999, background: "rgba(22,9,38,0.86)", border: `2px solid ${C.orange}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.mark} alt="" style={{ width: 62, height: 76, maxWidth: "none", flexShrink: 0, display: "block" }} />
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
              <span style={{ ...cond(28, C.orange, { fontWeight: 800, letterSpacing: "0.22em" }) }}>THE HUNT</span>
              <span style={{ ...cond(48, C.cream, { fontWeight: 800 }) }}>{HANDLE}</span>
            </span>
          </div>
        </Rise>
      </div>
    </Scene>
  )
}

export function GtaScene({ t }: { t: number }) {
  return (
    <div className={gtaCondensed.className} style={{ position: "relative", width: 900, height: 1600, overflow: "hidden", background: C.night, fontFamily: FONT }}>
      <Backdrop t={t} />
      <Hook t={t} />
      <Luck t={t} />
      <Steps t={t} />
      <OpenDate t={t} />
      <FirstWins t={t} />
      <Cash t={t} />
      <EndCard t={t} />
      <Header t={t} />
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", boxShadow: "inset 0 0 220px rgba(0,0,0,0.55)" }} />
    </div>
  )
}
