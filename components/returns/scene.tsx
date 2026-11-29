import { Fragment, type CSSProperties, type ReactNode } from "react"

/**
 * «Το TheHunt επιστρέφει» motion film. Every frame is a pure function of `t` (seconds), driven by the
 * soundtrack's currentTime, so picture and sound cannot drift.
 *
 * Soundtrack (public/returns/the-hunt-returns.mp3, built from the Suno track "The Golden Hour" at 109.3 BPM,
 * bar = 2.196 s, plus the ElevenLabs narration take 2, each line levelled to the same loudness):
 *   0.30  «Το TheHunt επιστρέφει!»          2.20  HIT
 *   2.72  «Με νέα κυνήγια...»
 *   4.50  «μεγαλύτερα χρηματικά έπαθλα»     6.59  HIT
 *   8.78  record stop, ticks on the beat in silence
 *   9.28  «α ναι...»
 *  10.42  «και με νέο logo!»                10.98 HIT (the 6.59 hit replayed, "logo" lands on it)
 *  13.10  «Τι περιμένεις λοιπόν;»
 *  14.30  «Μπες στο thehunt.gr για να μάθεις περισσότερα!»
 *  17.56  cut to the music's ending, end card, fade by 23.8
 *
 * The film is a stack of full-frame layers. Each new layer takes over the previous one (slide, wipe, iris or
 * hard cut) while the old one is pushed back and darkened, then unmounted once fully covered.
 */
export const FILM = {
  src: "/returns/the-hunt-returns.mp3",
  duration: 23.8,
}

const BEAT = 0.549
const HIT_A = 2.2
const HIT_B = 6.59
const STOP = 8.78
const HIT_C = 10.98
const END = 17.56

const NEW_LOGO = "/brand/th-gold.png"
/** The previous compass mark, the butt of the «α ναι...» joke. */
const OLD_LOGO = "/returns/old-logo.webp"

/** The finished first hunt and the new carnival one. */
const CARDS = [
  { src: "/landing/mission-pythea-v2.webp", label: "Το ταξίδι του Πυθέα", no: 1, tag: "ΚΑΛΟΚΑΙΡΙ 2026", done: true },
  { src: "/landing/mission-carnival-v2.webp", label: "Το χαμένο στέμμα", no: 2, tag: "ΚΑΡΝΑΒΑΛΙ 2027", done: false },
]

export const FILM_IMAGES = [NEW_LOGO, OLD_LOGO, ...CARDS.map((c) => c.src)]

let imagesPromise: Promise<void> | null = null
let imagesDone = false

/** Downloads and decodes every film image once. Gives up after 8 s so a broken image can never block the film. */
export function loadFilmImages(): Promise<void> {
  if (!imagesPromise) {
    const all = Promise.all(
      FILM_IMAGES.map(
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

export const filmImagesReady = () => imagesDone

const GOLD = "#e0b04a"
const GOLD_LIGHT = "#f6dc96"
const GOLD_DEEP = "#a8761f"
const CREAM = "#f5ecdb"
const NIGHT = "#0c0907"
const ASH = "#17130f"
const WINE = "#6b1024"
const WINE_DEEP = "#2c0911"

const c01 = (x: number) => Math.min(1, Math.max(0, x))
const prog = (t: number, a: number, b: number) => c01((t - a) / (b - a))
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const easeBack = (x: number) => {
  const c1 = 1.9
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}
const lerp = (a: number, b: number, x: number) => a + (b - a) * x
/** 1 at the hit, decaying after it. */
const pulse = (t: number, at: number, k = 8) => (t < at ? 0 : Math.exp(-(t - at) * k))

function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

interface Ctx {
  t: number
  W: number
  H: number
  cx: number
  cy: number
  portrait: boolean
}

function abs(x: number, y: number, extra?: CSSProperties): CSSProperties {
  return { position: "absolute", left: x, top: y, ...extra }
}

/** Centered block at (x, y). */
function At({ x, y, style, children }: { x: number; y: number; style?: CSSProperties; children: ReactNode }) {
  return <div style={abs(x, y, { transform: "translate(-50%, -50%)", ...style })}>{children}</div>
}

function Img({ src, style }: { src: string; style?: CSSProperties }) {
  return <img src={src} alt="" draggable={false} decoding="sync" loading="eager" style={{ display: "block", userSelect: "none", ...style }} />
}

const sans: CSSProperties = { fontFamily: "var(--font-sans)", fontWeight: 900, whiteSpace: "nowrap", lineHeight: 1 }
const serif: CSSProperties = { fontFamily: "var(--font-serif)", fontStyle: "italic", whiteSpace: "nowrap", lineHeight: 1.1 }
const eyebrow: CSSProperties = { ...sans, fontWeight: 800, color: GOLD, letterSpacing: "0.45em" }
const goldText: CSSProperties = {
  color: GOLD,
  backgroundImage: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
}

/** Text whose letters rise in one by one between a and a + span. Pass already-uppercase strings (keeps Greek tonos rules). */
function Letters({ text, t, a, span, style }: { text: string; t: number; a: number; span: number; style?: CSSProperties }) {
  const chars = [...text]
  return (
    <span style={{ display: "inline-flex", ...style }}>
      {chars.map((ch, i) => {
        const x = easeOut(prog(t, a + (i / chars.length) * span, a + (i / chars.length) * span + 0.28))
        return (
          <span key={i} style={{ display: "inline-block", opacity: x, transform: `translateY(${(1 - x) * 30}px)`, filter: `blur(${(1 - x) * 6}px)`, whiteSpace: "pre" }}>
            {ch}
          </span>
        )
      })}
    </span>
  )
}

/** Soft glow disc with one drawn gold ring and four star points riding on it. No ticks. */
function Halo({ size, draw, spin }: { size: number; draw: number; spin: number }) {
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div style={{ position: "absolute", inset: "-20%", borderRadius: 999, background: "radial-gradient(circle, rgba(224,176,74,0.28), rgba(224,176,74,0.08) 45%, transparent 68%)", opacity: draw }} />
      <svg viewBox="0 0 400 400" width={size} height={size} fill="none" style={{ position: "absolute", inset: 0, transform: `rotate(${-90 + spin}deg)` }} aria-hidden="true">
        <circle cx="200" cy="200" r="196" stroke={GOLD} strokeOpacity="0.7" strokeWidth="1.6" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
        <circle cx="200" cy="200" r="182" stroke={GOLD_LIGHT} strokeOpacity={0.22 * draw} strokeWidth="1" />
      </svg>
      {[0, 90, 180, 270].map((deg) => {
        const r = ((deg + spin) * Math.PI) / 180
        return (
          <div key={deg} style={abs(size / 2 + Math.sin(r) * size * 0.49, size / 2 - Math.cos(r) * size * 0.49, { transform: "translate(-50%, -50%)", opacity: c01(draw * 4 - deg / 90) })}>
            <Star4 size={deg === 0 ? 30 : 18} color={GOLD_LIGHT} />
          </div>
        )
      })}
    </div>
  )
}

/** Expanding shockwave ring. */
function Ring({ t, at, x, y, max, dur = 0.9, color = GOLD, width = 10 }: { t: number; at: number; x: number; y: number; max: number; dur?: number; color?: string; width?: number }) {
  const p = prog(t, at, at + dur)
  if (p <= 0 || p >= 1) return null
  const s = 80 + easeOut(p) * max
  return (
    <At x={x} y={y} style={{ opacity: 1 - p }}>
      <div style={{ width: s, height: s, borderRadius: 999, border: `${width * (1 - p) + 1}px solid ${color}` }} />
    </At>
  )
}

/** Radial burst of sparks. */
function Burst({ t, at, x, y, n, seed, spread, color = GOLD_LIGHT, life = 1.3 }: { t: number; at: number; x: number; y: number; n: number; seed: number; spread: number; color?: string; life?: number }) {
  const dt = t - at
  if (dt < 0 || dt > life) return null
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const ang = rand(seed + i) * Math.PI * 2
        const dist = spread * (0.35 + rand(seed + i + 100) * 0.65) * (1 - Math.exp(-dt * 4.5))
        const px = x + Math.cos(ang) * dist
        const py = y + Math.sin(ang) * dist + dt * dt * 90
        const s = 4 + rand(seed + i + 7) * 7
        return (
          <div
            key={i}
            style={abs(px, py, {
              width: s * 3.2,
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

/** Rotating light rays masked to a soft disc. */
function Rays({ x, y, size, rotate, opacity, color = "rgba(224,176,74,0.2)" }: { x: number; y: number; size: number; rotate: number; opacity: number; color?: string }) {
  if (opacity <= 0) return null
  return (
    <At x={x} y={y} style={{ opacity }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 999,
          background: `repeating-conic-gradient(from ${rotate}deg, ${color} 0deg 5deg, transparent 5deg 15deg)`,
          WebkitMaskImage: "radial-gradient(circle, black 8%, transparent 60%)",
          maskImage: "radial-gradient(circle, black 8%, transparent 60%)",
        }}
      />
    </At>
  )
}

/* ------------------------------------------------------------------ backgrounds (code only, no images) */

type Tone = "night" | "ash" | "wine" | "gold"

function LayerBg({ tone, t, W, H, seed }: { tone: Tone; t: number; W: number; H: number; seed: number }) {
  const base = { night: NIGHT, ash: ASH, wine: WINE_DEEP, gold: GOLD }[tone]
  const ink = tone === "gold" ? "12,9,7" : "224,176,74"
  let pattern: CSSProperties = {}
  if (tone === "night") {
    pattern = { background: `radial-gradient(ellipse 55% 55% at 50% 46%, rgba(224,176,74,0.16), transparent 70%)` }
  } else if (tone === "ash") {
    pattern = {
      backgroundImage: `radial-gradient(circle, rgba(${ink},0.16) 1.6px, transparent 2.2px)`,
      backgroundSize: "44px 44px",
      backgroundPosition: `${t * 10}px ${t * 6}px`,
    }
  } else if (tone === "wine") {
    pattern = {
      backgroundImage: `repeating-linear-gradient(135deg, rgba(${ink},0.07) 0 2px, transparent 2px 30px), radial-gradient(ellipse 60% 60% at 50% 45%, rgba(107,16,36,0.9), transparent 75%)`,
      backgroundPosition: `${t * 14}px 0, 0 0`,
    }
  } else {
    pattern = {
      background: `repeating-conic-gradient(from ${t * 18}deg at 50% 50%, rgba(${ink},0.07) 0deg 6deg, transparent 6deg 18deg), radial-gradient(circle at 50% 45%, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`,
    }
  }
  const motes = Array.from({ length: 24 }, (_, i) => {
    const k = seed * 50 + i
    const x = rand(k) * W
    const raw = (rand(k + 500) * H - t * (14 + rand(k + 9) * 30)) % H
    return { x, y: raw < 0 ? raw + H : raw, s: 1.6 + rand(k + 3) * 3.2, o: 0.12 + rand(k + 7) * 0.35 }
  })
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: base }} />
      <div style={{ position: "absolute", inset: 0, ...pattern }} />
      {motes.map((m, i) => (
        <div key={i} style={abs(m.x, m.y, { width: m.s, height: m.s, borderRadius: 999, background: tone === "gold" ? NIGHT : GOLD_LIGHT, opacity: m.o * (tone === "gold" ? 0.5 : 1) })} />
      ))}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 95% 85% at 50% 50%, transparent 42%, rgba(0,0,0,0.6) 100%)" }} />
    </>
  )
}

/* ------------------------------------------------------------------ 1 · opening */

/** Gold letters, each with its own gradient (background-clip on a parent would not reach transformed children). */
function GoldLetters({ text, t, a, span, rise = 1.1, style }: { text: string; t: number; a: number; span: number; rise?: number; style?: CSSProperties }) {
  const chars = [...text]
  return (
    <span style={{ display: "inline-flex", ...style }}>
      {chars.map((ch, i) => {
        const x = easeOut(prog(t, a + (i / chars.length) * span, a + (i / chars.length) * span + 0.45))
        return (
          <span key={i} style={{ display: "inline-block", whiteSpace: "pre", ...goldText, transform: `translateY(${(1 - x) * rise * 100}%)` }}>
            {ch}
          </span>
        )
      })}
    </span>
  )
}

/** «Το TheHunt επιστρέφει!»: the wordmark rises from behind a gold horizon while it is said, then the hit lights it up. */
function Opening({ t, cx, cy, portrait }: Ctx) {
  const lineY = cy + (portrait ? 30 : 40)
  const titleSize = portrait ? 120 : 200
  const line = easeInOut(prog(t, 0.1, 0.85))
  const beatGlow = t < HIT_A ? pulse(t, Math.floor(t / BEAT) * BEAT, 7) * 0.5 : 0
  const hit = easeOut(prog(t, HIT_A, HIT_A + 0.6))
  const punch = pulse(t, HIT_A, 5)
  const push = 1 + 0.06 * easeOut(prog(t, 0, 3.2))
  const sub = easeOut(prog(t, 1.05, 1.9))
  const spacing = lerp(1.05, 0.62, sub)
  const titleTop = lineY - 16
  const glowY = lineY - titleSize * 0.5
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${push})` }}>
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 50% 40% at 50% ${(glowY / (portrait ? 1600 : 900)) * 100}%, rgba(224,176,74,${0.08 + hit * 0.16}), transparent 70%)` }} />
      <Rays x={cx} y={glowY} size={portrait ? 1700 : 2000} rotate={t * 14} opacity={hit * 0.8} />
      <Ring t={t} at={HIT_A} x={cx} y={glowY} max={1600} />
      <Ring t={t} at={HIT_A + 0.14} x={cx} y={glowY} max={1100} width={4} color={GOLD_LIGHT} />
      <Burst t={t} at={HIT_A} x={cx} y={glowY} n={40} seed={11} spread={portrait ? 600 : 880} />
      <div
        style={abs(cx, titleTop, {
          transform: `translate(-50%, -100%) scale(${1 + punch * 0.07})`,
          transformOrigin: "50% 100%",
          overflow: "hidden",
          padding: "40px 60px 0",
        })}
      >
        <GoldLetters
          text="THE HUNT"
          t={t}
          a={0.3}
          span={0.85}
          style={{ ...sans, fontSize: titleSize, letterSpacing: "0.14em", marginRight: "-0.14em", filter: `drop-shadow(0 0 ${10 + punch * 50}px rgba(224,176,74,${0.25 + punch * 0.5}))` }}
        />
      </div>
      <At x={cx} y={lineY}>
        <div
          style={{
            width: (portrait ? 780 : 1240) * line,
            height: 3,
            borderRadius: 3,
            background: `linear-gradient(90deg, transparent, ${GOLD} 18%, ${GOLD_LIGHT} 50%, ${GOLD} 82%, transparent)`,
            boxShadow: `0 0 ${16 + (beatGlow + punch) * 40}px rgba(224,176,74,${0.5 + (beatGlow + punch) * 0.4})`,
          }}
        />
      </At>
      {[-1, 1].map((side) => (
        <At key={side} x={cx + side * (portrait ? 400 : 630) * line} y={lineY} style={{ opacity: line, transform: "translate(-50%, -50%) rotate(45deg)" }}>
          <div style={{ width: 12, height: 12, background: GOLD_LIGHT, boxShadow: `0 0 12px ${GOLD}` }} />
        </At>
      ))}
      <At x={cx} y={lineY + (portrait ? 74 : 78)} style={{ opacity: sub, filter: `blur(${(1 - sub) * 6}px)` }}>
        <div style={{ ...eyebrow, color: CREAM, fontSize: portrait ? 42 : 46, letterSpacing: `${spacing}em`, marginRight: `-${spacing}em`, textShadow: `0 0 ${punch * 30}px rgba(246,220,150,0.8)` }}>ΕΠΙΣΤΡΕΦΕΙ</div>
      </At>
    </div>
  )
}

