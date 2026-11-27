"use client"

import { useEffect } from "react"
import { Crown, Lock, Users } from "lucide-react"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import type { PastCrew } from "@/lib/past-crews"

const HUNT_TITLE: Record<PastCrew["hunt"], string> = { pythea: "Το ταξίδι του Πυθέα" }

const STAGE_LABEL: Record<PastCrew["stage"], string> = {
  none: "Στη διαδρομή",
  trail_end: "Έφτασε στο σημείωμα",
  compass: "Βρήκε την πυξίδα",
  treasure: "Βρήκε τον θησαυρό",
}

/** Finished hunts: name, final standing and roster only. Nothing here can be changed. */
export function PastCrews({ crews }: { crews: PastCrew[] }) {
  useEffect(() => {
    crews.forEach((c) => track(EV.pastCrewView, { hunt: c.hunt, position: c.position }))
  }, [crews])

  if (!crews.length) return null

  return (
    <section aria-labelledby="past-crews-title" className="mx-auto w-full max-w-3xl px-5 pb-20 sm:px-8">
      <div className="flex items-center gap-3 border-t border-[var(--l6-cream)]/10 pt-10">
        <h2 id="past-crews-title" className="font-sans text-xs font-bold tracking-[0.22em] text-[var(--l6-cream)]/50">
          ΠΑΛΙΕΣ ΟΜΑΔΕΣ
        </h2>
        <span className="inline-flex items-center gap-1 font-sans text-xs text-[var(--l6-cream)]/35">
          <Lock className="size-3" aria-hidden="true" />
          Μόνο για ανάγνωση
        </span>
      </div>

      <ul className="mt-5 flex flex-col gap-4">
        {crews.map((c) => (
          <li key={c.hunt} className="rounded-2xl border border-[var(--l6-cream)]/12 bg-[var(--l6-ash)] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-sans text-xs font-semibold text-[var(--l6-gold)]">{HUNT_TITLE[c.hunt]}</p>
                <h3 className="mt-1 text-pretty font-serif text-2xl text-[var(--l6-cream)] sm:text-3xl">{c.name}</h3>
                <p className="mt-1 font-sans text-sm text-[var(--l6-cream)]/55">
                  {STAGE_LABEL[c.stage]}
                  {c.total > 0 && ` · ${c.progress}/${c.total} στοιχεία`}
                </p>
              </div>
              {c.position !== null && (
                <div className="flex shrink-0 flex-col items-end">
                  <span className="font-serif text-4xl leading-none text-[var(--l6-gold)]">{c.position}η</span>
                  <span className="mt-1 font-sans text-xs text-[var(--l6-cream)]/45">θέση από {c.teamCount}</span>
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-[var(--l6-cream)]/10 pt-4">
              <p className="flex items-center gap-1.5 font-sans text-xs font-semibold text-[var(--l6-cream)]/45">
                <Users className="size-3.5" aria-hidden="true" />
                {c.members.length === 1 ? "1 μέλος" : `${c.members.length} μέλη`}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {c.members.map((m, i) => (
                  <li
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--l6-cream)]/12 px-3 py-1.5 font-sans text-sm text-[var(--l6-cream)]/80"
                  >
                    {m.isOwner && <Crown className="size-3.5 text-[var(--l6-gold)]" aria-label="Αρχηγός" />}
                    {m.name}
                    {m.isMe && <span className="text-[var(--l6-cream)]/40">(εσύ)</span>}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
