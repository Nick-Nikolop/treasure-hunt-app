import { Fragment, type CSSProperties, type ReactNode } from "react"
import { BookOpen, Check, Map as MapIcon, Pointer, Repeat2, Trophy, UserRound, type LucideIcon } from "lucide-react"
import { crownTitle } from "@/components/crown/fonts"

/**
 * Instagram story / reel «The Hunt × Καλαματιανό Καρναβάλι» (9:16, admin downloads only, not on the site).
 * Every frame is a pure function of `t` (seconds). Stage 900 × 1600, recorded at 1080 × 1920.
 *
 * Sound: assets/films/carnival-announce/mix.mp3 (scripts/carnival-announce-mix.mjs) = Suno "The Final Clue" (30 s)
 * under the ElevenLabs voice-over, which starts 1.2 s in, plus soft effects on the cuts (their times follow `CUE`).
 * Music: first hit 2.25, surge 6.25, peak 12.5, last hit 26.4, fade 27.5–30.
 * Story-safe area: key content stays between y 200 and y 1340.
 */
export const ANNOUNCE_FILM = { duration: 30, width: 900, height: 1600 }

/** Voice-over and music cues, in film seconds. */
const CUE = {
  ready: 1.2,
  hit: 2.25,
  joins: 2.45,
  carnival: 4.1,
  surge: 6.25,
  means: 6.7,
  bigger: 8.3,
  story: 10.2,
  ofCourse: 12.2,
  prize: 12.9,
  worth: 15.1,
  amount: 15.9,
  tomorrow: 17.0,
  sameTime: 17.8,
  reveals: 19.1,
  help: 21.1,
  rise: 21.9,
  kalamata: 22.6,
  repost: 23.9,
  tap: 24.8,
  friends: 25.3,
  lastHit: 26.4,
  end: 27.1,
} as const

const IMG = {
  mark: "/brand/th-mark.webp",
  carnival: "/carnival/kalamata-carnival.webp",
  map: "/crown/map-peloponnese.webp",
  crew: "/crown/crew-carnival.webp",
  crown: "/crown/crown-hero-hd.webp",
  hands: "/announce/hands-map.webp",
  chest: "/announce/prize-chest.webp",
}

export const ANNOUNCE_IMAGES = Object.values(IMG)

const C = { night: "#0f0706", wine: "#4a0a14", gold: "#e0b04a", cream: "#f4e6c8" }
const SERIF = crownTitle.style.fontFamily

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const easeIn = (x: number) => x * x
const easeOut = (x: number) => 1 - (1 - x) ** 3
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const back = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2
/** 0 → 1 → 0 window with fades. */
const win = (t: number, a: number, b: number, fi = 0.35, fo = 0.35) => Math.min(prog(t, a, a + fi), 1 - prog(t, b - fo, b))

const centered: CSSProperties = { position: "absolute", left: 60, right: 60, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }
const serif = (size: number, color: string = C.cream, extra?: CSSProperties): CSSProperties => ({
  fontFamily: SERIF,
  fontSize: size,
  lineHeight: 1.1,
  color,
  fontWeight: 600,
  textWrap: "balance",
  textShadow: "0 4px 24px rgba(0,0,0,0.7)",
  ...extra,
})
const goldItalic: CSSProperties = { color: C.gold, fontStyle: "italic" }

/** A whole scene: drifts up into place, then lifts away softly, so neighbours hand over without a cut. */
function Scene({ t, a, b, fi = 0.45, fo = 0.4, children }: { t: number; a: number; b: number; fi?: number; fo?: number; children: ReactNode }) {
  if (t < a || t > b) return null
  const enter = easeOut(prog(t, a, a + fi))
  const exit = easeIn(prog(t, b - fo, b))
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: Math.min(enter, 1 - exit),
        transform: `translateY(${(1 - enter) * 40 - exit * 44}px) scale(${1 + exit * 0.03})`,
        filter: exit > 0 ? `blur(${exit * 8}px)` : undefined,
      }}
    >
      {children}
    </div>
  )
}

/** A block that rises out of a soft blur. */
function Rise({ t, at, children, style, dur = 0.6 }: { t: number; at: number; children: ReactNode; style?: CSSProperties; dur?: number }) {
  const k = easeOut(prog(t, at, at + dur))
  return <div style={{ opacity: k, transform: `translateY(${(1 - k) * 30}px)`, filter: k < 1 ? `blur(${(1 - k) * 8}px)` : undefined, ...style }}>{children}</div>
}

