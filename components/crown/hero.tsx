"use client"

import { motion, useReducedMotion } from "framer-motion"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { EASE } from "@/components/landing6/data"
import { Band, Begin, PrizeNote } from "./band"
import { HERO_IMAGE, TRUST } from "./content"
import { crownTitle } from "./fonts"

export function Hero() {
  const reduce = useReducedMotion()

  const rise = (order: number, y = 24) => ({
    initial: { opacity: 0, y: reduce ? 0 : y, filter: reduce ? "blur(0px)" : "blur(8px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: reduce ? 0.2 : 1.1, delay: reduce ? 0 : 0.25 + order * 0.13, ease: EASE },
  })

  return (
    <section aria-labelledby="crown-title" className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 18% 100%, rgba(107,16,36,0.9) 0%, rgba(107,16,36,0.3) 55%, transparent 80%), radial-gradient(ellipse 40% 35% at 30% 45%, rgba(224,176,74,0.08) 0%, transparent 70%)",
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: reduce ? 1 : 1.06 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduce ? 0.2 : 2.2, ease: EASE }}
        className="absolute inset-x-0 top-0 -z-10 h-[58svh] [mask-image:linear-gradient(to_bottom,#000_50%,transparent)] lg:bottom-0 lg:left-auto lg:h-auto lg:w-[60%] lg:[mask-image:linear-gradient(to_right,transparent_3%,#000_50%)]"
      >
        <Image src={HERO_IMAGE.src} alt={HERO_IMAGE.alt} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover object-[50%_42%]" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-[var(--l6-night)]/70 to-transparent" />
      </motion.div>

      {/* Taller than the first screen by the height of the torn paper edge, so that edge starts below the fold. */}
      <div className="mx-auto flex min-h-[calc(100svh-3rem)] w-full sm:min-h-[calc(100svh-2.25rem)] max-w-6xl flex-col px-5 pb-12 pt-6 sm:px-8 sm:pb-20 lg:justify-center lg:pb-28 lg:pt-16">
        <div className="flex flex-1 flex-col items-center gap-5 text-center sm:gap-6 lg:w-[58%] lg:flex-none lg:items-start lg:text-left">
          <div aria-hidden="true" className="min-h-[30svh] flex-1 lg:hidden" />

          <motion.p
            {...rise(0)}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--l6-gold)]/40 bg-[var(--l6-night)]/60 px-4 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--l6-gold)]"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--l6-gold)] shadow-[0_0_10px_2px_var(--l6-gold)] motion-safe:animate-pulse" />
            Έρχεται σύντομα
          </motion.p>

          <motion.h1
            {...rise(1, 32)}
            id="crown-title"
            className={cn(
              crownTitle.className,
              "w-max bg-[linear-gradient(180deg,#f8e3a3_0%,#e0b04a_45%,#a8761f_100%)] bg-clip-text pb-1 font-extrabold leading-[1.02] tracking-[0.02em] text-transparent drop-shadow-[0_6px_30px_rgba(224,176,74,0.25)] [font-size:clamp(1.6rem,7.3vw,3.25rem)] lg:[font-size:clamp(2.75rem,3.5vw,3.25rem)]",
            )}
          >
            <span className="block whitespace-nowrap">ΤΟ ΧΑΜΕΝΟ </span>
            <span className="block whitespace-nowrap">ΣΤΕΜΜΑ ΤΗΣ ΙΖΑΜΠΩ</span>
          </motion.h1>

          <motion.p
            {...rise(2)}
            className={cn(
              crownTitle.className,
              "text-balance text-[15px] font-bold leading-snug tracking-[0.03em] text-[var(--l6-cream)] sm:max-w-[44ch] sm:text-lg lg:max-w-none lg:text-[1.0625rem] xl:text-lg",
            )}
          >
            <span className="lg:block lg:whitespace-nowrap">
              ΕΝΑΣ ΘΗΣΑΥΡΟΣ <strong className="whitespace-nowrap font-extrabold text-[var(--l6-gold)]">1.000 €*</strong> ΕΙΝΑΙ ΚΡΥΜΜΕΝΟΣ ΣΤΗΝ ΚΑΛΑΜΑΤΑ,
            </span>{" "}
            <span className="lg:block lg:whitespace-nowrap">ΛΥΣΕ ΤΟΥΣ ΓΡΙΦΟΥΣ ΓΙΑ ΝΑ ΔΙΕΚΔΙΚΗΣΕΙΣ ΤΟ ΕΠΑΘΛΟ.</span>
          </motion.p>

          <motion.div {...rise(3)} className="flex flex-col items-center gap-4 pt-3 lg:items-start">
            <Begin where="hero" />
            <p className="flex flex-col items-center gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--l6-cream)]/65 sm:flex-row sm:gap-2.5">
              <span>Δωρεάν για καρναβαλικές ομάδες</span>
              <span aria-hidden="true" className="hidden sm:inline">
                •
              </span>
              <span>Ξεκινάς από την αφίσα</span>
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

/** Torn strip of paper under the hero with the four things to know before anything else. */
export function TrustStrip() {
  return (
    <Band tone="paper" className="gap-8 py-12 sm:gap-10 sm:py-16">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
        {TRUST.map(({ icon: Icon, lines, mark }) => (
          <li key={lines[0]} className="flex flex-col items-center gap-3 text-center">
            <Icon className="size-9 text-[var(--l6-wine)] sm:size-10" strokeWidth={1.5} aria-hidden="true" />
            <p className="font-serif text-[15px] font-bold leading-snug text-[var(--l6-night)] min-[420px]:text-base sm:text-xl">
              <span className="block whitespace-nowrap">{lines[0]} </span>
              <span className="block whitespace-nowrap">
                {lines[1]}
                {mark && "*"}
              </span>
            </p>
          </li>
        ))}
      </ul>
      <PrizeNote tone="paper" />
    </Band>
  )
}