/* ------------------------------------------------------------------ 2 · new hunts */

function Star4({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" style={{ display: "block" }}>
      <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" fill={color} />
    </svg>
  )
}

/** Gold «NEW» plate with an inner rule, star ornaments and a passing sheen. */
function NewBadge({ size, sheen }: { size: number; sheen: number }) {
  return (
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        gap: size * 0.42,
        padding: `${size * 0.36}px ${size * 0.62}px`,
        borderRadius: size * 0.22,
        background: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`,
        boxShadow: "0 16px 34px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,250,230,0.7), inset 0 -2px 0 rgba(90,60,15,0.45)",
      }}
    >
      <div style={{ position: "absolute", inset: size * 0.12, border: "1.5px solid rgba(12,9,7,0.4)", borderRadius: size * 0.13 }} />
      <Star4 size={size * 0.5} color={NIGHT} />
      <span style={{ ...sans, fontSize: size, color: NIGHT, letterSpacing: "0.3em", marginRight: "-0.3em" }}>NEW</span>
      <Star4 size={size * 0.5} color={NIGHT} />
      {sheen > 0 && sheen < 1 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(105deg, transparent 35%, rgba(255,252,240,0.85) 50%, transparent 65%)",
            transform: `translateX(${lerp(-110, 110, sheen)}%)`,
          }}
        />
      )}
    </div>
  )
}

/** Polaroid caption: «ΚΥΝΗΓΙ Nº n» between rules, the title, and the season on a ticket-style plate. */
function CardCaption({ no, label, tag, done, height }: { no: number; label: string; tag: string; done: boolean; height: number }) {
  const ink = done ? "rgba(12,9,7,0.42)" : GOLD_DEEP
  const rule = <div style={{ flex: 1, height: 1.5, background: ink, opacity: 0.55 }} />
  return (
    <div style={{ position: "absolute", left: 22, right: 22, bottom: 0, height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 9 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
        {rule}
        <span style={{ ...sans, fontWeight: 800, fontSize: 11, letterSpacing: "0.32em", marginRight: "-0.32em", color: ink }}>{`ΚΥΝΗΓΙ Nº ${no}`}</span>
        {rule}
      </div>
      <div style={{ ...sans, fontWeight: 900, fontSize: 25, letterSpacing: "0.01em", color: done ? "rgba(12,9,7,0.62)" : NIGHT }}>{label}</div>
      <div
        style={{
          ...sans,
          fontWeight: 800,
          fontSize: 12,
          letterSpacing: "0.26em",
          padding: "6px 14px 6px calc(14px + 0.26em)",
          color: done ? "rgba(12,9,7,0.5)" : CREAM,
          background: done ? "transparent" : `linear-gradient(180deg, ${GOLD}, ${GOLD_DEEP})`,
          border: done ? "1.5px dashed rgba(12,9,7,0.35)" : `1.5px solid ${GOLD_DEEP}`,
          borderRadius: 4,
          boxShadow: done ? "none" : "inset 0 1px 0 rgba(255,248,224,0.55), 0 2px 4px rgba(0,0,0,0.18)",
        }}
      >
        {tag}
      </div>
    </div>
  )
}

function NewHunts({ t, cx, cy, portrait }: Ctx) {
  const push = 1 + 0.05 * prog(t, 2.62, 4.8)
  const cw = portrait ? 360 : 330
  const photoH = (cw - 24) * 1.25
  const caption = 104
  const ch = photoH + 12 + caption
  const xs = portrait ? [-205, 205] : [-250, 250]
  const rots = [-6, 5]
  const cardY = cy + (portrait ? 150 : 85)
  const deal = (i: number) => 2.98 + i * 0.4
  const pins = CARDS.map((_, i) => {
    const r = (rots[i] * Math.PI) / 180
    return { x: cx + xs[i] + Math.sin(r) * (ch / 2), y: cardY - Math.cos(r) * (ch / 2) }
  })
  const string = easeInOut(prog(t, 3.75, 4.2))
  const d = `M ${pins[0].x} ${pins[0].y} Q ${cx} ${pins[0].y + 80} ${pins[1].x} ${pins[1].y}`
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${push})` }}>
      <At x={cx} y={cy - (portrait ? 470 : 315)} style={{ textAlign: "center" }}>
        <div style={{ ...eyebrow, fontSize: 24, marginBottom: 18, paddingLeft: "0.45em", opacity: prog(t, 2.72, 2.95) }}>ΜΕ ΝΕΑ</div>
        <Letters text="ΚΥΝΗΓΙΑ" t={t} a={2.8} span={0.35} style={{ ...sans, fontSize: portrait ? 120 : 104, letterSpacing: "0.14em", color: CREAM }} />
      </At>
      {CARDS.map((card, i) => {
        const at = deal(i)
        const x = easeBack(prog(t, at, at + 0.5))
        const vis = prog(t, at, at + 0.06)
        const wobble = Math.sin((t - at) * 14) * 3 * pulse(t, at + 0.5, 5)
        const stamp = easeOut(prog(t, at + 0.42, at + 0.58))
        const glow = card.done ? 0 : prog(t, at + 0.4, at + 0.8)
        return (
          <At key={card.src} x={cx + xs[i] + (1 - x) * (i ? 300 : -300)} y={cardY + (1 - x) * 820} style={{ opacity: vis, transform: `translate(-50%, -50%) rotate(${lerp(rots[i] * 4, rots[i], x) + wobble}deg)` }}>
            <div
              style={{
                width: cw,
                padding: 12,
                paddingBottom: caption,
                background: CREAM,
                position: "relative",
                boxShadow: `0 30px 70px rgba(0,0,0,0.6), 0 0 ${glow * 70}px rgba(224,176,74,${glow * 0.45})`,
              }}
            >
              <div style={{ position: "relative", overflow: "hidden" }}>
                <Img src={card.src} style={{ width: "100%", height: photoH, objectFit: "cover", filter: card.done ? "grayscale(0.75) sepia(0.35) brightness(0.82)" : "contrast(1.05) saturate(1.1)" }} />
                {card.done && t > at + 0.42 && (
                  <At x={(cw - 24) / 2} y={photoH / 2} style={{ opacity: stamp, transform: `translate(-50%, -50%) rotate(-14deg) scale(${lerp(2.2, 1, stamp)})` }}>
                    <div style={{ ...sans, fontSize: cw * 0.085, letterSpacing: "0.16em", marginRight: "-0.16em", color: CREAM, background: "rgba(107,16,36,0.88)", border: `3px solid ${CREAM}`, outline: "2px solid rgba(107,16,36,0.88)", padding: "10px 18px", boxShadow: "0 10px 24px rgba(0,0,0,0.5)" }}>
                      ΟΛΟΚΛΗΡΩΘΗΚΕ
                    </div>
                  </At>
                )}
              </div>
              <CardCaption no={card.no} label={card.label} tag={card.tag} done={card.done} height={caption} />
              {!card.done && t > at + 0.42 && (
                <div style={abs(portrait ? cw - 70 : cw - 6, portrait ? -10 : 26, { opacity: stamp, transform: `translate(-50%, -50%) rotate(10deg) scale(${lerp(2.2, 1, easeBack(prog(t, at + 0.42, at + 0.7)))})` })}>
                  <NewBadge size={34} sheen={prog(t, at + 0.75, at + 1.3)} />
                </div>
              )}
            </div>
          </At>
        )
      })}
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
        <path d={d} pathLength={1} fill="none" stroke={WINE} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - string} style={{ filter: "drop-shadow(0 4px 4px rgba(0,0,0,0.5))" }} />
      </svg>
      {pins.map((p, i) => {
        const at = deal(i) + 0.36
        const pin = easeOut(prog(t, at, at + 0.18))
        return (
          <div
            key={i}
            style={abs(p.x, p.y, {
              width: 28,
              height: 28,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 35%, ${GOLD_LIGHT}, ${GOLD} 55%, #8a6420)`,
              boxShadow: "0 6px 10px rgba(0,0,0,0.5)",
              transform: `translate(-50%, ${-50 + (1 - pin) * -220}%) scale(${lerp(1.8, 1, pin)})`,
              opacity: pin,
            })}
          />
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ 3 · prizes */

const PRIZE_OLD = 500
const PRIZE_NEW = 2000
const fmtEuro = (v: number) => `${new Intl.NumberFormat("el-GR").format(v)} €`

/** Brushed-metal face of a gold coin: conic sheen, raised rim, inner field and an embossed €. `light` 0..1 dims it as it turns away. */
function CoinFace({ size, light = 1, angle = 0 }: { size: number; light?: number; angle?: number }) {
  const rim = size * 0.085
  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: 999,
        background: `radial-gradient(circle at 32% 26%, rgba(255,250,228,0.9), transparent 38%), conic-gradient(from ${angle}deg, #fbe7a6, #b98a2c, #f2cf74, #8c6220, #f8df98, #a77520, #fbe7a6)`,
        boxShadow: `inset 0 0 0 ${size * 0.018}px rgba(92,62,16,0.7), inset 0 ${size * 0.02}px ${size * 0.03}px rgba(255,248,224,0.7)`,
        filter: `brightness(${0.55 + light * 0.5})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: rim,
          borderRadius: 999,
          background: `radial-gradient(circle at 60% 70%, #f6d887, #d9a943 55%, #b5852c)`,
          boxShadow: `inset 0 ${size * 0.025}px ${size * 0.04}px rgba(92,62,16,0.65), inset 0 -${size * 0.015}px ${size * 0.02}px rgba(255,248,224,0.55), 0 0 0 ${size * 0.012}px rgba(255,240,196,0.55)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span
          style={{
            ...sans,
            fontSize: size * 0.46,
            lineHeight: 1,
            color: "#b07d27",
            textShadow: `0 ${size * 0.012}px 0 rgba(255,246,214,0.85), 0 -${size * 0.012}px 0 rgba(92,62,16,0.7)`,
          }}
        >
          €
        </span>
        {Array.from({ length: 12 }, (_, i) => (
          <div
            key={i}
            style={abs((size - rim * 2) / 2, (size - rim * 2) / 2, {
              width: size * 0.035,
              height: size * 0.035,
              marginLeft: -size * 0.0175,
              marginTop: -size * 0.0175,
              borderRadius: 999,
              background: "#c59536",
              boxShadow: `0 ${size * 0.006}px 0 rgba(255,246,214,0.8)`,
              transform: `rotate(${i * 30}deg) translateY(-${size * 0.33}px)`,
            })}
          />
        ))}
      </div>
    </div>
  )
}

/** Reeded edge of a coin seen side-on, lit like a cylinder. */
const COIN_EDGE = `repeating-linear-gradient(90deg, rgba(92,62,16,0.38) 0 2px, rgba(255,240,196,0.22) 2px 4px), linear-gradient(90deg, #6e4c16, #c9973a 18%, #f3d27a 42%, #d7a845 60%, #9a6c22 84%, #5c3e10)`

/** A stack of coins seen at an angle; `fill` 0..1 is how many of `n` coins are already on it. */
function CoinStack({ fill, n, w, step, t, seed }: { fill: number; n: number; w: number; step: number; t: number; seed: number }) {
  const h = w * 0.3
  const shown = fill * n
  return (
    <div style={{ position: "relative", width: w, height: h + (n - 1) * step + step }}>
      <div style={abs(w * 0.5, h + (n - 1) * step + step * 0.6, { width: w * 1.25, height: h * 0.7, transform: "translate(-50%, -50%)", borderRadius: "50%", background: "radial-gradient(closest-side, rgba(0,0,0,0.55), transparent)" })} />
      {Array.from({ length: n }, (_, i) => {
        const k = c01(shown - i)
        if (k <= 0) return null
        const drop = easeOut(k)
        const jitter = (rand(seed * 31 + i) - 0.5) * w * 0.07
        const turn = rand(seed * 17 + i) * 360
        const y = (n - 1 - i) * step - (1 - drop) * 140
        const isTop = i === Math.ceil(shown) - 1
        return (
          <div key={i} style={abs(jitter, y, { width: w, height: h + step, opacity: c01(k * 3) })}>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: h / 2,
                width: w,
                height: step + h / 2,
                borderRadius: `0 0 ${w / 2}px ${w / 2}px / 0 0 ${h / 2}px ${h / 2}px`,
                background: COIN_EDGE,
                boxShadow: `0 ${step * 0.3}px ${step * 0.6}px rgba(0,0,0,0.35), inset 0 -1px 0 rgba(60,40,10,0.6)`,
              }}
            />
            <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "visible" }}>
              <div style={{ transform: `scaleY(${h / w})`, transformOrigin: "0 0" }}>
                <CoinFace size={w} light={isTop ? 1 : 0.75} angle={turn} />
              </div>
            </div>
          </div>
        )
      })}
      {t > 0 && fill >= 1 && <div style={abs(w / 2, -18, { transform: "translate(-50%, -100%)", ...sans, fontWeight: 800, fontSize: w * 0.17, color: GOLD_LIGHT, letterSpacing: "0.06em" })}>500 €</div>}
    </div>
  )
}

/** «μεγαλύτερα χρηματικά έπαθλα»: Pythea's 500 € is struck out and the new prize fills four stacks to 2.000 €. */
function Prizes({ t, cx, cy, portrait }: Ctx) {
  const old = easeBack(prog(t, 4.62, 4.98))
  const strike = easeInOut(prog(t, 5.0, 5.28))
  const oldAway = easeInOut(prog(t, 5.3, 5.72))
  const count = easeInOut(prog(t, 5.42, 6.55))
  const value = Math.round(lerp(PRIZE_OLD, PRIZE_NEW, count) / 10) * 10
  const counterIn = easeOut(prog(t, 5.36, 5.62))
  const land = pulse(t, HIT_B, 6)
  const rays = prog(t, HIT_B, HIT_B + 0.25)
  const numY = cy + (portrait ? -130 : -20)
  const numSize = portrait ? 170 : 200
  const titleY = cy - (portrait ? 600 : 330)
  const oldHome = { x: cx, y: numY }
  const oldPark = portrait ? { x: cx - 230, y: cy - 390 } : { x: cx - 590, y: cy - 250 }
  const sealPos = portrait ? { x: cx + 230, y: cy - 390 } : { x: cx + 590, y: cy - 250 }
  const seal = easeBack(prog(t, HIT_B, HIT_B + 0.34))
  const stackW = portrait ? 130 : 112
  const stackStep = portrait ? 15 : 12
  const stackN = portrait ? 12 : 10
  const stackBase = cy + (portrait ? 470 : 400)
  const stackXs = (portrait ? [-285, -95, 95, 285] : [-255, -85, 85, 255]).map((dx) => cx + dx)
  const stackH = stackW * 0.3 + (stackN - 1) * stackStep
  const stacksIn = prog(t, 5.36, 5.5)
  const caption = easeOut(prog(t, 6.68, 6.98))
  const coins = Array.from({ length: 30 }, (_, i) => {
    const start = HIT_B + rand(i + 20) * 0.45
    const dt = t - start
    if (dt < 0) return null
    const x = cx + (rand(i) - 0.5) * (portrait ? 860 : 1500)
    const y = -80 + dt * dt * 950 + dt * 260
    const size = 36 + rand(i + 4) * 44
    return { x, y, size, spin: dt * (300 + rand(i + 2) * 500), i }
  }).filter(Boolean) as { x: number; y: number; size: number; spin: number; i: number }[]
  return (
    <>
      <Rays x={cx} y={numY} size={1700} rotate={t * 25} opacity={rays} color="rgba(246,220,150,0.22)" />
      <At x={cx} y={titleY} style={{ textAlign: "center" }}>
        <div style={{ ...eyebrow, fontSize: 24, paddingLeft: "0.45em", opacity: prog(t, 4.55, 4.8) }}>ΜΕΓΑΛΥΤΕΡΑ</div>
        <div style={{ marginTop: 14 }}>
          <Letters text="ΕΠΑΘΛΑ" t={t} a={4.62} span={0.3} style={{ ...sans, fontSize: portrait ? 104 : 88, letterSpacing: "0.14em", color: CREAM }} />
        </div>
      </At>

      <At
        x={lerp(oldHome.x, oldPark.x, oldAway)}
        y={lerp(oldHome.y, oldPark.y, oldAway)}
        style={{ opacity: c01(old * 2) * lerp(1, 0.75, oldAway), transform: `translate(-50%, -50%) scale(${lerp(0.6, 1, old) * lerp(1, 0.46, oldAway)}) rotate(${oldAway * -8}deg)` }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ ...sans, fontWeight: 800, fontSize: 30, letterSpacing: "0.3em", color: CREAM, opacity: 0.6, marginBottom: 14 }}>ΠΥΘΕΑΣ · 2026</div>
          <div style={{ position: "relative", ...sans, fontSize: 160, color: CREAM, opacity: 0.85 }}>
            {fmtEuro(PRIZE_OLD)}
            <div style={abs(-14, 76, { height: 14, width: `calc(${strike * 100}% + 28px)`, background: GOLD, transform: "rotate(-6deg)", transformOrigin: "0 50%", borderRadius: 6, boxShadow: "0 4px 10px rgba(0,0,0,0.4)" })} />
          </div>
        </div>
      </At>

      {stackXs.map((x, i) => {
        const fill = i === 0 ? 1 : c01((value - PRIZE_OLD * i) / PRIZE_OLD)
        const done = pulse(t, 5.42 + (1.13 * i) / 3, 6)
        return (
          <div key={i} style={abs(x, stackBase - stackH, { transform: `translateX(-50%) scale(${1 + done * 0.06})`, transformOrigin: "50% 100%", opacity: stacksIn })}>
            <CoinStack fill={stacksIn >= 1 ? fill : 0} n={stackN} w={stackW} step={stackStep} t={t} seed={i + 1} />
          </div>
        )
      })}
      <At x={cx} y={stackBase + 26} style={{ opacity: stacksIn * 0.6 }}>
        <div style={{ width: (portrait ? 760 : 680), height: 2, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)` }} />
      </At>

      <At x={cx} y={numY} style={{ opacity: counterIn, transform: `translate(-50%, -50%) scale(${lerp(0.7, 1, counterIn) * (1 + land * 0.28)})` }}>
        <div style={{ ...sans, fontSize: numSize, ...goldText, fontVariantNumeric: "tabular-nums", filter: `drop-shadow(0 0 ${20 + land * 60}px rgba(224,176,74,${0.35 + land * 0.5}))` }}>{fmtEuro(value)}</div>
      </At>
      <Ring t={t} at={HIT_B} x={cx} y={numY} max={1400} />
      <Burst t={t} at={HIT_B} x={cx} y={numY} n={34} seed={41} spread={portrait ? 560 : 780} />

      {t >= HIT_B && (
        <At x={sealPos.x} y={sealPos.y} style={{ opacity: c01(seal * 3), transform: `translate(-50%, -50%) rotate(${lerp(-40, -10, seal)}deg) scale(${lerp(2.4, 1, seal)})` }}>
          <div style={{ width: 190, height: 190, borderRadius: 999, background: `radial-gradient(circle at 38% 32%, #8e1b33, ${WINE} 60%, #3e0714)`, border: `4px solid ${CREAM}`, outline: `3px solid ${WINE}`, boxShadow: "0 18px 40px rgba(0,0,0,0.55)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: CREAM }}>
            <div style={{ ...sans, fontSize: 92, lineHeight: 0.9 }}>×4</div>
            <div style={{ ...sans, fontWeight: 800, fontSize: 15, letterSpacing: "0.26em", marginRight: "-0.26em", marginTop: 10 }}>ΤΟ ΕΠΑΘΛΟ</div>
          </div>
        </At>
      )}

      <At x={cx} y={numY + numSize * 0.66} style={{ opacity: caption, transform: `translate(-50%, ${-50 + (1 - caption) * 40}%)` }}>
        <div style={{ ...serif, fontSize: portrait ? 44 : 40, color: CREAM }}>
          συνολικό έπαθλο στο <span style={{ color: GOLD }}>Χαμένο στέμμα</span>
        </div>
      </At>

      {coins.map((c) => {
        const a = (c.spin * Math.PI) / 180
        const face = Math.cos(a)
        const sx = Math.max(Math.abs(face), 0.08)
        const tilt = (rand(c.i + 9) - 0.5) * 70
        return (
          <div key={c.i} style={abs(c.x, c.y, { transform: `translate(-50%, -50%) rotate(${tilt}deg)`, filter: `drop-shadow(0 10px 14px rgba(0,0,0,0.45))` })}>
            <div style={{ position: "relative", width: c.size, height: c.size }}>
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "50%",
                  width: c.size * 0.12 + c.size * sx * 0.06,
                  height: c.size,
                  transform: `translateX(${face >= 0 ? -10 : -90}%)`,
                  borderRadius: 999,
                  background: COIN_EDGE,
                  opacity: 1 - Math.abs(face) * 0.6,
                }}
              />
              <div style={{ position: "absolute", inset: 0, transform: `scaleX(${sx})` }}>
                <CoinFace size={c.size} light={0.35 + Math.abs(face) * 0.65} angle={c.spin * 0.5} />
              </div>
            </div>
          </div>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ 4 · montage, one scene split in three */

const SCRAMBLE = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ?#"

/** Beats of «γρίφοι · ομάδες · θησαυρός»; each third slides in on its beat and stays. */
const MONTAGE_AT = [7.1, 7.64, 7.92]
const PANEL_IN = 0.24

interface Panel {
  t: number
  w: number
  h: number
  cx: number
  cy: number
  s: number
  at: number
  portrait: boolean
}

function ClueBit({ t, w, h, cx, cy, s, at }: Panel) {
  const word = "ΓΡΙΦΟΙ"
  const frame = Math.floor(t * 30)
  const f = Math.min((w * 0.84) / 5.16, h * 0.28)
  const glass = easeInOut(prog(t, at + 0.1, at + 0.85))
  const gx = lerp(cx - w * 0.4, cx + w * 0.4, glass)
  const g = f * 1.4
  return (
    <>
      {[
        [w * 0.16, h * 0.2, -1],
        [w * 0.84, h * 0.8, 1],
      ].map(([x, y, side]) => (
        <At key={side} x={x} y={y} style={{ opacity: 0.16, transform: `translate(-50%, -50%) rotate(${side * (12 + (t - at) * 30)}deg)` }}>
          <div style={{ ...serif, fontSize: s * 0.5, color: GOLD }}>?</div>
        </At>
      ))}
      <At x={cx} y={cy}>
        <div style={{ ...sans, fontSize: f, color: CREAM, display: "flex" }}>
          {[...word].map((ch, i) => {
            const locked = t > at + 0.16 + i * 0.06
            const shownCh = locked ? ch : SCRAMBLE[Math.floor(rand(frame * 7 + i) * SCRAMBLE.length)]
            return (
              <span key={i} style={{ display: "inline-block", width: "0.86em", textAlign: "center", color: locked ? CREAM : GOLD }}>
                {shownCh}
              </span>
            )
          })}
        </div>
      </At>
      <At x={gx} y={cy} style={{ transform: "translate(-50%, -50%) rotate(-20deg)" }}>
        <div style={{ position: "relative", width: g, height: g }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 999, border: `${g * 0.045}px solid ${GOLD}`, background: "rgba(246,220,150,0.08)", boxShadow: "0 20px 40px rgba(0,0,0,0.5)" }} />
          <div style={abs(g / 2, g * 0.98, { width: g * 0.1, height: g * 0.5, background: GOLD_DEEP, borderRadius: 10, transform: "translateX(-50%)" })} />
        </div>
      </At>
    </>
  )
}

function TeamBit({ t, w, h, cx, cy, s, at, portrait }: Panel) {
  const n = 5
  const f = Math.min((w * 0.84) / 5.4, h * 0.26)
  const rx = portrait ? w * 0.42 : w * 0.36
  const ry = portrait ? h * 0.3 : h * 0.16
  const baseY = cy - h * 0.06
  const a = s * 0.15
  const word = easeBack(prog(t, at + 0.08, at + 0.34))
  const people = Array.from({ length: n }, (_, i) => {
    const ang = Math.PI + (i / (n - 1)) * Math.PI
    return { x: cx + Math.cos(ang) * rx, y: baseY + Math.sin(ang) * ry, at: at + 0.06 + i * 0.045 }
  })
  return (
    <>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        {people.slice(1).map((p, i) => {
          const q = people[i]
          const draw = easeOut(prog(t, p.at, p.at + 0.14))
          return <line key={i} x1={q.x} y1={q.y} x2={lerp(q.x, p.x, draw)} y2={lerp(q.y, p.y, draw)} stroke={GOLD} strokeOpacity={0.6} strokeWidth={3} strokeDasharray="8 8" />
        })}
      </svg>
      {people.map((p, i) => {
        const k = easeBack(prog(t, p.at, p.at + 0.18))
        return (
          <At key={i} x={p.x} y={p.y} style={{ transform: `translate(-50%, -50%) scale(${k})` }}>
            <div style={{ width: a, height: a, borderRadius: 999, background: GOLD, border: `${a * 0.045}px solid ${CREAM}`, position: "relative", overflow: "hidden", boxShadow: "0 12px 24px rgba(0,0,0,0.45)" }}>
              <div style={abs(a / 2, a * 0.31, { width: a * 0.31, height: a * 0.31, borderRadius: 999, background: NIGHT, transform: "translateX(-50%)" })} />
              <div style={abs(a / 2, a * 0.67, { width: a * 0.62, height: a * 0.52, borderRadius: `${a * 0.31}px ${a * 0.31}px 0 0`, background: NIGHT, transform: "translateX(-50%)" })} />
            </div>
          </At>
        )
      })}
      <At x={cx} y={cy + h * (portrait ? 0.24 : 0.16)} style={{ transform: `translate(-50%, -50%) scale(${lerp(1.5, 1, word)})`, opacity: c01(word * 2) }}>
        <div style={{ ...sans, fontSize: f, letterSpacing: "0.12em", marginRight: "-0.12em", color: CREAM, textShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>ΟΜΑΔΕΣ</div>
      </At>
    </>
  )
}

function TreasureBit({ t, w, h, cx, cy, s, at, portrait }: Panel) {
  const f = Math.min((w * 0.84) / 6.3, h * 0.26)
  const draw = easeOut(prog(t, at + 0.02, at + 0.26))
  const x = easeBack(prog(t, at + 0.16, at + 0.32))
  const sx = w * 0.1
  const sy = h * 0.86
  const ex = w * 0.8
  const ey = h * (portrait ? 0.74 : 0.7)
  const d = `M ${sx} ${sy} C ${sx + w * 0.15} ${sy - h * 0.2}, ${cx - w * 0.1} ${sy + h * 0.08}, ${cx} ${(sy + ey) / 2} S ${ex - w * 0.15} ${ey - h * 0.12}, ${ex} ${ey}`
  const word = easeBack(prog(t, at + 0.04, at + 0.3))
  const xs = s * 0.2
  return (
    <>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        <defs>
          <mask id="returns-trail">
            <path d={d} pathLength={1} fill="none" stroke="#fff" strokeWidth={20} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
          </mask>
        </defs>
        <path d={d} fill="none" stroke={NIGHT} strokeWidth={s * 0.016} strokeLinecap="round" strokeDasharray={`${s * 0.008} ${s * 0.045}`} mask="url(#returns-trail)" />
      </svg>
      <At x={ex} y={ey} style={{ transform: `translate(-50%, -50%) scale(${lerp(2.2, 1, x)}) rotate(${lerp(-40, 0, x)}deg)`, opacity: c01(x * 3) }}>
        <div style={{ position: "relative", width: xs, height: xs }}>
          {[45, -45].map((deg) => (
            <div key={deg} style={abs(xs / 2, xs / 2, { width: xs * 1.18, height: xs * 0.24, background: WINE, borderRadius: 4, transform: `translate(-50%, -50%) rotate(${deg}deg)` })} />
          ))}
        </div>
      </At>
      <At x={cx} y={cy - h * (portrait ? 0.14 : 0.1)} style={{ transform: `translate(-50%, -50%) scale(${lerp(1.5, 1, word)})`, opacity: c01(word * 2) }}>
        <div style={{ ...sans, fontSize: f, letterSpacing: "0.08em", marginRight: "-0.08em", color: NIGHT }}>ΘΗΣΑΥΡΟΣ</div>
      </At>
    </>
  )
}

const MONTAGE_PANELS: { tone: Tone; Bit: (p: Panel) => ReactNode }[] = [
  { tone: "ash", Bit: ClueBit },
  { tone: "wine", Bit: TeamBit },
  { tone: "gold", Bit: TreasureBit },
]

/**
 * One scene in three: columns on desktop, rows on mobile. Each third glides in on its beat from alternating
 * sides (its content trailing slightly for depth) and stays, so the three words end up side by side.
 */
function Montage({ t, W, H, portrait }: Ctx) {
  const pw = portrait ? W : W / 3
  const ph = portrait ? H / 3 : H
  return (
    <>
      {MONTAGE_PANELS.map(({ tone, Bit }, i) => {
        const at = MONTAGE_AT[i]
        if (t < at) return null
        const e = easeInOut(prog(t, at, at + PANEL_IN))
        const dir = i % 2 === 0 ? -1 : 1
        const off = 1 - e
        const slide = portrait ? `translateX(${dir * off * W}px)` : `translateY(${dir * off * H}px)`
        const trail = portrait ? `translateX(${-dir * off * pw * 0.35}px)` : `translateY(${-dir * off * ph * 0.35}px)`
        return (
          <div key={tone} style={abs(portrait ? 0 : i * pw, portrait ? i * ph : 0, { width: pw, height: ph, overflow: "hidden", transform: slide, boxShadow: "0 0 60px rgba(0,0,0,0.6)" })}>
            <LayerBg tone={tone} t={t} W={pw} H={ph} seed={i + 11} />
            <div style={{ position: "absolute", inset: 0, transform: trail }}>
              <Bit t={t} w={pw} h={ph} cx={pw / 2} cy={ph / 2} s={Math.min(pw, ph)} at={at} portrait={portrait} />
            </div>
            {i > 0 && <div style={abs(0, 0, portrait ? { width: pw, height: 3, background: GOLD } : { width: 3, height: ph, background: GOLD })} />}
          </div>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ 5 · the old logo and the silence */

function oldCardGeom({ cx, cy, portrait }: Ctx) {
  const w = portrait ? 420 : 340
  return { x: cx, y: cy - (portrait ? 180 : 70), w, h: w * 1.18 }
}

/** The old compass mark on a cream polaroid, as if found in a drawer. */
function OldCard({ w, h, clip }: { w: number; h: number; clip?: string }) {
  const pad = w * 0.06
  const inner = w - pad * 2
  const tape = (left: string, rot: number): CSSProperties => ({
    position: "absolute",
    top: -w * 0.035,
    left,
    width: w * 0.3,
    height: w * 0.085,
    transform: `translateX(-50%) rotate(${rot}deg)`,
    background: "linear-gradient(180deg, rgba(236,226,196,0.78), rgba(214,200,160,0.72))",
    boxShadow: "0 2px 4px rgba(0,0,0,0.25)",
    clipPath: "polygon(3% 0, 97% 4%, 100% 50%, 96% 100%, 2% 96%, 0 48%)",
  })
  return (
    <div style={{ width: w, height: h, clipPath: clip, position: "relative" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: pad,
          background: "radial-gradient(120% 90% at 30% 20%, #f3e8d0, #e2d2ad 70%, #cdb98d)",
          boxShadow: "0 30px 60px rgba(0,0,0,0.55), inset 0 0 40px rgba(120,86,30,0.28)",
        }}
      >
        <div
          style={{
            position: "relative",
            width: inner,
            height: inner,
            background: "radial-gradient(circle at 50% 45%, #fbf4e2, #eadbb8 85%)",
            boxShadow: "inset 0 0 0 1px rgba(90,64,24,0.25), inset 0 0 50px rgba(110,78,28,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <Img src={OLD_LOGO} style={{ width: "78%", height: "78%", objectFit: "contain", filter: "sepia(0.45) saturate(0.8) contrast(0.95)" }} />
          <div style={{ ...sans, position: "absolute", right: inner * 0.05, bottom: inner * 0.045, fontFamily: "var(--font-mono, monospace)", fontWeight: 700, fontSize: w * 0.05, letterSpacing: "0.08em", color: "#e8792f", textShadow: "0 0 6px rgba(232,121,47,0.6)", opacity: 0.9 }}>
            {"'26 07 14"}
          </div>
        </div>
        <div style={{ position: "absolute", left: pad, right: pad, bottom: 0, height: h - inner - pad, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: w * 0.022 }}>
          <div style={{ ...sans, fontSize: w * 0.064, letterSpacing: "0.22em", marginRight: "-0.22em", color: "rgba(40,28,14,0.78)" }}>THE HUNT</div>
          <div style={{ ...sans, fontWeight: 700, fontSize: w * 0.032, letterSpacing: "0.32em", marginRight: "-0.32em", color: "rgba(40,28,14,0.45)" }}>LOGO · 2026</div>
        </div>
      </div>
      <div style={tape("22%", -8)} />
      <div style={tape("80%", 7)} />
    </div>
  )
}

function OldLogo(ctx: Ctx) {
  const { t } = ctx
  const g = oldCardGeom(ctx)
  const enter = easeBack(prog(t, 8.2, 8.62))
  const ticks = [9.33, 9.88, 10.43]
  let tilt = 0
  ticks.forEach((k, i) => {
    tilt += (i % 2 === 0 ? 6 : -12) * easeOut(prog(t, k, k + 0.12))
  })
  const droop = easeOut(prog(t, STOP, STOP + 0.4))
  const windUp = easeInOut(prog(t, 10.5, HIT_C))
  const shiver = t > 10.5 ? Math.sin(t * 90) * 2.5 * windUp : 0
  return (
    <At
      x={g.x + shiver}
      y={g.y + (1 - enter) * -120 + droop * 18}
      style={{ opacity: prog(t, 8.2, 8.3), transform: `translate(-50%, -50%) scale(${lerp(1.3, 1, enter) * lerp(1, 0.86, windUp)}) rotate(${lerp(-14, -3, enter) + droop * 4 + tilt - windUp * 10}deg)` }}
    >
      <OldCard w={g.w} h={g.h} />
    </At>
  )
}

/** Captions for «α ναι...» and «και με νέο logo!», drawn over the layers, below the logo. */
function Joke({ t, cx, cy, portrait }: Ctx) {
  if (t < 9.2 || t > 13.2) return null
  const y = cy + (portrait ? 270 : 228)
  const aNai = Math.min(prog(t, 9.28, 9.48), 1 - prog(t, 10.3, 10.45))
  const dots = [9.62, 9.86, 10.1].map((d) => prog(t, d, d + 0.08))
  const kai = Math.min(prog(t, 10.42, 10.57), 1 - prog(t, 12.85, 13.1))
  const logoWord = easeBack(prog(t, HIT_C, HIT_C + 0.35))
  return (
    <>
      <At x={cx} y={y} style={{ opacity: aNai }}>
        <div style={{ ...serif, fontSize: portrait ? 96 : 88, color: CREAM }}>
          α ναι
          {dots.map((d, i) => (
            <span key={i} style={{ opacity: d }}>
              .
            </span>
          ))}
        </div>
      </At>
      <At x={cx} y={y + 26} style={{ opacity: kai, textAlign: "center" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22, justifyContent: "center" }}>
          <Letters text="και με νέο" t={t} a={10.42} span={0.3} style={{ ...serif, fontSize: portrait ? 72 : 68, color: CREAM }} />
          <span
            style={{
              ...sans,
              fontSize: portrait ? 104 : 100,
              letterSpacing: "0.06em",
              ...goldText,
              display: "inline-block",
              opacity: prog(t, HIT_C - 0.02, HIT_C + 0.05),
              transform: `scale(${lerp(2.2, 1, logoWord)})`,
            }}
          >
            logo!
          </span>
        </div>
      </At>
    </>
  )
}

/* ------------------------------------------------------------------ 6 · the new mark */

const SHARD_EDGE = [
  [0, 0],
  [45, 0],
  [100, 0],
  [100, 42],
  [100, 100],
  [58, 100],
  [0, 100],
  [0, 48],
]
const SHARD_CENTER = [48, 52]

function Shards(ctx: Ctx) {
  const { t } = ctx
  const p = prog(t, HIT_C, HIT_C + 0.85)
  if (p <= 0 || p >= 1) return null
  const g = oldCardGeom(ctx)
  const fly = easeOut(p)
  return (
    <>
      {SHARD_EDGE.map((a, i) => {
        const b = SHARD_EDGE[(i + 1) % SHARD_EDGE.length]
        const clip = `polygon(${SHARD_CENTER[0]}% ${SHARD_CENTER[1]}%, ${a[0]}% ${a[1]}%, ${b[0]}% ${b[1]}%)`
        const mx = (a[0] + b[0]) / 2 - SHARD_CENTER[0]
        const my = (a[1] + b[1]) / 2 - SHARD_CENTER[1]
        const len = Math.hypot(mx, my) || 1
        const dist = 700 + rand(i + 70) * 400
        return (
          <At
            key={i}
            x={g.x + (mx / len) * fly * dist}
            y={g.y + (my / len) * fly * dist * 0.8 + p * p * 420}
            style={{ opacity: 1 - p, transform: `translate(-50%, -50%) rotate(${(rand(i + 3) - 0.5) * 300 * fly}deg) scale(${0.86 - fly * 0.15})` }}
          >
            <div style={{ filter: "grayscale(1) brightness(0.8)" }}>
              <OldCard w={g.w} h={g.h} clip={clip} />
            </div>
          </At>
        )
      })}
    </>
  )
}

const LOGO_MASK: CSSProperties = {
  WebkitMaskImage: `url(${NEW_LOGO})`,
  maskImage: `url(${NEW_LOGO})`,
  WebkitMaskSize: "contain",
  maskSize: "contain",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskPosition: "center",
}

/** The TH mark with glow, a light sweep and a lens flare. */
function Mark({ h, glow, sweep, flare }: { h: number; glow: number; sweep: number; flare: number }) {
  const w = h * 0.82
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <Img src={NEW_LOGO} style={{ width: w, height: h, objectFit: "contain", filter: `drop-shadow(0 0 ${24 + glow * 50}px rgba(224,176,74,${0.3 + glow * 0.5}))` }} />
      {sweep > 0 && sweep < 1 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            ...LOGO_MASK,
            backgroundImage: "linear-gradient(110deg, transparent 38%, rgba(255,248,224,0.95) 50%, transparent 62%)",
            backgroundSize: "300% 100%",
            backgroundPosition: `${lerp(120, -20, sweep)}% 0%`,
            mixBlendMode: "screen",
          }}
        />
      )}
      {flare > 0.01 && (
        <div style={abs(w * 0.62, h * 0.11, { transform: `translate(-50%, -50%) scale(${0.4 + flare * 1.4})`, opacity: c01(flare) })}>
          <div style={{ width: 220, height: 220, borderRadius: 999, background: "radial-gradient(circle, rgba(255,250,230,0.95), rgba(246,220,150,0.35) 30%, transparent 65%)" }} />
          <div style={abs(110, 110, { width: 440, height: 3, background: "linear-gradient(90deg, transparent, #fff8e0, transparent)", transform: "translate(-50%, -50%)" })} />
          <div style={abs(110, 110, { width: 3, height: 320, background: "linear-gradient(180deg, transparent, #fff8e0, transparent)", transform: "translate(-50%, -50%)" })} />
        </div>
      )}
    </div>
  )
}

function NewLogo(ctx: Ctx) {
  const { t, cx, portrait } = ctx
  const g = oldCardGeom(ctx)
  const h = portrait ? 480 : 400
  const reveal = easeBack(prog(t, HIT_C, HIT_C + 0.55))
  const float = Math.sin((t - HIT_C) * 2.2) * 6
  const flare = pulse(t, HIT_C + 0.05, 3.5) + pulse(t, 12.7, 5) * 0.6
  const sweep = prog(t, 11.6, 12.5)
  const stampAt = HIT_C + 0.3
  const stamp = easeOut(prog(t, stampAt, stampAt + 0.16))
  return (
    <>
      <Rays x={cx} y={g.y} size={1800} rotate={t * 14} opacity={prog(t, HIT_C, HIT_C + 0.2)} />
      <At x={cx} y={g.y}>
        <Halo size={h * 1.4} draw={easeInOut(prog(t, HIT_C + 0.05, HIT_C + 0.9))} spin={t * 6} />
      </At>
      <Ring t={t} at={HIT_C} x={cx} y={g.y} max={1700} width={14} />
      <Ring t={t} at={HIT_C + 0.1} x={cx} y={g.y} max={1200} width={5} color={GOLD_LIGHT} />
      <Burst t={t} at={HIT_C} x={cx} y={g.y} n={44} seed={77} spread={portrait ? 620 : 860} life={1.5} />
      <At x={cx} y={g.y + float} style={{ transform: `translate(-50%, -50%) scale(${lerp(0.3, 1, reveal)})`, opacity: prog(t, HIT_C - 0.02, HIT_C + 0.08) }}>
        <Mark h={h} glow={flare} sweep={sweep} flare={flare} />
      </At>
      {t >= stampAt && (
        <At x={cx + h * 0.52} y={g.y - h * 0.34} style={{ opacity: c01(stamp * 2), transform: `translate(-50%, -50%) rotate(${lerp(-30, 8, easeBack(prog(t, stampAt, stampAt + 0.32)))}deg) scale(${lerp(2.2, 1, easeBack(prog(t, stampAt, stampAt + 0.32)))})` }}>
          <NewBadge size={portrait ? 48 : 44} sheen={prog(t, 12.0, 12.7)} />
        </At>
      )}
      <Shards {...ctx} />
    </>
  )
}

/* ------------------------------------------------------------------ 7 · call to action */

const URL_TEXT = "thehunt.gr"
const CLICK = 15.6

function LockIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

/** A browser window: the address is typed, Enter is clicked and thehunt.gr loads inside it. */
function BrowserWindow({ t, w, h, portrait }: { t: number; w: number; h: number; portrait: boolean }) {
  const typed = Math.max(0, Math.min(URL_TEXT.length, Math.floor((t - 14.66) / 0.072)))
  const caret = typed < URL_TEXT.length || Math.floor(t * 2.4) % 2 === 0
  const press = pulse(t, CLICK, 6)
  const load = easeInOut(prog(t, CLICK + 0.04, CLICK + 0.42))
  const loadFade = 1 - prog(t, CLICK + 0.42, CLICK + 0.6)
  const page = (k: number) => easeOut(prog(t, CLICK + 0.32 + k * 0.12, CLICK + 0.75 + k * 0.12))
  const chromeH = 58
  const barH = 82
  const bodyH = h - chromeH - barH
  const markH = portrait ? 230 : 150
  return (
    <div style={{ width: w, height: h, borderRadius: 22, overflow: "hidden", background: "#1e1913", border: "1.5px solid rgba(224,176,74,0.4)", boxShadow: "0 40px 90px rgba(0,0,0,0.65), 0 0 0 10px rgba(224,176,74,0.05)" }}>
      <div style={{ height: chromeH, display: "flex", alignItems: "flex-end", gap: 22, padding: "0 22px" }}>
        <div style={{ display: "flex", gap: 10, alignSelf: "center" }}>
          {[0.5, 0.32, 0.2].map((o, i) => (
            <div key={i} style={{ width: 14, height: 14, borderRadius: 99, background: `rgba(245,236,219,${o})` }} />
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, height: 44, padding: "0 22px", borderRadius: "14px 14px 0 0", background: "#2a231a", minWidth: 230 }}>
          <Img src={NEW_LOGO} style={{ width: 20, height: 24, objectFit: "contain", opacity: load > 0.5 ? 1 : 0.35 }} />
          <span style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: 18, color: CREAM, opacity: 0.85, whiteSpace: "nowrap" }}>{load > 0.5 ? "The Hunt" : "Νέα καρτέλα"}</span>
        </div>
      </div>
      <div style={{ height: barH, background: "#2a231a", display: "flex", alignItems: "center", padding: "0 22px", position: "relative" }}>
        <div
          style={{
            flex: 1,
            height: 56,
            borderRadius: 999,
            background: NIGHT,
            border: `2px solid rgba(224,176,74,${0.35 + press * 0.65})`,
            boxShadow: `0 0 ${press * 50}px rgba(224,176,74,0.5)`,
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "0 26px",
            transform: `scale(${1 - press * 0.03})`,
          }}
        >
          <LockIcon size={26} />
          <span style={{ fontFamily: "var(--font-sans)", fontWeight: 800, fontSize: portrait ? 36 : 34, color: CREAM, letterSpacing: "0.01em", whiteSpace: "nowrap" }}>
            {URL_TEXT.slice(0, typed)}
            {t < CLICK + 0.2 && <span style={{ opacity: caret ? 1 : 0, color: GOLD, fontWeight: 400 }}>|</span>}
          </span>
        </div>
        <div style={abs(0, barH - 3, { height: 3, width: `${load * 100}%`, background: `linear-gradient(90deg, ${GOLD_DEEP}, ${GOLD_LIGHT})`, opacity: loadFade, boxShadow: `0 0 12px ${GOLD}` })} />
      </div>
      <div style={{ position: "relative", height: bodyH, background: NIGHT, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle, rgba(224,176,74,0.12) 1.4px, transparent 2px)", backgroundSize: "34px 34px" }} />
        <div style={{ position: "absolute", inset: 0, opacity: 1 - page(0), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 }}>
          {[0.55, 0.38, 0.46].map((wk, i) => (
            <div key={i} style={{ width: w * wk, height: i === 0 ? 46 : 22, borderRadius: 12, background: "rgba(245,236,219,0.06)" }} />
          ))}
        </div>
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 70% at 50% 40%, rgba(224,176,74,${0.22 * page(0)}), transparent 70%)` }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: portrait ? 26 : 16 }}>
          <div style={{ opacity: page(0), transform: `translateY(${(1 - page(0)) * 30}px) scale(${lerp(0.8, 1, page(0))})` }}>
            <Mark h={markH} glow={0.3 + pulse(t, CLICK + 0.4, 4) * 0.6} sweep={prog(t, CLICK + 0.7, CLICK + 1.4)} flare={0} />
          </div>
          <div style={{ opacity: page(1), transform: `translateY(${(1 - page(1)) * 24}px)` }}>
            <GoldLetters text="THE HUNT" t={t} a={CLICK + 0.44} span={0.3} rise={0.6} style={{ ...sans, fontSize: portrait ? 76 : 62, letterSpacing: "0.2em", marginRight: "-0.2em" }} />
          </div>
          <div style={{ opacity: page(2), ...eyebrow, color: CREAM, fontSize: 15, letterSpacing: "0.4em", marginRight: "-0.4em" }}>ΚΥΝΗΓΙ ΘΗΣΑΥΡΟΥ · ΚΑΛΑΜΑΤΑ</div>
          <div style={{ opacity: page(3), transform: `translateY(${(1 - page(3)) * 20}px)`, marginTop: 6, display: "flex", alignItems: "center", gap: 12, height: 54, padding: "0 30px", borderRadius: 999, background: GOLD, color: NIGHT, ...sans, fontWeight: 800, fontSize: 17, letterSpacing: "0.22em" }}>
            ΔΕΣ ΤΑ ΚΥΝΗΓΙΑ
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={NIGHT} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}

function CallToAction({ t, cx, cy, portrait }: Ctx) {
  const words = ["Τι", "περιμένεις", "λοιπόν;"]
  const qOut = easeInOut(prog(t, 14.15, 14.42))
  const winIn = easeBack(prog(t, 14.24, 14.74))
  const winW = portrait ? 800 : 1040
  const winH = portrait ? 860 : 520
  const winY = cy - (portrait ? 20 : 15)
  const top = winY - winH / 2
  const press = pulse(t, CLICK, 6)
  const cursorIn = easeInOut(prog(t, 15.0, CLICK - 0.05))
  const cursorOut = easeInOut(prog(t, CLICK + 0.25, CLICK + 0.7))
  const fieldX = cx - winW / 2 + (portrait ? 360 : 390)
  const fieldY = top + 58 + 50
  const cursorX = lerp(cx + (portrait ? 400 : 760), fieldX, cursorIn) + cursorOut * 120
  const cursorY = lerp(cy + (portrait ? 760 : 440), fieldY, cursorIn) + cursorOut * 220
  const tag = easeOut(prog(t, 15.95, 16.35))
  return (
    <>
      <At x={cx} y={cy - qOut * 120} style={{ opacity: 1 - qOut, filter: `blur(${qOut * 10}px)` }}>
        <div style={{ display: "flex", gap: 26, justifyContent: "center", alignItems: "baseline", flexWrap: portrait ? "wrap" : "nowrap", width: portrait ? 820 : "auto" }}>
          {words.map((w, i) => {
            const x = easeBack(prog(t, 13.14 + i * 0.22, 13.14 + i * 0.22 + 0.34))
            return (
              <span key={w} style={{ ...serif, fontSize: portrait ? 110 : 104, color: i === 2 ? GOLD : CREAM, display: "inline-block", opacity: c01(x * 1.5), transform: `translateY(${(1 - x) * 60}px) rotate(${(1 - x) * (i - 1) * 8}deg)` }}>
                {w}
              </span>
            )
          })}
        </div>
      </At>
      <At x={cx} y={top - (portrait ? 56 : 46)} style={{ opacity: prog(t, 14.3, 14.55) }}>
        <div style={{ ...eyebrow, fontSize: 24, marginRight: "-0.45em" }}>ΜΠΕΣ ΣΤΟ</div>
      </At>
      <At x={cx} y={winY + (1 - winIn) * 260} style={{ opacity: c01(winIn * 3), transform: `translate(-50%, -50%) scale(${lerp(0.85, 1, winIn)})` }}>
        <BrowserWindow t={t} w={winW} h={winH} portrait={portrait} />
      </At>
      <At x={cx} y={winY + winH / 2 + (portrait ? 70 : 52)} style={{ opacity: tag, transform: `translate(-50%, ${-50 + (1 - tag) * 40}%)` }}>
        <div style={{ ...serif, fontSize: portrait ? 50 : 42, color: CREAM }}>για να μάθεις περισσότερα!</div>
      </At>
      <div style={abs(cursorX, cursorY, { opacity: prog(t, 15.0, 15.15) * (1 - cursorOut), transform: `scale(${1 - press * 0.2})`, transformOrigin: "0 0" })}>
        <svg width="46" height="58" viewBox="0 0 24 30" aria-hidden="true">
          <path d="M1 1 L1 23 L7 18 L11 27 L15 25 L11 16 L19 16 Z" fill={CREAM} stroke={NIGHT} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
      <Ring t={t} at={CLICK} x={fieldX} y={fieldY} max={260} dur={0.55} width={5} />
    </>
  )
}

/* ------------------------------------------------------------------ 8 · end card */

function endLogoY({ cy, portrait }: Ctx) {
  return cy - (portrait ? 300 : 175)
}

/** Poster-style end card: a gold frame draws itself, the mark sits in its halo, then wordmark, tagline and the address. */
function EndCard(ctx: Ctx) {
  const { t, W, H, cx, cy, portrait } = ctx
  const ly = endLogoY(ctx)
  const h = portrait ? 360 : 250
  const reveal = easeBack(prog(t, END - 0.1, END + 0.45))
  const frame = easeInOut(prog(t, END + 0.1, END + 1.3))
  const sub = easeOut(prog(t, END + 0.75, END + 1.3))
  const pill = easeBack(prog(t, END + 1.0, END + 1.5))
  const breathe = 1 + Math.sin((t - END) * 1.6) * 0.012
  const inset = portrait ? 40 : 34
  /** The frame closes above the player's progress line, never under it. */
  const bottom = H - (portrait ? 150 : 104)
  const wordY = cy + (portrait ? 150 : 95)
  const subY = cy + (portrait ? 250 : 178)
  const pillY = cy + (portrait ? 370 : 268)
  const rule = (portrait ? 110 : 90) * sub
  const motes = Array.from({ length: 22 }, (_, i) => {
    const life = 3.2 + rand(i + 60) * 2.5
    const age = (((t - END + rand(i + 61) * life) % life) + life) % life
    return { x: cx + (rand(i + 62) - 0.5) * W * 0.85, y: H - 40 - age * (60 + rand(i + 63) * 60), o: Math.sin((age / life) * Math.PI) * 0.7, s: 3 + rand(i + 64) * 4 }
  })
  return (
    <>
      <Rays x={cx} y={ly} size={1500} rotate={t * 8} opacity={0.5} />
      {motes.map((m, i) => (
        <div key={i} style={abs(m.x, m.y, { width: m.s, height: m.s, borderRadius: 99, background: GOLD_LIGHT, opacity: m.o * prog(t, END, END + 0.6), boxShadow: `0 0 8px ${GOLD}` })} />
      ))}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        <rect x={inset} y={inset} width={W - inset * 2} height={bottom - inset} rx={14} fill="none" stroke={GOLD} strokeOpacity={0.55} strokeWidth={2} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - frame} />
        <rect x={inset + 12} y={inset + 12} width={W - inset * 2 - 24} height={bottom - inset - 24} rx={8} fill="none" stroke={GOLD} strokeOpacity={0.18 * frame} strokeWidth={1} />
      </svg>
      {[
        [inset, inset],
        [W - inset, inset],
        [W - inset, bottom],
        [inset, bottom],
      ].map(([x, y], i) => (
        <At key={i} x={x} y={y} style={{ opacity: c01(frame * 3 - i * 0.4), transform: `translate(-50%, -50%) scale(${lerp(0.4, 1, easeBack(c01(frame * 2 - i * 0.2)))})` }}>
          <Star4 size={26} color={GOLD} />
        </At>
      ))}
      <At x={cx} y={ly}>
        <Halo size={h * 1.6} draw={easeInOut(prog(t, END + 0.05, END + 1.0))} spin={(t - END) * 5} />
      </At>
      <Burst t={t} at={END + 0.05} x={cx} y={ly} n={30} seed={91} spread={portrait ? 520 : 680} />
      <At x={cx} y={ly} style={{ transform: `translate(-50%, -50%) scale(${lerp(0.5, 1, reveal) * breathe})` }}>
        <Mark h={h} glow={0.3 + pulse(t, END + 0.1, 4) * 0.7} sweep={prog(t, END + 0.9, END + 1.9)} flare={pulse(t, END + 0.15, 4) * 0.7} />
      </At>
      <div style={abs(cx, wordY, { transform: "translate(-50%, -50%)", overflow: "hidden", padding: "10px 40px" })}>
        <GoldLetters text="THE HUNT" t={t} a={END + 0.3} span={0.45} style={{ ...sans, fontSize: portrait ? 124 : 112, letterSpacing: "0.22em", marginRight: "-0.22em" }} />
      </div>
      <At x={cx} y={subY} style={{ opacity: sub }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <span style={{ width: rule, height: 2, background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
          <span style={{ ...eyebrow, color: CREAM, fontSize: portrait ? 24 : 22, letterSpacing: "0.42em", marginRight: "-0.42em" }}>ΚΥΝΗΓΙ ΘΗΣΑΥΡΟΥ · ΚΑΛΑΜΑΤΑ</span>
          <span style={{ width: rule, height: 2, background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
        </div>
      </At>
      <At x={cx} y={pillY} style={{ opacity: c01(pill * 2), transform: `translate(-50%, -50%) scale(${lerp(0.6, 1, pill)})` }}>
        <div style={{ position: "relative", overflow: "hidden", display: "flex", alignItems: "center", gap: 18, height: portrait ? 96 : 84, padding: "0 44px", borderRadius: 999, background: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD} 55%, ${GOLD_DEEP})`, boxShadow: "0 20px 50px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,250,230,0.7)" }}>
          <span style={{ fontFamily: "var(--font-sans)", fontWeight: 800, fontSize: portrait ? 52 : 46, color: NIGHT, letterSpacing: "0.01em" }}>thehunt.gr</span>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={NIGHT} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 35%, rgba(255,252,240,0.8) 50%, transparent 65%)", transform: `translateX(${lerp(-110, 110, prog(t, END + 1.7, END + 2.5))}%)` }} />
        </div>
      </At>
    </>
  )
}

/* ------------------------------------------------------------------ layer stack */

type Kind = "cut" | "up" | "down" | "left" | "right" | "diag" | "iris" | "curtain"

interface LayerDef {
  id: string
  at: number
  d: number
  kind: Kind
  tone: Tone
  origin?: [number, number]
  /** Draws its own backgrounds, so the layer below stays visible until it is fully covered. */
  bare?: boolean
  render: (ctx: Ctx) => ReactNode
}

function layerList(ctx: Ctx): LayerDef[] {
  return [
    { id: "open", at: 0, d: 0, kind: "cut", tone: "night", render: (c) => <Opening {...c} /> },
    { id: "hunts", at: 2.62, d: 0.62, kind: "up", tone: "ash", render: (c) => <NewHunts {...c} /> },
    { id: "prizes", at: 4.38, d: 0.42, kind: "diag", tone: "wine", render: (c) => <Prizes {...c} /> },
    { id: "montage", at: MONTAGE_AT[0], d: MONTAGE_AT[2] + PANEL_IN - MONTAGE_AT[0], kind: "cut", tone: "night", bare: true, render: (c) => <Montage {...c} /> },
    { id: "old", at: 8.2, d: 0.34, kind: "iris", tone: "night", origin: [ctx.cx, oldCardGeom(ctx).y], render: (c) => <OldLogo {...c} /> },
    { id: "new", at: HIT_C, d: 0, kind: "cut", tone: "night", render: (c) => <NewLogo {...c} /> },
    { id: "cta", at: 13.0, d: 0.36, kind: "curtain", tone: "ash", render: (c) => <CallToAction {...c} /> },
    { id: "end", at: END - 0.2, d: 0.5, kind: "iris", tone: "night", origin: [ctx.cx, endLogoY(ctx)], render: (c) => <EndCard {...c} /> },
  ]
}

/** `e` is the eased reveal amount (0 hidden, 1 fully covering). */
function revealStyle(kind: Kind, e: number, W: number, H: number, ox: number, oy: number): CSSProperties {
  if (e >= 1 || kind === "cut") return {}
  switch (kind) {
    case "up":
      return { transform: `translateY(${(1 - e) * H}px)` }
    case "down":
      return { transform: `translateY(${-(1 - e) * H}px)` }
    case "right":
      return { transform: `translateX(${(1 - e) * W}px)` }
    case "left":
      return { transform: `translateX(${-(1 - e) * W}px)` }
    case "diag": {
      const k = e * (W + H * 0.6)
      return { clipPath: `polygon(0 0, ${k}px 0, ${k - H * 0.6}px ${H}px, 0 ${H}px)` }
    }
    case "iris":
      return { clipPath: `circle(${e * Math.hypot(W, H)}px at ${ox}px ${oy}px)` }
    case "curtain":
      return { clipPath: `inset(${(1 - e) * 100}% 0 0 0)` }
  }
}

/** The outgoing layer is pushed back and darkened while the next one takes over. */
function coverStyle(kind: Kind | undefined, q: number, W: number, H: number): CSSProperties {
  if (!kind || q <= 0) return {}
  const e = easeInOut(q)
  const shift =
    kind === "up" ? `translateY(${-e * H * 0.3}px) ` : kind === "down" ? `translateY(${e * H * 0.3}px) ` : kind === "right" ? `translateX(${-e * W * 0.3}px) ` : kind === "left" ? `translateX(${e * W * 0.3}px) ` : ""
  return { transform: `${shift}scale(${1 - e * 0.08})`, filter: `brightness(${1 - e * 0.6})` }
}

const layerProgress = (t: number, L: LayerDef) => (L.d > 0 ? prog(t, L.at, L.at + L.d) : t >= L.at ? 1 : 0)

export function ReturnsScene({ t, portrait }: { t: number; portrait: boolean }) {
  const W = portrait ? 900 : 1600
  const H = portrait ? 1600 : 900
  const ctx: Ctx = { t, W, H, cx: W / 2, cy: H / 2, portrait }
  const layers = layerList(ctx)
  const shake = pulse(t, HIT_A, 7) * 14 + pulse(t, HIT_B, 7) * 14 + pulse(t, HIT_C, 6) * 18 + pulse(t, END, 8) * 6
  const dx = Math.sin(t * 97) * shake
  const dy = Math.cos(t * 83) * shake
  const gray = prog(t, STOP, STOP + 0.12) * (1 - prog(t, HIT_C, HIT_C + 0.04))
  const stopZoom = 1 - 0.045 * easeOut(prog(t, STOP, STOP + 0.35)) * (1 - prog(t, HIT_C, HIT_C + 0.1))
  const flash = pulse(t, HIT_A, 10) * 0.55 + pulse(t, HIT_B, 10) * 0.5 + pulse(t, HIT_C, 7) * 0.75 + pulse(t, END, 12) * 0.25
  const fadeIn = prog(t, 0, 0.35)
  const fadeOut = prog(t, 23.0, 23.75)
  return (
    <div style={{ position: "relative", width: W, height: H, overflow: "hidden", background: NIGHT }}>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px, ${dy}px) scale(${stopZoom})`, filter: gray > 0 ? `grayscale(${gray}) brightness(${1 - gray * 0.3})` : undefined }}>
        {layers.map((L, i) => {
          if (t < L.at) return null
          const next = layers[i + 1]
          const q = next ? layerProgress(t, next) : 0
          if (q >= 1) return null
          const p = layerProgress(t, L)
          const [ox, oy] = L.origin ?? [ctx.cx, ctx.cy]
          const e = easeInOut(p)
          const leading = L.kind !== "cut" && p > 0 && p < 1
          return (
            <Fragment key={L.id}>
              {leading && <div style={{ position: "absolute", inset: 0, background: L.tone === "gold" ? CREAM : GOLD, ...revealStyle(L.kind, Math.min(1, e + (L.kind === "iris" ? 0.014 : 0.022)), W, H, ox, oy) }} />}
              <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...revealStyle(L.kind, e, W, H, ox, oy) }}>
                <div style={{ position: "absolute", inset: 0, ...coverStyle(next?.kind, q, W, H) }}>
                  {!L.bare && <LayerBg tone={L.tone} t={t} W={W} H={H} seed={i + 1} />}
                  {L.render(ctx)}
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0, pointerEvents: "none" }}>
        {FILM_IMAGES.map((src) => (
          <Img key={src} src={src} style={{ width: 1, height: 1 }} />
        ))}
      </div>
      <Joke {...ctx} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% 45%, #fff6dc, ${GOLD} 60%)`, opacity: flash, mixBlendMode: "screen", pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0, background: NIGHT, opacity: Math.max(1 - fadeIn, fadeOut), pointerEvents: "none" }} />
    </div>
  )
}