/** A headline whose words arrive one after the other. `accent` = word indexes shown in gold italic. */
function Words({ t, at, text, style, step = 0.075, accent }: { t: number; at: number; text: string; style?: CSSProperties; step?: number; accent?: number[] }) {
  return (
    <div style={style}>
      {text.split(" ").map((word, i) => {
        const k = easeOut(prog(t, at + i * step, at + i * step + 0.55))
        return (
          <Fragment key={i}>
            <span
              style={{
                display: "inline-block",
                opacity: k,
                transform: `translateY(${(1 - k) * 36}px)`,
                filter: k < 1 ? `blur(${(1 - k) * 7}px)` : undefined,
                ...(accent?.includes(i) ? goldItalic : null),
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

/** Gold rule that grows out of a small diamond. */
function Ornament({ t, at, width = 380, style }: { t: number; at: number; width?: number; style?: CSSProperties }) {
  const k = easeInOut(prog(t, at, at + 0.8))
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, opacity: clamp(k * 2), ...style }}>
      <span style={{ width: (width / 2) * k, height: 2, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
      <span style={{ width: 12, height: 12, background: C.gold, transform: `rotate(45deg) scale(${k})` }} />
      <span style={{ width: (width / 2) * k, height: 2, background: `linear-gradient(270deg, transparent, ${C.gold})` }} />
    </div>
  )
}

function Chip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      className="font-sans"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 28px",
        border: `1.5px solid ${C.gold}`,
        borderRadius: 999,
        color: C.gold,
        fontSize: 24,
        fontWeight: 800,
        letterSpacing: "0.32em",
        background: "rgba(15,7,6,0.6)",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </span>
  )
}

/** Round gold badge with an icon: one per promise (hunt, story, prize). */
function Medallion({ icon: Icon, k }: { icon: LucideIcon; k: number }) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 96,
        height: 96,
        borderRadius: 999,
        border: `2px solid ${C.gold}`,
        background: C.night,
        color: C.gold,
        boxShadow: "0 0 0 8px rgba(15,7,6,0.55), 0 12px 30px rgba(0,0,0,0.5)",
        transform: `scale(${k}) rotate(${(1 - k) * -40}deg)`,
        opacity: clamp(k * 1.6),
      }}
    >
      <Icon size={46} strokeWidth={1.8} aria-hidden="true" />
    </span>
  )
}

function Photo({ src, opacity, zoom, pos = "50% 50%", tint = 0.55, blur = 0 }: { src: string; opacity: number; zoom: number; pos?: string; tint?: number; blur?: number }) {
  if (opacity <= 0.001) return null
  return (
    <div style={{ position: "absolute", inset: 0, opacity, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: `scale(${zoom})`, filter: blur ? `blur(${blur}px)` : undefined }} />
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, rgba(15,7,6,${tint + 0.25}) 0%, rgba(74,10,20,${tint}) 45%, rgba(15,7,6,${tint + 0.3}) 100%)` }} />
    </div>
  )
}

const rand = (i: number, n: number) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Gold dust drifting upwards for the whole film. */
const DUST = Array.from({ length: 28 }, (_, i) => ({ x: rand(i, 1) * 900, y: rand(i, 2) * 1700, v: 18 + rand(i, 3) * 46, s: 1.2 + rand(i, 4) * 2.6, ph: rand(i, 5) * 6.28, a: 0.15 + rand(i, 6) * 0.4 }))

function Dust({ t, lift }: { t: number; lift: number }) {
  return (
    <svg width={900} height={1600} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
      {DUST.map((d, i) => {
        const y = ((((d.y - t * d.v - lift * d.v * 2.5) % 1700) + 1700) % 1700) - 50
        const x = d.x + Math.sin(t * 0.6 + d.ph) * 14
        return <circle key={i} cx={x} cy={y} r={d.s} fill={C.gold} opacity={d.a * (0.55 + 0.45 * Math.sin(t * 2.2 + d.ph))} />
      })}
    </svg>
  )
}

/** Slow rays of light behind the logos and the prize. */
function Rays({ t, cy, opacity }: { t: number; cy: number; opacity: number }) {
  if (opacity <= 0.001) return null
  const n = 14
  const R = 950
  return (
    <svg width={900} height={1600} style={{ position: "absolute", inset: 0, opacity }} aria-hidden="true">
      <defs>
        <radialGradient id="announce-rays" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={R}>
          <stop offset="0" stopColor={C.gold} stopOpacity={0.4} />
          <stop offset="0.5" stopColor={C.gold} stopOpacity={0.1} />
          <stop offset="1" stopColor={C.gold} stopOpacity={0} />
        </radialGradient>
      </defs>
      <g transform={`translate(450 ${cy}) rotate(${t * 7})`} fill="url(#announce-rays)">
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2
          const w = 0.085
          return <polygon key={i} points={`0,0 ${Math.cos(a - w) * R},${Math.sin(a - w) * R} ${Math.cos(a + w) * R},${Math.sin(a + w) * R}`} />
        })}
      </g>
    </svg>
  )
}

/** A ring of light that spreads out from a hit. */
function Shock({ t, at, cy, size = 260 }: { t: number; at: number; cy: number; size?: number }) {
  const k = prog(t, at, at + 1)
  if (k <= 0 || k >= 1) return null
  return (
    <div
      style={{
        position: "absolute",
        left: 450 - size / 2,
        top: cy - size / 2,
        width: size,
        height: size,
        borderRadius: 999,
        border: `3px solid ${C.gold}`,
        transform: `scale(${0.6 + easeOut(k) * 4.4})`,
        opacity: (1 - k) * 0.7,
      }}
    />
  )
}

/** Gold sparks flying out from a point. */
function Burst({ t, at, cx, cy, reach = 1 }: { t: number; at: number; cx: number; cy: number; reach?: number }) {
  const k = prog(t, at, at + 1.2)
  if (k <= 0 || k >= 1) return null
  return (
    <svg width={900} height={1600} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => {
        const ang = (i / 30) * Math.PI * 2 + (i % 2) * 0.11
        const dist = easeOut(k) * (240 + (i % 5) * 70) * reach
        return <circle key={i} cx={cx + Math.cos(ang) * dist} cy={cy + Math.sin(ang) * dist * 0.75 + k * k * 60} r={(1 - k) * (5 + (i % 3) * 2)} fill={i % 4 === 0 ? C.cream : C.gold} />
      })}
    </svg>
  )
}

/** Thin gold frame with corner marks, the site's ornament. */
function Frame({ opacity }: { opacity: number }) {
  const corner = (style: CSSProperties) => <div style={{ position: "absolute", width: 30, height: 30, borderColor: C.gold, borderStyle: "solid", borderWidth: 0, ...style }} />
  return (
    <div style={{ position: "absolute", inset: 26, border: "1px solid rgba(224,176,74,0.35)", opacity }}>
      {corner({ left: -6, top: -6, borderLeftWidth: 3, borderTopWidth: 3 })}
      {corner({ right: -6, top: -6, borderRightWidth: 3, borderTopWidth: 3 })}
      {corner({ left: -6, bottom: -6, borderLeftWidth: 3, borderBottomWidth: 3 })}
      {corner({ right: -6, bottom: -6, borderRightWidth: 3, borderBottomWidth: 3 })}
    </div>
  )
}

const LOGO_Y = { reveal: 620, top: 238, end: 640 }
/** Drawn at the files' own proportions (590 × 720 and 640 × 603), with fixed sizes so nothing can squeeze them. */
const LOGO = { mark: { width: 205, height: 250 }, carnival: { width: 308, height: 290 } }
const logoImg = (size: { width: number; height: number }, glow: number): CSSProperties => ({
  ...size,
  maxWidth: "none",
  display: "block",
  filter: `drop-shadow(0 18px 40px rgba(224,176,74,${glow}))`,
})

/** Soft pool of darkness behind the logos and the text, so they read clearly over the photos and the rays. */
function Shade() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(86% 60% at 50% 48%, rgba(9,4,4,0.84) 0%, rgba(9,4,4,0.68) 52%, rgba(9,4,4,0.22) 100%)",
      }}
    />
  )
}

/** Both logos. Big in the middle on the reveal and the end card, small at the top in between. */
function Logos({ t }: { t: number }) {
  if (t < CUE.hit) return null
  const toTop = easeInOut(prog(t, CUE.surge - 0.35, CUE.surge + 0.55)) - easeInOut(prog(t, CUE.end, CUE.end + 0.9))
  const y = lerp(t < CUE.end ? LOGO_Y.reveal : LOGO_Y.end, LOGO_Y.top, toTop)
  const s = lerp(1, 0.4, toTop)
  const inTh = back(prog(t, CUE.hit, CUE.hit + 0.7))
  const inCv = back(prog(t, CUE.hit + 0.08, CUE.hit + 0.78))
  const inX = easeOut(prog(t, CUE.hit + 0.35, CUE.hit + 0.75))
  const glow = Math.sin(prog(t, CUE.hit, CUE.hit + 1.6) * Math.PI) + Math.sin(prog(t, CUE.end + 0.4, CUE.end + 2) * Math.PI)
  const breathe = 1 + Math.sin(t * 1.4) * 0.008
  return (
    <div style={{ position: "absolute", left: 450, top: y, width: "max-content", transform: `translate(-50%, -50%) scale(${s * breathe})`, display: "flex", alignItems: "center", gap: 40 }}>
      <div style={{ position: "absolute", inset: "-110px -200px", background: "radial-gradient(closest-side, rgba(9,4,4,0.9), rgba(9,4,4,0.55) 60%, transparent)", opacity: toTop }} />
      <div
        style={{
          position: "absolute",
          inset: "-120px -160px",
          background: "radial-gradient(closest-side, rgba(224,176,74,0.3), transparent)",
          opacity: (1 - toTop) * (0.25 + 0.75 * glow),
          transform: `scale(${0.85 + glow * 0.2})`,
        }}
      />
      <div style={{ position: "relative", flexShrink: 0, opacity: clamp(inTh * 1.4), transform: `translateX(${(1 - inTh) * -300}px)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.mark} alt="The Hunt" width={LOGO.mark.width} height={LOGO.mark.height} style={logoImg(LOGO.mark, 0.3)} />
      </div>
      <span style={{ flexShrink: 0, fontFamily: SERIF, fontSize: 74, color: C.gold, opacity: inX, transform: `scale(${0.4 + inX * 0.6}) rotate(${(1 - inX) * 90}deg)`, lineHeight: 1 }}>×</span>
      <div style={{ position: "relative", flexShrink: 0, opacity: clamp(inCv * 1.4), transform: `translateX(${(1 - inCv) * 300}px)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.carnival} alt="Καλαματιανό Καρναβάλι" width={LOGO.carnival.width} height={LOGO.carnival.height} style={logoImg(LOGO.carnival, 0.26)} />
      </div>
    </div>
  )
}

/** A dial that winds up around the question, then bursts open on the music's first hit. */
function Intro({ t }: { t: number }) {
  if (t > CUE.hit + 0.5) return null
  const R = 340
  const LEN = 2 * Math.PI * R
  const draw = easeInOut(prog(t, 0.1, CUE.hit - 0.05))
  const open = easeOut(prog(t, CUE.hit - 0.04, CUE.hit + 0.3))
  const tip = draw * Math.PI * 2 - Math.PI / 2
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - open }}>
      <svg width={900} height={1600} style={{ position: "absolute", inset: 0, transform: `scale(${1 + open * 0.5})`, transformOrigin: "450px 760px" }} aria-hidden="true">
        <circle cx={450} cy={760} r={R} fill="none" stroke={C.gold} strokeOpacity={0.14} strokeWidth={1.5} />
        <circle cx={450} cy={760} r={R} fill="none" stroke={C.gold} strokeWidth={3} strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - draw)} transform="rotate(-90 450 760)" />
        {Array.from({ length: 60 }, (_, i) => {
          const on = i / 60 < draw
          return <line key={i} x1={450} y1={760 - R - 16} x2={450} y2={760 - R - (i % 5 === 0 ? 34 : 26)} stroke={C.gold} strokeOpacity={on ? 0.9 : 0.15} strokeWidth={i % 5 === 0 ? 3 : 1.5} transform={`rotate(${i * 6} 450 760)`} />
        })}
        {draw > 0.01 && <circle cx={450 + Math.cos(tip) * R} cy={760 + Math.sin(tip) * R} r={9} fill={C.cream} opacity={0.95} />}
      </svg>
      <div style={{ ...centered, top: 704 }}>
        <Words t={t} at={CUE.ready} step={0.16} text="Είστε έτοιμοι;" style={serif(100, C.cream, { transform: `scale(${1 + prog(t, CUE.ready, CUE.hit) * 0.05})`, whiteSpace: "nowrap" })} />
      </div>
    </div>
  )
}

function Reveal({ t }: { t: number }) {
  return (
    <Scene t={t} a={CUE.hit} b={CUE.surge + 0.15} fi={0.15} fo={0.45}>
      <div style={{ ...centered, top: 318 }}>
        <Rise t={t} at={CUE.hit + 0.25} dur={0.5}>
          <Chip>ΑΝΑΚΟΙΝΩΣΗ</Chip>
        </Rise>
      </div>
      <div style={{ ...centered, top: 870, gap: 14 }}>
        <Words t={t} at={CUE.joins} text="Το The Hunt ενώνει τις δυνάμεις του με το" style={serif(62)} />
        <Words t={t} at={CUE.carnival} step={0.2} text="Καλαματιανό Καρναβάλι" style={serif(78, C.gold, { fontStyle: "italic", whiteSpace: "nowrap", marginTop: 6 })} />
        <Ornament t={t} at={CUE.carnival + 0.45} style={{ marginTop: 14 }} />
      </div>
    </Scene>
  )
}

function Means({ t }: { t: number }) {
  return (
    <Scene t={t} a={CUE.surge + 0.1} b={CUE.bigger - 0.05} fo={0.35}>
      <div style={{ ...centered, top: 600, gap: 4 }}>
        <Words t={t} at={CUE.means - 0.2} text="Τι σημαίνει αυτό" style={serif(98)} />
        <Words t={t} at={CUE.means + 0.35} text="για εσένα;" accent={[1]} style={serif(98)} />
        <Ornament t={t} at={CUE.means + 0.6} width={300} style={{ marginTop: 26 }} />
        <div style={{ display: "flex", gap: 44, marginTop: 44 }}>
          {[MapIcon, BookOpen, Trophy].map((icon, i) => (
            <Medallion key={i} icon={icon} k={back(prog(t, CUE.means + 0.25 + i * 0.13, CUE.means + 0.7 + i * 0.13))} />
          ))}
        </div>
      </div>
    </Scene>
  )
}

/**
 * Photo card that swipes in from the right and out to the left, like stories.
 * With two photos it cuts to the second one halfway, on a light sweep.
 */
function Card({ t, a, b, src, pos, focus = "50% 50%", icon, lines }: { t: number; a: number; b: number; src: string[]; pos: string[]; focus?: string; icon: LucideIcon; lines: [string, string] }) {
  if (t < a || t > b) return null
  const enter = easeOut(prog(t, a, a + 0.65))
  const exit = easeInOut(prog(t, b - 0.55, b))
  const move = 1 - enter - exit
  const cut = a + (b - a) * 0.5
  const second = src.length > 1 ? easeInOut(prog(t, cut - 0.18, cut + 0.18)) : 0
  const sweep = src.length > 1 && t > cut - 0.3 ? prog(t, cut - 0.3, cut + 0.45) : prog(t, a + 0.35, a + 1.25)
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateX(${move * 940}px) rotate(${move * 4}deg)`, transformOrigin: "50% 100%", opacity: 1 - exit * 0.4 }}>
      <div style={{ position: "absolute", left: 130, top: 372, width: 640, height: 680, border: `2px solid ${C.gold}`, padding: 12, background: "rgba(15,7,6,0.5)", boxShadow: "0 30px 70px rgba(0,0,0,0.55)" }}>
        <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
          {src.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={s}
              src={s}
              alt=""
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: pos[i] ?? pos[0],
                opacity: i === 0 ? 1 : second,
                transformOrigin: focus,
                transform: `scale(${i === 0 ? lerp(1.16, 1.05, prog(t, a, src.length > 1 ? cut + 0.2 : b)) : lerp(1.2, 1.04, prog(t, cut - 0.2, b))}) translateX(${move * -30}px)`,
              }}
            />
          ))}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(15,7,6,0.25) 0%, transparent 30%, transparent 60%, rgba(15,7,6,0.6) 100%)" }} />
          {sweep > 0 && sweep < 1 && (
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 38%, rgba(255,246,214,0.3) 50%, transparent 62%)", transform: `translateX(${(sweep * 2 - 1) * 100}%)` }} />
          )}
        </div>
        <div style={{ position: "absolute", left: "50%", top: -48, marginLeft: -48 }}>
          <Medallion icon={icon} k={back(prog(t, a + 0.3, a + 0.85))} />
        </div>
      </div>
      <div style={{ ...centered, top: 1082 }}>
        <Words t={t} at={a + 0.3} text={lines[0]} style={serif(56)} />
        <Words t={t} at={a + 0.55} text={lines[1]} style={serif(88, C.gold, { fontStyle: "italic" })} />
      </div>
    </div>
  )
}

