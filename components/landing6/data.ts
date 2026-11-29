import type { CSSProperties } from "react"
import { LEGAL_ORG } from "@/lib/legal"

export const EASE = [0.16, 1, 0.3, 1] as const

/** Night ink, logo gold, paper cream and carnival wine. Pythea is the same image, desaturated. */
export const PALETTE = {
  "--l6-night": "#0c0907",
  "--l6-gold": "#e0b04a",
  "--l6-cream": "#f5ecdb",
  "--l6-wine": "#6b1024",
  "--l6-ash": "#17130f",
} as CSSProperties

export const HUB = "/"
export const CHOOSER = "/hunts"

export type HuntId = "carnival" | "pythea" | "next"

export interface Hunt {
  id: HuntId
  status: "live" | "done" | "soon"
  /** Featured and open for sign-ups, but the hunt itself has not started yet. */
  upcoming?: boolean
  statusLabel: string
  kicker: string
  title: string
  body: string[]
  facts: string[]
  /** `note` = small unit under the value, `mark` = asterisk for a footnote, `secret` = show a "?" with this hint instead of the value. */
  ledger?: { label: string; value: string; note?: string; mark?: boolean; secret?: string }[]
  /** Phone version of the ledger as one sentence; `**…**` = highlighted figure. */
  summary?: string
  perk?: string
  /** Seal over the photo. Phones always show it instead of the status badge; desktop only on hover (done hunts). */
  stamp?: { word: string; top: string; bottom: string }
  /** Case-file number on the folder tab above the card. */
  file?: string
  /** Evidence tag pinned to the photo on desktop. */
  evidence?: { code: string; label: string }
  image: string
  imageAlt: string
  href?: string
  cta: string
}

export const HUNTS: Hunt[] = [
  {
    id: "carnival",
    status: "live",
    upcoming: true,
    statusLabel: "Έρχεται σύντομα",
    kicker: "The Hunt × Καλαματιανό Καρναβάλι",
    title: "Το χαμένο στέμμα",
    body: [
      "Ένα κυνήγι βασισμένο στην ιστορία της Ιζαμπώ, της πριγκίπισσας του Καλαματιανού Καρναβαλιού.",
      "Ζήσε μια εναλλακτική εκδοχή της ιστορίας της, με την ομάδα σου και σκηνικό όλη την Καλαμάτα.",
    ],
    facts: ["Κρυφοί γρίφοι", "3 εβδομάδες", "Έπαθλο 2.000 €*"],
    ledger: [
      { label: "Γρίφοι", value: "?", secret: "Θα μάθεις όταν παίξεις" },
      { label: "Διάρκεια", value: "3", note: "εβδομάδες" },
      { label: "Έπαθλο", value: "2.000 €", mark: true },
    ],
    summary: "**Κρυφοί γρίφοι** σε **3 εβδομάδες**, για συνολικό έπαθλο **2.000 €**",
    perk: "Δωρεάν για καρναβαλικές ομάδες",
    stamp: { word: "Έρχεται σύντομα", top: "The Hunt × Καρναβάλι", bottom: "Καλαμάτα" },
    image: "/landing/mission-carnival-v2.webp",
    imageAlt: "Σφραγισμένος φάκελος με κόκκινο βουλοκέρι TH δίπλα σε χρυσή καρναβαλική μάσκα",
    href: "/themissingcrown",
    cta: "Μπες στο κυνήγι",
  },
  {
    id: "pythea",
    status: "done",
    statusLabel: "Ολοκληρώθηκε",
    kicker: "The Hunt · Καλοκαίρι 2026",
    title: "Το ταξίδι του Πυθέα",
    body: [
      "Η πρώτη αποστολή του The Hunt. Οι ομάδες ακολούθησαν το ημερολόγιο του Πυθέα σε δέκα σημεία στην Καλαμάτα.",
      "Στη συνέχεια, λύνοντας δύο επιπλέον γρίφους, βρήκαν την πυξίδα του και, εν τέλει, τον θησαυρό του.",
    ],
    facts: ["12 γρίφοι", "Έπαθλο 500 €", "29 Ιουλ – 1 Αυγ 2026"],
    ledger: [
      { label: "Γρίφοι", value: "12" },
      { label: "Έπαθλο", value: "500 €" },
      { label: "Κυνήγι 2026", value: "29.7–1.8" },
    ],
    summary: "Λύθηκαν **12 γρίφοι** από **29.7 έως 1.8.2026**, για συνολικό έπαθλο **500 €**",
    stamp: { word: "Ολοκληρώθηκε", top: "The Hunt · Πυθέας", bottom: "Lighthouse · 1.8.2026" },
    image: "/landing/mission-pythea-v2.webp",
    imageAlt: "Δερμάτινο ημερολόγιο «Πυθέας ο Μεσσήνιος» με βουλοκέρι πάνω σε ξύλινο γραφείο",
    href: "/standings",
    cta: "Τελική κατάταξη",
  },
  {
    id: "next",
    status: "soon",
    statusLabel: "Σύντομα",
    kicker: "The Hunt · Καλαμάτα",
    title: "Έρχονται περισσότερα",
    body: ["Ο φάκελος είναι ακόμα σφραγισμένος. Ακολούθησέ μας για να μάθεις πρώτος πότε ανοίγει."],
    facts: [],
    image: "/landing/hero-kalamata-map.webp",
    imageAlt: "",
    cta: "Σφραγισμένο",
  },
]

