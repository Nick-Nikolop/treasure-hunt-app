"use client"

import { motion } from "framer-motion"
import { Play } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"
import { Frame } from "@/components/landing6/ornaments"
import { Band, PrizeNote, Title, useReveal } from "./band"
import { JOIN_ID, PATHS, PATH_FACTS, SHOW_PRICES, START, type Path } from "./content"
import { SWIPE_ITEM, SwipeRow } from "./swipe"
import { REGISTRATION_OPEN } from "@/lib/registration"
import { useCrownFilm } from "./film/player"
import { TooEarlyDialog } from "./too-early"

function Price({ price }: { price: Path["price"] }) {
  if (price === "free" || price === "soon") {
    return <p className="flex items-end font-serif text-4xl font-black leading-none text-[var(--l6-gold)] md:min-h-14 md:text-5xl">{price === "free" ? "Δωρεάν" : "Σύντομα"}</p>
  }
  return (
    <p className="flex min-h-14 flex-wrap items-end justify-center gap-x-3 gap-y-1 font-serif leading-none">
      <del className="pb-1 text-2xl font-bold text-[var(--l6-cream)]/55 decoration-[var(--l6-gold)] decoration-2">
        <span className="sr-only">Αρχική τιμή </span>
        {price.was} €
      </del>
      <span className="text-5xl font-black text-[var(--l6-gold)] lg:text-6xl">
        <span className="sr-only">Τιμή early bird </span>
        {price.now} €
      </span>
      <span className="pb-1.5 font-sans text-sm font-bold text-[var(--l6-cream)]/75">/ άτομο</span>
    </p>
  )
}

/** The perforation between the ticket and its stub: a dashed rule with a hole punched in each edge. */
function TearLine({ featured }: { featured: boolean }) {
  const hole = cn("absolute top-0 size-6 rounded-full border bg-[var(--l6-cream)]", featured ? "border-[var(--l6-gold)]" : "border-[var(--l6-gold)]/35")
  return (
    <div aria-hidden="true" className="relative z-10 h-6 shrink-0 overflow-hidden">
      <span className={cn(hole, "-left-3")} />
      <span className={cn(hole, "-right-3")} />
      <span className="absolute inset-x-6 top-1/2 border-t border-dashed border-[var(--l6-gold)]/45" />
    </div>
  )
}

