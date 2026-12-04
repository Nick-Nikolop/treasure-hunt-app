import { BookOpen, Crown, Drama, Eye, Flag, Hourglass, KeyRound, Lock, MapPinned, Megaphone, MessagesSquare, Trophy, Users, type LucideIcon } from "lucide-react"

import { NEXT_HUNT_PREVIEW_PATH, NEXT_HUNT_TEAM_PATH } from "@/lib/next-hunt"

export const CROWN = NEXT_HUNT_PREVIEW_PATH
/** The first step of the hunt: the poster cipher. */
export const START = NEXT_HUNT_TEAM_PATH

/** The total cash prize, as it is printed everywhere on the page. */
export const PRIZE = "2.000 €"

export const PRIZE_NOTE = "* Συνολικό έπαθλο. Οι όροι και ο τρόπος που μοιράζεται ανακοινώνονται σύντομα."

/**
 * Prices stay hidden until they are announced. Set to true to bring back the early bird numbers
 * exactly as they were: the tickets, the «Παρέες και φίλοι» card and the cost answer of the FAQ.
 */
export const SHOW_PRICES: boolean = false

export const HERO_IMAGE = {
  src: "/crown/crown-hero-hd.webp",
  alt: "Χρυσό στέμμα με κόκκινες πέτρες και μαργαριτάρια πάνω σε βυσσινί βελούδο",
}

interface Point {
  icon: LucideIcon
  title: string
  body: string
}

/** The four promises on the torn paper strip under the hero, two lines each. `mark` = prize asterisk. */
export const TRUST: { icon: LucideIcon; lines: [string, string]; mark?: boolean }[] = [
  { icon: Drama, lines: ["Σε συνεργασία με το", "Καλαματιανό Καρναβάλι"] },
  { icon: Trophy, lines: ["Συνολικό", `έπαθλο ${PRIZE}`], mark: true },
  { icon: Hourglass, lines: ["Το κυνήγι έχει", "διάρκεια 3 εβδομάδες"] },
  { icon: MapPinned, lines: ["Με σκηνικό όλη", "την Καλαμάτα"] },
]

export interface Showpiece {
  title: string
  body: string
  image: string
  alt: string
  position?: string
  badge?: { label: string; solid?: boolean }
}

export const TREASURE: Showpiece[] = [
  {
    title: "Το στέμμα",
    body: "Ανήκει στην Ιζαμπώ, την πριγκίπισσα που γεννήθηκε στο κάστρο της πόλης. Στη δική μας εκδοχή της ιστορίας της το στέμμα χάθηκε, και όλα τα ίχνη οδηγούν σε αυτό.",
    image: "/crown/crown-velvet.webp",
    alt: "Χρυσό στέμμα με κόκκινες πέτρες πάνω σε βελούδο, μέσα σε παλιό ξύλινο σεντούκι",
    position: "object-[68%_50%]",
  },
  {
    title: "Το έπαθλο",
    body: `Συνολικό έπαθλο ${PRIZE}* για τις νικήτριες ομάδες. Λύσε τους γρίφους με την ομάδα σου και ακολούθησε τα ίχνη ως τον θησαυρό της Ιζαμπώ, στο τέλος της διαδρομής.`,
    image: "/landing/mission-carnival-v2.webp",
    alt: "Σφραγισμένος φάκελος με κόκκινο βουλοκέρι TH δίπλα σε χρυσή καρναβαλική μάσκα",
    position: "object-[50%_60%]",
  },
]

