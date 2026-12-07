"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Volume2, VolumeX } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import useSWR from "swr"
import { getMyCheckNotice, trackMyCheckNotice } from "@/app/gta-giveaway/actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import { KEY_LIMIT, PENALTY_KEY_LIMIT } from "@/lib/carnival-intro/limits"

/** The answer form revalidates this key after every wrong check, so the notice can appear right away. */
export const CHECK_NOTICE_KEY = "gta-check-notice"

export type NoticeVideoStage = "video_start" | "video_end"

export function CheckNoticeDialog({
  penalized,
  onAck,
  onVideo,
}: {
  penalized: boolean
  onAck: () => void
  onVideo?: (stage: NoticeVideoStage) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const reported = useRef<Set<NoticeVideoStage>>(new Set())
  const report = (stage: NoticeVideoStage) => {
    if (reported.current.has(stage)) return
    reported.current.add(stage)
    onVideo?.(stage)
  }
  const button = useRef<HTMLButtonElement>(null)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    button.current?.focus({ preventScroll: true })
    const v = video.current
    if (!v) return
    v.muted = false
    v.play().catch(() => {
      v.muted = true
      setMuted(true)
      v.play().catch(() => {})
    })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onAck()
    }
    window.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [onAck])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-[#0c0907]/85 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      data-no-track
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="check-notice-title"
        aria-describedby="check-notice-body"
        initial={{ opacity: 0, y: 32, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 32, scale: 0.97 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex w-full max-w-lg flex-col overflow-hidden border border-[#e0b04a]/60 bg-[#17130f] font-sans text-[#f5ecdb] shadow-[0_30px_80px_-16px_rgba(0,0,0,0.95)]"
      >
        <div className="relative aspect-video w-full bg-[#0c0907]">
          <video
            ref={video}
            src="/carnival/notice-n1.mp4"
            poster="/carnival/notice-n1.jpg"
            playsInline
            preload="auto"
            aria-hidden="true"
            onPlaying={() => report("video_start")}
            onEnded={() => report("video_end")}
            className="size-full object-cover"
          />
          <button
            type="button"
            onClick={() => {
              const v = video.current
              if (!v) return
              v.muted = !muted
              setMuted(!muted)
              if (v.paused || v.ended) {
                v.currentTime = 0
                v.play().catch(() => {})
              }
            }}
            aria-label={muted ? "Με ήχο" : "Χωρίς ήχο"}
            data-track="check-notice-sound"
            className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-[#0c0907]/70 text-[#f5ecdb] transition hover:bg-[#0c0907] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
          >
            {muted ? <VolumeX className="size-4" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#e0b04a]">GTA VI Giveaway</p>
            <h2 id="check-notice-title" className="text-balance font-serif text-2xl font-bold leading-tight">
              Πλάκα έχει το brute force…
            </h2>
            <p id="check-notice-body" className="text-pretty text-base leading-relaxed text-[#f5ecdb]/80">
              …αλλά εδώ δεν σε πάει μακριά. Κλειδιά που βγάζουν το μήνυμα υπάρχουν πολλά. Το κλειδί που ψάχνουμε είναι ένα.
            </p>
          </div>
          {penalized && (
            <p className="text-pretty border-l-2 border-[#e0b04a]/60 pl-3 text-sm leading-relaxed text-[#f5ecdb]/75">
              Για να το θυμάσαι: από τώρα έχεις <strong className="font-bold text-[#e0b04a]">{PENALTY_KEY_LIMIT} ελέγχους τη μέρα</strong> αντί για{" "}
              {KEY_LIMIT} την ώρα.
            </p>
          )}
          <button
            ref={button}
            type="button"
            onClick={onAck}
            data-track="check-notice-ack"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#e0b04a] px-6 text-base font-bold text-[#0c0907] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5ecdb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17130f]"
          >
            Oops, ΟΚ καταλαβαίνω.
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** Site-wide, for signed-in players: shown once per flag, on any page. */
export function GtaCheckNotice() {
  const { data: session } = useSession()
  const { data, mutate } = useSWR(session?.user ? CHECK_NOTICE_KEY : null, () => getMyCheckNotice(), {
    revalidateOnFocus: true,
  })
  const [mounted, setMounted] = useState(false)
  const shown = useRef(false)
  const open = !!data?.show

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) {
      shown.current = false
      return
    }
    if (shown.current) return
    shown.current = true
    track(EV.gtaCheckNotice, { action: "shown", penalized: !!data?.penalized })
    trackMyCheckNotice("shown").catch(() => {})
  }, [open, data?.penalized])

  const onVideo = (stage: NoticeVideoStage) => {
    track(EV.gtaCheckNotice, { action: stage, penalized: !!data?.penalized })
    trackMyCheckNotice(stage).catch(() => {})
  }

  const ack = () => {
    if (!data) return
    track(EV.gtaCheckNotice, { action: "ack", penalized: data.penalized })
    mutate({ ...data, show: false }, { revalidate: false })
    trackMyCheckNotice("ack").catch(() => {})
  }

  if (!mounted) return null
  return createPortal(
    <AnimatePresence>{open && data && <CheckNoticeDialog key="check-notice" penalized={data.penalized} onAck={ack} onVideo={onVideo} />}</AnimatePresence>,
    document.body,
  )
}
