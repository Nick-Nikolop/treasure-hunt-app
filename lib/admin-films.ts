/**
 * Every film we make for the site, shown in the admin «Βίντεο» tab with a player and downloads.
 *
 * The films are code-built (they play live on the site), so the MP4s here are recordings made with
 * `node scripts/render-film.mjs` (frame-by-frame from the film's dev page + its soundtrack). After changing a
 * film, re-render both formats into public/downloads/films/ and bump `updated`.
 * New film = add an entry here; the tab picks it up.
 */
export type FilmFormat = "landscape" | "portrait"

export type AdminFilm = {
  id: string
  title: string
  where: string
  duration: number
  updated: string
  /** Base name for the downloaded file, without format suffix or extension. */
  slug: string
  /** Films made only for social (e.g. Instagram stories) have just the portrait file. */
  files: Partial<Record<FilmFormat, { video: string; poster: string }>>
}

const file = (id: string, format: FilmFormat) => ({
  video: `/downloads/films/${id}-${format}.mp4`,
  poster: `/downloads/films/${id}-${format}.jpg`,
})

export const ADMIN_FILMS: AdminFilm[] = [
  {
    id: "gta6-giveaway",
    title: "GTA VI Giveaway",
    where: "Μόνο για Instagram · reel και story (δεν υπάρχει στο site)",
    duration: 38.3,
    updated: "2026-11-29",
    slug: "the-hunt-gta-vi-giveaway",
    files: { portrait: file("gta6-giveaway", "portrait") },
  },
  {
    id: "carnival-announce",
    title: "The Hunt × Καλαματιανό Καρναβάλι",
    where: "Μόνο για Instagram · story και reel (δεν υπάρχει στο site)",
    duration: 30,
    updated: "2026-11-28",
    slug: "the-hunt-x-kalamatiano-karnavali",
    files: { portrait: file("carnival-announce", "portrait") },
  },
  {
    id: "crown-paths",
    title: "Δύο διαδρομές, ένα στέμμα",
    where: "Χαμένο στέμμα · «Διάλεξε πώς θα μπεις» και popup «Είναι ακόμα νωρίς»",
    duration: 71.6,
    updated: "2026-11-28",
    slug: "the-hunt-dyo-diadromes-ena-stemma",
    files: { landscape: file("crown-paths", "landscape"), portrait: file("crown-paths", "portrait") },
  },
  {
    id: "the-hunt-returns",
    title: "Το TheHunt επιστρέφει",
    where: "Αρχική σελίδα · κουμπί βίντεο στο hero",
    duration: 23.8,
    updated: "2026-11-28",
    slug: "the-hunt-epistrefei",
    files: { landscape: file("the-hunt-returns", "landscape"), portrait: file("the-hunt-returns", "portrait") },
  },
]

export const FORMAT_LABEL: Record<FilmFormat, { short: string; long: string; size: string }> = {
  landscape: { short: "16:9", long: "Οριζόντιο", size: "1920 × 1080" },
  portrait: { short: "9:16", long: "Κάθετο", size: "1080 × 1920" },
}