export const STEPS = [
  {
    title: "Κάνε εγγραφή",
    body: "Φτιάξε τον λογαριασμό σου στο The Hunt για να μπεις στο κυνήγι. Για τις καρναβαλικές ομάδες η συμμετοχή είναι δωρεάν.",
    image: "/crown/step-phone.webp",
    alt: "Χέρι κρατά ένα κινητό με το χρυσό σήμα TH του The Hunt στην οθόνη, σε πλακόστρωτο στενό τη νύχτα",
    position: "object-[50%_50%]",
  },
  {
    title: "Φτιάξε την ομάδα σου",
    body: "Μάζεψε την παρέα σου και δώσε όνομα στην ομάδα. Θα ψάξετε μαζί, θα λύσετε μαζί και θα φτάσετε μαζί ως το τέλος.",
    image: "/crown/step-crew.webp",
    alt: "Πέντε φίλοι με χειμωνιάτικα ρούχα κοιτούν μαζί έναν χάρτη και ένα κινητό σε ηλιόλουστη πλατεία της πόλης",
    position: "object-[50%_50%]",
  },
  {
    title: "Λύσε τους γρίφους",
    body: "Κάθε γρίφος σε στέλνει σε ένα πραγματικό σημείο της Καλαμάτας. Πόσοι είναι; Θα το μάθεις μόνο αν παίξεις.",
    image: "/crown/step-riddle.webp",
    alt: "Χέρια σκυμμένα πάνω από έναν παλιό χάρτη, με ένα δάχτυλο να δείχνει το σημαδεμένο σημείο στο τέλος μιας διακεκομμένης διαδρομής",
    position: "object-[50%_100%]",
  },
] as const

/** Decorative backdrop of the whole band: the coins sit on its right half, the left is bare velvet for the text. */
export const CHANCE_IMAGE = "/crown/chance-coins-florin.webp"

export const CHANCE: Point[] = [
  {
    icon: Eye,
    title: "Παρατήρηση, λογική, συνεργασία",
    body: "Άλλος προσέχει τις λεπτομέρειες, άλλος ξέρει την πόλη, άλλος λύνει τους γρίφους. Στην ομάδα όλοι έχουν ρόλο.",
  },
  {
    icon: BookOpen,
    title: "Δεν χρειάζεται να ξέρεις την ιστορία",
    body: "Ό,τι χρειάζεσαι θα το βρεις στον δρόμο. Αν ξέρεις ήδη την Ιζαμπώ, θα δεις μια εναλλακτική εκδοχή της ιστορίας της.",
  },
  {
    icon: Users,
    title: "Παίζεις με την παρέα σου",
    body: "Το χαμένο στέμμα είναι φτιαγμένο για ομάδες. Όσο περισσότερα μάτια κοιτάζουν, τόσο λιγότερα στοιχεία ξεφεύγουν.",
  },
  {
    icon: MessagesSquare,
    title: "Μια κοινότητα δίπλα σου",
    body: "Στα social μας ανακοινώνουμε τα νέα και τα στοιχεία. Εκεί θα βρεις κι άλλους κυνηγούς.",
  },
]

/** Decorative backdrop of every experience card: an engraved map of the Peloponnese. */
export const EXPERIENCE_MAP = "/crown/map-peloponnese.webp"

export const EXPERIENCE: Point[] = [
  {
    icon: KeyRound,
    title: "Η δυσκολία ανεβαίνει",
    body: "Οι πρώτοι γρίφοι λύνονται εύκολα, όμως η πρόκληση μεγαλώνει σε κάθε βήμα. Κάθε λύση σε φέρνει πιο κοντά στον θησαυρό.",
  },
  {
    icon: Users,
    title: "Ένα παιχνίδι για ομάδες",
    body: "Μάζεψε την παρέα σου και μοιράστε τους ρόλους. Όσο περισσότερα μάτια κοιτάζουν, τόσο λιγότερα στοιχεία ξεφεύγουν.",
  },
  {
    icon: Crown,
    title: "Ένας αληθινός θησαυρός",
    body: `Τα ίχνη οδηγούν στο χαμένο στέμμα της Ιζαμπώ και, μετά από μια τελευταία δοκιμασία, στον θησαυρό της, με συνολικό έπαθλο ${PRIZE}* για τις νικήτριες ομάδες.`,
  },
]

