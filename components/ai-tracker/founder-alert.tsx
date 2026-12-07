"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Radar, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import useSWR from "swr"
import { getAiTrackerFounderAlert } from "@/app/admin/ai-tracker-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import { isBootstrapEmail } from "@/lib/founder"
import type { HitKind, Severity } from "@/lib/ai-tracker/store"

const SEEN_STORAGE = "thehunt:ai-tracker:alert-seen:v1"

const KIND_TEXT: Record<HitKind, string> = {
  decoy_used: "έγραψε ψεύτικη λύση από παγίδα",
  ref_pasted: "επικόλλησε κρυφό κωδικό σελίδας",
  trap: "άνοιξε κρυφή παγίδα",
  probe: "τηλεχειριζόμενος browser",
  agent_visit: "επίσκεψη AI / bot",
  llms: "διάβασε το llms.txt",
  copy_opened: "άνοιξε αντίγραφο της σελίδας εκτός site",
  inspect: "αποθήκευση σελίδας / Inspect",
  scrape: "scraping του site",
  brute_key: "έλεγξε κλειδί από brute force",
}

const SEV: Record<Severity, { label: string; color: string }> = {
  critical: { label: "Κρίσιμο", color: "#ff5a4f" },
  high: { label: "Υψηλό", color: "#ff9a3c" },
  watch: { label: "Παρακολούθηση", color: "#e0b04a" },
  info: { label: "Πληροφορία", color: "#8fb8c9" },
}

function readSeen() {
  try {
    return window.localStorage.getItem(SEEN_STORAGE)
  } catch {
    return null
  }
}

/** Only the founder account polls; every other admin and player never calls the server. */
export function AiTrackerFounderAlert() {
  const { data: session } = useSession()
  const user = session?.user as { role?: string; email?: string } | undefined
  const isFounder = user?.role === "superadmin" && isBootstrapEmail(user?.email)
  const pathname = usePathname() ?? ""
  const [seen, setSeen] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setSeen(readSeen())
    setReady(true)
  }, [])

  const { data } = useSWR(isFounder && ready ? ["ai-tracker-founder-alert", seen] : null, ([, since]) => getAiTrackerFounderAlert(since), {
    refreshInterval: 30_000,
    revalidateOnFocus: true,
  })

  const latest = data?.latest ?? null
  const count = data?.count ?? 0
  const visible = !!latest && count > 0 && !pathname.startsWith("/admin")

  useEffect(() => {
    if (visible && latest) track(EV.adminAiTracker, { action: "alert", count, severity: latest.severity })
  }, [visible, latest?.at]) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    const now = new Date().toISOString()
    try {
      window.localStorage.setItem(SEEN_STORAGE, now)
    } catch {
      // Storage blocked: it just reappears on the next load.
    }
    setSeen(now)
  }

  const sev = SEV[data?.worst ?? "watch"]

  return (
    <AnimatePresence>
      {visible && latest && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.4 }}
          style={{ borderColor: sev.color }}
          className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex max-w-xl items-start gap-3 rounded-md border-2 bg-[#121418] p-4 font-sans text-[#eef1f4] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
        >
          <span style={{ backgroundColor: sev.color }} className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#121418]">
            <Radar className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p style={{ color: sev.color }} className="text-[11px] font-bold uppercase tracking-[0.2em]">
              AI Tracker · {sev.label}
            </p>
            <p className="text-pretty text-base font-bold leading-snug">
              {latest.who ?? latest.agent ?? "Ανώνυμος επισκέπτης"}: {KIND_TEXT[latest.kind] ?? latest.kind}
            </p>
            <p className="text-sm text-[#eef1f4]/75">
              {count === 1 ? "1 νέο ύποπτο συμβάν." : `${count} νέα ύποπτα συμβάντα.`}
            </p>
            <Link
              href="/admin?tab=ai"
              onClick={() => {
                track(EV.adminAiTracker, { action: "alert_open", count })
                dismiss()
              }}
              style={{ backgroundColor: sev.color }}
              className="mt-1 inline-flex min-h-10 items-center self-start rounded-full px-4 text-sm font-bold text-[#121418] hover:brightness-110"
            >
              Άνοιξε το AI Tracker
            </Link>
          </div>
          <button
            type="button"
            onClick={() => {
              track(EV.adminAiTracker, { action: "alert_dismiss", count })
              dismiss()
            }}
            aria-label="Κλείσιμο"
            className="flex size-9 items-center justify-center rounded-full text-[#eef1f4]/70 hover:text-[#eef1f4]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
