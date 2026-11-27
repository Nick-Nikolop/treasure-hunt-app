"use client"

import { useEffect, useRef } from "react"
import { AnimatePresence, motion } from "framer-motion"

/**
 * Lightweight modal shell shared by the crew dialogs. Handles the backdrop,
 * entrance/exit animation, Escape-to-close, and focus on open. Kept dependency
 * free so it matches the journal's hand-built aesthetic rather than pulling in
 * a heavier dialog primitive.
 */
export function ModalShell({
  open,
  onClose,
  labelledBy,
  children,
}: {
  open: boolean
  onClose: () => void
  labelledBy?: string
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  // Focus the panel only when the dialog transitions open. Keyed on `open`
  // alone so re-renders (e.g. typing in an input) don't keep stealing focus.
  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
  }, [open])

  // Escape-to-close. Re-subscribing when `onClose` changes is harmless and
  // keeps the handler current without touching focus.
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-[var(--l6-night,var(--background))]/80 backdrop-blur-sm"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            tabIndex={-1}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--l6-cream,var(--border))]/12 bg-[var(--l6-ash,var(--card))] p-6 shadow-2xl outline-none md:p-7"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
