"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowDown, Flame, KeyRound, NotebookPen, RotateCcw, Target } from "lucide-react"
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
import { AUTH_PROMPT_CHARS, KEY_LIMIT, type KeyQuota } from "@/lib/carnival-intro/limits"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import { GiveawayPopupPreview } from "@/components/gta-giveaway/giveaway-popup"
import { AdminPreview, type AdminView } from "./admin-preview"
import { AFTER_AUTH_STORAGE, AuthGate } from "./auth-gate"
import { ResetConfirm } from "./reset-confirm"
import { CipherBoard } from "./cipher-board"
import { CrownCard, CrownPopup, crownPopupSeen, type CrownPopupTrigger } from "./crown-popup"
import { GuardScroll } from "./guard-scroll"
import { buzz } from "./haptics"
import { MobileDock, type DockStep } from "./mobile-dock"
import { Notebook, NOTES_MAX } from "./notebook"
import { EASE, PALETTE } from "./palette"
import { PosterStand } from "./poster-stand"
import { PhraseReveal } from "./phrase-reveal"
import { PosterViewer } from "./poster-viewer"
import { KeyField, SolveCheck, type SolveNotice } from "./solve-check"
import { ExplanationBox, type ExplanationPreview } from "./explanation-box"
import { ReviewToast, useMyGtaReview } from "@/components/gta-giveaway/review-notice"
import type { GtaReview } from "@/lib/gta-giveaway/progress"
import { StepsGate, type StepsWhy } from "./steps-gate"

/** Same key since v4 so the landing popup (use-giveaway) keeps reading `key.attempts` and `phrase.solved`. */
const STORAGE_KEY = "thehunt:carnival-intro:v4"

interface Saved {
  found: number[]
  /** `attempts` = answer checks made on this device. */
  key: { attempts: number }
  notes: string
  /** What is typed in the two answer fields, kept so signing in never loses it. */
  answerKey: string
  answerPhrase: string
  phrase: { solved: boolean; text?: string; solvedAt?: string }
}

const EMPTY: Saved = {
  found: [],
  key: { attempts: 0 },
  notes: "",
  answerKey: "",
  answerPhrase: "",
  phrase: { solved: false },
}

function load(): Saved {
  try {
    const p = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null
    if (!p) return { ...EMPTY }
    const found = Array.isArray(p.found) ? p.found.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < INK_TOTAL) : []
    const ph = p.phrase
    const text = typeof ph?.text === "string" ? ph.text.slice(0, 160) : undefined
    return {
      found: [...new Set(found)],
      key: { attempts: typeof p.key?.attempts === "number" ? p.key.attempts : 0 },
      notes: typeof p.notes === "string" ? p.notes.slice(0, NOTES_MAX) : "",
      answerKey: typeof p.answerKey === "string" ? p.answerKey.slice(0, 64) : "",
      answerPhrase: typeof p.answerPhrase === "string" ? p.answerPhrase.slice(0, 160) : "",
      // Only an answer the server confirmed (it sends the text back) counts as solved.
      phrase: { solved: ph?.solved === true && !!text, text, solvedAt: typeof ph?.solvedAt === "string" ? ph.solvedAt : undefined },
    }
  } catch {
    return { ...EMPTY }
  }
}

function Section({ id, kicker, title, lead, children, rose = true }: { id: string; kicker: string; title: string; lead: ReactNode; children: ReactNode; rose?: boolean }) {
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
        {rose && <RoseDivider className="mb-2" />}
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
  progress: {
    marks: number[]
    posterSeen: boolean
    solved: boolean
    solvedAt: string | null
    stepsConfirmed: boolean
    instagram?: string | null
    phrase?: string
    review?: GtaReview | null
  } | null
}

/** Folds the account's saved progress into the device copy; local marks found before signing in are sent up. */
function mergeAccount(local: Saved, progress: NonNullable<CarnivalAccount["progress"]>): Saved {
  const merged = { ...local, found: [...new Set([...progress.marks, ...local.found])] }
  for (const mark of local.found) {
    if (!progress.marks.includes(mark)) recordGtaStep("mark", mark).catch(() => {})
  }
  merged.phrase =
    progress.solved && progress.phrase
      ? { solved: true, text: progress.phrase, solvedAt: progress.solvedAt ?? undefined }
      : { solved: false }
  return merged
}

