"use client"

import Image from "next/image"
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { Instagram, Loader2, LogIn, RotateCw } from "lucide-react"
import { signIn } from "@/lib/auth-client"
import { checkMaintenanceLogin } from "@/app/actions/maintenance-login"
import { PALETTE } from "@/components/carnival-intro/palette"
import { PALETTE as SITE_PALETTE, SOCIALS } from "@/components/landing6/data"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { REOPENING } from "@/lib/reopening"

const REVEAL_TAPS = 5
const REVEAL_WINDOW_MS = 1500
const LOGO_SRC = "/brand/th-mark.webp"
const INSTAGRAM = SOCIALS[0]

// Every entrance and loop is plain CSS on purpose: this screen replaces the whole site, so it has to
// open and read correctly even if the scripts never arrive. Keyframes only describe the starting pose;
// the resting pose is the element's own style, which is also what reduced motion shows.
const MAINT_CSS = `
.mt-stage { --mt-d: min(48vw, 24svh, 220px); }
@media (min-width: 640px) { .mt-stage { --mt-d: min(40vw, 30svh, 300px); } }
@media (min-width: 1024px) { .mt-stage { --mt-d: min(33vw, 60svh, 460px); } }

@keyframes mt-rise { from { opacity: 0; transform: translateY(26px); filter: blur(10px); } }
@keyframes mt-fade { from { opacity: 0; } }
@keyframes mt-curtain { from { transform: scaleY(1); } }
@keyframes mt-bloom { from { opacity: 0; transform: scale(0.8); } }
@keyframes mt-dial { from { opacity: 0; transform: rotate(-80deg) scale(0.8); } }
@keyframes mt-logo { from { opacity: 0; transform: scale(0.76); filter: blur(14px) brightness(2.2); } }
@keyframes mt-float { 50% { transform: translateY(-9px); } }
@keyframes mt-spin { to { transform: rotate(360deg); } }
@keyframes mt-sheen { 0%, 62% { background-position: 130% 0; } 100% { background-position: -30% 0; } }
@keyframes mt-roll { from { opacity: 0; transform: translateY(-55%); filter: blur(5px); } }
@keyframes mt-pulse { 50% { opacity: 0.3; } }
@keyframes mt-fall {
  0% { opacity: 0; transform: translate3d(0, 0, 0) rotate3d(1, 1, 0, 0deg); }
  10%, 82% { opacity: var(--o); }
  100% { opacity: 0; transform: translate3d(var(--dx), 112svh, 0) rotate3d(1, 1, 0, var(--r)); }
}

.mt-rise { animation: mt-rise 1.1s cubic-bezier(0.16, 1, 0.3, 1) var(--d, 0ms) backwards; }
.mt-fade { animation: mt-fade 2.4s ease-out var(--d, 0ms) backwards; }
.mt-curtain {
  position: absolute; left: 0; right: 0; height: 50%; z-index: 40; pointer-events: none;
  background: var(--ci-night); transform: scaleY(0);
  animation: mt-curtain 1.6s cubic-bezier(0.7, 0, 0.2, 1) 0.15s backwards;
}
.mt-curtain-top { top: 0; transform-origin: top; border-bottom: 1px solid rgba(224, 176, 74, 0.55); }
.mt-curtain-bottom { bottom: 0; transform-origin: bottom; border-top: 1px solid rgba(224, 176, 74, 0.55); }
.mt-bloom {
  position: absolute; inset: 0; transform-origin: 50% 24%;
  background: radial-gradient(ellipse 95% 46% at 50% 24%, rgba(107, 16, 36, 0.9) 0%, rgba(107, 16, 36, 0.28) 48%, transparent 76%);
  animation: mt-bloom 2.8s cubic-bezier(0.16, 1, 0.3, 1) 0.3s backwards;
}
@media (min-width: 1024px) {
  .mt-bloom {
    transform-origin: 72% 47%;
    background: radial-gradient(ellipse 52% 64% at 72% 47%, rgba(107, 16, 36, 0.9) 0%, rgba(107, 16, 36, 0.28) 48%, transparent 76%);
  }
}
.mt-dial { animation: mt-dial 2s cubic-bezier(0.16, 1, 0.3, 1) 0.6s backwards; }
.mt-logo { animation: mt-logo 1.6s cubic-bezier(0.16, 1, 0.3, 1) 0.9s backwards; }
.mt-float { animation: mt-float 7s ease-in-out infinite; }
.mt-spin { animation: mt-spin 150s linear infinite; }
.mt-spin-back { animation: mt-spin 220s linear infinite reverse; }
.mt-sheen {
  -webkit-mask: url(${LOGO_SRC}) center / contain no-repeat;
  mask: url(${LOGO_SRC}) center / contain no-repeat;
  background: linear-gradient(105deg, transparent 42%, rgba(255, 242, 206, 0.6) 50%, transparent 58%) 130% 0 / 300% 100% no-repeat;
  animation: mt-sheen 6.5s ease-in-out 2.8s infinite;
}
.mt-roll { animation: mt-roll 0.55s cubic-bezier(0.16, 1, 0.3, 1) backwards; }
.mt-pulse { animation: mt-pulse 2s ease-in-out infinite; }
.mt-fleck {
  position: absolute; top: -6%; width: var(--w); height: calc(var(--w) * 0.45);
  background: var(--c); opacity: 0;
  animation: mt-fall var(--t) linear var(--dl) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .mt-stage *, .mt-stage *::before, .mt-stage *::after { animation: none !important; transition: none !important; }
  .mt-fleck { display: none; }
}
`

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties

