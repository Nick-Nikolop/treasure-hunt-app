"use client"

import { motion, useReducedMotion } from "framer-motion"
import { Clock, Instagram } from "lucide-react"
import { useEffect, useRef } from "react"
import { Frame } from "@/components/landing6/ornaments"
import { CIPHER_CHARS } from "@/lib/carnival-intro/poster"
import { EASE } from "./palette"

const FLIP_STEP = 0.09
const FLIP_DURATION = 0.7
/** Room left under the fixed top bar when the reveal scrolls into place. */
const TOP_GAP = 88

function wordsOf(text: string): string[][] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleUpperCase("el-GR")
    .split(/\s+/)
    .map((w) => [...w.replace(/[^\p{L}\p{N}]/gu, "")])
    .filter((w) => w.length > 0)
}

/** Each letter of the message flips up from the cipher letter printed in the same place on the invitation. */
function pairUp(text: string) {
  let i = 0
  return wordsOf(text).map((word) =>
    word.map((plain) => {
      const pair = { cipher: CIPHER_CHARS[i % CIPHER_CHARS.length] ?? "", plain }
      i += 1
      return pair
    }),
  )
}

/** Exact completion moment in Kalamata time, to the second. */
export function formatSolvedAt(iso: string): string {
  const d = new Date(iso)
  const day = d.toLocaleDateString("el-GR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Athens" })
  const time = d.toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Europe/Athens" })
  return `${day} · ${time}`
}

/** Breaks the phrase into two lines with letter counts as even as possible. */
function splitInTwo<T>(words: T[][], total: number): T[][][] {
  if (words.length < 2) return [words]
  let best = 1
  let bestGap = Infinity
  let count = 0
  for (let i = 0; i < words.length - 1; i++) {
    count += words[i].length
    const gap = Math.abs(count - total / 2)
    if (gap < bestGap) {
      bestGap = gap
      best = i + 1
    }
  }
  return [words.slice(0, best), words.slice(best)]
}

function FlipTile({ cipher, plain, delay, reduce }: { cipher: string; plain: string; delay: number; reduce: boolean }) {
  const face =
    "absolute inset-0 flex items-center justify-center rounded-md font-serif font-bold [backface-visibility:hidden] [-webkit-backface-visibility:hidden]"
  return (
    <span className="relative block h-12 w-8 [perspective:600px] sm:h-[4.5rem] sm:w-12 lg:h-20 lg:w-[3.25rem]">
      <motion.span
        className="relative block size-full [transform-style:preserve-3d]"
        initial={{ rotateX: reduce ? 180 : 0 }}
        animate={{ rotateX: 180 }}
        transition={reduce ? { duration: 0 } : { duration: FLIP_DURATION, delay, ease: EASE }}
      >
        <span
          aria-hidden="true"
          className={`${face} border border-[var(--ci-cream)]/10 bg-[var(--ci-cream)]/[0.04] text-2xl text-[var(--ci-cream)]/35 sm:text-3xl`}
        >
          {cipher}
        </span>
        <span
          className={`${face} border border-[var(--ci-gold)]/70 text-3xl text-[var(--ci-night)] shadow-[0_10px_30px_-10px_rgba(224,176,74,0.7)] [transform:rotateX(180deg)] sm:text-4xl lg:text-5xl`}
          style={{ background: "linear-gradient(180deg, #f3d48a 0%, var(--ci-gold) 48%, #b9852f 52%, #d9a845 100%)" }}
        >
          {plain}
        </span>
      </motion.span>
    </span>
  )
}

