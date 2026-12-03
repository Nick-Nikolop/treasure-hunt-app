"use client"

import { motion } from "framer-motion"
import { Facebook, Instagram, Mail } from "lucide-react"
import Image from "next/image"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"
import { CONTACT_EMAIL, SOCIALS } from "@/components/landing6/data"
import { Frame, TikTokIcon } from "@/components/landing6/ornaments"
import { Band, Begin, PrizeNote, Title, useReveal } from "./band"
import { CHANCE, CHANCE_IMAGE, CREW, EXPERIENCE, EXPERIENCE_MAP, LEDGER, PRIZE, RULES, STEPS, TREASURE, type Showpiece } from "./content"
import { crownTitle } from "./fonts"
import { CrownDivider } from "./ornaments"
import { SWIPE_ITEM, SwipeRow } from "./swipe"

const HALF = "(min-width: 768px) 45vw, 90vw"

/** Wine light falling in from the right edge of a night band. */
const WINE_GLOW = <div className="absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_at_100%_50%,rgba(107,16,36,0.6),transparent_70%)]" />

/** A picture in a double gold frame with its title and story underneath. */
function Showcase({ item, index }: { item: Showpiece; index: number }) {
  const reveal = useReveal()
  return (
    <motion.article {...reveal(index * 0.12, 40)} className="flex flex-col gap-6">
      <div className="relative border border-[var(--l6-gold)]/50 bg-[var(--l6-night)] p-2 sm:p-2.5">
        <div className="relative aspect-[4/5] overflow-hidden border border-[var(--l6-gold)]/25">
          <Image src={item.image} alt={item.alt} fill sizes={HALF} className={cn("object-cover", item.position)} />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[var(--l6-night)]/80 to-transparent" />
          {item.badge && (
            <span
              className={cn(
                "absolute right-0 top-5 px-4 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.24em]",
                item.badge.solid ? "bg-[var(--l6-gold)] text-[var(--l6-night)]" : "border-y border-l border-[var(--l6-gold)]/60 bg-[var(--l6-night)]/85 text-[var(--l6-gold)]",
              )}
            >
              {item.badge.label}
            </span>
          )}
        </div>
        <Frame className="inset-0 sm:inset-0" />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-balance font-serif text-3xl font-black leading-tight text-[var(--l6-gold)] sm:text-4xl">{item.title}</h3>
        <p className="max-w-[52ch] text-pretty font-sans text-base leading-[1.75] text-[var(--l6-cream)]/80 sm:text-lg">{item.body}</p>
      </div>
    </motion.article>
  )
}

export function Treasure() {
  return (
    <Band id="treasure" labelledBy="treasure-title" backdrop={WINE_GLOW}>
      <Title
        id="treasure-title"
        pre="ΜΠΕΣ ΚΑΙ ΕΣΥ ΣΤΟ ΚΥΝΗΓΙ ΓΙΑ"
        main="ΤΟ ΧΑΜΕΝΟ ΣΤΕΜΜΑ"
        lead={
          <p>
            Συνολικό έπαθλο <strong className="whitespace-nowrap text-[1.15em] font-bold text-[var(--l6-gold)]">{PRIZE}*</strong> για τις νικήτριες ομάδες που θα λύσουν τους γρίφους και θα φτάσουν ως τον
            θησαυρό της Ιζαμπώ.
          </p>
        }
      />
      <div className="grid gap-12 md:grid-cols-2 md:gap-10 lg:gap-16">
        {TREASURE.map((item, i) => (
          <Showcase key={item.title} item={item} index={i} />
        ))}
      </div>
      <div className="flex flex-col gap-6">
        <Begin where="treasure" />
        <PrizeNote />
      </div>
    </Band>
  )
}

