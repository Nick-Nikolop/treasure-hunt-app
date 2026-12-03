import type { Metadata, Viewport } from "next"
import { CrownPage } from "@/components/crown/crown-page"

export const metadata: Metadata = {
  title: { absolute: "Το χαμένο στέμμα | The Hunt × Καλαματιανό Καρναβάλι" },
  description: "Το κυνήγι θησαυρού του Καλαματιανού Καρναβαλιού. Λύσε τους γρίφους σε όλη την Καλαμάτα, βρες το χαμένο στέμμα και τον θησαυρό της Ιζαμπώ, με συνολικό έπαθλο 2.000 €.",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: "#0c0907",
}

export default function TheMissingCrownPage() {
  return <CrownPage />
}
