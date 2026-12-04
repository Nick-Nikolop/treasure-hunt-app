"use client"

import { useState } from "react"
import useSWR from "swr"
import { ChevronDown, EyeOff } from "lucide-react"
import { adminGetNameExposure } from "@/app/admin/actions"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import type { ExposureRow } from "@/lib/name-exposure"

const nf = new Intl.NumberFormat("el-GR")
const fmt = (v: number) => nf.format(v)
const when = (iso: string) =>
  iso ? new Date(iso).toLocaleString("el-GR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"

const ROW_TEXT: Record<ExposureRow["id"], { title: string; note: string }> = {
  crown_page: { title: "Άνοιξαν τη σελίδα του κυνηγιού", note: "Είδαν όνομα, ιστορία, έπαθλο (παλιά /themissingcrown, /carnival)" },
  hub_card: { title: "Είδαν την κάρτα στην αρχική ή στα κυνήγια", note: "Όνομα και ιστορία στην κάρτα (όχι όσοι έπεσαν στη συντήρηση)" },
  gta_solvers: { title: "Έλυσαν τον γρίφο του GTA", note: "Τους εμφανίστηκε το popup / η κάρτα με το όνομα" },
  any_page: { title: "Όλοι οι επισκέπτες του site", note: "Το όνομα ήταν στο footer και στο μενού κάθε σελίδας: ανώτατο όριο" },
}

/** Admin only: how many people may already know the next hunt's name, and who still tries to reach it. */
export function NameExposureCard() {
  const [open, setOpen] = useState(false)
  const { data } = useSWR("admin-name-exposure", () => adminGetNameExposure(), { refreshInterval: 120_000, revalidateOnFocus: false })

  return (
    <section className="rounded-md border border-[var(--tr-coral)]/35 bg-card p-5 md:p-6" aria-labelledby="name-exposure-title">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--tr-coral)]/15 text-[var(--tr-coral)]">
            <EyeOff className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-sans text-[11px] font-bold uppercase tracking-chip text-[var(--tr-coral)]">Κρυφό όνομα</p>
            <h3 id="name-exposure-title" className="font-serif text-xl font-black text-foreground">
              Ποιοι είδαν «Το χαμένο στέμμα»
            </h3>
            <p className="mt-1 max-w-[60ch] font-sans text-xs leading-relaxed text-muted-foreground">
              Μέτρηση από {data ? when(data.publicSince) : "…"} (πρώτη εμφάνιση του ονόματος) μέχρι {data ? when(data.hiddenAt) : "…"}, όταν το όνομα κρύφτηκε από το site. «Άτομα» =
              λογαριασμοί ή συσκευές με αποδοχή cookies. Όσοι δεν αποδέχτηκαν cookies μετρώνται μόνο ως προβολές.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start md:items-end">
          <span className="font-serif text-4xl font-black tabular-nums text-[var(--tr-coral)]">{data ? fmt(data.surePeople) : "·"}</span>
          <span className="font-sans text-xs font-semibold text-foreground">άτομα σίγουρα είδαν το όνομα</span>
          {data && data.sureAnonViews > 0 && (
            <span className="font-sans text-[11px] text-muted-foreground">+ περίπου {fmt(data.sureAnonViews)} προβολές χωρίς cookies</span>
          )}
        </div>
      </div>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {(data?.rows ?? []).map((r) => (
          <li key={r.id} className="flex flex-col gap-1 rounded-md border border-border bg-background p-4">
            <span className="font-sans text-sm font-bold text-foreground">{ROW_TEXT[r.id].title}</span>
            <span className="font-sans text-[11px] leading-relaxed text-muted-foreground">{ROW_TEXT[r.id].note}</span>
            <span className="mt-1 font-serif text-2xl font-black tabular-nums text-foreground">
              {fmt(r.people)} <span className="font-sans text-xs font-semibold text-muted-foreground">άτομα</span>
            </span>
            <span className="font-sans text-[11px] text-muted-foreground">
              {fmt(r.accounts)} με λογαριασμό
              {r.anonViews > 0 ? ` · ~${fmt(r.anonViews)} προβολές χωρίς cookies` : ""}
            </span>
          </li>
        ))}
      </ul>

      {data && (
        <div className="mt-4 rounded-md border border-dashed border-[var(--tr-teal)]/40 p-4">
          <p className="font-sans text-sm font-bold text-foreground">Μετά την απόκρυψη</p>
          <p className="mt-1 font-sans text-xs leading-relaxed text-muted-foreground">
            {fmt(data.after.people)} άτομα (+{fmt(data.after.anonViews)} προβολές χωρίς cookies) έπεσαν στη σελίδα «Έρχεται σύντομα».
            {` ${fmt(data.after.viaOldLink)} φορές από παλιό link με το όνομα, ${fmt(data.after.instagram)} πάτησαν Instagram.`} Κανείς τους
            δεν είδε το όνομα.
          </p>
        </div>
      )}

      {data && data.accounts.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open)
              track(EV.adminTraffic, { action: "name_exposure_accounts", open: !open })
            }}
            className="inline-flex items-center gap-1.5 font-sans text-xs font-bold text-foreground hover:text-[var(--tr-coral)]"
          >
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            Λογαριασμοί που άνοιξαν τη σελίδα ({fmt(data.accounts.length)})
          </button>
          {open && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[28rem] font-sans text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-1.5 pr-3 font-semibold">Όνομα</th>
                    <th className="py-1.5 pr-3 font-semibold">Email</th>
                    <th className="py-1.5 pr-3 text-right font-semibold">Προβολές</th>
                    <th className="py-1.5 text-right font-semibold">Τελευταία</th>
                  </tr>
                </thead>
                <tbody>
                  {data.accounts.map((a) => (
                    <tr key={a.email + a.lastAt} className="border-t border-border">
                      <td className="py-1.5 pr-3 text-foreground">{a.name || "—"}</td>
                      <td className="py-1.5 pr-3 text-muted-foreground">{a.email}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums text-foreground">{fmt(a.views)}</td>
                      <td className="py-1.5 text-right text-muted-foreground">{when(a.lastAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