export const RULES: Point[] = [
  {
    icon: Flag,
    title: "Ο θησαυρός κλείνει το κυνήγι",
    body: "Το στέμμα δεν είναι το τέλος. Μετά από αυτό ακολουθεί μια τελευταία δοκιμασία ως τον θησαυρό της Ιζαμπώ. Μόλις βρεθεί ο θησαυρός, το κυνήγι τελειώνει για όλους.",
  },
  {
    icon: Lock,
    title: "Οι γρίφοι μένουν κρυφοί",
    body: "Πόσοι είναι και πού οδηγούν δεν το ξέρει καμία ομάδα από πριν. Θα το μάθεις μόνο αν παίξεις.",
  },
  {
    icon: Megaphone,
    title: "Όλα ανακοινώνονται δημόσια",
    body: "Τα νέα, τα στοιχεία και οι νικητές βγαίνουν πρώτα στα social μας. Οι όροι του επάθλου ανακοινώνονται σύντομα.",
  },
]

/** Per person. `was` is the original price, `now` the early bird one. Printed only while `SHOW_PRICES` is on. */
export const PRICE = { was: 20, now: 12 } as const

/** People per team. */
export const TEAM = { min: 3, max: 8 } as const

export const CREW: Showpiece[] = [
  {
    title: "Καρναβαλικές ομάδες",
    body: "Η ομάδα σας ετοιμάζει ήδη τις στολές της; Η συμμετοχή στο κυνήγι είναι δωρεάν για όλες τις καρναβαλικές ομάδες. Μαζέψτε το πλήρωμα και ξεκινήστε από την πρόσκληση.",
    image: "/crown/crew-carnival.webp",
    alt: "Πέντε φίλοι με καρναβαλικές στολές και μάσκες περπατούν μαζί σε πλακόστρωτο στενό τη νύχτα, ανάμεσα σε κομφετί και γιορτινά φώτα",
    position: "object-[50%_50%]",
    badge: { label: "Δωρεάν", solid: true },
  },
  {
    title: "Παρέες και φίλοι",
    body: SHOW_PRICES
      ? `Δεν ανήκεις σε καρναβαλική ομάδα; Μάζεψε την παρέα σου, από ${TEAM.min} έως ${TEAM.max} άτομα, και μπες κι εσύ στο κυνήγι. Ο πρόλογος είναι δωρεάν και ολόκληρο το κυνήγι κοστίζει τώρα ${PRICE.now} € το άτομο, αντί για ${PRICE.was} €.`
      : `Δεν ανήκεις σε καρναβαλική ομάδα; Μάζεψε την παρέα σου, από ${TEAM.min} έως ${TEAM.max} άτομα, και μπες κι εσύ στο κυνήγι. Ο πρόλογος είναι δωρεάν για όλους και η τιμή για ολόκληρο το κυνήγι ανακοινώνεται σύντομα.`,
    image: "/landing/about-team-church.webp",
    alt: "Τέσσερις κυνηγοί σκυμμένοι πάνω από ένα κινητό σε βρεγμένη πλατεία τη νύχτα",
    position: "object-[50%_35%]",
    badge: { label: SHOW_PRICES ? "Early bird" : "Δωρεάν πρόλογος" },
  },
]

/** The section every «Ξεκίνα το κυνήγι» button scrolls to. */
export const JOIN_ID = "join"

export interface Path {
  id: "prologue" | "full" | "carnival"
  title: string
  /** `soon` = paid, but the price is not announced yet. */
  price: "free" | "soon" | { was: number; now: number }
  /** One short line under the price: who it is for or what it needs. */
  terms: string
  body: string
  cta: string
  image: string
  alt: string
  position?: string
  badge: { label: string; solid?: boolean }
  featured?: boolean
}

