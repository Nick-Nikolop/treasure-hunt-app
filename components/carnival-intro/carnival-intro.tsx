"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Flame, KeyRound, NotebookPen, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { recordGtaStep, resetCarnivalCooldown, saveCarnivalNotes } from "@/app/gta-giveaway/actions"
import { CROWN_INTRO_BAR, PALETTE as SITE_PALETTE } from "@/components/landing6/data"
import { Footer } from "@/components/landing6/footer"
import { RoseDivider } from "@/components/landing6/ornaments"
import { QuestButton, QuestRule } from "@/components/landing6/quest-button"
import { Topbar } from "@/components/landing6/topbar"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { KEY_LIMIT, type KeyQuota } from "@/lib/carnival-intro/limits"
import { CIPHER_LETTERS, INK_TOTAL } from "@/lib/carnival-intro/poster"
import { AuthGate } from "./auth-gate"
import { ResetConfirm } from "./reset-confirm"
import { CipherBoard } from "./cipher-board"
import { buzz } from "./haptics"
import { KeyCheck, type KeyState } from "./key-check"
import { MobileDock, type DockStep } from "./mobile-dock"
import { Notebook, NOTES_MAX } from "./notebook"
import { EASE, PALETTE } from "./palette"
import { PosterStand } from "./poster-stand"
import { PhraseCheck, type PhraseState } from "./phrase-check"
import { PosterViewer } from "./poster-viewer"

const STORAGE_KEY = "thehunt:carnival-intro:v4"

interface Saved {
  found: number[]
  key: KeyState
  notes: string
  guesses: string[]
  phrase: PhraseState
}

const blankGuesses = () => Array.from({ length: CIPHER_LETTERS }, () => "")
const EMPTY: Saved = {
  found: [],
  key: { attempts: 0, tried: [], solved: false },
  notes: "",
  guesses: blankGuesses(),
  phrase: { attempts: 0, solved: false },
}

function load(): Saved {
  try {
    const p = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null
    if (!p) return { ...EMPTY, guesses: blankGuesses() }
    const found = Array.isArray(p.found) ? p.found.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < INK_TOTAL) : []
    const k = p.key
    const g = Array.isArray(p.guesses) ? p.guesses : []
    const keyValue = typeof k?.value === "string" ? k.value.slice(0, 64) : ""
    const ph = p.phrase
    return {
      found: [...new Set(found)],
      key: {
        attempts: typeof k?.attempts === "number" ? k.attempts : 0,
        tried: Array.isArray(k?.tried) ? k.tried.filter((t): t is string => typeof t === "string").slice(0, 8) : [],
        solved: k?.solved === true && !!keyValue,
        value: keyValue || undefined,
      },
      notes: typeof p.notes === "string" ? p.notes.slice(0, NOTES_MAX) : "",
      guesses: Array.from({ length: CIPHER_LETTERS }, (_, i) => (typeof g[i] === "string" ? g[i].slice(0, 1) : "")),
      phrase: {
        attempts: typeof ph?.attempts === "number" ? ph.attempts : 0,
        solved: ph?.solved === true && k?.solved === true && !!keyValue,
        text: typeof ph?.text === "string" ? ph.text.slice(0, 120) : undefined,
      },
    }
  } catch {
    return { ...EMPTY, guesses: blankGuesses() }
  }
}

function Section({ id, kicker, title, lead, children }: { id: string; kicker: string; title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <motion.section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-20 flex-col items-center gap-8 text-center sm:gap-10"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      <header className="flex max-w-[60ch] flex-col items-center gap-4">
        <RoseDivider className="mb-2" />
        <p className="font-sans text-xs font-bold uppercase tracking-[0.4em] text-[var(--ci-gold)]">{kicker}</p>
        <h2 id={`${id}-title`} className="text-balance font-serif text-[1.875rem] font-black leading-[1.15] text-[var(--ci-cream)] sm:text-4xl lg:text-5xl">
          {title}
        </h2>
        <div className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/70 sm:text-base">{lead}</div>
      </header>
      {children}
    </motion.section>
  )
}