const TITLE_LINES = [
  ["ΚΑΠΟΙΑ", "ΜΥΣΤΙΚΑ"],
  ["ΑΞΙΖΟΥΝ", "ΤΗΝ", "ΑΝΑΜΟΝΗ"],
]
const TITLE_ACCENT = "ΑΝΑΜΟΝΗ"

const FLECKS = [
  { x: 4, w: 9, t: 19, dl: -3, dx: 46, r: 620, c: "var(--ci-gold)", o: 0.55 },
  { x: 11, w: 6, t: 24, dl: -14, dx: -30, r: -480, c: "var(--ci-cream)", o: 0.35 },
  { x: 19, w: 8, t: 17, dl: -8, dx: 24, r: 540, c: "var(--ci-uv)", o: 0.5 },
  { x: 27, w: 5, t: 27, dl: -21, dx: -52, r: 700, c: "var(--ci-gold)", o: 0.4 },
  { x: 36, w: 10, t: 21, dl: -11, dx: 38, r: -560, c: "var(--ci-gold)", o: 0.5 },
  { x: 44, w: 6, t: 25, dl: -5, dx: -18, r: 460, c: "var(--ci-cream)", o: 0.3 },
  { x: 52, w: 7, t: 18, dl: -16, dx: 60, r: -640, c: "var(--ci-uv)", o: 0.45 },
  { x: 61, w: 9, t: 23, dl: -1, dx: -44, r: 520, c: "var(--ci-gold)", o: 0.55 },
  { x: 68, w: 5, t: 28, dl: -19, dx: 26, r: -700, c: "var(--ci-cream)", o: 0.35 },
  { x: 75, w: 8, t: 20, dl: -9, dx: -36, r: 600, c: "var(--ci-gold)", o: 0.45 },
  { x: 82, w: 6, t: 26, dl: -24, dx: 48, r: -500, c: "var(--ci-uv)", o: 0.5 },
  { x: 89, w: 10, t: 22, dl: -13, dx: -58, r: 660, c: "var(--ci-gold)", o: 0.5 },
  { x: 95, w: 6, t: 18, dl: -6, dx: -22, r: -580, c: "var(--ci-cream)", o: 0.3 },
  { x: 57, w: 5, t: 30, dl: -27, dx: 34, r: 480, c: "var(--ci-gold)", o: 0.4 },
]

const RINGS = [248, 340, 440, 548]

function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="mt-bloom" />
      {FLECKS.map((f, i) => (
        <span
          key={i}
          className="mt-fleck"
          style={
            {
              left: `${f.x}%`,
              "--w": `${f.w}px`,
              "--t": `${f.t}s`,
              "--dl": `${f.dl}s`,
              "--dx": `${f.dx}px`,
              "--r": `${f.r}deg`,
              "--c": f.c,
              "--o": f.o,
            } as CSSProperties
          }
        />
      ))}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, transparent 52%, rgba(0, 0, 0, 0.6) 100%)" }}
      />
    </div>
  )
}

/**
 * The site mark inside a compass that keeps time: sixty ticks stand for the seconds left in the
 * current minute, and a bright marker walks round them clockwise, like a second hand, as they go out.
 */
