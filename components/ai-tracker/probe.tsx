"use client"

import { useEffect } from "react"
import type { ProbeSignal } from "@/lib/ai-tracker/agents"

let reported = false

function collect(): ProbeSignal[] {
  const w = window as unknown as Record<string, unknown>
  const out: ProbeSignal[] = []
  if (navigator.webdriver) out.push("webdriver")
  if (/HeadlessChrome/i.test(navigator.userAgent)) out.push("headless_ua")
  if (w.__playwright__binding__ || w.__pwInitScripts) out.push("playwright")
  if (w.__puppeteer_evaluation_script__ || w.puppeteer) out.push("puppeteer")
  const root = document.documentElement
  if (
    w.domAutomation ||
    w.domAutomationController ||
    w._Selenium_IDE_Recorder ||
    root.hasAttribute("webdriver") ||
    root.hasAttribute("selenium") ||
    Object.keys(window).some((k) => /^\$?cdc_/.test(k))
  )
    out.push("selenium")
  if (w.callPhantom || w._phantom) out.push("phantom")
  if (!navigator.languages || navigator.languages.length === 0) out.push("no_languages")
  if (window.outerWidth === 0 && window.outerHeight === 0) out.push("zero_size_window")
  return out
}

/** Once per page load: report signs of a remote-controlled or headless browser. Silent, no ids, no storage. */
export function AiProbe() {
  useEffect(() => {
    if (reported) return
    const t = setTimeout(() => {
      reported = true
      const signals = collect()
      if (!signals.length) return
      fetch("/api/ai-tracker/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signals, path: location.pathname }),
        keepalive: true,
      }).catch(() => {})
    }, 1500)
    return () => clearTimeout(t)
  }, [])
  return null
}
