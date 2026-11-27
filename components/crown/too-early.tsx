"use client"

import { Instagram, Play } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { LEGAL_ORG } from "@/lib/legal"
import { crownTitle } from "./fonts"

/** Shown instead of sign-up while registration for the carnival hunt is still closed. */
export function TooEarlyDialog({ path, onClose, onWatch }: { path: string | null; onClose: () => void; onWatch: () => void }) {
  return (
    <Dialog
      open={path !== null}
      onOpenChange={(open) => {
        if (!open) {
          track(EV.crownEarly, { action: "close", path })
          onClose()
        }
      }}
    >
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-none border border-[#e0b04a]/50 bg-[#0c0907] p-0 text-[#f5ecdb] sm:max-w-md [&>button]:text-[#f5ecdb]">
        <div className="flex flex-col items-center gap-5 px-6 pb-7 pt-10 text-center sm:px-9">
          <p className="inline-flex items-center gap-2.5 font-sans text-[11px] font-bold uppercase tracking-[0.3em] text-[#e0b04a] before:size-1 before:rotate-45 before:bg-current before:content-[''] after:size-1 after:rotate-45 after:bg-current after:content-['']">
            Το χαμένο στέμμα
          </p>
          <DialogTitle className={`${crownTitle.className} text-balance text-4xl font-semibold leading-tight text-[#f5ecdb]`}>Είναι ακόμα νωρίς</DialogTitle>
          <DialogDescription className="text-pretty font-sans text-base leading-relaxed text-[#f5ecdb]/80">
            Οι εγγραφές για το κυνήγι δεν έχουν ανοίξει ακόμα. Σύντομα θα ανακοινώσουμε περισσότερες πληροφορίες στο Instagram μας. Κάνε follow για να μη χάσεις
            τίποτα.
          </DialogDescription>
          <div className="flex w-full flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                track(EV.crownEarly, { action: "film", path })
                onWatch()
              }}
              data-track="crown-early-film"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#e0b04a] px-5 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[#0c0907] transition-colors hover:bg-[#f5ecdb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5ecdb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0907]"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              Δες πώς θα παίξεις
            </button>
            <a
              href={LEGAL_ORG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track(EV.crownEarly, { action: "instagram", path })}
              data-track="crown-early-instagram"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#e0b04a]/60 px-5 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[#f5ecdb] transition-colors hover:border-[#e0b04a] hover:bg-[#e0b04a] hover:text-[#0c0907] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0907]"
            >
              <Instagram className="size-4" aria-hidden="true" />
              {LEGAL_ORG.instagram}
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
