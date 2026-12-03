/** Shared by the landing popup, the top-bar chip and the admin tab. Safe for client and server. */

/** Closing the popup (✕ or «Αργότερα») hides it for 3 days on that account / browser. */
export const POPUP_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000

/** localStorage keys for signed-out visitors and for the admins' winner alert. */
export const POPUP_SNOOZE_STORAGE = "thehunt:gta-popup:hidden-until"
export const WINNER_SEEN_STORAGE = "thehunt:gta-winner-seen"

/**
 * Once someone has won, flip to true: the popup then tells everyone «Ο γρίφος λύθηκε» and stops after one showing.
 * Kept off until the winner has been checked by hand.
 */
export const WINNER_ANNOUNCED = false

export const GTA_COPY = {
  title: "Είσαι έναν γρίφο μακριά από το GTA VI",
  prize: "Ο πρώτος που θα λύσει τον γρίφο της πρόσκλησης παίρνει το GTA VI ή 80 ευρώ.",
  continueTitle: "Το GTA VI σε περιμένει ακόμα",
  continueBody: "Η πρόσκληση είναι εκεί που την άφησες. Συνέχισε την προσπάθειά σου πριν σε προλάβει κάποιος άλλος.",
  closedTitle: "Ο γρίφος λύθηκε",
  closedBody: "Ευχαριστούμε όλους όσους έπαιξαν. Μείνε κοντά, γιατί έρχονται κι άλλοι γρίφοι.",
  chip: "GTA VI Giveaway",
} as const
