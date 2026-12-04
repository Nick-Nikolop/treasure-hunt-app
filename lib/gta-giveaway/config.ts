/** Shared by the landing popup, the top-bar chip and the admin tab. Safe for client and server. */

/** Closing the popup (✕ or «Αργότερα») hides it for 3 days on that account / browser. */
export const POPUP_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000

/** localStorage keys for signed-out visitors and for the admins' winner alert. */
export const POPUP_SNOOZE_STORAGE = "thehunt:gta-popup:hidden-until"
export const WINNER_SEEN_STORAGE = "thehunt:gta-winner-seen"
/** Admins: the newest explanation they were already alerted about (its send time). */
export const REVIEW_ALERT_SEEN_STORAGE = "thehunt:gta-review-alert-seen"

/** The written explanation sent after a correct answer. */
export const EXPLANATION_MIN = 40
export const EXPLANATION_MAX = 2000
/** The admin's optional note to the player when deciding. */
export const REVIEW_REASON_MAX = 500

/**
 * Once someone has won, flip to true: the popup then tells everyone «Ο γρίφος λύθηκε» and stops after one showing.
 * Kept off until the winner has been checked by hand.
 */
export const WINNER_ANNOUNCED = false

/** The giveaway post players must like and repost, and the account they must follow. */
export const GTA_POST_URL = "https://www.instagram.com/reel/DgVUROgis-r/"
export const GTA_ACCOUNT = "thehuntkalamata"
export const GTA_ACCOUNT_URL = `https://www.instagram.com/${GTA_ACCOUNT}/`

/** What every player confirms before their answer can be checked. Same wording as the Instagram post, without emojis. */
export const GTA_STEPS = [
  { id: "follow", text: `Κάνε follow το @${GTA_ACCOUNT}.` },
  { id: "like", text: "Κάνε like στο post." },
  { id: "repost", text: "Κάνε repost." },
  { id: "tag", text: "Κάνε tag 2 φίλους σου σε σχόλιο." },
] as const

/** Instagram usernames: letters, numbers, dot and underscore, up to 30. */
export const INSTAGRAM_HANDLE = /^[A-Za-z0-9._]{1,30}$/

export const GTA_COPY = {
  title: "Είσαι έναν γρίφο μακριά από το GTA VI",
  prize: "Ο πρώτος που θα λύσει τον γρίφο της πρόσκλησης παίρνει το GTA VI ή 80 ευρώ.",
  continueTitle: "Το GTA VI σε περιμένει ακόμα",
  continueBody: "Η πρόσκληση είναι εκεί που την άφησες. Συνέχισε την προσπάθειά σου πριν σε προλάβει κάποιος άλλος.",
  closedTitle: "Ο γρίφος λύθηκε",
  closedBody: "Ευχαριστούμε όλους όσους έπαιξαν. Μείνε κοντά, γιατί έρχονται κι άλλοι γρίφοι.",
  chip: "GTA VI Giveaway",
} as const