export const PATHS: Path[] = [
  {
    id: "prologue",
    title: "Ο πρόλογος",
    price: "free",
    terms: "Χρειάζεται μόνο λογαριασμός",
    body: "Φτιάξε τον λογαριασμό σου και μπες στην ιστορία του χαμένου στέμματος. Κάνε την αρχή και δες αν το κυνήγι σού ταιριάζει, χωρίς να πληρώσεις τίποτα.",
    cta: "Ξεκίνα δωρεάν",
    image: "/crown/path-prologue-closed.webp",
    alt: "Κλειστό παλιό βιβλίο με βυσσινί δερμάτινο εξώφυλλο και χρυσό στέμμα, στο φως ενός κεριού",
    position: "object-[50%_50%]",
    badge: { label: "Για όλους" },
  },
  {
    id: "full",
    title: "Ολόκληρο το κυνήγι",
    price: SHOW_PRICES ? PRICE : "soon",
    terms: SHOW_PRICES ? "Τιμή early bird" : "Η τιμή ανακοινώνεται σύντομα",
    body: SHOW_PRICES
      ? `Όλοι οι γρίφοι μετά τον πρόλογο, ως το τέλος της διαδρομής. Μόνο οι ομάδες με πλήρη συμμετοχή διεκδικούν το έπαθλο των ${PRIZE}*.`
      : "Με το εισιτήριο παίζεις όλους τους γρίφους μετά τον πρόλογο, ως τον θησαυρό της Ιζαμπώ, και η ομάδα σου διεκδικεί το έπαθλο.",
    cta: SHOW_PRICES ? "Μπες στο πλήρες κυνήγι" : "Ξεκίνα από τον πρόλογο",
    image: "/crown/path-full.webp",
    alt: "Τέσσερις φίλοι ανεβαίνουν νύχτα τα πέτρινα σκαλιά προς τη φωτισμένη πύλη ενός κάστρου",
    position: "object-[50%_35%]",
    badge: { label: SHOW_PRICES ? "Early bird" : "Με εισιτήριο", solid: true },
    featured: true,
  },
  {
    id: "carnival",
    title: "Καρναβαλικές ομάδες",
    price: "free",
    terms: SHOW_PRICES ? "Για μέλη καρναβαλικών ομάδων" : "Ως το χαμένο στέμμα",
    body: SHOW_PRICES
      ? `Αν ανήκεις σε καρναβαλική ομάδα, παίζεις δωρεάν και μαζεύεις πόντους. Για το τέλος της διαδρομής και το έπαθλο χρειάζεται αναβάθμιση, ${PRICE.now} € το άτομο, όποτε θελήσεις.`
      : "Αν ανήκεις σε καρναβαλική ομάδα, παίζεις δωρεάν μέχρι να βρεις το χαμένο στέμμα και μαζεύεις πόντους για το έπαθλο της καρναβαλικής επιτροπής. Για το τελευταίο μέρος, όπου βρίσκεται ο θησαυρός της Ιζαμπώ, χρειάζεται εισιτήριο, όποτε θελήσεις.",
    cta: "Μπες με την ομάδα σου",
    image: "/crown/path-carnival.webp",
    alt: "Χρυσή καρναβαλική μάσκα με βυσσινί φτερά ανάμεσα σε κομφετί που πέφτουν",
    position: "object-[50%_40%]",
    badge: { label: "Καρναβάλι" },
  },
]

export const PATH_FACTS = SHOW_PRICES
  ? [`Ομάδες ${TEAM.min} έως ${TEAM.max} ατόμων`, "Η τιμή είναι ανά άτομο", "Early bird για περιορισμένο χρόνο"]
  : [`Ομάδες ${TEAM.min} έως ${TEAM.max} ατόμων`, "Δωρεάν πρόλογος για όλους", "Οι τιμές ανακοινώνονται σύντομα"]

export const LEDGER = [
  { label: "Διάρκεια", value: "3", note: "εβδομάδες" },
  { label: "Γρίφοι", value: "?", note: "κρυφοί" },
  { label: "Έπαθλο", value: PRIZE, mark: true },
] as const

export interface Faq {
  id: string
  q: string
  a: string
}