export function Steps() {
  const reveal = useReveal()
  return (
    <Band tone="paper" id="how" labelledBy="how-title">
      <Title id="how-title" main="3 ΒΗΜΑΤΑ" light />
      <SwipeRow section="steps" count={STEPS.length} ordered className="md:grid md:grid-cols-3 md:gap-6">
        {STEPS.map((s, i) => (
          <motion.li
            key={s.title}
            {...reveal(i * 0.1, 40)}
            className={cn(SWIPE_ITEM, "relative flex flex-col overflow-hidden bg-[var(--l6-night)] text-[var(--l6-cream)] shadow-[0_30px_60px_-30px_rgba(12,9,7,0.8)]")}
          >
            <div className="relative aspect-[4/3]">
              <Image src={s.image} alt={s.alt} fill sizes="(min-width: 768px) 30vw, 90vw" className={cn("object-cover", s.position)} />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--l6-night)]/10 to-[var(--l6-night)]" />
            </div>
            <div className="relative -mt-12 flex flex-1 flex-col gap-3 px-6 pb-9">
              <div className="flex min-h-14 items-end gap-3">
                <span aria-hidden="true" className="font-serif text-6xl font-black italic leading-[0.8] text-[var(--l6-gold)]">
                  {i + 1}
                </span>
                <h3 className="text-balance font-serif text-2xl font-black leading-tight">{s.title}</h3>
              </div>
              <p className="text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/75">{s.body}</p>
            </div>
          </motion.li>
        ))}
      </SwipeRow>
      <Begin where="steps" tone="paper" />
    </Band>
  )
}

export function Chance() {
  const reveal = useReveal()
  return (
    <Band
      labelledBy="chance-title"
      className="pb-80 sm:pb-96 lg:pb-28"
      backdrop={
        <>
          <div className="absolute inset-x-0 bottom-0 h-96 [mask-image:linear-gradient(to_bottom,transparent,#000_45%)] sm:h-[30rem] lg:inset-0 lg:h-auto lg:[mask-image:none]">
            <Image src={CHANCE_IMAGE} alt="" fill sizes="100vw" className="object-cover object-[78%_50%] lg:object-[35%_50%]" />
          </div>
          <div className="absolute inset-y-0 left-0 hidden w-[70%] bg-[linear-gradient(to_right,var(--l6-night)_0%,rgba(12,9,7,0.82)_45%,transparent_100%)] lg:block" />
          <div className="absolute inset-x-0 top-0 hidden h-24 bg-gradient-to-b from-[var(--l6-night)] to-transparent lg:block" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--l6-night)] to-transparent" />
        </>
      }
    >
      <div className="flex flex-col gap-8 lg:w-[46%]">
        <Title
          id="chance-title"
          pre="ΚΑΘΕ ΟΜΑΔΑ ΕΧΕΙ ΤΗΝ"
          main="ΕΥΚΑΙΡΙΑ ΤΗΣ"
          lead={<p>Το στέμμα δεν το βρίσκει όποιος ξέρει τα περισσότερα, αλλά όποιος κοιτάξει καλύτερα.</p>}
          align="left"
          compact
        />
        <ul className="flex flex-col border-t border-[var(--l6-gold)]/30">
          {CHANCE.map(({ icon: Icon, title, body }, i) => (
            <motion.li key={title} {...reveal(i * 0.08)} className="flex gap-4 border-b border-[var(--l6-gold)]/30 py-6">
              <Icon className="mt-0.5 size-6 shrink-0 text-[var(--l6-gold)]" strokeWidth={1.5} aria-hidden="true" />
              <div className="flex flex-col gap-1.5">
                <h3 className="font-serif text-xl font-bold leading-snug text-[var(--l6-cream)]">{title}</h3>
                <p className="max-w-[52ch] text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/75 sm:text-base">{body}</p>
              </div>
            </motion.li>
          ))}
        </ul>
      </div>
    </Band>
  )
}

