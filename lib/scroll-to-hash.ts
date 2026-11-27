import type { MouseEvent } from "react"

/**
 * Scrolls to a same-page `#anchor` by hand. Next's <Link> skips the scroll when the URL already carries
 * that hash (second click, or after scrolling away), so the button would silently do nothing.
 * Links to other pages, and modified clicks (new tab), keep their normal behaviour.
 */
export function scrollToHash(e: MouseEvent<HTMLAnchorElement>, href: string, delay = 0) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const url = new URL(href, window.location.href)
  if (!url.hash || url.pathname !== window.location.pathname) return
  const target = document.getElementById(decodeURIComponent(url.hash.slice(1)))
  if (!target) return
  e.preventDefault()
  const go = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    window.history.replaceState(window.history.state, "", url.hash)
  }
  if (delay) window.setTimeout(go, delay)
  else go()
}
