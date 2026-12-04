"use client"

import { motion, useReducedMotion } from "framer-motion"
import { ArrowRight, Instagram, Lock } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect } from "react"
import { Shell } from "@/components/landing6/shell"
import { CHOOSER, EASE } from "@/components/landing6/data"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { LEGAL_ORG } from "@/lib/legal"
import { NEXT_HUNT_LABEL } from "@/lib/next-hunt"

export type NextHuntPage = "home" | "team" | "join"

/** What everyone except admins sees on the next-hunt pages: no name, no theme, only that it is coming. */
export function NextHuntComingSoon({ page, via }: { page: NextHuntPage; via: string | null }) {
  const reduce = useReducedMotion()

  useEffect(() => {
    track(EV.nextHuntView, { page, via: via ?? "direct" })
  }, [page, via])

  const rise = (i: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0.2 : 0.9, delay: reduce ? 0 : 0.1 + i * 0.12, ease: EASE },
  })

  return (
    <Shell>
      <main className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-6xl flex-col items-center justify-center gap-10 px-5 py-16 sm:px-8 lg:flex-row lg:gap-16">
        <motion.div
          {...rise(0)}
          className="relative aspect-[4/5] w-full max-w-sm overflow-hidden border border-[var(--l6-gold)]/25 lg:max-w-md"
        >
          <Image
            src="/landing/hero-desk.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 28rem, 24rem"
            className="scale-110 object-cover blur-md grayscale brightness-50"
          />
          <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-24 items-center justify-center rounded-full border border-[var(--l6-gold)]/45 bg-[var(--l6-night)]/60 text-[var(--l6-gold)] backdrop-blur-sm">
              <Lock className="size-9" />
            </span>
          </div>
          <span className="absolute inset-x-6 bottom-6 inline-flex items-center justify-center rounded-full border border-dashed border-[var(--l6-gold)]/60 bg-[var(--l6-night)]/70 px-5 py-3 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--l6-gold)] backdrop-blur">
            Σφραγισμένος φάκελος
          </span>
        </motion.div>

        <div className="flex max-w-xl flex-col items-center gap-6 text-center lg:items-start lg:text-left">
          <motion.p {...rise(1)} className="font-sans text-xs font-bold uppercase tracking-[0.3em] text-[var(--l6-gold)]">
            The Hunt · Έρχεται σύντομα
          </motion.p>
          <motion.h1 {...rise(2)} className="text-balance font-serif text-4xl font-black leading-tight text-[var(--l6-cream)] sm:text-5xl">
            {NEXT_HUNT_LABEL}
          </motion.h1>
          <motion.p {...rise(3)} className="text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/75">
            Ο φάκελος είναι ακόμα σφραγισμένος. Ετοιμάζουμε ένα νέο κυνήγι στην Καλαμάτα και θα το αποκαλύψουμε πολύ σύντομα.
            Ακολούθησέ μας για να μάθεις πρώτος πότε ανοίγει.
          </motion.p>
          <motion.div {...rise(4)} className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <a
              href={LEGAL_ORG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-track="next-hunt-instagram"
              onClick={() => track(EV.nextHuntView, { page, action: "instagram" })}
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-night)]"
            >
              <Instagram className="size-4" aria-hidden="true" />
              Ακολούθησέ μας
            </a>
            <Link
              href={CHOOSER}
              data-track="next-hunt-all-hunts"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--l6-cream)]/20 px-6 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-cream)] transition hover:border-[var(--l6-gold)]/60 hover:text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
            >
              Όλα τα κυνήγια
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </motion.div>
        </div>
      </main>
    </Shell>
  )
}
