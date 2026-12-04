"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ArrowLeft, ArrowRight, Crown, LogIn, Menu, UserRound, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import { PROFILE_PATH } from "@/lib/profile"
import { scrollToHash } from "@/lib/scroll-to-hash"
import { cn } from "@/lib/utils"
import { EASE, HUB, SITE_BAR, type BarConfig, type NavLink } from "./data"
import { TopbarBrand } from "./brand-mark"
import { AdminSettingsButton } from "./admin-settings"
import { GiveawayChip } from "@/components/gta-giveaway/giveaway-chip"
import { GiveawayPopup } from "@/components/gta-giveaway/giveaway-popup"
import { CARNIVAL_PATH } from "@/lib/carnival-intro/limits"

const ROUND_BUTTON =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--l6-cream)]/15 text-[var(--l6-cream)] transition hover:border-[var(--l6-gold)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"

/** Sign-in when signed out, the account profile when signed in. Hidden while the session is still loading. */
function AccountButton({ bar }: { bar: BarConfig["kind"] }) {
  const { data: session, isPending } = useSession()
  const signedIn = !!session?.user
  const label = signedIn ? "Το προφίλ μου" : "Σύνδεση"
  return (
    <Link
      href={signedIn ? PROFILE_PATH : "/sign-in"}
      aria-label={label}
      title={label}
      onClick={() => track(EV.landing6Nav, { bar, where: "topbar", target: signedIn ? "profile" : "sign-in" })}
      className={cn(ROUND_BUTTON, "relative", isPending && "invisible")}
    >
      {signedIn ? <UserRound className="size-[18px]" aria-hidden="true" /> : <LogIn className="size-[18px]" aria-hidden="true" />}
      {signedIn && <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[var(--l6-gold)] ring-2 ring-[var(--l6-night)]" />}
    </Link>
  )
}

function FeaturedTag({ tag, className }: { tag: string; className?: string }) {
  return (
    <span className={cn("rounded-full bg-[var(--l6-gold)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase leading-none tracking-[0.16em] text-[var(--l6-night)]", className)}>
      {tag}
    </span>
  )
}

function isCurrent(link: NavLink, pathname: string | null) {
  return !link.href.includes("#") && link.href === pathname
}

export function Topbar({
  tools,
  brand,
  brandLabel = "The Hunt, αρχική",
  brandHref = HUB,
  config = SITE_BAR,
}: {
  tools?: ReactNode
  brand?: ReactNode
  brandLabel?: string
  brandHref?: string
  config?: BarConfig
}) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { kind, cta, back } = config
  const { data: session } = useSession()
  const signedIn = !!session?.user
  const nav = config.nav.filter((l) => (signedIn ? !l.signedOut : !l.signedIn))
  const featured = nav.find((l) => l.featured)
  const onGiveaway = !!pathname?.startsWith(CARNIVAL_PATH)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    document.documentElement.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && toggle(false)
    window.addEventListener("keydown", onKey)
    return () => {
      document.documentElement.style.overflow = ""
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  const toggle = (next: boolean) => {
    setOpen(next)
    track(EV.landing6Menu, { action: next ? "open" : "close" })
  }

  const onNav = (target: string, where: "topbar" | "menu") => {
    track(EV.landing6Nav, { bar: kind, where, target })
    if (where === "menu") setOpen(false)
  }

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b bg-[var(--l6-night)] transition-[border-color,box-shadow] duration-500",
          scrolled || open ? "border-[var(--l6-gold)]/25 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7)]" : "border-[var(--l6-cream)]/10",
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-5 sm:gap-6 sm:px-8">
          <div className="flex min-w-0 items-center gap-5">
            <Link
              href={brandHref}
              aria-label={brandLabel}
              className="flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
            >
              {brand ?? <TopbarBrand />}
            </Link>
            {back && (
              <Link
                href={back.href}
                onClick={() => onNav(back.id, "topbar")}
                className="hidden items-center gap-1.5 border-l border-[var(--l6-cream)]/15 pl-5 font-sans text-xs font-semibold text-[var(--l6-cream)]/55 transition hover:text-[var(--l6-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] xl:inline-flex"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {back.label}
              </Link>
            )}
          </div>

          <nav aria-label="Κύρια πλοήγηση" className="hidden items-center gap-1 xl:flex">
            {nav.map((l) => {
              const current = isCurrent(l, pathname)
              // For now the GTA VI giveaway takes the featured spot; the crown moves to the round icon on the right.
              if (l.featured && !onGiveaway) return <GiveawayChip key={l.href} variant="nav" />
              if (l.featured) {
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => onNav(l.id, "topbar")}
                    className="group mr-2 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[var(--l6-gold)]/70 bg-[var(--l6-gold)]/10 py-1.5 pl-3 pr-1.5 font-sans text-[13px] font-bold text-[var(--l6-gold)] transition hover:border-[var(--l6-gold)] hover:bg-[var(--l6-gold)]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
                  >
                    <Crown className="size-4" aria-hidden="true" />
                    {l.label}
                    <FeaturedTag tag={l.featured.tag} />
                  </Link>
                )
              }
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={current ? "page" : undefined}
                  onClick={(e) => {
                    onNav(l.id, "topbar")
                    scrollToHash(e, l.href)
                  }}
                  className={cn(
                    "whitespace-nowrap rounded-full px-3 py-2 font-sans text-[13px] font-semibold transition hover:bg-[var(--l6-cream)]/[0.06] hover:text-[var(--l6-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]",
                    current ? "text-[var(--l6-gold)]" : "text-[var(--l6-cream)]/75",
                  )}
                >
                  {l.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {tools}
            {!onGiveaway && (
              <span className="contents xl:hidden">
                <GiveawayChip />
              </span>
            )}
            {featured && !isCurrent(featured, pathname) && (
              <Link
                href={featured.href}
                aria-label={featured.label}
                title={featured.label}
                onClick={() => onNav(featured.id, "topbar")}
                className={cn(
                  "relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--l6-gold)] bg-[var(--l6-gold)]/15 text-[var(--l6-gold)] transition hover:bg-[var(--l6-gold)]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]",
                  onGiveaway && "xl:hidden",
                )}
              >
                <Crown className="size-[18px]" aria-hidden="true" />
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex size-3">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[var(--l6-gold)] opacity-60 motion-reduce:animate-none" />
                  <span className="relative size-3 rounded-full bg-[var(--l6-gold)] ring-2 ring-[var(--l6-night)]" />
                </span>
              </Link>
            )}
            <AdminSettingsButton className={ROUND_BUTTON} />
            <AccountButton bar={kind} />
            <Link
              href={cta.href}
              onClick={(e) => {
                track(EV.landing6Cta, { where: "topbar", target: cta.target })
                scrollToHash(e, cta.href)
              }}
              className="group hidden h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--l6-gold)] pl-5 pr-4 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] sm:inline-flex"
            >
              {cta.label}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-label={open ? "Κλείσιμο μενού" : "Άνοιγμα μενού"}
              aria-expanded={open}
              aria-controls="l6-menu"
              onClick={() => toggle(!open)}
              className={cn(ROUND_BUTTON, "xl:hidden")}
            >
              {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="l6-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Μενού"
            className="fixed inset-x-0 bottom-0 top-16 z-30 flex flex-col overflow-y-auto bg-[var(--l6-night)] px-6 pb-10 pt-6 xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <nav aria-label="Μενού κινητού" className="flex flex-col gap-2">
              {nav.map((l, i) => {
                const current = isCurrent(l, pathname)
                if (l.featured && !onGiveaway) {
                  return (
                    <motion.div key={l.href} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, duration: 0.6, ease: EASE }}>
                      <GiveawayChip variant="menu" className="mb-2" />
                    </motion.div>
                  )
                }
                if (l.featured) {
                  return (
                    <motion.div key={l.href} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, duration: 0.6, ease: EASE }}>
                      <Link
                        href={l.href}
                        aria-current={current ? "page" : undefined}
                        onClick={() => onNav(l.id, "menu")}
                        className="mb-2 flex items-center gap-4 border border-[var(--l6-gold)] bg-[var(--l6-gold)]/10 p-4 text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
                      >
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--l6-gold)] text-[var(--l6-night)]">
                          <Crown className="size-6" aria-hidden="true" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <FeaturedTag tag={l.featured.tag} className="self-start" />
                          <span className="font-serif text-2xl font-bold leading-tight">{l.label}</span>
                        </span>
                        <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                      </Link>
                    </motion.div>
                  )
                }
                return (
                  <motion.div key={l.href} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.06, duration: 0.6, ease: EASE }}>
                    <Link
                      href={l.href}
                      aria-current={current ? "page" : undefined}
                      onClick={(e) => {
                        onNav(l.id, "menu")
                        // Wait for the menu to close and release the page scroll lock.
                        scrollToHash(e, l.href, 80)
                      }}
                      className={cn(
                        "flex items-center justify-between border-b border-[var(--l6-cream)]/10 py-5 font-serif text-3xl font-bold focus-visible:outline-none focus-visible:text-[var(--l6-gold)]",
                        current ? "text-[var(--l6-gold)]" : "text-[var(--l6-cream)]",
                      )}
                    >
                      {l.label}
                      <span aria-hidden="true" className="size-2 rotate-45 bg-[var(--l6-gold)]" />
                    </Link>
                  </motion.div>
                )
              })}
            </nav>
            <motion.div
              className="mt-auto flex flex-col gap-3 pt-8"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.6, ease: EASE }}
            >
              {!onGiveaway && featured && (
                <Link
                  href={featured.href}
                  onClick={() => onNav(featured.id, "menu")}
                  className="flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--l6-gold)] bg-[var(--l6-gold)]/10 font-sans text-sm font-bold text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
                >
                  <Crown className="size-4" aria-hidden="true" />
                  {featured.label}
                </Link>
              )}
              {back && (
                <Link
                  href={back.href}
                  onClick={() => onNav(back.id, "menu")}
                  className="flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--l6-cream)]/15 font-sans text-sm font-bold text-[var(--l6-cream)]/80"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  {back.label}
                </Link>
              )}
              <Link
                href={cta.href}
                onClick={() => {
                  track(EV.landing6Cta, { where: "menu", target: cta.target })
                  setOpen(false)
                }}
                className="flex h-14 items-center justify-center rounded-full bg-[var(--l6-gold)] font-sans text-sm font-bold uppercase tracking-[0.22em] text-[var(--l6-night)]"
              >
                {cta.menuLabel}
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {!onGiveaway && <GiveawayPopup />}
    </>
  )
}