export const SOCIALS = [
  { id: "instagram", label: "Instagram", handle: LEGAL_ORG.instagram, href: LEGAL_ORG.instagramUrl },
  { id: "tiktok", label: "TikTok", handle: LEGAL_ORG.instagram, href: "https://www.tiktok.com/@thehuntkalamata" },
  { id: "facebook", label: "Facebook", handle: LEGAL_ORG.instagram, href: "https://www.facebook.com/thehuntkalamata" },
] as const

export const CONTACT_EMAIL = LEGAL_ORG.contactEmail

export interface NavLink {
  href: string
  label: string
  /** Short id for tracking. */
  id: string
  /** Shown only to signed-in players. */
  signedIn?: boolean
  /** Shown only before signing in. */
  signedOut?: boolean
  /** The current hunt: drawn as a gold pill on desktop, a crown button + card on phones. Short tag beside it. */
  featured?: { tag: string }
}

export interface BarCta {
  href: string
  label: string
  /** Label of the big button at the bottom of the phone menu. */
  menuLabel: string
  target: string
}

export interface BarConfig {
  kind: "site" | "hunt"
  nav: readonly NavLink[]
  cta: BarCta
  /** Hunt pages: a quiet way back to every hunt. */
  back?: NavLink
}

/** Site pages: real pages first, then the two hub sections that have no page of their own. */
export const SITE_BAR: BarConfig = {
  kind: "site",
  nav: [
    // The hunt running now, one click away from every site page.
    { id: "current-hunt", href: "/themissingcrown", label: "Το χαμένο στέμμα", featured: { tag: "Νέο" } },
    { id: "hunts", href: CHOOSER, label: "Κυνήγια" },
    { id: "how-to-play", href: "/themissingcrown#how", label: "Πώς παίζω;", signedOut: true },
    { id: "standings", href: "/standings", label: "Κατάταξη", signedIn: true },
    { id: "about", href: `${HUB}#about`, label: "Ποιοι είμαστε" },
    { id: "contact", href: `${HUB}#socials`, label: "Επικοινωνία" },
  ],
  cta: { href: CHOOSER, label: "Παίξε", menuLabel: "Διάλεξε κυνήγι", target: "hunts" },
}

export const CROWN = "/themissingcrown"

const CROWN_NAV: readonly NavLink[] = [
  { id: "treasure", href: `${CROWN}#treasure`, label: "Έπαθλο" },
  { id: "how", href: `${CROWN}#how`, label: "Πώς παίζεται" },
  { id: "teams", href: `${CROWN}#teams`, label: "Ομάδες" },
  { id: "faq", href: `${CROWN}#faq`, label: "FAQ" },
]

const BACK_TO_HUNTS: NavLink = { id: "all-hunts", href: CHOOSER, label: "Όλα τα κυνήγια" }

/** The Missing Crown page: its own sections, team sign-up as the gold button. */
export const CROWN_BAR: BarConfig = {
  kind: "hunt",
  nav: CROWN_NAV,
  back: BACK_TO_HUNTS,
  cta: { href: `${CROWN}/team`, label: "Δήλωσε ομάδα", menuLabel: "Δήλωσε ομάδα", target: "team" },
}

/** The carnival puzzle page: same hunt links, the gold button leads back to the hunt. */
export const CROWN_INTRO_BAR: BarConfig = {
  kind: "hunt",
  nav: CROWN_NAV,
  back: BACK_TO_HUNTS,
  cta: { href: CROWN, label: "Το κυνήγι", menuLabel: "Πίσω στο κυνήγι", target: "crown" },
}
