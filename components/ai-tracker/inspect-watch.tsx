"use client"

import { useEffect } from "react"
import type { InspectSignal } from "@/lib/ai-tracker/watch"

const BIG_COPY_CHARS = 600

function isEditable(t: EventTarget | null) {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

/**
 * Quietly notes when someone saves the page, opens view-source / DevTools or copies a big block of text.
 * Never blocks anything, never stores what was copied: only the signal name, once per signal per page.
 */
export function InspectWatch() {
  useEffect(() => {
    const sent = new Set<InspectSignal>()
    let queue: InspectSignal[] = []
    let timer: ReturnType<typeof setTimeout> | null = null

    const flush = () => {
      timer = null
      if (!queue.length) return
      const body = JSON.stringify({ signals: queue, path: location.pathname })
      queue = []
      const blob = new Blob([body], { type: "application/json" })
      if (!navigator.sendBeacon?.("/api/ai-tracker/inspect", blob)) {
        fetch("/api/ai-tracker/inspect", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {})
      }
    }

    const note = (s: InspectSignal) => {
      if (sent.has(s)) return
      sent.add(s)
      queue.push(s)
      // Ctrl+S / Ctrl+U can take the tab away at once: send those right now.
      if (s === "save_page" || s === "view_source") return flush()
      if (!timer) timer = setTimeout(flush, 1200)
    }

    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      const code = e.code
      if (e.key === "F12") return note("devtools_key")
      if (mod && (e.shiftKey || (e.metaKey && e.altKey)) && (code === "KeyI" || code === "KeyJ" || code === "KeyC")) return note("devtools_key")
      if (mod && code === "KeyU") return note("view_source")
      if (mod && !e.shiftKey && code === "KeyS") return note("save_page")
      if (mod && !e.shiftKey && code === "KeyP") return note("print_page")
      if (mod && code === "KeyA" && !isEditable(e.target)) return note("select_all")
    }

    const onCopy = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return
      const len = window.getSelection()?.toString().length ?? 0
      if (len >= BIG_COPY_CHARS) note("big_copy")
    }

    const coarse = window.matchMedia?.("(pointer: coarse)").matches
    const checkSize = () => {
      if (coarse) return
      const dw = window.outerWidth - window.innerWidth * (window.visualViewport?.scale ?? 1)
      const dh = window.outerHeight - window.innerHeight * (window.visualViewport?.scale ?? 1)
      if (window.outerWidth > 0 && (dw > 260 || dh > 300)) note("devtools_open")
    }
    let resizeTimer: ReturnType<typeof setTimeout> | null = null
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(checkSize, 600)
    }

    window.addEventListener("keydown", onKey, true)
    document.addEventListener("copy", onCopy, true)
    window.addEventListener("resize", onResize)
    const first = setTimeout(checkSize, 2000)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("copy", onCopy, true)
      window.removeEventListener("resize", onResize)
      clearTimeout(first)
      if (resizeTimer) clearTimeout(resizeTimer)
      if (timer) clearTimeout(timer)
      flush()
    }
  }, [])
  return null
}
