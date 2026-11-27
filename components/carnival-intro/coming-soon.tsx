import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Hourglass } from "lucide-react"
import { Shell } from "@/components/landing6/shell"

export function CarnivalComingSoon() {
  return (
    <Shell>
      <main className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-6xl flex-col items-center justify-center gap-10 px-5 py-16 sm:px-8 lg:flex-row lg:gap-16">
        <div className="relative aspect-[4/5] w-full max-w-sm overflow-hidden rounded-3xl border border-[var(--l6-gold)]/25 lg:max-w-md">
          <Image
            src="/crown/path-carnival.webp"
            alt="Χέρι με βελούδινο γάντι κρατά χρυσή καρναβαλική μάσκα με φτερά, μέσα σε βροχή από κομφετί"
            fill
            priority
            sizes="(min-width: 1024px) 28rem, 24rem"
            className="object-cover opacity-80 blur-[2px] grayscale-[35%]"
          />
          <div className="absolute inset-0 bg-[var(--l6-night)]/45" aria-hidden="true" />
          <span className="absolute inset-x-6 bottom-6 inline-flex items-center justify-center gap-2 rounded-full border border-dashed border-[var(--l6-gold)]/60 bg-[var(--l6-night)]/70 px-5 py-3 font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--l6-gold)] backdrop-blur">
            <Hourglass className="size-4" aria-hidden="true" />
            Έρχεται σύντομα
          </span>
        </div>

        <div className="flex max-w-xl flex-col items-center gap-6 text-center lg:items-start lg:text-left">
          <p className="font-sans text-xs font-bold uppercase tracking-[0.24em] text-[var(--l6-gold)]">
            The Hunt × Καλαματιανό Καρναβάλι
          </p>
          <h1 className="text-balance font-serif text-4xl font-black leading-tight text-[var(--l6-cream)] sm:text-5xl">
            Μια γεύση από όσα έρχονται
          </h1>
          <p className="text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/75">
            Ετοιμάζουμε ένα μικρό δείγμα του κυνηγιού: μια αφίσα, ένα κρυπτογραφημένο μήνυμα κι ένα κλειδί που θα πρέπει να βρεις
            μόνος σου. Δεν είναι ο πρόλογος, είναι μια πρώτη ματιά στον τρόπο που παίζεται το The Hunt. Ανοίγει σύντομα.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/themissingcrown"
              data-track="carnival-soon-crown"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-night)]"
            >
              Το χαμένο στέμμα
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/"
              data-track="carnival-soon-home"
              className="inline-flex h-12 items-center justify-center rounded-full border border-[var(--l6-cream)]/20 px-6 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-cream)] transition hover:border-[var(--l6-gold)]/60 hover:text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
            >
              Αρχική
            </Link>
          </div>
        </div>
      </main>
    </Shell>
  )
}
