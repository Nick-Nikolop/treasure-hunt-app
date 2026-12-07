"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Eye, RotateCcw, X } from "lucide-react"
import { useState } from "react"
import { createPortal } from "react-dom"
import { CheckNoticeDialog } from "@/components/gta-giveaway/check-notice"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { EASE } from "./palette"

export type AdminView =
  | "auth"
  | "steps"
  | "correct"
  | "crown"
  | "exp-pending"
  | "exp-approved"
  | "exp-rejected-reason"
  | "exp-rejected-none"
  | "notice-approved"
  | "notice-rejected"
  | "wrong"
  | "cooldown"
  | "unset"
  | "brute"
  | "popup-soon"
  | "popup-open"
  | "popup-continue"
  | "popup-closed"

const GROUPS: { title: string; items: { view: AdminView; label: string }[] }[] = [
  {
    title: "Popups της σελίδας",
    items: [
      { view: "auth", label: "Σύνδεση / εγγραφή" },
      { view: "steps", label: "Βήματα Instagram" },
    ],
  },
  {
    title: "Απαντήσεις στη λύση",
    items: [
      { view: "correct", label: "Σωστή (animation + φόρμα αιτιολόγησης)" },
      { view: "crown", label: "Popup «Το επόμενο κυνήγι»" },
      { view: "wrong", label: "Λάθος" },
      { view: "cooldown", label: "Τέλος ελέγχων ώρας" },
      { view: "unset", label: "Μη διαθέσιμος έλεγχος" },
      { view: "brute", label: "Κλειδί από brute force (βίντεο + ποινή)" },
    ],
  },
  {
    title: "Αιτιολόγηση μετά τη σωστή λύση",
    items: [
      { view: "exp-pending", label: "Στάλθηκε · σε έλεγχο" },
      { view: "exp-approved", label: "Εγκρίθηκε (με σημείωμα)" },
      { view: "exp-rejected-reason", label: "Απορρίφθηκε με αιτιολόγηση" },
      { view: "exp-rejected-none", label: "Απορρίφθηκε χωρίς αιτιολόγηση" },
      { view: "notice-approved", label: "Ειδοποίηση έγκρισης (όλο το site)" },
      { view: "notice-rejected", label: "Ειδοποίηση απόρριψης (όλο το site)" },
    ],
  },
  {
    title: "Popup αρχικής σελίδας",
    items: [
      { view: "popup-soon", label: "Πριν ανοίξει (αντίστροφη μέτρηση)" },
      { view: "popup-open", label: "Ανοιχτό" },
      { view: "popup-continue", label: "Συνέχισε" },
      { view: "popup-closed", label: "Λύθηκε (μετά τον νικητή)" },
    ],
  },
]

/** Superadmins only: opens every popup and every possible answer of the giveaway without touching real progress. */
export function AdminPreview({ onView, onReset }: { onView: (view: AdminView) => void; onReset: () => void }) {
  const [open, setOpen] = useState(false)
  const [brute, setBrute] = useState(false)

  const pick = (view: AdminView) => {
    track(EV.carnivalAdminPreview, { view })
    setOpen(false)
    if (view === "brute") return setBrute(true)
    onView(view)
  }

  return (
    <div className="fixed bottom-24 left-3 z-[85] flex flex-col items-start gap-2 lg:bottom-4 lg:left-4">
      {brute && createPortal(<CheckNoticeDialog penalized onAck={() => setBrute(false)} />, document.body)}
      <AnimatePresence>
        {open && (
          <motion.div
            id="ci-admin-preview"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="flex max-h-[70svh] w-72 flex-col gap-4 overflow-y-auto border border-[var(--ci-gold)]/40 bg-[var(--ci-ash)] p-4 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)]"
          >
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.28em] text-[var(--ci-gold)]">Προεπισκόπηση admin</p>
            {GROUPS.map((g) => (
              <div key={g.title} className="flex flex-col gap-1.5">
                <p className="font-sans text-xs font-bold text-[var(--ci-cream)]/55">{g.title}</p>
                {g.items.map((it) => (
                  <button
                    key={it.view}
                    type="button"
                    onClick={() => pick(it.view)}
                    data-track="carnival-admin-preview"
                    className="min-h-10 rounded-sm border border-[var(--ci-cream)]/12 px-3 py-2 text-left font-sans text-sm text-[var(--ci-cream)] transition hover:border-[var(--ci-gold)]/60 hover:text-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
                  >
                    {it.label}
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onReset()
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-sm px-3 py-2 font-sans text-sm font-bold text-[var(--ci-cream)]/60 transition hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Ξεκίνα από την αρχή
            </button>
            <p className="font-sans text-xs leading-relaxed text-[var(--ci-cream)]/45">
              Οι προβολές δεν αποθηκεύουν τίποτα και δεν χρησιμοποιούν δοκιμές.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="ci-admin-preview"
        className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--ci-gold)]/50 bg-[var(--ci-ash)] px-4 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--ci-gold)] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.9)] transition hover:bg-[var(--ci-gold)] hover:text-[var(--ci-night)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)]"
      >
        {open ? <X className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        Admin
      </button>
    </div>
  )
}
