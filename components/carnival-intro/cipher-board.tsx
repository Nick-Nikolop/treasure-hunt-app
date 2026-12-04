"use client"

import { motion } from "framer-motion"
import { CIPHER_CHARS, CIPHERTEXT } from "@/lib/carnival-intro/poster"
import { EASE } from "./palette"

/** The encrypted line exactly as printed on the invitation, one tile per letter. Wraps freely on small screens. */
export function CipherBoard() {
  return (
    <p
      aria-label={`Το κρυπτογραφημένο μήνυμα: ${CIPHERTEXT}`}
      className="flex max-w-4xl flex-wrap justify-center gap-1.5 sm:gap-2"
      data-no-track
    >
      {CIPHER_CHARS.map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: i * 0.03, ease: EASE }}
          className="grid h-12 w-9 place-items-center border border-[var(--ci-gold)]/45 bg-[var(--ci-ash)] font-serif text-xl font-bold text-[var(--ci-gold)] shadow-[inset_0_1px_0_rgba(245,236,219,0.12)] sm:h-16 sm:w-12 sm:text-3xl"
        >
          {ch}
        </motion.span>
      ))}
    </p>
  )
}
