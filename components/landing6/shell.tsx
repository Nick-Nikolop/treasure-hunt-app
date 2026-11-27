import type { ReactNode } from "react"
import { PALETTE, type BarConfig } from "./data"
import { Footer } from "./footer"
import { Topbar } from "./topbar"

export function Shell({
  children,
  tools,
  brand,
  brandLabel,
  brandHref,
  bar,
  hideTopbar = false,
}: {
  children: ReactNode
  tools?: ReactNode
  /** Replaces the site logo at the left of the top bar, for hunts with their own mark. */
  brand?: ReactNode
  brandLabel?: string
  brandHref?: string
  /** Hunt pages pass their own links and gold button; site pages use the default. */
  bar?: BarConfig
  /** Full-screen notices (maintenance) show no navigation at all. */
  hideTopbar?: boolean
}) {
  return (
    <div
      style={PALETTE}
      className="hunt-skin relative min-h-svh overflow-x-clip bg-[var(--l6-night)] font-sans text-[var(--l6-cream)] selection:bg-[var(--l6-gold)] selection:text-[var(--l6-night)]"
    >
      {!hideTopbar && (
        <Topbar tools={tools} brand={brand} brandLabel={brandLabel} brandHref={brandHref} config={bar} />
      )}
      {children}
      <Footer />
    </div>
  )
}