export function CarnivalIntro({
  account,
  isAdmin = false,
  adminPhrase,
}: {
  account: CarnivalAccount | null
  isAdmin?: boolean
  /** Superadmins only: the real message, for the «correct answer» preview. */
  adminPhrase?: string
}) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [gate, setGate] = useState<"type" | "submit" | null>(null)
  const [stepsGate, setStepsGate] = useState<StepsWhy | null>(null)
  const [stepsConfirmed, setStepsConfirmed] = useState(!!account?.progress?.stepsConfirmed)
  const authPrompted = useRef(false)
  const stepsPrompted = useRef(false)
  const [adminView, setAdminView] = useState<AdminView | null>(null)
  const [adminNotice, setAdminNotice] = useState<SolveNotice>(null)
  const [adminSolvedAt, setAdminSolvedAt] = useState<string | null>(null)
  const [adminExplanation, setAdminExplanation] = useState<ExplanationPreview>("form")
  const [adminToast, setAdminToast] = useState<"approved" | "rejected" | null>(null)
  const syncedNotes = useRef<string | null>(null)
  const router = useRouter()
  const [resetOpen, setResetOpen] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [posterSeen, setPosterSeen] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const ctaRef = useRef<HTMLDivElement>(null)
  const solved = saved?.phrase.solved === true
  const [justSolved, setJustSolved] = useState(false)
  const [solveNotice, setSolveNotice] = useState<SolveNotice>(null)
  const instagram = account?.progress?.instagram ?? null
  const [crownPopup, setCrownPopup] = useState<{ trigger: CrownPopupTrigger; preview: boolean } | null>(null)

  // The next-hunt popup opens once, after the solved message has finished flipping (or soon after a return visit).
  // It waits until the explanation has been sent, so it never interrupts the player while they write it.
  const solvedText = saved?.phrase.solved ? (saved.phrase.text ?? "") : null
  const { data: myReview } = useMyGtaReview(!!account && solvedText !== null, account?.progress?.review ?? null)
  const reviewSent = !!myReview
  useEffect(() => {
    if (solvedText === null || !reviewSent || crownPopupSeen()) return
    const id = window.setTimeout(() => setCrownPopup({ trigger: justSolved ? "solve" : "return", preview: false }), justSolved ? 2600 : 1800)
    return () => window.clearTimeout(id)
  }, [solvedText === null, justSolved, reviewSent]) // eslint-disable-line react-hooks/exhaustive-deps

  // Back from sign-in / sign-up that this page sent them to: ask for the Instagram steps right away.
  useEffect(() => {
    if (!account || stepsConfirmed) return
    try {
      if (window.sessionStorage.getItem(AFTER_AUTH_STORAGE)) {
        window.sessionStorage.removeItem(AFTER_AUTH_STORAGE)
        stepsPrompted.current = true
        window.setTimeout(() => setStepsGate("return"), 600)
      }
    } catch {}
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const needAuth = (why: "type" | "submit") => {
    if (why === "type" && authPrompted.current) return
    authPrompted.current = true
    setGate(why)
  }

  const needSteps = (why: "type" | "submit") => {
    if (why === "type" && stepsPrompted.current) return
    stepsPrompted.current = true
    setStepsGate(why)
  }

  const onSolved = ({ phrase, solvedAt }: { phrase: string; solvedAt: string }) => {
    // The reveal scrolls itself into view once it has its final height.
    setJustSolved(true)
    setSaved((s) => (s ? { ...s, phrase: { solved: true, text: phrase, solvedAt } } : s))
  }

  const typeKey = (answerKey: string) => {
    setSaved((s) => (s ? { ...s, answerKey } : s))
    if (answerKey.trim().length >= AUTH_PROMPT_CHARS) {
      if (!account) needAuth("type")
      else if (!stepsConfirmed) needSteps("type")
    }
  }

  const showAdmin = (view: AdminView) => {
    setAdminNotice(null)
    setAdminSolvedAt(null)
    if (view === "wrong" || view === "cooldown" || view === "unset") {
      setAdminNotice(view)
      document.getElementById("ci-lock")?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    if (view === "correct" || view.startsWith("exp-")) {
      setAdminExplanation(view === "correct" ? "form" : (view.slice(4) as ExplanationPreview))
      setAdminSolvedAt(new Date().toISOString())
      // Only the full «correct» run replays the flip; the review states jump straight to the box.
      if (view !== "correct") window.setTimeout(() => document.getElementById("ci-explanation-anchor")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400)
      return
    }
    if (view === "notice-approved" || view === "notice-rejected") {
      setAdminToast(view === "notice-approved" ? "approved" : "rejected")
      return
    }
    if (view === "crown") {
      setCrownPopup({ trigger: "solve", preview: true })
      return
    }
    setAdminView(view)
  }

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

  const step: DockStep = !saved ? 1 : saved.phrase.solved ? 4 : saved.found.length > 0 || posterSeen ? 2 : 1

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
    document.getElementById("ci-key-step")?.scrollIntoView({ behavior: "smooth", block: "center" })
    window.setTimeout(() => document.getElementById("ci-key")?.focus({ preventScroll: true }), 700)
  }

  const goToDecrypt = () => document.getElementById("ci-lock")?.scrollIntoView({ behavior: "smooth", block: "start" })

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
    setSaved({ ...EMPTY })
    setAdminSolvedAt(null)
    setAdminNotice(null)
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
                    Έχω τη λύση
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
            lead={<p>Αυτά τα γράμματα είναι κρυπτογραφημένα. Χωρίς το κλειδί δεν λένε τίποτα.</p>}
          >
            <CipherBoard />
            <div className="flex w-full max-w-2xl flex-col items-center gap-4 border border-[var(--ci-gold)]/40 bg-[var(--ci-ash)] px-5 py-5 text-center sm:flex-row sm:gap-5 sm:px-6 sm:text-left">
              <Target className="size-7 shrink-0 text-[var(--ci-gold)]" aria-hidden="true" />
              <p className="flex-1 text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/85 sm:text-base">
                <strong className="font-bold text-[var(--ci-gold)]">Ο τελικός σου στόχος:</strong> να αποκρυπτογραφήσεις αυτό το μήνυμα και
                να γράψεις τη φράση που θα βρεις, σε κανονικά ελληνικά, στο τέλος της σελίδας.
              </p>
              <button
                type="button"
                onClick={goToDecrypt}
                data-track="carnival-goal-to-answer"
                className="inline-flex shrink-0 items-center gap-2 font-sans text-sm font-bold text-[var(--ci-gold)] underline decoration-[var(--ci-gold)]/40 underline-offset-4 transition hover:decoration-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
              >
                Πού τη γράφω
                <ArrowDown className="size-4" aria-hidden="true" />
              </button>
            </div>
          </Section>

          <Divider />

          <Section
            id="ci-key-step"
            kicker="Το πρώτο κλειδί"
            title="Βρήκες το πρώτο κλειδί;"
            lead={<p>Γράψ&apos; το εδώ. Θα το χρειαστείς για όσα ακολουθούν.</p>}
          >
            <div className="w-full max-w-2xl">
              {saved && <KeyField value={saved.answerKey} onChange={typeKey} wrong={(adminNotice ?? solveNotice) === "wrong"} solved={solved} />}
            </div>
          </Section>

          <Divider />

          <Section
            id="ci-scroll"
            rose={false}
            kicker="Ο πάπυρος"
            title="Ένας σφραγισμένος πάπυρος"
            lead={<p>Κάποιος τον άφησε εδώ, δεμένο και σφραγισμένο.</p>}
          >
            <div className="w-full max-w-2xl">
              <GuardScroll />
            </div>
          </Section>

          <Divider />

          <Section
            id="ci-lock"
            rose={false}
            kicker="Η λύση"
            title={solved || adminSolvedAt ? "Το βρήκες." : "Βρήκες τη λύση;"}
            lead={
              solved || adminSolvedAt ? (
                <p>Αυτό ήταν το μήνυμα της πρόσκλησης.</p>
              ) : (
                <p>
                  Γράψε το αποκρυπτογραφημένο μήνυμα, δηλαδή τη φράση που βρήκες σε κανονικά ελληνικά.{" "}
                  <span className="underline decoration-[var(--ci-gold)] decoration-2 underline-offset-4">
                    Έχεις {KEY_LIMIT} ελέγχους την ώρα,
                  </span>{" "}
                  οπότε σκέψου καλά πριν πατήσεις. Η ώρα μετράει από τον πρώτο σου έλεγχο: αν τον κάνεις στις 13:35, στις
                  14:35 επιστρέφουν και οι {KEY_LIMIT} μαζί.
                </p>
              )
            }
          >
            {adminSolvedAt ? (
              <>
                <PhraseReveal key={adminSolvedAt} text={adminPhrase || "ΠΡΟΕΠΙΣΚΟΠΗΣΗ ΜΗΝΥΜΑΤΟΣ"} solvedAt={adminSolvedAt} autoScroll={adminExplanation === "form"}>
                  <div id="ci-explanation-anchor" className="w-full scroll-mt-24">
                    <ExplanationBox initial={null} instagram={instagram} preview={adminExplanation} />
                  </div>
                </PhraseReveal>
                <CrownCard />
              </>
            ) : saved?.phrase.solved && saved.phrase.text ? (
              <>
                <PhraseReveal text={saved.phrase.text} solvedAt={saved.phrase.solvedAt} autoScroll={justSolved}>
                  <div id="ci-explanation-anchor" className="w-full scroll-mt-24">
                    <ExplanationBox initial={account?.progress?.review ?? null} instagram={instagram} />
                  </div>
                </PhraseReveal>
                <CrownCard />
              </>
            ) : (
              <div className="w-full max-w-2xl">
                {saved && (
                  <SolveCheck
                    keyValue={saved.answerKey}
                    phraseValue={saved.answerPhrase}
                    onEditKey={goToKey}
                    onNotice={setSolveNotice}
                    onPhraseChange={(answerPhrase) => setSaved((s) => (s ? { ...s, answerPhrase } : s))}
                    attempts={saved.key.attempts}
                    onAttempt={(attempts) => setSaved((s) => (s ? { ...s, key: { attempts } } : s))}
                    quota={account?.quota ?? null}
                    stepsConfirmed={stepsConfirmed}
                    onNeedAuth={needAuth}
                    onNeedSteps={needSteps}
                    onSolved={onSolved}
                    forcedNotice={adminNotice}
                  />
                )}
              </div>
            )}
          </Section>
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
      <AnimatePresence>
        {stepsGate && (
          <StepsGate
            why={stepsGate}
            onClose={() => setStepsGate(null)}
            onDone={() => {
              setStepsConfirmed(true)
              setStepsGate(null)
              window.setTimeout(() => document.getElementById("ci-lock")?.scrollIntoView({ behavior: "smooth", block: "center" }), 300)
            }}
          />
        )}
      </AnimatePresence>

      {isAdmin && (
        <>
          <AdminPreview onView={showAdmin} onReset={() => setResetOpen(true)} />
          <AnimatePresence>
            {adminView === "auth" && <AuthGate preview step="type" onClose={() => setAdminView(null)} />}
            {adminView === "steps" && <StepsGate preview why="type" onClose={() => setAdminView(null)} onDone={() => setAdminView(null)} />}
          </AnimatePresence>
          <AnimatePresence>
            {adminToast && (
              <ReviewToast
                key={adminToast}
                status={adminToast}
                reason={adminToast === "approved" ? "Πολύ καθαρή εξήγηση. Θα σου στείλουμε μήνυμα στο Instagram." : "Δεν εξηγείς πώς βρήκες το πρώτο κλειδί. Γράψε μας και αυτό το κομμάτι."}
                href="#ci-lock"
                onOpen={() => setAdminToast(null)}
                onDismiss={() => setAdminToast(null)}
              />
            )}
          </AnimatePresence>
          {adminView?.startsWith("popup-") && (
            <GiveawayPopupPreview
              variant={adminView.slice("popup-".length) as "soon" | "open" | "continue" | "closed"}
              onClose={() => setAdminView(null)}
            />
          )}
        </>
      )}
      <AnimatePresence>
        {crownPopup && <CrownPopup trigger={crownPopup.trigger} preview={crownPopup.preview} onClose={() => setCrownPopup(null)} />}
      </AnimatePresence>
      <AnimatePresence>{resetOpen && <ResetConfirm onConfirm={reset} onClose={() => setResetOpen(false)} />}</AnimatePresence>
    </div>
  )
}
