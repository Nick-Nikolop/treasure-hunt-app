"use client"

import { Check, Gavel, Loader2, RotateCcw, ShieldAlert } from "lucide-react"
import { useMemo, useState } from "react"
import { adminSetPenalty } from "@/app/admin/ai-tracker-actions"
import { adminMarkSuspectSeen, adminResetGtaQuota, type GtaAdminData } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import type { GtaPlayerRow } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"
import { QuotaChips } from "./admin-gta-quota"
import { Pill, PillRow, ago } from "./admin-gta-shared"

type Filter = "suspect" | "used" | "locked" | "partial" | "penalized" | "all"

const FILTERS: { id: Filter; label: string }[] = [
  { id: "suspect", label: "Ύποπτα κλειδιά" },
  { id: "used", label: "Έλεγξαν σήμερα" },
  { id: "locked", label: "Χωρίς ελέγχους τώρα" },
  { id: "partial", label: "Έχουν ξεκινήσει" },
  { id: "penalized", label: "Με ποινή" },
  { id: "all", label: "Όλοι" },
]

const SUSPECT_LABEL: Record<string, string> = {
  combined: "συνδυασμένο κλειδί",
  equivalent: "ισοδύναμο κλειδί",
  joined: "δύο κλειδιά κολλημένα",
  variant: "παραλλαγή με μετατόπιση",
  anagram: "αναγραμματισμός ισοδύναμου",
}

function Total({ label, value, hint, warn }: { label: string; value: number; hint?: string; warn?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-sm border p-3", warn && value ? "border-destructive/60 bg-destructive/10" : "border-border bg-card/40")}>
      <span className="font-sans text-[10px] font-bold tracking-chip text-muted-foreground md:text-[11px]">{label}</span>
      <span className={cn("font-serif text-2xl font-black leading-none tabular-nums md:text-3xl", warn && value ? "text-destructive" : "text-foreground")}>{value}</span>
      {hint && <span className="font-sans text-[11px] leading-snug text-muted-foreground">{hint}</span>}
    </div>
  )
}