/** One way into the hunt, cut like an admission ticket. The whole ticket is the link. */
function PathCard({ path, index, onEarly }: { path: Path; index: number; onEarly: (path: Path["id"]) => void }) {
  const reveal = useReveal()
  const featured = Boolean(path.featured)
  return (
    <motion.li {...reveal(index * 0.1, 40)} className={cn(SWIPE_ITEM, "group flex max-md:w-[88%]", featured && "md:-my-5")}>
      <div className="relative isolate flex w-full flex-col bg-[var(--l6-night)] text-[var(--l6-cream)] shadow-[0_30px_60px_-30px_rgba(12,9,7,0.8)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        {featured && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-[radial-gradient(ellipse_at_50%_105%,rgba(107,16,36,0.9),transparent_72%)]"
          />
        )}
                {/* Phones: the picture absorbs the height difference, so short tickets have no empty gap above the stub. */}
        <div className={cn("relative overflow-hidden max-md:min-h-28 max-md:flex-1 md:aspect-[4/3]", featured && "md:aspect-[4/3.1]")}>
          <Image
            src={path.image}
            alt={path.alt}
            fill
            sizes="(min-width: 768px) 30vw, 90vw"
            className={cn("object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100", path.position)}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-[var(--l6-night)]" />
        </div>
        <div className="relative -mt-3.5 flex flex-col items-center gap-2.5 px-5 pb-4 text-center md:flex-1 md:gap-4 md:pb-6 lg:px-7">
          <span
            className={cn(
              "inline-flex items-center gap-2.5 px-4 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.24em] before:size-1 before:rotate-45 before:bg-current before:content-[''] after:size-1 after:rotate-45 after:bg-current after:content-['']",
              path.badge.solid ? "bg-[var(--l6-gold)] text-[var(--l6-night)]" : "border border-[var(--l6-gold)]/60 bg-[var(--l6-night)] text-[var(--l6-gold)]",
            )}
          >
            {path.badge.label}
          </span>
          <h3 className={cn("text-balance font-serif text-2xl font-black leading-tight lg:text-3xl", featured && "text-[var(--l6-gold)]")}>{path.title}</h3>
          <p className="text-pretty font-sans text-sm leading-relaxed text-[var(--l6-cream)]/80 md:text-[15px] lg:text-base">{path.body}</p>
        </div>
        <TearLine featured={featured} />
        <div className={cn("flex flex-col items-center gap-3.5 px-5 pb-5 pt-3 text-center md:gap-5 md:pt-5 lg:px-7", featured ? "md:pb-16" : "md:pb-8")}>
          <div className="flex flex-col items-center gap-3">
            <Price price={path.price} />
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--l6-cream)]/65">{path.terms}</p>
          </div>
          {/* No transform or filter here: either would shrink the stretched ::after to the button itself. */}
          {REGISTRATION_OPEN ? (
            <Link
              href={START}
              data-track={`crown-path-${path.id}`}
              onClick={() => track(EV.crownPath, { path: path.id, target: "team" })}
              className={cn(
              "inline-flex min-h-11 w-full items-center justify-center rounded-full border px-4 py-3 text-center font-sans text-sm font-bold uppercase tracking-[0.1em] transition-colors md:px-5 md:tracking-[0.16em] duration-300 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-night)]",
              featured
                ? "border-[var(--l6-gold)] bg-[var(--l6-gold)] text-[var(--l6-night)] hover:border-[var(--l6-cream)] hover:bg-[var(--l6-cream)]"
                : "border-[var(--l6-gold)]/60 text-[var(--l6-cream)] hover:border-[var(--l6-gold)] hover:bg-[var(--l6-gold)] hover:text-[var(--l6-night)]",
            )}
            >
              {path.cta}
            </Link>
          ) : (
            <button
              type="button"
              data-track={`crown-path-${path.id}`}
              onClick={() => {
                track(EV.crownPath, { path: path.id, target: "too-early" })
                onEarly(path.id)
              }}
              className={cn(
              "inline-flex min-h-11 w-full items-center justify-center rounded-full border px-4 py-3 text-center font-sans text-sm font-bold uppercase tracking-[0.1em] transition-colors md:px-5 md:tracking-[0.16em] duration-300 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-night)]",
              featured
                ? "border-[var(--l6-gold)] bg-[var(--l6-gold)] text-[var(--l6-night)] hover:border-[var(--l6-cream)] hover:bg-[var(--l6-cream)]"
                : "border-[var(--l6-gold)]/60 text-[var(--l6-cream)] hover:border-[var(--l6-gold)] hover:bg-[var(--l6-gold)] hover:text-[var(--l6-night)]",
            )}
            >
              {path.cta}
            </button>
          )}
        </div>
        <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 border", featured ? "border-[var(--l6-gold)]" : "border-[var(--l6-gold)]/35")} />
        {featured && <Frame className="inset-1.5 sm:inset-2" />}
      </div>
    </motion.li>
  )
}

/**
 * While true the three tickets sit behind a «Έρχεται σύντομα» veil and the whole block is one link to
 * the carnival intro. Flip to false to make the tickets themselves clickable again.
 */
const PATHS_COMING_SOON = true
const COMING_SOON_HREF = "/carnival-intro"

function ComingSoonVeil() {
  return (
    <Link
      href={COMING_SOON_HREF}
      data-track="crown-paths-coming-soon"
      onClick={() => track(EV.crownPath, { path: "coming-soon", target: "carnival-intro" })}
      className="group/veil absolute inset-0 z-20 flex items-center justify-center bg-[var(--l6-cream)]/45 px-4 backdrop-blur-[3px] max-md:-inset-x-5 max-md:px-5 sm:max-md:-inset-x-8 sm:max-md:px-8 transition-colors duration-500 hover:bg-[var(--l6-cream)]/30 focus-visible:outline-none"
    >
      <span className="relative flex w-full flex-col md:max-w-md items-center gap-4 bg-[var(--l6-night)] px-6 py-9 text-center text-[var(--l6-cream)] shadow-[0_40px_80px_-30px_rgba(12,9,7,0.9)] transition-transform duration-500 ease-out group-hover/veil:-translate-y-1 group-focus-visible/veil:ring-2 group-focus-visible/veil:ring-[var(--l6-gold)] group-focus-visible/veil:ring-offset-4 group-focus-visible/veil:ring-offset-[var(--l6-cream)] motion-reduce:transition-none motion-reduce:group-hover/veil:translate-y-0 sm:px-10 sm:py-11">
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 border border-[var(--l6-gold)]" />
        <Frame className="inset-1.5 sm:inset-2" />
        <span className="inline-flex items-center gap-2.5 bg-[var(--l6-gold)] px-4 py-1.5 font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-[var(--l6-night)] before:size-1 before:rotate-45 before:bg-current before:content-[''] after:size-1 after:rotate-45 after:bg-current after:content-['']">
          Σύντομα
        </span>
        <span className="text-balance font-serif text-3xl font-black leading-tight text-[var(--l6-gold)] sm:text-4xl">
          Έρχεται σύντομα
        </span>
        <span className="max-w-[34ch] text-pretty font-sans text-sm leading-relaxed text-[var(--l6-cream)]/80 sm:text-base">
          Τα εισιτήρια και οι ομάδες ανοίγουν σε λίγο. Μέχρι τότε, δες τι σε περιμένει.
        </span>
        <span className="mt-1 inline-flex min-h-11 w-full max-w-xs items-center justify-center rounded-full border border-[var(--l6-gold)] bg-[var(--l6-gold)] px-5 py-3 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--l6-night)] transition-colors duration-300 group-hover/veil:border-[var(--l6-cream)] group-hover/veil:bg-[var(--l6-cream)]">
          Πάρε μια γεύση
        </span>
      </span>
    </Link>
  )
}

