"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"

/**
 * Width and snapping for each card of a `SwipeRow`; the next card peeks in from the edge.
 * On phones the cards skip their entrance reveal (the `!` beats framer's inline style), so the
 * peeking neighbours are already there instead of fading in while you swipe.
 */
export const SWIPE_ITEM = "max-md:w-[84%] max-md:shrink-0 max-md:snap-center max-md:!opacity-100 max-md:![transform:none]"

const PHONE = "(max-width: 767px)"
const AUTO_EVERY = 4200
const AUTO_GLIDE = 1400

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * A row of cards that sits side by side and swipes sideways on phones, with dots underneath.
 * Until the visitor touches it, the row glides to the next card on its own every few seconds.
 * From `md` up it is whatever grid `className` describes.
 */
export function SwipeRow({
  section,
  count,
  ordered = false,
  dark = false,
  className,
  children,
}: {
  section: string
  count: number
  ordered?: boolean
  /** Gold dots for rows that sit on the night background instead of paper. */
  dark?: boolean
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLUListElement & HTMLOListElement>(null)
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  const seen = useRef(new Set([0]))
  const touched = useRef(false)
  const glide = useRef(0)

  const cards = () => Array.from(ref.current?.children ?? []) as HTMLElement[]

  const leftOf = (i: number) => {
    const row = ref.current
    const card = cards()[i]
    if (!row || !card) return null
    return card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2
  }

  const stopGlide = () => {
    cancelAnimationFrame(glide.current)
    glide.current = 0
  }

  /** Snapping stays off while the row runs by itself (it would nudge each stop); the first touch turns it back on. */
  const restoreSnap = () => {
    if (ref.current) ref.current.style.scrollSnapType = ""
  }

  /** The browser's smooth scroll is too quick for a self-running row, so ease it by hand. */
  const glideTo = (i: number) => {
    const row = ref.current
    const to = leftOf(i)
    if (!row || to == null) return
    stopGlide()
    const from = row.scrollLeft
    const start = performance.now()
    row.style.scrollSnapType = "none"
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / AUTO_GLIDE)
      row.scrollLeft = from + (to - from) * easeInOut(t)
      if (t < 1) glide.current = requestAnimationFrame(step)
      else stopGlide()
    }
    glide.current = requestAnimationFrame(step)
  }

  const onTouch = () => {
    if (touched.current) return
    touched.current = true
    stopGlide()
    restoreSnap()
  }

  useEffect(() => {
    const row = ref.current
    if (!row) return
    const phone = window.matchMedia(PHONE)
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible = false
    const seenOnScreen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.6 })
    seenOnScreen.observe(row)
    const timer = window.setInterval(() => {
      if (touched.current || !visible || !phone.matches || reduce.matches || document.hidden) return
      glideTo((activeRef.current + 1) % count)
    }, AUTO_EVERY)
    return () => {
      window.clearInterval(timer)
      seenOnScreen.disconnect()
      stopGlide()
      restoreSnap()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  const onScroll = () => {
    const row = ref.current
    if (!row) return
    const mid = row.scrollLeft + row.clientWidth / 2
    let nearest = 0
    let gap = Number.POSITIVE_INFINITY
    cards().forEach((card, i) => {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid)
      if (d < gap) {
        gap = d
        nearest = i
      }
    })
    if (nearest === activeRef.current) return
    activeRef.current = nearest
    setActive(nearest)
    // Only the visitor's own swipes count, not the row moving by itself.
    if (touched.current && !seen.current.has(nearest)) {
      seen.current.add(nearest)
      track(EV.crownSwipe, { section, card: nearest + 1 })
    }
  }

  const goTo = (i: number) => {
    const row = ref.current
    const left = leftOf(i)
    if (!row || left == null) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    row.scrollTo({ left, behavior: reduce ? "auto" : "smooth" })
  }

  const List = ordered ? "ol" : "ul"

  return (
    <div className="flex flex-col gap-5" onPointerDown={onTouch} onTouchStart={onTouch} onWheel={onTouch} onKeyDown={onTouch} onFocus={onTouch}>
      <List
        ref={ref}
        onScroll={onScroll}
        className={cn(
          "relative max-md:-mx-5 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:gap-4 max-md:overflow-x-auto max-md:scroll-px-5 max-md:px-5 max-md:pb-16 max-md:[scrollbar-width:none] sm:max-md:-mx-8 sm:max-md:px-8 [&::-webkit-scrollbar]:hidden",
          className,
        )}
      >
        {children}
      </List>
      <div role="group" aria-label="Κάρτες" className="-mt-14 flex justify-center gap-2 md:hidden">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Κάρτα ${i + 1} από ${count}`}
            aria-current={i === active ? "true" : undefined}
            data-track={`crown-${section}-dot-${i + 1}`}
            onClick={() => goTo(i)}
            className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-wine)]"
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                i === active
                  ? dark
                    ? "w-6 bg-[var(--l6-gold)]"
                    : "w-6 bg-[var(--l6-wine)]"
                  : dark
                    ? "w-1.5 bg-[var(--l6-cream)]/30"
                    : "w-1.5 bg-[var(--l6-night)]/30",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