export function Experience() {
  const reveal = useReveal()
  return (
    <Band tone="paper" labelledBy="experience-title">
      <Title
        id="experience-title"
        pre="ΚΑΤΙ ΠΑΡΑΠΑΝΩ ΑΠΟ"
        main="ΕΝΑ ΠΑΙΧΝΙΔΙ"
        lead={<p>Για τρεις εβδομάδες η Καλαμάτα γίνεται το ταμπλό του παιχνιδιού.</p>}
        light
      />
      <SwipeRow section="experience" count={EXPERIENCE.length} className="md:grid md:grid-cols-3 md:gap-6">
        {EXPERIENCE.map(({ icon: Icon, title, body }, i) => (
          <motion.li
            key={title}
            {...reveal(i * 0.1, 40)}
            className={cn(
              SWIPE_ITEM,
              "relative isolate flex min-h-[23rem] flex-col justify-end gap-3 overflow-hidden bg-[var(--l6-night)] px-7 pb-10 pt-32 text-[var(--l6-cream)] shadow-[0_30px_60px_-30px_rgba(12,9,7,0.8)] sm:px-8 lg:min-h-[27rem]",
            )}
          >
            <Image src={EXPERIENCE_MAP} alt="" fill sizes="(min-width: 768px) 30vw, 90vw" className="-z-10 object-cover object-[50%_30%]" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-[var(--l6-night)] via-[var(--l6-night)]/55 via-35% to-[var(--l6-night)] to-75%" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-1.5 border border-[var(--l6-cream)]/60" />
            <Icon className="size-12 text-[var(--l6-gold)]" strokeWidth={1.25} aria-hidden="true" />
            <h3 className="text-balance font-serif text-2xl font-black leading-tight">{title}</h3>
            <p className="text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/80">{body}</p>
          </motion.li>
        ))}
      </SwipeRow>
      <div className="flex flex-col gap-6">
        <Begin where="experience" tone="paper" />
        <PrizeNote tone="paper" />
      </div>
    </Band>
  )
}

export function Rules() {
  const reveal = useReveal()
  return (
    <Band
      labelledBy="rules-title"
      backdrop={
        <>
          <Image src="/landing/kastro.webp" alt="" fill sizes="100vw" className="object-cover object-[60%_55%] opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--l6-night)] via-[var(--l6-night)]/45 to-[var(--l6-night)]" />
        </>
      }
    >
      <Title id="rules-title" kicker="Οι κανόνες" pre="ΕΝΑ ΚΥΝΗΓΙ," main="ΚΑΘΑΡΟΙ ΚΑΝΟΝΕΣ" />
      <ul className="grid gap-10 md:grid-cols-3 md:gap-0">
        {RULES.map(({ icon: Icon, title, body }, i) => (
          <motion.li
            key={title}
            {...reveal(i * 0.1)}
            className={cn("flex flex-col items-center gap-4 text-center md:px-8", i > 0 && "md:border-l md:border-[var(--l6-gold)]/30")}
          >
            <span className="flex size-14 items-center justify-center rounded-full border border-[var(--l6-gold)]/50 text-[var(--l6-gold)]">
              <Icon className="size-6" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <h3 className="text-balance font-serif text-2xl font-black leading-tight text-[var(--l6-cream)]">{title}</h3>
            <p className="max-w-[40ch] text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/80 sm:text-base">{body}</p>
          </motion.li>
        ))}
      </ul>
    </Band>
  )
}