/** Answers marked "σύντομα" are still open; replace them as details are confirmed. */
export const FAQ: Faq[] = [
  {
    id: "join",
    q: "Πώς παίρνω μέρος στο κυνήγι;",
    a: "Πάτα «Ξεκίνα το κυνήγι». Το πρώτο βήμα είναι η πρόσκληση του Καρναβαλιού και το κρυπτογραφημένο μήνυμά της. Όταν βρεις το κλειδί, γράψε το στη σελίδα για να δεις αν ταιριάζει.",
  },
  {
    id: "cost",
    q: "Κοστίζει κάτι η συμμετοχή;",
    a: SHOW_PRICES
      ? `Ο πρόλογος είναι δωρεάν για όλους και χρειάζεται μόνο έναν λογαριασμό. Ολόκληρο το κυνήγι κοστίζει τώρα ${PRICE.now} € το άτομο, αντί για ${PRICE.was} €, με την τιμή early bird που ισχύει για περιορισμένο χρόνο. Τα μέλη των καρναβαλικών ομάδων παίζουν δωρεάν και μαζεύουν πόντους. Για το τέλος της διαδρομής και το έπαθλο χρειάζονται αναβάθμιση, ${PRICE.now} € το άτομο, όποτε θελήσουν.`
      : "Ο πρόλογος είναι δωρεάν για όλους και χρειάζεται μόνο έναν λογαριασμό. Τα μέλη των καρναβαλικών ομάδων παίζουν δωρεάν μέχρι να βρουν το χαμένο στέμμα και μαζεύουν πόντους για το έπαθλο της καρναβαλικής επιτροπής. Για το τελευταίο μέρος του κυνηγιού, όπου βρίσκεται ο θησαυρός της Ιζαμπώ, χρειάζεται εισιτήριο. Όσοι δεν ανήκουν σε καρναβαλική ομάδα παίρνουν εισιτήριο μετά τον πρόλογο, για να παίξουν ολόκληρο το κυνήγι και να διεκδικήσουν το έπαθλο. Οι τιμές ανακοινώνονται σύντομα.",
  },
  {
    id: "team",
    q: "Παίζουμε ως ομάδα;",
    a: `Ναι. Το χαμένο στέμμα είναι φτιαγμένο για ομάδες: άλλος προσέχει τις λεπτομέρειες, άλλος ξέρει την πόλη, άλλος λύνει τους γρίφους. Κάθε ομάδα έχει από ${TEAM.min} έως ${TEAM.max} άτομα.`,
  },
  {
    id: "duration",
    q: "Πόσο θα διαρκέσει το κυνήγι;",
    a: "Τρεις εβδομάδες, μέσα στην περίοδο του Καρναβαλιού. Οι ακριβείς ημερομηνίες ανακοινώνονται στα social μας.",
  },
  {
    id: "riddles",
    q: "Πόσοι είναι οι γρίφοι;",
    a: "Αυτό είναι μέρος του παιχνιδιού. Θα το μάθεις όταν παίξεις.",
  },
  {
    id: "prize",
    q: "Ποιο είναι το έπαθλο;",
    a: `Το συνολικό έπαθλο είναι ${PRIZE} και το διεκδικούν οι ομάδες με εισιτήριο που φτάνουν ως τον θησαυρό της Ιζαμπώ. Οι καρναβαλικές ομάδες που παίζουν δωρεάν ως το στέμμα μαζεύουν πόντους για το ξεχωριστό έπαθλο της καρναβαλικής επιτροπής. Οι όροι και ο τρόπος που μοιράζεται το έπαθλο ανακοινώνονται σύντομα.`,
  },
  {
    id: "where",
    q: "Πού γίνεται το κυνήγι;",
    a: "Σε όλη την Καλαμάτα. Οι γρίφοι ζουν σε πραγματικά σημεία της πόλης, οπότε κάποια στιγμή θα χρειαστεί να βγεις έξω.",
  },
  {
    id: "story",
    q: "Πρέπει να ξέρω την ιστορία της Ιζαμπώ;",
    a: "Όχι. Ό,τι χρειάζεσαι θα το βρεις στον δρόμο. Αν την ξέρεις ήδη, θα δεις μια εναλλακτική εκδοχή της.",
  },
  {
    id: "news",
    q: "Πώς θα μάθω τα νέα και πότε βρέθηκε ο θησαυρός;",
    a: "Όλες οι ανακοινώσεις, τα στοιχεία και οι νικητές βγαίνουν πρώτα στο Instagram, στο TikTok και στο Facebook μας.",
  },
]