/** Three small bars that fill as each promise is spoken. */
function Promises({ t }: { t: number }) {
  const o = win(t, CUE.bigger - 0.1, CUE.tomorrow + 0.1, 0.5, 0.4)
  if (o <= 0) return null
  const items: [string, number, number][] = [
    ["ΚΥΝΗΓΙ", CUE.bigger, CUE.story],
    ["ΙΣΤΟΡΙΑ", CUE.story, CUE.ofCourse],
    ["ΕΠΑΘΛΟ", CUE.ofCourse, CUE.amount],
  ]
  return (
    <div style={{ position: "absolute", left: 110, right: 110, top: 1306, display: "flex", gap: 22, opacity: o }}>
      {items.map(([label, a, b]) => {
        const k = prog(t, a, b)
        const active = t >= a
        return (
          <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div style={{ position: "relative", width: "100%", height: 4, borderRadius: 4, background: "rgba(224,176,74,0.22)", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, background: C.gold, transform: `scaleX(${k})`, transformOrigin: "0 50%" }} />
            </div>
            <span className="font-sans" style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.26em", color: active ? C.gold : C.cream, opacity: active ? 1 : 0.45 }}>
              {label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

const star = (s: number) => `M0 ${-s} Q0 0 ${s} 0 Q0 0 0 ${s} Q0 0 ${-s} 0 Q0 0 0 ${-s} Z`

const CHEST = { top: 832, size: 500, mouthY: 1080 }

const SPARKS = Array.from({ length: 30 }, (_, i) => ({
  x: (rand(i, 21) - 0.5) * 280,
  drift: (rand(i, 22) - 0.5) * 300,
  life: 1.5 + rand(i, 23) * 1.2,
  off: rand(i, 24) * 2.7,
  s: 5 + rand(i, 25) * 9,
  ph: rand(i, 26) * 6.28,
}))

/** Glints rising out of the open chest. `power` 0–1 = how hard the gold is glowing. */
function ChestSparks({ t, from, power }: { t: number; from: number; power: number }) {
  const lt = t - from
  if (lt <= 0) return null
  return (
    <svg width={900} height={1600} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
      {SPARKS.map((p, i) => {
        const age = (lt + p.off) % p.life
        if (lt - age < 0) return null
        const k = age / p.life
        const x = 450 + p.x + p.drift * k + Math.sin(k * 5 + p.ph) * 10
        const y = CHEST.mouthY - easeOut(k) * (380 + p.s * 16)
        const o = Math.sin(k * Math.PI) * (0.3 + 0.7 * power) * (0.6 + 0.4 * Math.sin(t * 9 + p.ph))
        return <path key={i} d={star(p.s * (0.55 + 0.45 * power))} transform={`translate(${x} ${y}) rotate(${k * 80})`} fill={i % 3 === 0 ? "#fff6d6" : C.gold} opacity={o} />
      })}
    </svg>
  )
}

/** Four-point glints thrown out from a hit. */
function StarBurst({ t, at, cx, cy }: { t: number; at: number; cx: number; cy: number }) {
  const k = prog(t, at, at + 1.1)
  if (k <= 0 || k >= 1) return null
  return (
    <svg width={900} height={1600} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => {
        const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.2
        const dist = easeOut(k) * (250 + (i % 4) * 62)
        return <path key={i} d={star((1 - k) * (10 + (i % 3) * 7))} transform={`translate(${cx + Math.cos(ang) * dist} ${cy + Math.sin(ang) * dist * 0.62}) rotate(${k * 120})`} fill={i % 3 === 0 ? "#fff6d6" : C.gold} />
      })}
    </svg>
  )
}

/** An open chest in half-light. Its gold lights up as the amount is named, and the amount rises out of the glow. */
function Prize({ t }: { t: number }) {
  const a = CUE.ofCourse - 0.15
  const b = CUE.tomorrow + 0.1
  const count = easeOut(prog(t, CUE.worth + 0.05, CUE.amount))
  const value = Math.round((count * 2000) / 10) * 10
  const pulse = 1 + 0.08 * Math.sin(prog(t, CUE.amount, CUE.amount + 0.5) * Math.PI)
  const flash = win(t, CUE.amount - 0.02, CUE.amount + 0.7, 0.04, 0.66)
  const show = easeOut(prog(t, CUE.worth - 0.15, CUE.worth + 0.45))
  const chestIn = easeOut(prog(t, a + 0.1, a + 1))
  const glow = easeInOut(prog(t, CUE.worth - 0.5, CUE.amount))
  const shine = prog(t, CUE.amount + 0.1, CUE.amount + 1.05)
  // The headline holds the middle of the frame, then moves up to make room for the amount.
  const headTop = lerp(480, 334, easeInOut(prog(t, CUE.worth - 0.8, CUE.worth)))
  const softEdges = "linear-gradient(90deg, transparent 0%, #000 12%, #000 88%, transparent 100%), linear-gradient(180deg, transparent 0%, #000 10%, #000 88%, transparent 100%)"
  return (
    <Scene t={t} a={a} b={b}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(95% 62% at 50% 62%, rgba(4,2,2,0.92) 0%, rgba(4,2,2,0.76) 60%, rgba(4,2,2,0.4) 100%)" }} />

      <svg width={900} height={1600} style={{ position: "absolute", inset: 0, opacity: chestIn * (0.3 + glow * 0.5 + flash * 0.2), filter: "blur(24px)" }} aria-hidden="true">
        <defs>
          <linearGradient id="announce-beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffe9a8" stopOpacity={0.8} />
            <stop offset="0.5" stopColor={C.gold} stopOpacity={0.24} />
            <stop offset="1" stopColor={C.gold} stopOpacity={0} />
          </linearGradient>
        </defs>
        <polygon points={`290,${CHEST.mouthY} 610,${CHEST.mouthY} 840,440 60,440`} fill="url(#announce-beam)" />
      </svg>

      <div
        style={{
          position: "absolute",
          left: 450 - CHEST.size / 2,
          top: CHEST.top,
          width: CHEST.size,
          height: CHEST.size,
          opacity: chestIn,
          transform: `translateY(${(1 - chestIn) * 70}px) scale(${lerp(0.95, 1.05, prog(t, a, b))})`,
          transformOrigin: "50% 60%",
          mixBlendMode: "screen",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={IMG.chest}
          alt=""
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            filter: `brightness(${lerp(0.5, 1.12, glow) + flash * 0.25}) saturate(${lerp(0.8, 1.1, glow)})`,
            maskImage: softEdges,
            maskComposite: "intersect",
            WebkitMaskImage: softEdges,
            WebkitMaskComposite: "source-in",
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: 130,
          top: CHEST.mouthY - 190,
          width: 640,
          height: 340,
          background: "radial-gradient(closest-side, rgba(255,228,150,0.6), transparent)",
          opacity: chestIn * (0.15 + glow * 0.6 + flash * 0.25),
          mixBlendMode: "screen",
        }}
      />
      <ChestSparks t={t} from={a + 0.5} power={glow} />
      <Shock t={t} at={CUE.amount} cy={CHEST.mouthY} size={200} />
      <StarBurst t={t} at={CUE.amount} cx={450} cy={750} />

      <div style={{ ...centered, top: headTop, gap: 14 }}>
        <Words t={t} at={CUE.ofCourse} text="Και φυσικά," style={serif(50, C.cream, { fontStyle: "italic", opacity: 0.85 })} />
        <Words t={t} at={CUE.prize} text="ένα ακόμα μεγαλύτερο έπαθλο" accent={[2]} style={serif(74)} />
      </div>
      <div style={{ ...centered, top: 596, gap: 8 }}>
        <Rise t={t} at={CUE.worth - 0.15} dur={0.45}>
          <Chip>ΑΞΙΑΣ</Chip>
        </Rise>
        <div
          style={{
            fontFamily: SERIF,
            fontSize: 196,
            fontWeight: 700,
            lineHeight: 1,
            padding: "0 12px",
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            color: "transparent",
            backgroundImage: "linear-gradient(105deg, transparent 42%, rgba(255,255,255,0.92) 50%, transparent 58%), linear-gradient(180deg, #fff3c9 8%, #ecc35f 46%, #a9741f 92%)",
            backgroundSize: "300% 100%, 100% 100%",
            backgroundPosition: `${lerp(100, 0, shine)}% 0, 0 0`,
            backgroundRepeat: "no-repeat",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            filter: `drop-shadow(0 8px 18px rgba(0,0,0,0.8)) drop-shadow(0 0 ${22 + flash * 50}px rgba(224,176,74,${0.32 + flash * 0.45}))`,
            opacity: show,
            transform: `translateY(${(1 - show) * 120}px) scale(${lerp(0.7, 1, show) * pulse})`,
          }}
        >
          {value.toLocaleString("el-GR")} €
        </div>
      </div>
    </Scene>
  )
}

const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
const CLOCK = { y: 596, size: 380 }

/** Gold clock that stands at seven. `spin` 0–1 = one whole day going by, `lit` 0–1 = the VII lighting up at the end. */
function Clock({ spin, lit }: { spin: number; lit: number }) {
  const c = CLOCK.size / 2
  const hour = 210 + spin * 720
  const minute = spin * 1080
  const LEN = 2 * Math.PI * 184
  return (
    <svg width={CLOCK.size} height={CLOCK.size} viewBox={`0 0 ${CLOCK.size} ${CLOCK.size}`} aria-hidden="true" style={{ display: "block", filter: "drop-shadow(0 26px 40px rgba(0,0,0,0.65))" }}>
      <defs>
        <linearGradient id="announce-bezel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e3a1" />
          <stop offset="0.35" stopColor="#d2a040" />
          <stop offset="0.65" stopColor="#8a5d18" />
          <stop offset="1" stopColor="#e6bb5c" />
        </linearGradient>
        <radialGradient id="announce-face" cx="0.5" cy="0.42" r="0.62">
          <stop offset="0" stopColor="#4a0d18" />
          <stop offset="0.7" stopColor="#22070b" />
          <stop offset="1" stopColor="#0f0505" />
        </radialGradient>
      </defs>
      <circle cx={c} cy={c} r={184} fill="none" stroke={C.gold} strokeOpacity={0.16} strokeWidth={2} />
      <circle cx={c} cy={c} r={184} fill="none" stroke={C.cream} strokeWidth={3} strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - spin)} transform={`rotate(-90 ${c} ${c})`} />
      <circle cx={c} cy={c} r={170} fill="url(#announce-bezel)" />
      <circle cx={c} cy={c} r={156} fill="url(#announce-face)" stroke="#5c3d10" strokeWidth={2} />
      <circle cx={c} cy={c} r={149} fill="none" stroke={C.gold} strokeOpacity={0.35} strokeWidth={1} />
      {Array.from({ length: 60 }, (_, i) => (
        <line key={i} x1={c} y1={c - 147} x2={c} y2={c - (i % 5 === 0 ? 135 : 141)} stroke={C.gold} strokeOpacity={i % 5 === 0 ? 0.95 : 0.5} strokeWidth={i % 5 === 0 ? 2.5 : 1} transform={`rotate(${i * 6} ${c} ${c})`} />
      ))}
      {ROMAN.map((n, i) => {
        const ang = ((i * 30 - 90) * Math.PI) / 180
        const x = c + Math.cos(ang) * 112
        const y = c + Math.sin(ang) * 112
        const seven = i === 7
        return (
          <g key={n}>
            {seven && <circle cx={x} cy={y} r={27} fill={C.gold} opacity={lit * 0.3} />}
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontFamily={SERIF} fontSize={seven ? 25 + lit * 5 : 25} fontWeight={600} fill={seven && lit > 0.5 ? "#fff3c9" : C.gold} fillOpacity={seven ? 0.8 + lit * 0.2 : 0.8}>
              {n}
            </text>
          </g>
        )
      })}
      <ellipse cx={c - 44} cy={c - 74} rx={104} ry={50} fill="#fff" opacity={0.05} transform={`rotate(-28 ${c - 44} ${c - 74})`} />
      <g transform={`rotate(${minute} ${c} ${c})`} style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.6))" }}>
        <polygon points={`${c},${c + 24} ${c - 5},${c} ${c},${c - 130} ${c + 5},${c}`} fill={C.gold} />
      </g>
      <g transform={`rotate(${hour} ${c} ${c})`} style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.6))" }}>
        <polygon points={`${c},${c + 20} ${c - 8.5},${c} ${c},${c - 84} ${c + 8.5},${c}`} fill={C.cream} />
      </g>
      <circle cx={c} cy={c} r={13} fill="url(#announce-bezel)" />
      <circle cx={c} cy={c} r={4.5} fill={C.night} />
    </svg>
  )
}

