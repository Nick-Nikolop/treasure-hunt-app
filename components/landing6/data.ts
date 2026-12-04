import type { CSSProperties } from "react"
import { LEGAL_ORG } from "@/lib/legal"
import { NEXT_HUNT_LABEL, NEXT_HUNT_PATH, NEXT_HUNT_PREVIEW_PATH } from "@/lib/next-hunt"
import { CARNIVAL_PATH } from "@/lib/carnival-intro/limits"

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
    // The name and theme stay secret until the reveal (lib/next-hunt.ts): nothing here may hint at them.
    kicker: "The Hunt · Καλαμάτα",
    title: NEXT_HUNT_LABEL,
    body: [
      "Ο φάκελος είναι ακόμα σφραγισμένος. Ετοιμάζουμε ένα νέο κυνήγι, με την ομάδα σου και σκηνικό όλη την Καλαμάτα.",
      "Ακολούθησέ μας για να μάθεις πρώτος πότε ανοίγει.",
    ],
    facts: ["Κρυφοί γρίφοι", "Ομαδικό κυνήγι", "Έρχεται σύντομα"],
    ledger: [
      { label: "Γρίφοι", value: "?", secret: "Θα μάθεις όταν παίξεις" },
      { label: "Ιστορία", value: "?", secret: "Αποκαλύπτεται σύντομα" },
      { label: "Έπαθλο", value: "?", secret: "Ανακοινώνεται σύντομα" },
    ],
    summary: "**Κρυφοί γρίφοι** και μια νέα ιστορία που **αποκαλύπτεται σύντομα**",
    stamp: { word: "Έρχεται σύντομα", top: "The Hunt", bottom: "Καλαμάτα" },
    image: "/landing/hero-desk.webp",
    imageAlt: "Παλιός χάρτης της Καλαμάτας πάνω σε ξύλινο γραφείο, με κλειδί, πυξίδα και μεγεθυντικό φακό",
    href: NEXT_HUNT_PATH,
    cta: "Δες τι έρχεται",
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
    // The featured spot belongs to the GTA VI giveaway (drawn as its chip by the topbar).
    { id: "current-hunt", href: CARNIVAL_PATH, label: "GTA VI Giveaway", featured: { tag: "Νέο" } },
    { id: "hunts", href: CHOOSER, label: "Κυνήγια" },
    { id: "standings", href: "/standings", label: "Κατάταξη", signedIn: true },
    { id: "about", href: `${HUB}#about`, label: "Ποιοι είμαστε" },
    { id: "contact", href: `${HUB}#socials`, label: "Επικοινωνία" },
  ],
  cta: { href: CHOOSER, label: "Παίξε", menuLabel: "Διάλεξε κυνήγι", target: "hunts" },
}

export const CROWN = NEXT_HUNT_PREVIEW_PATH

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

/** The GTA VI giveaway page: the site links (no link to the secret next hunt), the gold button leads to every hunt. */
export const CROWN_INTRO_BAR: BarConfig = {
  kind: "hunt",
  nav: SITE_BAR.nav,
  back: BACK_TO_HUNTS,
  cta: { href: CHOOSER, label: "Κυνήγια", menuLabel: "Διάλεξε κυνήγι", target: "hunts" },
}
