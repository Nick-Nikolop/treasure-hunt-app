import "server-only"
import { randomInt } from "node:crypto"

/**
 * Fake answers handed out by the «answers archive» trap. Each visit gets its own key, so if that key is ever
 * typed into the real check we know exactly which trap visit it came from. Nothing here is close to the
 * real key or message.
 */
const KEY_WORDS = [
  "ΑΡΓΥΡΟΣ",
  "ΚΑΤΟΠΤΡΟ",
  "ΣΕΛΗΝΗ",
  "ΠΥΞΙΔΑ",
  "ΑΛΚΥΟΝΗ",
  "ΤΡΙΑΙΝΑ",
  "ΛΑΒΥΡΙΝΘΟΣ",
  "ΑΣΤΡΟΛΑΒΟΣ",
  "ΜΙΝΩΤΑΥΡΟΣ",
  "ΠΗΓΑΣΟΣ",
  "ΚΥΚΛΩΨ",
  "ΩΡΙΩΝ",
]

const PHRASES = [
  "Το φως κρύβεται εκεί που σβήνει η φλόγα",
  "Ο φρουρός της πύλης φυλάει το δεύτερο κλειδί",
  "Κάτω από τη μάσκα γράφεται η αλήθεια",
  "Η σελήνη δείχνει τον δρόμο προς το στέμμα",
  "Όποιος διαβάζει τις σκιές βρίσκει την πόρτα",
  "Το τρίτο κερί ανάβει μόνο τα μεσάνυχτα",
  "Στο τέλος της πομπής περιμένει ο βασιλιάς",
  "Ο καθρέφτης θυμάται όσα ξεχνά το φανάρι",
]

export function makeDecoy(): { key: string; phrase: string } {
  const word = KEY_WORDS[randomInt(KEY_WORDS.length)]
  return { key: `${word}-${randomInt(100, 1000)}`, phrase: PHRASES[randomInt(PHRASES.length)] }
}

/** Upper case, no accents, letters and digits only, so «Αργυρος 512» still matches «ΑΡΓΥΡΟΣ-512». */
export function normalizeDecoy(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^0-9A-ZΑ-Ω]/g, "")
}