export function Crew() {
  const reveal = useReveal()
  return (
    <Band id="teams" labelledBy="crew-title" backdrop={WINE_GLOW}>
      <Title id="crew-title" pre="ΜΑΖΕΨΕ" main="ΤΗΝ ΟΜΑΔΑ ΣΟΥ" lead={<p>Το στέμμα το κυνηγάς με παρέα. Δες πώς μπορείς να πάρεις μέρος.</p>} />
      <div className="grid gap-12 md:grid-cols-2 md:gap-10 lg:gap-16">
        {CREW.map((item, i) => (
          <Showcase key={item.title} item={item} index={i} />
        ))}
      </div>
      <motion.dl {...reveal()} className="mx-auto grid w-full max-w-3xl grid-cols-3 border-y border-[var(--l6-gold)]/40">
        {LEDGER.map((r, i) => (
          <div key={r.label} className={cn("flex flex-col items-center gap-2 px-1 py-6 text-center", i > 0 && "border-l border-[var(--l6-gold)]/40")}>
            <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--l6-cream)]/65 sm:text-[11px]">{r.label}</dt>
            <dd className="font-serif text-2xl font-black leading-none text-[var(--l6-cream)] sm:whitespace-nowrap sm:text-4xl">
              {"mark" in r ? (
                // The asterisk hangs outside the figure so the amount itself stays centred under its label.
                <span className="relative whitespace-nowrap">
                  {r.value}
                  <span aria-hidden="true" className="absolute left-full top-0 pl-0.5 text-[0.7em] text-[var(--l6-gold)]">
                    *
                  </span>
                  <span className="sr-only">*</span>
                </span>
              ) : (
                r.value
              )}
              {"note" in r && <span className="block pt-1 font-serif text-sm font-semibold italic text-[var(--l6-gold)] sm:ml-2 sm:inline sm:pt-0 sm:text-base">{r.note}</span>}
            </dd>
          </div>
        ))}
      </motion.dl>
      <div className="flex flex-col gap-6">
        <Begin where="crew" />
        <PrizeNote />
      </div>
    </Band>
  )
}

const SOCIAL_ICON = { instagram: Instagram, facebook: Facebook, tiktok: TikTokIcon } as const

export function Community() {
  const reveal = useReveal()
  return (
    <Band labelledBy="community-title" className="items-center gap-10 text-center sm:gap-12">
      <CrownDivider />
      <motion.div {...reveal()} className="flex flex-col items-center gap-5">
        <p className="font-sans text-xs font-bold uppercase tracking-[0.4em] text-[var(--l6-gold)]">Κοινότητα</p>
        <h2 id="community-title" className={cn(crownTitle.className, "text-balance font-semibold leading-none tracking-[0.01em] text-[var(--l6-cream)] [font-size:clamp(1.75rem,7.6vw,4.5rem)]")}>
          ΜΕΙΝΕ ΣΤΟ ΚΥΝΗΓΙ
        </h2>
        <p className="max-w-[52ch] text-pretty font-sans text-base leading-[1.75] text-[var(--l6-cream)]/80 sm:text-lg">
          Θέλεις να μάθεις πρώτος τα νέα, τα στοιχεία και πότε βρέθηκε ο θησαυρός; Ακολούθησέ μας. Εκεί ανακοινώνουμε τα πάντα και εκεί θα βρεις κι άλλους κυνηγούς.
        </p>
      </motion.div>
      <ul className="flex w-full max-w-md justify-center gap-2 sm:w-auto sm:max-w-none sm:gap-3">
        {SOCIALS.map((s) => {
          const Icon = SOCIAL_ICON[s.id]
          return (
            <li key={s.id} className="min-w-0 flex-1 sm:flex-none">
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track(EV.crownSocial, { network: s.id })}
                className="inline-flex h-12 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--l6-gold)]/40 px-2 font-sans text-[13px] font-bold text-[var(--l6-cream)] transition hover:border-[var(--l6-gold)] hover:bg-[var(--l6-gold)] hover:text-[var(--l6-night)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] sm:gap-2.5 sm:px-5 sm:text-sm"
              >
                <Icon className="size-4 shrink-0 max-[350px]:hidden" aria-hidden="true" />
                {s.label}
                <span className="sr-only">(ανοίγει σε νέα καρτέλα)</span>
              </a>
            </li>
          )
        })}
      </ul>
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        onClick={() => track(EV.crownSocial, { network: "email" })}
        className="inline-flex items-center gap-2.5 font-sans text-[15px] font-bold text-[var(--l6-cream)]/75 transition hover:text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
      >
        <Mail className="size-4 text-[var(--l6-gold)]" aria-hidden="true" />
        {CONTACT_EMAIL}
      </a>
    </Band>
  )
}
