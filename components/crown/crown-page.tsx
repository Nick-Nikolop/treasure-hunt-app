import { CROWN, CROWN_BAR } from "@/components/landing6/data"
import { Shell } from "@/components/landing6/shell"
import { CrownBrand } from "./brand"
import { FaqSection } from "./faq"
import { Hero, TrustStrip } from "./hero"
import { LATTICE } from "./ornaments"
import { Paths } from "./paths"
import { CrownScrollTop } from "./scroll-top"
import { Chance, Community, Crew, Experience, Rules, Steps, Treasure } from "./sections"

export function CrownPage() {
  return (
    <Shell brand={<CrownBrand />} brandLabel="Το χαμένο στέμμα, αρχή σελίδας" brandHref={CROWN} bar={CROWN_BAR}>
      <CrownScrollTop />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.06]" style={LATTICE} />
      <main className="relative">
        <Hero />
        <TrustStrip />
        <Treasure />
        <Steps />
        <Chance />
        <Experience />
        <Rules />
        <Paths />
        <Crew />
        <FaqSection />
        <Community />
      </main>
    </Shell>
  )
}