/** Page-load entrance: each block rises out of a soft blur on a shared stagger. */
function Reveal({
  order,
  className,
  children,
  y = 22,
  scale = 1,
  rotate = 0,
}: {
  order: number
  className?: string
  children: ReactNode
  y?: number
  scale?: number
  rotate?: number
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y, scale, rotate, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: 0, filter: "blur(0px)" }}
      transition={{ duration: reduce ? 0.3 : 1, delay: reduce ? 0 : 0.15 + order * 0.12, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

function Divider() {
  return <RoseDivider wide className="mx-auto" />
}

export interface CarnivalAccount {
  quota: KeyQuota
  notes: string
  /** Server-side giveaway progress, so it follows the account across devices. */
  progress: { marks: number[]; posterSeen: boolean; keyValue: string | null; solved: boolean; phrase?: string } | null
}

/** Folds the account's saved progress into the device copy; local marks found before signing in are sent up. */
function mergeAccount(local: Saved, progress: NonNullable<CarnivalAccount["progress"]>): Saved {
  const merged = { ...local, found: [...new Set([...progress.marks, ...local.found])] }
  for (const mark of local.found) {
    if (!progress.marks.includes(mark)) recordGtaStep("mark", mark).catch(() => {})
  }
  if (progress.keyValue) merged.key = { ...local.key, solved: true, value: progress.keyValue }
  if (progress.solved && progress.keyValue) merged.phrase = { ...local.phrase, solved: true, text: progress.phrase || local.phrase.text }
  return merged
}

export function CarnivalIntro({ account, isAdmin = false }: { account: CarnivalAccount | null; isAdmin?: boolean }) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [gate, setGate] = useState<"key" | "phrase" | null>(null)
  const syncedNotes = useRef<string | null>(null)
  const router = useRouter()
  const [resetOpen, setResetOpen] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [posterSeen, setPosterSeen] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const ctaRef = useRef<HTMLDivElement>(null)
  const keySolved = saved?.key.solved === true
  const wasSolved = useRef<boolean | null>(null)

  useEffect(() => {
    if (!saved) return
    if (wasSolved.current === false && keySolved) {
      window.setTimeout(() => document.getElementById("ci-decrypt")?.scrollIntoView({ behavior: "smooth", block: "start" }), 1400)
    }
    wasSolved.current = keySolved
  }, [saved, keySolved])

  useEffect(() => {
    let local = load()
    if (account?.progress) {
      local = mergeAccount(local, account.progress)
      if (account.progress.posterSeen) setPosterSeen(true)
    }
    if (account) {
      // The account copy wins; notes written before signing in move into the account once.
      syncedNotes.current = account.notes
      if (account.notes) local.notes = account.notes
    }
    setSaved(local)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const notes = saved?.notes
  useEffect(() => {
    if (!account || notes === undefined || notes === syncedNotes.current) return
    const id = window.setTimeout(() => {
      syncedNotes.current = notes
      saveCarnivalNotes(notes).catch(() => {
        syncedNotes.current = null
      })
    }, 800)
    return () => window.clearTimeout(id)
  }, [account, notes])

  useEffect(() => {
    if (!saved) return
    try {
      // Signed-in notes live in the account, so they are not left behind on a shared device.
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(account ? { ...saved, notes: "" } : saved))
    } catch {
      // Private mode or full storage: progress just won't survive a refresh.
    }
  }, [saved])

  useEffect(() => {
    const el = ctaRef.current
    if (!el || !saved) return
    const io = new IntersectionObserver(([entry]) => setPastHero(!entry.isIntersecting && entry.boundingClientRect.top < 0), {
      threshold: 0,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [saved])

  const step: DockStep = !saved
    ? 1
    : saved.phrase.solved
      ? 4
      : keySolved
        ? 3
        : saved.found.length > 0 || posterSeen
          ? 2
          : 1

  const openPoster = () => {
    setPosterSeen(true)
    setViewer(true)
    if (account) recordGtaStep("poster").catch(() => {})
  }

  const lanternSaved = useRef(false)
  const onLantern = () => {
    if (!account || lanternSaved.current) return
    lanternSaved.current = true
    recordGtaStep("lantern").catch(() => {})
  }

  const goToKey = () => {
    document.getElementById("ci-lock")?.scrollIntoView({ behavior: "smooth", block: "center" })
    window.setTimeout(() => document.getElementById("ci-key")?.focus({ preventScroll: true }), 700)
  }

  const goToDecrypt = () => document.getElementById("ci-decrypt")?.scrollIntoView({ behavior: "smooth", block: "start" })

  const onFound = (index: number) => {
    setSaved((s) => {
      if (!s || s.found.includes(index)) return s
      return { ...s, found: [...s.found, index] }
    })
    buzz("found")
    track(EV.carnivalMarks, { mark: index, total: INK_TOTAL })
    if (account) recordGtaStep("mark", index).catch(() => {})
  }

  const openNotes = () => {
    setNotesOpen(true)
    track(EV.carnivalNotesOpen, { where: "page" })
  }

  const reset = () => {
    setResetOpen(false)
    setSaved({ ...EMPTY, guesses: blankGuesses() })
    if (!account) {
      track(EV.carnivalReset, { cooldownReset: false })
      return
    }
    resetCarnivalCooldown()
      .then((cleared) => {
        track(EV.carnivalReset, { cooldownReset: cleared })
        if (cleared) router.refresh()
      })
      .catch(() => track(EV.carnivalReset, { cooldownReset: false }))
  }

  const setNotes = (notes: string) => setSaved((s) => (s ? { ...s, notes } : s))

  return (
    <div
      style={{ ...SITE_PALETTE, ...PALETTE }}
      className="hunt-skin relative min-h-svh overflow-x-clip bg-[var(--ci-night)] font-sans text-[var(--ci-cream)] selection:bg-[var(--ci-gold)] selection:text-[var(--ci-night)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[120svh]"
        style={{ background: "radial-gradient(ellipse 45% 55% at 70% 42%, rgba(224,176,74,0.12) 0%, transparent 70%)" }}
      />

      <div className="relative" inert={viewer}>
        <Topbar
          config={CROWN_INTRO_BAR}
          tools={
            <button
              type="button"
              onClick={openNotes}
              aria-label="Σημειωματάριο"
              data-track="carnival-topbar-notes"
              className="inline-flex size-10 items-center justify-center gap-2 rounded-full border border-[var(--ci-cream)]/15 font-sans text-sm font-bold text-[var(--ci-cream)]/85 transition hover:border-[var(--ci-gold)]/60 hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)] xl:w-auto xl:px-4"
            >
              <NotebookPen className="size-4 text-[var(--ci-gold)]" aria-hidden="true" />
              <span className="hidden xl:inline">Σημειωματάριο</span>
            </button>
          }
        />

        <main className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-5 pb-16 sm:gap-36 sm:px-8 sm:pb-24">
          <section
            aria-labelledby="ci-title"
            className="grid items-center gap-8 pt-2 sm:gap-12 sm:pt-6 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-[auto_auto] lg:gap-x-10 lg:gap-y-7 lg:pt-0"
          >
            <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:self-end lg:text-left">
              <Reveal order={1}>
                <p className="flex items-center gap-3 font-sans text-[11px] font-bold uppercase tracking-[0.28em] text-[var(--ci-gold)] sm:text-xs sm:tracking-[0.4em]">
                  <span aria-hidden="true" className="hidden h-px w-8 bg-[var(--ci-gold)]/60 min-[400px]:block" />
                  The Hunt · GTA VI Giveaway
                  <span aria-hidden="true" className="hidden h-px w-8 bg-[var(--ci-gold)]/60 min-[400px]:block lg:hidden" />
                </p>
              </Reveal>
              <Reveal order={2} y={30}>
                <h1
                  id="ci-title"
                  className="max-w-[16ch] text-balance font-serif text-[2.25rem] font-black leading-[1.05] text-[var(--ci-cream)] sm:text-5xl lg:text-[clamp(3rem,5vw,4.25rem)]"
                >
                  Κάποια μυστικά πρέπει να τα <span className="italic text-[var(--ci-gold)]">κυνηγήσεις</span>
                </h1>
              </Reveal>
            </div>

            <Reveal order={3} y={48} scale={0.92} rotate={-3} className="flex justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-end lg:pr-6">
              <PosterStand onOpen={openPoster} />
            </Reveal>

            <div className="flex flex-col items-stretch gap-7 lg:items-start lg:self-start">
              <Reveal
                order={4}
                className="mx-auto flex max-w-[48ch] flex-col gap-4 text-center font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75 sm:text-base lg:mx-0 lg:text-left lg:text-lg"
              >
                <p className="text-pretty font-serif text-lg italic text-[var(--ci-cream)]/80 sm:text-xl">
                  Η πρόσκληση κρύβει κάτι που το μάτι δεν βλέπει. Στο κανονικό φως είναι απλώς μια πρόσκληση.
                </p>
                <p className="flex items-start gap-3 border border-[var(--ci-gold)]/30 bg-[var(--ci-ash)] px-4 py-3 text-left text-pretty text-[var(--ci-cream)]">
                  <Flame className="mt-1 size-4 shrink-0 text-[var(--ci-flame)] drop-shadow-[0_0_8px_rgba(255,160,80,0.8)]" aria-hidden="true" />
                  <span>
                    Άνοιξέ την, άναψε το <strong className="font-bold text-[var(--ci-flame)]">φανάρι</strong> και πέρνα το πάνω της.
                  </span>
                </p>
                <p className="text-pretty">Ό,τι άλλο χρειάζεσαι υπάρχει ήδη εκεί έξω. Κανείς δεν θα σου πει πού.</p>
              </Reveal>
              <Reveal order={5}>
                <div ref={ctaRef} className="mx-auto flex w-full max-w-sm flex-col gap-4 sm:max-w-xl lg:mx-0">
                  <QuestRule />
                  <div className="grid gap-3 sm:grid-cols-[1.35fr_1fr] sm:gap-4">
                  <QuestButton
                    rules={false}
                    block
                    href="#ci-invitation"
                    track="carnival-poster-open-cta"
                    onClick={(e) => {
                      e.preventDefault()
                      openPoster()
                    }}
                  >
                    Άνοιξε την πρόσκληση
                  </QuestButton>
                  <QuestButton
                    rules={false}
                    block
                    href="#ci-lock"
                    tone="ghost"
                    track="carnival-have-key"
                    onClick={(e) => {
                      e.preventDefault()
                      goToKey()
                    }}
                  >
                    <KeyRound className="size-4 text-[var(--ci-gold)] group-hover:text-[var(--ci-night)]" aria-hidden="true" />
                    Έχω κλειδί
                  </QuestButton>
                  </div>
                  <QuestRule flip />
                </div>
              </Reveal>
            </div>
          </section>

          <Section
            id="ci-message"
            kicker="Το μήνυμα"
            title="Ένα μήνυμα χωρίς νόημα... προς το παρόν."
            lead={<p>Αυτό είναι όλο κι όλο. Χωρίς το κλειδί δεν λέει τίποτα.</p>}
          >
            <CipherBoard guesses={[]} onGuesses={() => {}} locked />
          </Section>

          <Divider />

          <Section
            id="ci-lock"
            kicker="Η κλειδαριά"
            title="Βρήκες το κλειδί;"
            lead={<p>Γράψε το και δες αν ταιριάζει.{" "}
              <span className="underline decoration-[var(--ci-gold)] decoration-2 underline-offset-4">
                Έχεις {KEY_LIMIT} δοκιμές κάθε 4 ώρες,
              </span>{" "}
              οπότε σκέψου καλά πριν γράψεις.</p>}
          >
            <div className="w-full max-w-2xl">
              {saved && (
                <KeyCheck
                  state={saved.key}
                  onChange={(key) => setSaved((s) => (s ? { ...s, key } : s))}
                  quota={account?.quota ?? null}
                  onAuthNeeded={() => setGate("key")}
                />
              )}
            </div>
          </Section>

          {saved && keySolved && saved.key.value && (
            <>
              <Divider />
              <Section
                id="ci-decrypt"
                kicker="Η αποκρυπτογράφηση"
                title={saved.phrase.solved ? "Το διάβασες." : "Τι λέει τελικά;"}
                lead={
                  saved.phrase.solved ? (
                    <p>Αυτό ήταν το μήνυμα της πρόσκλησης.</p>
                  ) : (
                    <p>Γράψε κάτω από κάθε γράμμα αυτό που βρήκες.</p>
                  )
                }
              >
                {!saved.phrase.solved && (
                  <CipherBoard guesses={saved.guesses} onGuesses={(guesses) => setSaved((s) => (s ? { ...s, guesses } : s))} />
                )}
                <PhraseCheck
                  guesses={saved.guesses}
                  keyValue={saved.key.value}
                  state={saved.phrase}
                  onChange={(phrase) => setSaved((s) => (s ? { ...s, phrase } : s))}
                  onLocked={() => {
                    setSaved((s) => (s ? { ...s, key: { ...s.key, solved: false, value: undefined } } : s))
                    document.getElementById("ci-lock")?.scrollIntoView({ behavior: "smooth", block: "center" })
                  }}
                  onAuthNeeded={() => setGate("phrase")}
                />
              </Section>
            </>
          )}
        </main>

        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 pb-10 sm:flex-row sm:px-8">
          <p className="font-sans text-sm text-[var(--ci-cream)]/45">The Hunt · GTA VI Giveaway</p>
          {isAdmin && (
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-2 font-sans text-sm font-bold text-[var(--ci-cream)]/45 transition hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Ξεκίνα από την αρχή (admin)
          </button>
          )}
        </div>
        <div className="pb-28 lg:pb-0">
          <Footer />
        </div>
      </div>

      <AnimatePresence>
        {viewer && saved && (
          <PosterViewer found={saved.found} onFound={onFound} notes={saved.notes} onNotes={setNotes} notesSynced={!!account} onClose={() => setViewer(false)} onLantern={onLantern} />
        )}
      </AnimatePresence>

      <MobileDock
        visible={pastHero && !viewer && !notesOpen && !!saved}
        step={step}
        onPoster={() => {
          track(EV.carnivalDock, { action: "poster", step })
          openPoster()
        }}
        onKey={() => {
          track(EV.carnivalDock, { action: "key", step })
          goToKey()
        }}
        onDecrypt={() => {
          track(EV.carnivalDock, { action: "decrypt", step })
          goToDecrypt()
        }}
        onNotes={() => {
          track(EV.carnivalDock, { action: "notes", step })
          setNotesOpen(true)
        }}
      />

      <AnimatePresence>{notesOpen && saved && !viewer && <Notebook value={saved.notes} onChange={setNotes} synced={!!account} onClose={() => setNotesOpen(false)} />}</AnimatePresence>

      <AnimatePresence>{gate && <AuthGate step={gate} onClose={() => setGate(null)} />}</AnimatePresence>
      <AnimatePresence>{resetOpen && <ResetConfirm onConfirm={reset} onClose={() => setResetOpen(false)} />}</AnimatePresence>
    </div>
  )
}
