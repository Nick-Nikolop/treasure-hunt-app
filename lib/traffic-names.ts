// Readable names and groups for site paths, shared by the admin traffic views (client-safe).

export const PAGE_NAMES: Record<string, string> = {
  "/": "Αρχική",
  "/gta-giveaway": "GTA VI giveaway",
  "/gta-giveaway/scrolltest": "GTA VI · δοκιμή κυλίνδρου",
  "/carnival-intro": "GTA VI giveaway (παλιό link)",
  "/themissingcrown": "Το χαμένο στέμμα",
  "/themissingcrown/team": "Στέμμα · ομάδα",
  "/themissingcrown/team/join/:code": "Στέμμα · πρόσκληση σε ομάδα",
  "/next-hunt": "Επόμενο κυνήγι (κρυφό)",
  "/next-hunt/team": "Επόμενο κυνήγι · ομάδα",
  "/next-hunt/team/join/:code": "Επόμενο κυνήγι · πρόσκληση σε ομάδα",
  "/hunts": "Όλα τα κυνήγια",
  "/profile": "Προφίλ",
  "/sign-in": "Σύνδεση",
  "/sign-up": "Εγγραφή",
  "/login": "Σύνδεση (παλιό link)",
  "/reset-password": "Νέος κωδικός",
  "/terms": "Όροι",
  "/pythea": "Πυθέας (αρχείο)",
  "/standings": "Κατάταξη",
  "/leaderboard": "Πίνακας κατάταξης",
  "/teams": "Ομάδες",
  "/teams/join/:code": "Πρόσκληση σε ομάδα",
  "/journal": "Ημερολόγιο",
  "/vote": "Ψηφοφορία",
  "/carnival": "Καρναβάλι",
  "/karnavali": "Καρναβάλι (link)",
  "/hint/:token": "Στοιχείο (QR)",
  "/q/:token": "Γρίφος (QR)",
  "/ping/:token": "Ping (QR)",
  "/guide": "Οδηγός",
  "/brand": "Brand",
  "/ar-lab": "AR lab",
  "/admin": "Admin",
  "/analytics": "Analytics",
  "/analytics/people": "Analytics · άνθρωποι",
  "/analytics/people/:key": "Analytics · διαδρομή ατόμου",
  "/oldanalytics": "Παλιά analytics",
  "(άγνωστο)": "Χωρίς διαδρομή",
}

export const pageName = (path: string) => PAGE_NAMES[path] ?? path

export const PAGE_GROUPS = [
  { id: "home", label: "Αρχική & landings" },
  { id: "hunts", label: "Κυνήγια & giveaway" },
  { id: "account", label: "Λογαριασμός" },
  { id: "tools", label: "Admin & εργαλεία" },
  { id: "other", label: "Άλλες" },
] as const

export type PageGroup = (typeof PAGE_GROUPS)[number]["id"]

export function pageGroup(path: string): PageGroup {
  if (path === "/" || /^\/landing/.test(path) || path === "/brand" || path === "/guide") return "home"
  if (
    /^\/(admin|analytics|oldanalytics|ar-lab|tmp[^/]*|sportsloops|trailertest)(\/|$)/.test(path) ||
    /film(\/|$)/.test(path) ||
    /scrolltest|heroimage|textures/.test(path)
  )
    return "tools"
  if (/^\/(sign-in|sign-up|login|profile|reset-password|terms)(\/|$)/.test(path)) return "account"
  if (
    /^\/(gta-giveaway|carnival-intro|themissingcrown|next-hunt|hunts|pythea|carnival|karnavali|hint|q|ping|vote|standings|leaderboard|teams|journal)(\/|$)/.test(
      path,
    )
  )
    return "hunts"
  return "other"
}

export const groupLabel = (id: PageGroup) => PAGE_GROUPS.find((g) => g.id === id)?.label ?? id

/** Paths with a folded token/code cannot be opened as-is. */
export const isOpenablePath = (path: string) => path.startsWith("/") && !path.includes(":")

export const DEVICE_NAMES: Record<string, string> = {
  all: "Όλες",
  mobile: "Κινητό",
  desktop: "Υπολογιστής",
  tablet: "Tablet",
  unknown: "Άγνωστο",
}
