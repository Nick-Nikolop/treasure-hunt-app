"use client"

import { useState } from "react"
import { Download, Film, MapPin } from "lucide-react"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { ADMIN_FILMS, FORMAT_LABEL, type AdminFilm, type FilmFormat } from "@/lib/admin-films"
import { cn } from "@/lib/utils"

const FORMATS: FilmFormat[] = ["landscape", "portrait"]

function fmtDuration(s: number) {
  const r = Math.round(s)
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`
}

/** The «Βίντεο» tab: every film we have made for the site, playable in place and downloadable as MP4. */
export function AdminFilmsPanel() {
  return (
    <section aria-labelledby="films-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="films-title" className="font-serif text-xl text-foreground">
          Βίντεο
        </h2>
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          Όλα τα βίντεο που φτιάξαμε για το site και τα social. Δες τα εδώ ή κατέβασέ τα σε MP4.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {ADMIN_FILMS.map((film) => (
          <FilmCard key={film.id} film={film} />
        ))}
      </div>
    </section>
  )
}

function FilmCard({ film }: { film: AdminFilm }) {
  const formats = FORMATS.filter((f) => film.files[f])
  const [picked, setFormat] = useState<FilmFormat>(formats[0])
  const format = film.files[picked] ? picked : formats[0]
  const current = film.files[format]
  if (!current) return null

  return (
    <article className="flex flex-col gap-3 rounded-sm border border-border bg-card/60 p-3 sm:p-4">
      <header className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-brass/40 text-brass">
          <Film className="size-4" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-serif text-lg leading-tight text-foreground text-balance">{film.title}</h3>
          <p className="flex items-start gap-1.5 font-sans text-xs leading-relaxed text-muted-foreground">
            <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            <span>{film.where}</span>
          </p>
          <p className="font-sans text-[11px] font-bold tracking-chip text-muted-foreground">
            {fmtDuration(film.duration)} · ΕΝΗΜΕΡΩΣΗ {film.updated.split("-").reverse().join("/")}
          </p>
        </div>
      </header>

      {formats.length > 1 && (
      <div role="tablist" aria-label="Μορφή βίντεο" className="flex gap-1 rounded-sm border border-border p-1">
        {formats.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={format === f}
            onClick={() => setFormat(f)}
            data-track={`admin-film-format-${f}`}
            className={cn(
              "flex min-h-10 flex-1 items-center justify-center gap-2 rounded-sm px-3 font-sans text-xs font-bold transition-colors",
              format === f ? "bg-brass text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {FORMAT_LABEL[f].long}
            <span className="opacity-70">{FORMAT_LABEL[f].short}</span>
          </button>
        ))}
      </div>
      )}

      <div className="flex justify-center overflow-hidden rounded-sm bg-background">
        <video
          key={current.video}
          src={current.video}
          poster={current.poster}
          controls
          playsInline
          preload="none"
          onPlay={() => track(EV.adminFilm, { action: "play", film: film.id, format })}
          className={cn("block bg-background", format === "landscape" ? "aspect-video w-full" : "aspect-[9/16] h-[min(70svh,560px)] w-auto max-w-full")}
          aria-label={`${film.title}, ${FORMAT_LABEL[format].long}`}
        />
      </div>

      <div className={cn("grid gap-2", formats.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
        {formats.map((f) => (
          <a
            key={f}
            href={film.files[f]?.video}
            download={`${film.slug}-${FORMAT_LABEL[f].short.replace(":", "x")}.mp4`}
            onClick={() => track(EV.adminFilm, { action: "download", film: film.id, format: f })}
            data-no-track
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-sm border px-3 font-sans text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              f === format ? "border-brass bg-brass text-background hover:opacity-90" : "border-brass/40 text-brass hover:bg-brass/10",
            )}
          >
            <Download className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex flex-col items-start leading-tight">
              <span>{FORMAT_LABEL[f].long} MP4</span>
              <span className="text-[10px] font-medium opacity-75">{FORMAT_LABEL[f].size}</span>
            </span>
          </a>
        ))}
      </div>
    </article>
  )
}