/** Where every «Ξεκίνα το κυνήγι» button lands: the three ways into the hunt. */
export function Paths() {
  const reveal = useReveal()
  const [early, setEarly] = useState<Path["id"] | null>(null)
  const film = useCrownFilm("paths")
  return (
    <Band tone="paper" id={JOIN_ID} labelledBy="join-title">
      <Title
        id="join-title"
        pre="ΔΙΑΛΕΞΕ ΠΩΣ ΘΑ ΜΠΕΙΣ"
        main="ΣΤΟ ΚΥΝΗΓΙ"
        lead={<p>Όλοι ξεκινούν από τον ίδιο πρόλογο, χωρίς κόστος. Η διαφορά είναι πόσο μακριά θα φτάσεις και αν θα διεκδικήσεις το έπαθλο.</p>}
        light
      />
      <motion.div {...reveal()} className="-mt-4 flex justify-center md:-mt-6">
        <button
          type="button"
          onClick={film.open}
          onPointerEnter={film.prepare}
          onFocus={film.prepare}
          data-track="crown-paths-film"
          className="group inline-flex min-h-12 items-center gap-3 rounded-full border border-[var(--l6-night)]/25 py-1.5 pl-1.5 pr-5 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--l6-night)] transition-colors hover:border-[var(--l6-wine)] hover:text-[var(--l6-wine)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-wine)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-cream)]"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-[var(--l6-night)] text-[var(--l6-gold)] transition-colors group-hover:bg-[var(--l6-wine)]">
            <Play className="size-3.5 translate-x-px fill-current" aria-hidden="true" />
          </span>
          Δες πώς λειτουργεί
        </button>
      </motion.div>
      {PATHS_COMING_SOON ? (
        <div className="relative">
          <div inert aria-hidden="true" className="select-none">
            <SwipeRow section="paths" count={PATHS.length} className="md:grid md:grid-cols-3 md:gap-5 md:py-5 lg:gap-8">
              {PATHS.map((path, i) => (
                <PathCard key={path.id} path={path} index={i} onEarly={setEarly} />
              ))}
            </SwipeRow>
          </div>
          <ComingSoonVeil />
        </div>
      ) : (
        <SwipeRow section="paths" count={PATHS.length} className="md:grid md:grid-cols-3 md:gap-5 md:py-5 lg:gap-8">
          {PATHS.map((path, i) => (
            <PathCard key={path.id} path={path} index={i} onEarly={setEarly} />
          ))}
        </SwipeRow>
      )}
      <div className="flex flex-col gap-6">
        <motion.ul {...reveal()} className="flex flex-col items-center gap-2 font-serif text-lg font-bold text-[var(--l6-night)] sm:flex-row sm:justify-center sm:gap-0 sm:text-xl">
          {PATH_FACTS.map((fact, i) => (
            <li
              key={fact}
              className={cn(
                "flex items-center",
                i > 0 && "sm:before:mx-5 sm:before:size-1.5 sm:before:rotate-45 sm:before:bg-[var(--l6-wine)] sm:before:content-['']",
              )}
            >
              {fact}
            </li>
          ))}
        </motion.ul>
        {/* The asterisk it explains only appears in this section next to the priced ticket. */}
        {SHOW_PRICES && <PrizeNote tone="paper" />}
      </div>
      <TooEarlyDialog
        path={early}
        onClose={() => setEarly(null)}
        onWatch={() => {
          film.open()
          setEarly(null)
        }}
      />
      {film.player}
    </Band>
  )
}