/** A short burst of embers from the middle of the tiles once the last letter lands. */
function EmberBurst({ at }: { at: number }) {
  const embers = Array.from({ length: 22 }, (_, i) => {
    const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.21
    const dist = 170 + ((i * 53) % 140)
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.6, size: 3 + (i % 3) * 1.5, delay: at + (i % 5) * 0.04 }
  })
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {embers.map((e, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-[var(--ci-gold)] shadow-[0_0_10px_2px_rgba(224,176,74,0.7)]"
          style={{ width: e.size, height: e.size, marginLeft: -e.size / 2, marginTop: -e.size / 2 }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: e.x, y: e.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
          transition={{ duration: 1.4, delay: e.delay, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </span>
  )
}

export function PhraseReveal({
  text,
  solvedAt,
  instagram,
  autoScroll = false,
}: {
  text: string
  solvedAt?: string | null
  /** The Instagram username the player gave, shown on the contact card. */
  instagram?: string | null
  /** Just solved on this visit: bring the whole card into view before the letters flip. */
  autoScroll?: boolean
}) {
  const reduce = useReducedMotion() ?? false
  const ref = useRef<HTMLDivElement>(null)
  const words = pairUp(text)
  const total = words.reduce((n, w) => n + w.length, 0)
  const flipStart = autoScroll ? 1 : 0.5
  const settled = reduce ? 0 : flipStart + total * FLIP_STEP + FLIP_DURATION
  const lines = splitInTwo(words, total)
  const handle = instagram?.replace(/^@+/, "").trim()

  useEffect(() => {
    if (!autoScroll) return
    // Two frames so the form has been swapped out and the card has its final height before measuring.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        const el = ref.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const room = window.innerHeight - rect.height
        const offset = room > TOP_GAP * 2 ? room / 2 : TOP_GAP
        window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - offset), behavior: reduce ? "auto" : "smooth" })
      })
    })
    return () => cancelAnimationFrame(raf)
  }, [autoScroll, reduce])

  let index = 0
  return (
    <motion.div
      ref={ref}
      id="ci-reveal"
      role="status"
      aria-label={`Το μήνυμα: ${text}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: EASE }}
      className="relative w-full max-w-5xl overflow-hidden bg-[var(--ci-ash)] p-2 shadow-[0_40px_120px_-40px_rgba(224,176,74,0.45)]"
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: reduce ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.6, delay: Math.max(0, settled - 0.4), ease: EASE }}
        style={{ background: "radial-gradient(ellipse 60% 45% at 50% 34%, rgba(224,176,74,0.24), transparent 70%)" }}
      />
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[34%] size-[140%] -translate-x-1/2 -translate-y-1/2 sm:size-[110%]"
          initial={{ opacity: 0, rotate: 0 }}
          animate={{ opacity: 0.55, rotate: 360 }}
          transition={{ opacity: { duration: 2, delay: settled - 0.2 }, rotate: { duration: 90, repeat: Infinity, ease: "linear" } }}
          style={{
            background:
              "repeating-conic-gradient(from 0deg, rgba(224,176,74,0.10) 0deg 4deg, transparent 4deg 18deg)",
            maskImage: "radial-gradient(circle, black 0%, transparent 55%)",
            WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 55%)",
          }}
        />
      )}

      <div className="relative flex flex-col items-center gap-9 border border-[var(--ci-gold)]/40 px-5 py-12 text-center sm:gap-10 sm:px-10 sm:py-12">
        <Frame className="opacity-70" />

        <div className="flex flex-col items-center gap-3">
          <span className="font-sans text-xs font-bold uppercase tracking-[0.42em] text-[var(--ci-gold)]">Το μήνυμα άνοιξε</span>
          <span aria-hidden="true" className="flex items-center gap-2">
            <span className="h-px w-10 bg-[var(--ci-gold)]/40" />
            <span className="size-1.5 rotate-45 bg-[var(--ci-gold)]" />
            <span className="h-px w-10 bg-[var(--ci-gold)]/40" />
          </span>
        </div>

        <p aria-hidden="true" className="relative flex flex-col items-center gap-3">
          {!reduce && <EmberBurst at={settled - 0.25} />}
          {lines.map((line, l) => (
            <span key={l} className="flex flex-wrap items-center justify-center gap-x-3 gap-y-3 sm:gap-x-6">
              {line.map((word, w) => (
                <span key={w} className="flex gap-0.5 sm:gap-1.5">
                  {word.map((pair) => {
                    const i = index
                    index += 1
                    return <FlipTile key={i} delay={flipStart + i * FLIP_STEP} cipher={pair.cipher} plain={pair.plain} reduce={reduce} />
                  })}
                </span>
              ))}
            </span>
          ))}
        </p>

        <motion.div
          className="flex w-full max-w-3xl flex-col items-center gap-8"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: settled, ease: EASE }}
        >
          <div className="flex flex-col items-center gap-4">
            <p className="max-w-[24ch] text-balance font-serif text-3xl italic leading-tight text-[var(--ci-cream)] sm:max-w-[32ch] sm:text-5xl">
              Περίμενε να μάθεις αν ήσουν ο πρώτος.
            </p>
            <p className="max-w-[46ch] text-pretty font-sans text-base leading-relaxed text-[var(--ci-cream)]/75 sm:text-lg">
              Η ομάδα μας θα επικοινωνήσει μαζί σου μέσω Instagram.
            </p>
          </div>

          <div className="grid w-full gap-3 sm:grid-cols-2 sm:gap-4">
            {solvedAt && (
              <div className="flex items-center gap-4 border border-[var(--ci-gold)]/35 bg-[var(--ci-night)]/60 px-5 py-4 text-left">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--ci-gold)]/50 text-[var(--ci-gold)]">
                  <Clock className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-sans text-[11px] font-bold uppercase tracking-[0.32em] text-[var(--ci-gold)]">Ολοκλήρωση</span>
                  <time dateTime={solvedAt} className="font-sans text-[15px] font-bold leading-snug tabular-nums text-[var(--ci-cream)] sm:text-base">
                    {formatSolvedAt(solvedAt)}
                  </time>
                </span>
              </div>
            )}
            <div
              className={`flex items-center gap-4 border border-[var(--ci-gold)]/35 bg-[var(--ci-night)]/60 px-5 py-4 text-left ${solvedAt ? "" : "sm:col-span-2 sm:mx-auto sm:w-1/2"}`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--ci-gold)] text-[var(--ci-night)]">
                <Instagram className="size-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-sans text-[11px] font-bold uppercase tracking-[0.32em] text-[var(--ci-gold)]">Θα σου γράψουμε</span>
                <span className="truncate font-sans text-[15px] font-bold leading-snug text-[var(--ci-cream)] sm:text-base">
                  {handle ? `@${handle}` : "Στο Instagram σου"}
                </span>
              </span>
            </div>
          </div>

          <p className="font-sans text-sm leading-relaxed text-[var(--ci-cream)]/50">Κράτησέ το για τον εαυτό σου.</p>
        </motion.div>
      </div>

      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute right-8 top-8 hidden size-24 items-center justify-center rounded-full border-2 border-[var(--ci-gold)]/70 bg-[var(--ci-ash)] font-sans text-[10px] font-bold uppercase leading-tight tracking-[0.2em] text-[var(--ci-gold)] sm:flex"
        initial={reduce ? false : { opacity: 0, scale: 1.8, rotate: -24 }}
        animate={{ opacity: 0.9, scale: 1, rotate: -12 }}
        transition={{ duration: 0.35, delay: settled + 0.3, ease: [0.2, 1.6, 0.4, 1] }}
      >
        <span className="absolute inset-1.5 rounded-full border border-[var(--ci-gold)]/50" />
        Λύθηκε
      </motion.span>
    </motion.div>
  )
}
