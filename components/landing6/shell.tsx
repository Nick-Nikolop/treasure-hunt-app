import type { ReactNode } from "react"
import { PALETTE } from "./data"
import { Footer } from "./footer"
import { Topbar } from "./topbar"

export function Shell({
  children,
  tools,
  brand,
  brandLabel,
}: {
  children: ReactNode
  tools?: ReactNode
  /** Replaces the site logo at the left of the top bar, for hunts with their own mark. */
  brand?: ReactNode
  brandLabel?: string
}) {
  return (
    <div
      style={PALETTE}
      className="relative min-h-svh overflow-x-clip bg-[var(--l6-night)] font-sans text-[var(--l6-cream)] selection:bg-[var(--l6-gold)] selection:text-[var(--l6-night)]"
    >
      <Topbar tools={tools} brand={brand} brandLabel={brandLabel} />
      {children}
      <Footer />
    </div>
  )
}