/** «Έλεγχοι»: the state of everyone's tries at a glance, with reset / penalty right on the row. */
export function ChecksOverview({ data, onChange }: { data: GtaAdminData; onChange: () => void }) {
  const [filter, setFilter] = useState<Filter>(() =>
    data.players.some((p) => data.penalties?.[p.userId]?.suspectNew && !p.isAdmin) ? "suspect" : "used",
  )
  const [admins, setAdmins] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const quotas = data.quotas ?? {}
  const penalties = data.penalties ?? {}
  const use = data.checkUse ?? {}

  const people = useMemo(() => data.players.filter((p) => admins || !p.isAdmin), [data.players, admins])

  const groupOf = (p: GtaPlayerRow) => {
    const q = quotas[p.userId]
    return {
      locked: !!q && q.remaining === 0,
      partial: !!q && !!q.nextAt && q.remaining > 0,
      penalized: !!penalties[p.userId]?.active,
      used: (use[p.userId]?.today ?? 0) > 0,
      suspect: (penalties[p.userId]?.suspectCount ?? 0) > 0,
    }
  }

  const totals = useMemo(() => {
    const t = { lastHour: 0, today: 0, total: 0, locked: 0, partial: 0, penalized: 0, players: 0, suspects: 0, suspectsNew: 0 }
    for (const p of people) {
      const u = use[p.userId]
      const g = groupOf(p)
      t.lastHour += u?.lastHour ?? 0
      t.today += u?.today ?? 0
      t.total += u?.total ?? 0
      if (g.locked) t.locked++
      if (g.partial) t.partial++
      if (g.penalized) t.penalized++
      if (g.used) t.players++
      if (g.suspect) t.suspects++
      if (penalties[p.userId]?.suspectNew) t.suspectsNew++
    }
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, quotas, penalties, use])

  const rows = useMemo(() => {
    const list = people.filter((p) => {
      const g = groupOf(p)
      return filter === "all" || g[filter]
    })
    return list.sort((a, b) => {
      const na = penalties[a.userId]?.suspectNew ? 0 : 1
      const nb = penalties[b.userId]?.suspectNew ? 0 : 1
      if (na !== nb) return na - nb
      if (filter === "suspect") return (penalties[b.userId]?.suspectAt ?? "").localeCompare(penalties[a.userId]?.suspectAt ?? "")
      const qa = quotas[a.userId]
      const qb = quotas[b.userId]
      const lockA = qa?.remaining === 0 ? 0 : 1
      const lockB = qb?.remaining === 0 ? 0 : 1
      if (lockA !== lockB) return lockA - lockB
      const t = (use[b.userId]?.today ?? 0) - (use[a.userId]?.today ?? 0)
      if (t) return t
      return (use[b.userId]?.lastAt ?? "").localeCompare(use[a.userId]?.lastAt ?? "")
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, filter, quotas, penalties, use])

  const count = (f: Filter) => (f === "all" ? people.length : people.filter((p) => groupOf(p)[f]).length)

  const reset = async (p: GtaPlayerRow) => {
    if (!window.confirm(`Επαναφορά ελέγχων για ${p.name}; Θα έχει ξανά όλους τους ελέγχους αμέσως.`)) return
    setBusy(`r:${p.userId}`)
    const ok = await adminResetGtaQuota(p.userId).catch(() => false)
    track(EV.adminGta, { action: "quota_reset", ok, from: "checks" })
    setBusy(null)
    onChange()
  }

  const seen = async (p: GtaPlayerRow) => {
    setBusy(`s:${p.userId}`)
    await adminMarkSuspectSeen(p.userId).catch(() => false)
    track(EV.adminGta, { action: "suspect_seen" })
    setBusy(null)
    onChange()
  }

  const penalty = async (p: GtaPlayerRow) => {
    const active = !!penalties[p.userId]?.active
    const sure = window.confirm(
      active
        ? `Άρση ποινής για ${p.name}; Επιστρέφει αμέσως στους 4 ελέγχους την ώρα.`
        : `Τιμωρία για ${p.name}; Από αυτή τη στιγμή έχει 3 ελέγχους τη μέρα και θα δει το pop-up με το βίντεο.`,
    )
    if (!sure) return
    setBusy(`p:${p.userId}`)
    await adminSetPenalty(p.userId, !active).catch(() => null)
    track(EV.adminGta, { action: active ? "unpenalize" : "penalize", from: "checks" })
    setBusy(null)
    onChange()
  }

  const small =
    "inline-flex min-h-9 items-center gap-1 rounded-sm border px-2.5 font-sans text-[11px] font-bold transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"

  return (
    <section className="flex flex-col gap-4 rounded-sm border border-border bg-card/40 p-4 md:p-5">
      <h3 className="font-sans text-xs font-bold tracking-chip text-muted-foreground">ΚΑΤΑΣΤΑΣΗ ΕΛΕΓΧΩΝ</h3>

      {totals.suspectsNew > 0 && (
        <button
          type="button"
          onClick={() => setFilter("suspect")}
          className="flex items-start gap-3 rounded-sm border-2 border-destructive bg-destructive/10 p-3 text-left font-sans focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-bold text-foreground">
              {totals.suspectsNew === 1 ? "1 λογαριασμός έγραψε ύποπτο κλειδί" : `${totals.suspectsNew} λογαριασμοί έγραψαν ύποπτο κλειδί`}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              Κλειδιά που βγαίνουν μόνο με κρυπτανάλυση. Καμία ποινή δεν μπαίνει αυτόματα: δες τι έγραψαν και πάτα «Τιμωρία» ή «Το είδα».
            </span>
          </span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
        <Total label="ΥΠΟΠΤΑ ΚΛΕΙΔΙΑ" value={totals.suspects} hint={totals.suspectsNew ? `${totals.suspectsNew} νέα` : "λογαριασμοί"} warn={totals.suspectsNew > 0} />
        <Total label="ΤΕΛΕΥΤΑΙΑ ΩΡΑ" value={totals.lastHour} hint="έλεγχοι" />
        <Total label="ΣΗΜΕΡΑ" value={totals.today} hint={`από ${totals.players} ${totals.players === 1 ? "παίκτη" : "παίκτες"}`} />
        <Total label="ΣΥΝΟΛΙΚΑ" value={totals.total} hint="από την αρχή" />
        <Total label="ΧΩΡΙΣ ΕΛΕΓΧΟΥΣ ΤΩΡΑ" value={totals.locked} hint="περιμένουν επαναφορά" warn />
        <Total label="ΕΧΟΥΝ ΞΕΚΙΝΗΣΕΙ" value={totals.partial} hint="τους μένουν κάποιοι" />
        <Total label="ΜΕ ΠΟΙΝΗ" value={totals.penalized} hint="3 τη μέρα" warn />
      </div>

      <PillRow label="ΔΕΙΞΕ">
        {FILTERS.map((f) => (
          <Pill key={f.id} active={filter === f.id} count={count(f.id)} onClick={() => setFilter(f.id)} track={`admin-gta-checks-${f.id}`}>
            {f.label}
          </Pill>
        ))}
        <Pill active={admins} onClick={() => setAdmins((v) => !v)}>
          Με admins
        </Pill>
      </PillRow>

      {!rows.length ? (
        <p className="py-4 text-center font-sans text-sm text-muted-foreground">Κανείς εδώ αυτή τη στιγμή.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border border-t border-border">
          {rows.map((p) => {
            const u = use[p.userId]
            const pen = penalties[p.userId]
            const active = !!pen?.active
            return (
              <li key={p.userId} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 font-sans text-sm font-bold text-foreground">
                    <span className="truncate">{p.name}</span>
                    {p.isAdmin && <span className="shrink-0 rounded-sm bg-muted px-1.5 text-[10px] text-muted-foreground">ADMIN</span>}
                  </span>
                  <span className="truncate font-sans text-xs text-muted-foreground">{p.email}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[11px] tabular-nums text-muted-foreground">
                    <QuotaChips quota={quotas[p.userId]} penalty={penalties[p.userId]} />
                    <span>
                      ώρα {u?.lastHour ?? 0} · σήμερα {u?.today ?? 0} · σύνολο {u?.total ?? 0}
                    </span>
                    {u?.lastAt && <span>· τελευταίος {ago(u.lastAt)}</span>}
                  </span>
                  {pen && pen.suspectCount > 0 && (
                    <div className={cn("mt-1 flex flex-col gap-1.5 rounded-sm border p-2.5", pen.suspectNew ? "border-destructive/70 bg-destructive/10" : "border-border")}>
                      <span className="flex flex-wrap items-center gap-2 font-sans text-[11px] font-bold tracking-chip text-destructive">
                        <ShieldAlert className="size-3.5" aria-hidden="true" />
                        ΥΠΟΠΤΑ ΚΛΕΙΔΙΑ · {pen.suspectCount}
                        {pen.suspectNew && <span className="rounded-sm bg-destructive px-1.5 text-[10px] text-background">ΝΕΟ</span>}
                      </span>
                      <ul className="flex flex-col gap-1">
                        {pen.suspectKeys.slice(0, 8).map((e, i) => (
                          <li key={`${e.at}-${i}`} className="flex flex-wrap items-baseline gap-x-2 font-sans text-xs">
                            <span className="font-mono text-sm font-bold tracking-wider text-foreground">{e.key}</span>
                            <span className="text-muted-foreground">{SUSPECT_LABEL[e.category] ?? e.category}</span>
                            <span className="tabular-nums text-muted-foreground">· {ago(e.at)}</span>
                          </li>
                        ))}
                        {!pen.suspectKeys.length && <li className="font-sans text-xs text-muted-foreground">Πριν αποθηκεύονταν τα κλειδιά: δες τα στην καρτέλα «Παίκτες».</li>}
                      </ul>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {pen?.suspectNew && (
                    <button
                      type="button"
                      onClick={() => seen(p)}
                      disabled={!!busy}
                      data-track="admin-gta-checks-seen"
                      className={cn(small, "border-border text-foreground hover:border-brass hover:text-brass")}
                    >
                      {busy === `s:${p.userId}` ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
                      Το είδα
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => reset(p)}
                    disabled={!!busy}
                    data-track="admin-gta-checks-reset"
                    className={cn(small, "border-border text-foreground hover:border-brass hover:text-brass")}
                  >
                    {busy === `r:${p.userId}` ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-3.5" aria-hidden="true" />}
                    Επαναφορά
                  </button>
                  <button
                    type="button"
                    onClick={() => penalty(p)}
                    disabled={!!busy}
                    data-track="admin-gta-checks-penalty"
                    className={cn(
                      small,
                      active ? "border-destructive bg-destructive/15 text-destructive" : "border-border text-muted-foreground hover:border-destructive hover:text-destructive",
                    )}
                  >
                    {busy === `p:${p.userId}` ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Gavel className="size-3.5" aria-hidden="true" />}
                    {active ? "Άρση" : "Τιμωρία"}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
        Κανονικά 4 έλεγχοι την ώρα (η ώρα ξεκινά με τον πρώτο). Με ποινή 3 τη μέρα, ξανά τα μεσάνυχτα. «Επαναφορά» = όλοι οι έλεγχοι πίσω αμέσως, το
        ιστορικό μένει.
      </p>
    </section>
  )
}
