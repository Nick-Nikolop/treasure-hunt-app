"use client"

import Link from "next/link"
import { ArrowUpRight, Crown, Route, Users } from "lucide-react"
import type { CrownAdminData, CrownCount } from "@/lib/crown-admin"

const PATH_LABEL: Record<string, string> = {
  prologue: "Πρόλογος",
  full: "Όλο το κυνήγι",
  carnival: "Καρναβάλι",
}

function when(iso: string): string {
  return new Date(iso).toLocaleString("el-GR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-sm border border-border bg-card/40 p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-sans text-xs font-bold tracking-chip text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Bars({ items, labels, empty = "Δεν υπάρχουν ακόμα δεδομένα." }: { items: CrownCount[]; labels?: Record<string, string>; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  if (!items.length) return <p className="font-sans text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="flex flex-col gap-2">
      {items.map((i) => (
        <li key={i.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 font-sans text-sm">
            <span className="truncate text-foreground">{labels?.[i.label] ?? i.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{i.count}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brass" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Big({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-sm border border-border p-4">
      <p className="font-sans text-[11px] font-bold tracking-chip text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-3xl font-black tabular-nums text-foreground">{value}</p>
      {hint && <p className="mt-0.5 font-sans text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function JourneyLink({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <Link
      href={`/analytics/people/${encodeURIComponent(k)}`}
      target="_blank"
      className="inline-flex items-center gap-1 font-sans text-xs font-bold text-brass hover:underline"
    >
      {children}
      <ArrowUpRight className="size-3" aria-hidden="true" />
    </Link>
  )
}

export function AdminCrownPanel({ data }: { data: CrownAdminData }) {
  const top = data.funnel[0]?.count || 1

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Big label="ΕΠΙΣΚΕΠΤΕΣ (ΜΕ COOKIES)" value={data.visitors.all} hint={`${data.visitors.week} τις 7 μέρες · ${data.visitors.today} σήμερα`} />
        <Big label="ΠΡΟΒΟΛΕΣ ΣΕΛΙΔΩΝ" value={data.pageViews} />
        <Big label="ΛΟΓΑΡΙΑΣΜΟΙ" value={data.accounts.total} hint={`${data.accounts.week} νέοι τις 7 μέρες`} />
        <Big label="ΟΜΑΔΕΣ" value={data.teams.count} hint={`${data.teams.people} άτομα μέσα`} />
      </div>

      <Card title="FUNNEL · ΑΠΟ ΤΗΝ ΕΠΙΣΚΕΨΗ ΣΤΗΝ ΟΜΑΔΑ">
        <ol className="flex flex-col gap-2">
          {data.funnel.map((f, i) => (
            <li key={f.label} className="flex items-center gap-3">
              <span className="w-5 shrink-0 font-sans text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 font-sans text-sm">
                  <span className="truncate text-foreground">{f.label}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {f.count} · {Math.round((f.count / top) * 100)}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brass" style={{ width: `${Math.min(100, (f.count / top) * 100)}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card
          title="ΑΠΟ ΠΟΥ ΗΡΘΑΝ"
          action={
            <Link href="/analytics" target="_blank" className="inline-flex items-center gap-1 font-sans text-xs font-bold text-brass hover:underline">
              Όλες οι πηγές <ArrowUpRight className="size-3" aria-hidden="true" />
            </Link>
          }
        >
          <Bars items={data.sources} labels={{ direct: "Απευθείας / χωρίς πηγή" }} />
        </Card>
        <Card title="ΤΡΟΠΟΣ ΣΥΜΜΕΤΟΧΗΣ ΠΟΥ ΔΙΑΛΕΞΑΝ (ΚΛΙΚ)">
          <Bars items={data.paths} labels={PATH_LABEL} />
        </Card>
        <Card title="ΣΕΛΙΔΕΣ ΜΕ ΤΙΣ ΠΙΟ ΠΟΛΛΕΣ ΠΡΟΒΟΛΕΣ">
          <Bars items={data.pages} />
        </Card>
        <Card title="ΚΟΥΜΠΙΑ «ΔΗΛΩΣΕ ΣΥΜΜΕΤΟΧΗ» ΑΝΑ ΣΗΜΕΙΟ">
          <Bars items={data.ctas} />
        </Card>
      </div>

      <Card
        title={`ΟΜΑΔΕΣ ΤΟΥ ΣΤΕΜΜΑΤΟΣ · ${data.crews.length}`}
        action={<Crown className="size-4 text-brass" aria-hidden="true" />}
      >
        {data.crews.length === 0 ? (
          <p className="font-sans text-sm text-muted-foreground">Καμία ομάδα ακόμα.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {data.crews.map((c) => (
              <li key={c.id} className="rounded-sm border border-border p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-serif text-lg font-bold text-foreground">{c.name}</p>
                  <span className="shrink-0 font-sans text-xs text-muted-foreground">{when(c.createdAt)}</span>
                </div>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {c.members.map((m) => (
                    <li key={m.userId} className="flex items-center justify-between gap-2 font-sans text-sm">
                      <span className="min-w-0 truncate text-foreground">
                        {m.isOwner && <Crown className="mr-1 inline size-3 text-brass" aria-label="Αρχηγός" />}
                        {m.name || m.email}
                        <span className="ml-1.5 text-xs text-muted-foreground">{m.email}</span>
                      </span>
                      <JourneyLink k={`u_${m.userId}`}>Διαδρομή</JourneyLink>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="ΠΡΟΣΦΑΤΗ ΚΙΝΗΣΗ ΣΤΟ ΚΥΝΗΓΙ"
        action={
          <Link href="/analytics/people" target="_blank" className="inline-flex items-center gap-1 font-sans text-xs font-bold text-brass hover:underline">
            Όλοι οι άνθρωποι <ArrowUpRight className="size-3" aria-hidden="true" />
          </Link>
        }
      >
        {data.people.length === 0 ? (
          <p className="font-sans text-sm text-muted-foreground">Κανείς ακόμα.</p>
        ) : (
          <>
          <ul className="divide-y divide-border/60 font-sans text-sm sm:hidden">
            {data.people.map((p) => (
              <li key={p.key}>
                <Link
                  href={`/analytics/people/${encodeURIComponent(p.key)}`}
                  target="_blank"
                  className="flex items-center gap-3 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${p.email ? "text-foreground" : "text-muted-foreground"}`}>
                      {p.email ? p.name || p.email : "Ανώνυμος επισκέπτης"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.source === "direct" ? "Απευθείας" : p.source} · {when(p.lastSeen)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-xs text-muted-foreground">{p.events}</span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-brass" aria-label="Διαδρομή" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] font-sans text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] tracking-chip text-muted-foreground">
                  <th className="py-2 pr-3 font-bold">ΑΤΟΜΟ</th>
                  <th className="py-2 pr-3 font-bold">ΠΗΓΗ</th>
                  <th className="py-2 pr-3 font-bold">ΚΙΝΗΣΕΙΣ</th>
                  <th className="py-2 pr-3 font-bold">ΤΕΛΕΥΤΑΙΑ ΦΟΡΑ</th>
                  <th className="py-2 font-bold">
                    <span className="sr-only">Διαδρομή</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.people.map((p) => (
                  <tr key={p.key} className="border-b border-border/60 last:border-0">
                    <td className="py-2 pr-3">
                      {p.email ? (
                        <span className="flex items-center gap-1.5 text-foreground">
                          <Users className="size-3.5 shrink-0 text-brass" aria-hidden="true" />
                          <span className="truncate">{p.name || p.email}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Ανώνυμος επισκέπτης</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">{p.source === "direct" ? "Απευθείας" : p.source}</td>
                    <td className="py-2 pr-3 tabular-nums text-muted-foreground">{p.events}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{when(p.lastSeen)}</td>
                    <td className="py-2 text-right">
                      <JourneyLink k={p.key}>
                        <Route className="size-3" aria-hidden="true" />
                        Διαδρομή
                      </JourneyLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  )
}