/** A whole day goes round the dial and the hands settle on seven again. */
function Tomorrow({ t }: { t: number }) {
  const land = CUE.sameTime + 1
  const spin = easeInOut(prog(t, CUE.tomorrow + 0.1, land))
  const appear = back(prog(t, CUE.tomorrow - 0.1, CUE.tomorrow + 0.5))
  const flip = prog(t, CUE.sameTime + 0.35, CUE.sameTime + 0.75)
  const landed = Math.sin(prog(t, land, land + 0.5) * Math.PI)
  const lit = easeOut(prog(t, land - 0.05, land + 0.35))
  const ring = prog(t, land, land + 0.9)
  return (
    <Scene t={t} a={CUE.tomorrow - 0.15} b={CUE.help + 0.05}>
      {ring > 0 && ring < 1 && (
        <div
          style={{
            position: "absolute",
            left: 450 - CLOCK.size / 2,
            top: CLOCK.y - CLOCK.size / 2,
            width: CLOCK.size,
            height: CLOCK.size,
            borderRadius: 999,
            border: `3px solid ${C.gold}`,
            transform: `scale(${1 + easeOut(ring) * 0.5})`,
            opacity: (1 - ring) * 0.7,
          }}
        />
      )}
      <div style={{ position: "absolute", left: 450, top: CLOCK.y, transform: `translate(-50%, -50%) scale(${appear * (1 + landed * 0.045)})` }}>
        <Clock spin={spin} lit={lit} />
      </div>
      <div style={{ ...centered, top: 812 }}>
        <Rise t={t} at={CUE.tomorrow + 0.1} dur={0.45}>
          <Chip style={{ position: "relative", minWidth: 230, justifyContent: "center", background: flip > 0.5 ? C.gold : "rgba(15,7,6,0.6)", color: flip > 0.5 ? C.night : C.gold, transform: `scaleY(${Math.abs(Math.cos(flip * Math.PI))})` }}>
            {flip > 0.5 ? "ΑΥΡΙΟ" : "ΣΗΜΕΡΑ"}
          </Chip>
        </Rise>
      </div>
      <div style={{ ...centered, top: 900, gap: 6 }}>
        <Words t={t} at={CUE.tomorrow} text="Ραντεβού" style={serif(132)} />
        <Words t={t} at={CUE.sameTime - 0.2} step={0.11} text="αύριο, την ίδια ώρα" style={serif(72, C.gold, { fontStyle: "italic" })} />
        <Ornament t={t} at={CUE.reveals - 0.2} width={300} style={{ margin: "22px 0 14px" }} />
        <Words t={t} at={CUE.reveals} text="για περισσότερες αποκαλύψεις" style={serif(48, C.cream, { opacity: 0.85 })} />
      </div>
    </Scene>
  )
}