function Dial({ left }: { left: number | null }) {
  const second = left === null ? null : left % 60
  return (
    <div aria-hidden="true" className="relative aspect-square w-[var(--mt-d)]">
      <div
        className="mt-fade pointer-events-none absolute left-1/2 top-1/2 size-[300%] -translate-x-1/2 -translate-y-1/2"
        style={delay(400)}
      >
        <svg viewBox="-600 -600 1200 1200" fill="none" stroke="var(--ci-gold)" className="absolute inset-0 size-full">
          {RINGS.map((r) => (
            <circle key={r} r={r} strokeOpacity="0.09" />
          ))}
          <path d="M-600 0H600M0 -600V600" strokeOpacity="0.06" />
        </svg>
        <div className="mt-spin absolute inset-0">
          <svg viewBox="-600 -600 1200 1200" fill="none" stroke="var(--ci-gold)" className="size-full">
            <circle r="292" strokeOpacity="0.5" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 15" />
          </svg>
        </div>
        <div className="mt-spin-back absolute inset-0">
          <svg viewBox="-600 -600 1200 1200" fill="none" stroke="var(--ci-gold)" className="size-full">
            <circle r="392" strokeOpacity="0.16" strokeDasharray="70 34" />
          </svg>
        </div>
      </div>

      <div className="mt-dial absolute inset-0">
        <svg viewBox="-200 -200 400 400" fill="none" className="size-full overflow-visible">
          <circle r="199" stroke="var(--ci-gold)" strokeOpacity="0.28" />
          {Array.from({ length: 60 }, (_, i) => {
            const major = i % 5 === 0
            const lit = second !== null && (60 - i) % 60 < second
            return (
              <line
                key={i}
                y1={major ? -178 : -185}
                y2={-195}
                transform={`rotate(${i * 6})`}
                stroke="var(--ci-gold)"
                strokeWidth={major ? 2.4 : 1.4}
                strokeLinecap="round"
                style={{ opacity: lit ? 0.9 : 0.18, transition: "opacity 0.6s ease" }}
              />
            )
          })}
          {left !== null && left > 0 && (
            <g
              style={{
                transform: `rotate(${(1 - left) * 6}deg)`,
                transformBox: "view-box",
                transformOrigin: "0px 0px",
                transition: "transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              <circle cy="-207" r="9" fill="var(--ci-cream)" fillOpacity="0.16" />
              <circle cy="-207" r="3.6" fill="var(--ci-cream)" />
            </g>
          )}
        </svg>
      </div>

      <div className="mt-logo absolute inset-[13%]">
        <div className="mt-float relative size-full">
          <Image
            src={LOGO_SRC}
            alt=""
            width={590}
            height={720}
            priority
            sizes="(min-width: 1024px) 340px, 220px"
            className="size-full object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.6)]"
          />
          <span className="mt-sheen absolute inset-0" />
        </div>
      </div>
    </div>
  )
}

function Digit({ char }: { char: string }) {
  return (
    <span className="relative inline-block h-[1.08em] w-[0.54em] overflow-hidden">
      <span key={char} className="mt-roll absolute inset-0 flex items-center justify-center">
        {char}
      </span>
    </span>
  )
}

const UNITS = [
  { size: 86400, wrap: Infinity, one: "ΜΕΡΑ", many: "ΜΕΡΕΣ", spokenOne: "μέρα", spokenMany: "μέρες" },
  { size: 3600, wrap: 24, one: "ΩΡΑ", many: "ΩΡΕΣ", spokenOne: "ώρα", spokenMany: "ώρες" },
  { size: 60, wrap: 60, one: "ΛΕΠΤΟ", many: "ΛΕΠΤΑ", spokenOne: "λεπτό", spokenMany: "λεπτά" },
  { size: 1, wrap: 60, one: "ΔΕΥΤ.", many: "ΔΕΥΤ.", spokenOne: "δευτερόλεπτο", spokenMany: "δευτερόλεπτα" },
] as const

function Countdown({ left }: { left: number | null }) {
  const values = UNITS.map((u) => (left === null ? null : Math.floor(left / u.size) % u.wrap))
  const spoken =
    left === null
      ? ""
      : UNITS.slice(0, 3)
          .map((u, i) => `${values[i]} ${values[i] === 1 ? u.spokenOne : u.spokenMany}`)
          .join(", ")

  return (
    <div role="timer" aria-label="Χρόνος που απομένει" className="w-full max-w-md">
      <p className="sr-only">{spoken}</p>
      <div aria-hidden="true" className="grid grid-cols-4 gap-2 sm:gap-3">
        {UNITS.map((u, i) => {
          const value = values[i]
          const text = value === null ? "––" : String(value).padStart(2, "0")
          return (
            <div
              key={u.many}
              className="mt-rise flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--ci-gold)]/30 bg-[var(--ci-wine)]/35 px-1 pb-3 pt-3.5 backdrop-blur-sm sm:gap-2 sm:pb-4 sm:pt-5"
              style={delay(1950 + i * 110)}
            >
              <span className="flex font-sans text-[2.5rem] font-black leading-none tabular-nums text-[var(--ci-cream)] sm:text-6xl">
                {Array.from(text).map((char, n) => (
                  <Digit key={n} char={char} />
                ))}
              </span>
              <span className="font-sans text-[11px] font-bold tracking-[0.22em] text-[var(--ci-gold)]">
                {value === 1 ? u.one : u.many}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function MaintenanceScreen() {
  const tapsRef = useRef<number[]>([])
  const shownRef = useRef(false)
  const previousLeft = useRef<number | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((REOPENING.at - Date.now()) / 1000)))
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (shownRef.current) return
    shownRef.current = true
    track(EV.maintenanceShown, { hoursLeft: Math.max(0, Math.round((REOPENING.at - Date.now()) / 3_600_000)) })
  }, [])

  useEffect(() => {
    if (left === 0 && previousLeft.current !== null && previousLeft.current > 0) {
      track(EV.maintenanceCountdown, { action: "zero" })
    }
    previousLeft.current = left
  }, [left])

  function handleTap() {
    if (revealed) return
    const now = Date.now()
    tapsRef.current = [...tapsRef.current, now].filter((t) => now - t < REVEAL_WINDOW_MS)
    if (tapsRef.current.length >= REVEAL_TAPS) {
      tapsRef.current = []
      setRevealed(true)
      track(EV.maintenanceAdmin, { action: "reveal" })
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage(null)
    try {
      const verdict = await checkMaintenanceLogin(email)
      if (verdict === "denied") {
        track(EV.maintenanceAdmin, { action: "denied" })
        setMessage("Η σύνδεση δεν είναι διαθέσιμη όσο διαρκεί η συντήρηση.")
        return
      }
      const { error } = await signIn.email({ email: email.trim(), password })
      if (error) {
        track(EV.maintenanceAdmin, { action: "wrong" })
        setMessage("Λάθος email ή κωδικός.")
        return
      }
      track(EV.maintenanceAdmin, { action: "signed_in" })
      window.location.reload()
    } catch {
      track(EV.maintenanceAdmin, { action: "error" })
      setMessage("Κάτι πήγε στραβά. Δοκίμασε ξανά.")
    } finally {
      setBusy(false)
    }
  }

  const over = left === 0
  const field =
    "w-full rounded-xl border border-[var(--ci-cream)]/15 bg-[var(--ci-night)]/70 px-4 py-3 font-sans text-sm text-[var(--ci-cream)] outline-none placeholder:text-[var(--ci-cream)]/40 focus:border-[var(--ci-gold)]/60 focus:ring-1 focus:ring-[var(--ci-gold)]/40"

  return (
    <div
      style={{ ...SITE_PALETTE, ...PALETTE }}
      className="mt-stage relative isolate flex min-h-svh flex-col overflow-clip bg-[var(--ci-night)] font-sans text-[var(--ci-cream)] selection:bg-[var(--ci-gold)] selection:text-[var(--ci-night)]"
    >
      <style>{MAINT_CSS}</style>
      <Backdrop />

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-6 px-5 pb-6 pt-8 sm:gap-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:py-10">
        <div className="flex justify-center lg:order-2">
          <Dial left={left} />
        </div>

        <div className="flex flex-col items-center gap-5 text-center sm:gap-6 lg:order-1 lg:items-start lg:text-left">
          <p
            className="mt-rise flex items-center gap-3 font-sans text-[11px] font-bold uppercase tracking-[0.32em] text-[var(--ci-gold)] sm:text-xs sm:tracking-[0.4em]"
            style={delay(1200)}
          >
            <span aria-hidden="true" className="hidden h-px w-8 bg-[var(--ci-gold)]/60 lg:block" />
            The Hunt
          </p>

          <div className="w-full [container-type:inline-size]">
            <h1
              onClick={handleTap}
              className="cursor-default select-none font-sans text-[length:clamp(1.25rem,9.2cqw,3.5rem)] font-black leading-[1] tracking-tight text-[var(--ci-cream)] lg:leading-[0.95]"
            >
              {TITLE_LINES.map((line, l) => (
                <span key={l} className="block whitespace-nowrap">
                  {line.map((word, w) => (
                    <Fragment key={word}>
                      {w > 0 && " "}
                      <span
                        className={`mt-rise inline-block ${word === TITLE_ACCENT ? "text-[var(--ci-gold)]" : ""}`}
                        style={delay(1350 + (l * TITLE_LINES[0].length + w) * 90)}
                      >
                        {word}
                      </span>
                    </Fragment>
                  ))}
                </span>
              ))}
            </h1>
          </div>

          {over ? (
            <div className="mt-rise flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-[var(--ci-gold)]/35 bg-[var(--ci-wine)]/45 px-5 py-6 lg:items-start">
              <p className="font-sans text-3xl font-black leading-none text-[var(--ci-gold)] sm:text-4xl">Η ΩΡΑ ΕΦΤΑΣΕ</p>
              <p className="font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/80">
                Ο γρίφος της αφίσας ανοίγει. Ανανέωσε τη σελίδα για να μπεις.
              </p>
              <button
                type="button"
                data-track="maintenance-refresh"
                onClick={() => {
                  track(EV.maintenanceCountdown, { action: "refresh" })
                  window.location.reload()
                }}
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-[var(--ci-gold)] px-6 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--ci-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)] active:scale-[0.98]"
              >
                <RotateCw className="size-4" aria-hidden="true" />
                Ανανέωση
              </button>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-3 lg:items-start">
              <p
                className="mt-rise font-sans text-xs font-bold uppercase tracking-[0.28em] text-[var(--ci-cream)]/60"
                style={delay(1850)}
              >
                Ο γρίφος της αφίσας ανοίγει σε
              </p>
              <Countdown left={left} />
              <p
                className="mt-rise flex items-center gap-3 font-serif text-lg font-bold text-[var(--ci-cream)] sm:text-xl"
                style={delay(2550)}
              >
                <span aria-hidden="true" className="h-px w-6 bg-[var(--ci-gold)]/60 sm:w-10" />
                {REOPENING.label}
                <span aria-hidden="true" className="h-px w-6 bg-[var(--ci-gold)]/60 sm:w-10 lg:hidden" />
              </p>
            </div>
          )}

          {revealed && (
            <form
              onSubmit={handleSubmit}
              className="mt-rise flex w-full max-w-xs flex-col gap-2 rounded-2xl border border-[var(--ci-gold)]/30 bg-[var(--ci-wine)]/35 p-3 text-left backdrop-blur-sm"
            >
              <label className="sr-only" htmlFor="maint-email">
                Email
              </label>
              <input
                id="maint-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className={field}
              />
              <label className="sr-only" htmlFor="maint-password">
                Κωδικός
              </label>
              <input
                id="maint-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Κωδικός"
                className={field}
              />
              <button
                type="submit"
                disabled={busy}
                data-track="maintenance-admin-sign-in"
                className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--ci-gold)] px-4 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--ci-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LogIn className="size-4" aria-hidden="true" />}
                Σύνδεση
              </button>
              {message && (
                <p role="alert" className="pt-1 text-center font-sans text-sm text-[var(--ci-cream)]">
                  {message}
                </p>
              )}
            </form>
          )}
        </div>
      </main>

      <footer
        className="mt-rise relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center gap-2 px-5 pb-6 sm:flex-row sm:justify-between sm:px-8 sm:pb-8"
        style={delay(2900)}
      >
        <p
          onClick={handleTap}
          className="flex cursor-default select-none items-center gap-2.5 font-sans text-sm text-[var(--ci-cream)]/55"
        >
          <span aria-hidden="true" className="mt-pulse size-2 rounded-full bg-[var(--ci-gold)]" />
          Υπό συντήρηση
          <span aria-hidden="true" className="text-[var(--ci-cream)]/25">
            ·
          </span>
          <span lang="en">Under maintenance</span>
        </p>
        <a
          href={INSTAGRAM.href}
          target="_blank"
          rel="noopener noreferrer"
          data-track="maintenance-instagram"
          onClick={() => track(EV.landing6Social, { network: "instagram", where: "maintenance" })}
          className="inline-flex h-11 items-center gap-2 rounded-full px-3 font-sans text-sm font-bold text-[var(--ci-cream)]/75 transition hover:text-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
        >
          <Instagram className="size-4 text-[var(--ci-gold)]" aria-hidden="true" />
          {INSTAGRAM.handle}
        </a>
      </footer>

      <div aria-hidden="true" className="mt-curtain mt-curtain-top" />
      <div aria-hidden="true" className="mt-curtain mt-curtain-bottom" />
    </div>
  )
}