const FRIENDS_X = [230, 450, 670]
const FRIEND_Y = 1086
const PILL = { x: 205, y: 776, w: 490, h: 118 }
/** Where the fingertip lands on the button. */
const TAP = { x: 552, y: 850 }

/** A hand taps the repost button, the button fills with gold from the touch, and the story flies on to friends and their friends. */
function Share({ t }: { t: number }) {
  const pill = back(prog(t, CUE.repost - 0.1, CUE.repost + 0.5))
  const press = Math.sin(prog(t, CUE.tap - 0.06, CUE.tap + 0.26) * Math.PI)
  const done = t >= CUE.tap + 0.16
  const fill = easeOut(prog(t, CUE.tap + 0.02, CUE.tap + 0.5))
  const invite = t < CUE.tap ? 1 + Math.sin((t - CUE.repost) * 6) * 0.014 : 1
  const reach = easeInOut(prog(t, CUE.tap - 0.75, CUE.tap - 0.04))
  const leave = easeIn(prog(t, CUE.tap + 0.32, CUE.tap + 0.9))
  const handO = Math.min(prog(t, CUE.tap - 0.75, CUE.tap - 0.5), 1 - leave)
  const tipX = lerp(770, TAP.x, reach) + leave * 130
  const tipY = lerp(TAP.y + 300, TAP.y, reach) + leave * 170
  const cheer = Math.sin(prog(t, CUE.lastHit, CUE.lastHit + 0.5) * Math.PI)
  return (
    <Scene t={t} a={CUE.help - 0.15} b={CUE.end + 0.3}>
      <Burst t={t} at={CUE.tap} cx={TAP.x} cy={TAP.y} reach={0.42} />
      <Burst t={t} at={CUE.lastHit} cx={450} cy={FRIEND_Y} reach={0.8} />
      <div style={{ ...centered, top: 366, gap: 4 }}>
        <Words t={t} at={CUE.help} text="Θέλεις να μας βοηθήσεις" style={serif(58)} />
        <Words t={t} at={CUE.rise - 0.1} text="να ξεσηκώσουμε" style={serif(86)} />
        <Words t={t} at={CUE.kalamata - 0.1} text="την Καλαμάτα;" style={serif(106, C.gold, { fontStyle: "italic" })} />
      </div>

      <svg width={900} height={1600} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        {FRIENDS_X.map((x, i) => {
          const k = easeOut(prog(t, CUE.tap + 0.2 + i * 0.1, CUE.tap + 0.75 + i * 0.1))
          const top = PILL.y + PILL.h + 6
          return <path key={x} d={x === 450 ? `M450 ${top} L450 ${FRIEND_Y - 56}` : `M450 ${top} Q${x} ${top + 16} ${x} ${FRIEND_Y - 56}`} fill="none" stroke={C.gold} strokeWidth={2.5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} opacity={k > 0 ? 0.7 : 0} />
        })}
        {FRIENDS_X.flatMap((x, i) =>
          [-1, 1].map((side, j) => {
            const at = CUE.lastHit - 0.5 + (i * 2 + j) * 0.05
            const k = easeOut(prog(t, at, at + 0.35))
            return <path key={`${x}${side}`} d={`M${x} ${FRIEND_Y + 56} L${x + side * 58} ${FRIEND_Y + 98}`} fill="none" stroke={C.gold} strokeWidth={2} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k} opacity={k > 0 ? 0.55 : 0} />
          }),
        )}
      </svg>

      <div style={{ position: "absolute", left: PILL.x, top: PILL.y, width: PILL.w, height: PILL.h, transform: `scale(${pill * invite * (1 - press * 0.06)})`, opacity: clamp(pill * 1.5) }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 999, background: C.cream, boxShadow: `0 18px 50px rgba(0,0,0,0.5), 0 0 ${fill * 70}px rgba(224,176,74,${fill * 0.6})` }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: 999, background: "linear-gradient(180deg, #f3cf72 0%, #e0b04a 55%, #c8962f 100%)", clipPath: `circle(${fill * 520}px at ${TAP.x - PILL.x}px ${TAP.y - PILL.y}px)` }} />
        <div className="font-sans" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 18, color: C.night, fontSize: 44, fontWeight: 800, whiteSpace: "nowrap" }}>
          {done ? <Check size={46} strokeWidth={3} aria-hidden="true" style={{ transform: `scale(${back(prog(t, CUE.tap + 0.16, CUE.tap + 0.5))})` }} /> : <Repeat2 size={46} strokeWidth={2.6} aria-hidden="true" style={{ transform: `rotate(${press * 140}deg)` }} />}
          {done ? "Έγινε repost" : "Κάνε repost"}
        </div>
      </div>

      {[0, 0.16].map((delay) => {
        const k = prog(t, CUE.tap + delay, CUE.tap + delay + 0.75)
        if (k <= 0 || k >= 1) return null
        const r = 34 + easeOut(k) * 130
        return <div key={delay} style={{ position: "absolute", left: TAP.x - r, top: TAP.y - r, width: r * 2, height: r * 2, borderRadius: 999, border: `3px solid ${C.cream}`, opacity: (1 - k) * 0.8 }} />
      })}

      {/* Small copies of the story fly from the button to each friend. */}
      {FRIENDS_X.map((x, i) => {
        const k = prog(t, CUE.tap + 0.22 + i * 0.1, CUE.tap + 0.8 + i * 0.1)
        if (k <= 0 || k >= 1) return null
        const e = easeInOut(k)
        const swing = Math.sin(e * Math.PI)
        return (
          <div
            key={x}
            style={{
              position: "absolute",
              left: lerp(450, x, e) - 30,
              top: lerp(PILL.y + PILL.h + 70, FRIEND_Y, e) - 53 - swing * 18,
              width: 60,
              height: 106,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 10,
              border: `2px solid ${C.gold}`,
              background: `linear-gradient(180deg, ${C.wine}, ${C.night})`,
              boxShadow: "0 10px 24px rgba(0,0,0,0.5)",
              transform: `rotate(${((x - 450) / 220) * 16 * swing + swing * 6}deg) scale(${lerp(0.9, 0.5, e)})`,
              opacity: Math.min(k * 6, 1 - prog(k, 0.82, 1)),
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.mark} alt="" width={30} height={37} style={{ width: 30, height: 37, maxWidth: "none" }} />
          </div>
        )
      })}

      {FRIENDS_X.map((x, i) => {
        const k = back(prog(t, CUE.tap + 0.7 + i * 0.1, CUE.tap + 1.15 + i * 0.1))
        const tick = back(prog(t, CUE.tap + 1.15 + i * 0.1, CUE.tap + 1.5 + i * 0.1))
        const halo = prog(t, CUE.tap + 0.75 + i * 0.1, CUE.tap + 1.45 + i * 0.1)
        return (
          <div key={x} style={{ position: "absolute", left: x - 54, top: FRIEND_Y - 54, width: 108, height: 108, transform: `scale(${k * (1 + cheer * 0.12)})`, opacity: clamp(k * 1.5) }}>
            {halo > 0 && halo < 1 && <span style={{ position: "absolute", inset: 0, borderRadius: 999, border: `2px solid ${C.gold}`, transform: `scale(${1 + easeOut(halo) * 0.7})`, opacity: 1 - halo }} />}
            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", borderRadius: 999, border: `3px solid ${C.gold}`, background: "rgba(74,10,20,0.92)", color: C.gold, boxShadow: "0 12px 30px rgba(0,0,0,0.5)" }}>
              <UserRound size={52} strokeWidth={2} aria-hidden="true" />
            </span>
            <span style={{ position: "absolute", right: -6, bottom: -4, display: "flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, borderRadius: 999, background: C.gold, color: C.night, transform: `scale(${tick})` }}>
              <Check size={25} strokeWidth={3.5} aria-hidden="true" />
            </span>
          </div>
        )
      })}
      {FRIENDS_X.flatMap((x, i) =>
        [-1, 1].map((side, j) => {
          const at = CUE.lastHit - 0.35 + (i * 2 + j) * 0.05
          const k = back(prog(t, at, at + 0.4))
          if (k <= 0) return null
          return (
            <span
              key={`${x}${side}`}
              style={{
                position: "absolute",
                left: x + side * 58 - 23,
                top: FRIEND_Y + 96,
                width: 46,
                height: 46,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                border: `2px solid ${C.gold}`,
                background: "rgba(74,10,20,0.92)",
                color: C.gold,
                transform: `scale(${k * (1 + cheer * 0.16)})`,
                opacity: clamp(k * 1.5) * 0.9,
              }}
            >
              <UserRound size={24} strokeWidth={2.2} aria-hidden="true" />
            </span>
          )
        }),
      )}

      {handO > 0 && (
        <div
          style={{
            position: "absolute",
            left: tipX - 50,
            top: tipY - 12 + press * 8,
            width: 150,
            height: 150,
            opacity: handO,
            transform: `rotate(${lerp(-24, -10, reach)}deg) scale(${1 - press * 0.08})`,
            transformOrigin: "33% 8%",
            filter: "drop-shadow(0 16px 18px rgba(0,0,0,0.6))",
          }}
        >
          <Pointer size={150} absoluteStrokeWidth strokeWidth={12} color={C.night} aria-hidden="true" style={{ position: "absolute", inset: 0 }} />
          <Pointer size={150} absoluteStrokeWidth strokeWidth={5.5} color={C.cream} aria-hidden="true" style={{ position: "absolute", inset: 0 }} />
        </div>
      )}

      <div style={{ ...centered, top: 1262 }}>
        <Words t={t} at={CUE.friends} step={0.09} text="και βάλε και τους φίλους σου στο παιχνίδι!" style={serif(46, C.cream, { opacity: 0.92 })} />
      </div>
    </Scene>
  )
}

function EndCard({ t }: { t: number }) {
  const a = CUE.end + 0.2
  return (
    <Scene t={t} a={a} b={999} fi={0.6}>
      <div style={{ ...centered, top: 862, gap: 22 }}>
        <Ornament t={t} at={a + 0.4} width={420} />
        <Words t={t} at={a + 0.6} step={0.1} text="Το κυνήγι σε περιμένει" accent={[2, 3]} style={serif(70)} />
        <Rise t={t} at={a + 1.1} style={{ marginTop: 26 }}>
          <span className="font-sans" style={{ display: "inline-block", padding: "16px 36px", borderRadius: 999, border: `2px solid ${C.gold}`, background: "rgba(15,7,6,0.7)", color: C.gold, fontSize: 34, fontWeight: 800, letterSpacing: "0.06em" }}>
            @thehuntkalamata
          </span>
        </Rise>
        <Rise t={t} at={a + 1.3}>
          <div className="font-sans" style={{ fontSize: 28, fontWeight: 700, letterSpacing: "0.24em", color: C.cream, opacity: 0.8 }}>
            THEHUNT.GR
          </div>
        </Rise>
      </div>
    </Scene>
  )
}

export function AnnounceScene({ t }: { t: number }) {
  const flash = win(t, CUE.hit - 0.02, CUE.hit + 0.55, 0.03, 0.52) * 0.3 + win(t, CUE.amount - 0.02, CUE.amount + 0.5, 0.03, 0.47) * 0.08 + win(t, CUE.lastHit - 0.02, CUE.lastHit + 0.4, 0.03, 0.37) * 0.08
  const rays = win(t, CUE.hit, CUE.surge + 0.2, 0.4, 0.6) + prog(t, CUE.end + 0.3, CUE.end + 1.1)
  const raysY = t < 15 ? LOGO_Y.reveal : LOGO_Y.end
  const lift = easeOut(prog(t, CUE.hit, CUE.hit + 1.2)) + easeOut(prog(t, CUE.amount, CUE.amount + 1.2)) + easeOut(prog(t, CUE.end, CUE.end + 1.2))
  return (
    <div
      style={{
        position: "relative",
        width: 900,
        height: 1600,
        overflow: "hidden",
        background: `radial-gradient(120% 80% at ${50 + Math.sin(t * 0.3) * 6}% ${46 + Math.cos(t * 0.24) * 5}%, ${C.wine} 0%, #2a0509 45%, ${C.night} 100%)`,
      }}
    >
      <Photo src={IMG.map} opacity={win(t, CUE.hit, CUE.bigger, 0.3, 0.8) * 0.5} zoom={lerp(1.2, 1.04, prog(t, CUE.hit, CUE.bigger))} tint={0.5} />
      <Photo src={IMG.crew} opacity={win(t, CUE.help - 0.3, CUE.end + 0.6, 0.7, 0.8) * 0.45} zoom={lerp(1.06, 1.18, prog(t, CUE.help, CUE.end))} tint={0.6} blur={5} />
      <Rays t={t} cy={raysY} opacity={clamp(rays) * 0.6} />
      <Shade />
      <Dust t={t} lift={lift} />
      <Frame opacity={0.35 + 0.65 * prog(t, CUE.hit, CUE.hit + 0.6)} />

      <Intro t={t} />
      <Shock t={t} at={CUE.hit} cy={LOGO_Y.reveal} />
      <Shock t={t} at={CUE.hit + 0.18} cy={LOGO_Y.reveal} size={180} />
      <Reveal t={t} />
      <Means t={t} />
      <Card t={t} a={CUE.bigger - 0.25} b={CUE.story + 0.2} src={[IMG.hands]} pos={["50% 50%"]} focus="51% 80%" icon={MapIcon} lines={["Ένα μεγαλύτερο", "κυνήγι"]} />
      <Card t={t} a={CUE.story - 0.2} b={CUE.ofCourse + 0.15} src={[IMG.crown]} pos={["62% 50%"]} icon={BookOpen} lines={["Μια ολοκαίνουργια", "ιστορία"]} />
      <Prize t={t} />
      <Promises t={t} />
      <Tomorrow t={t} />
      <Share t={t} />
      <EndCard t={t} />
      <Logos t={t} />

      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(130% 90% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
      {flash > 0 && <div style={{ position: "absolute", inset: 0, background: "#ffe9b0", opacity: flash }} />}
    </div>
  )
}
