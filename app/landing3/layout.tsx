import { Commissioner, EB_Garamond } from "next/font/google"

// Noto Serif Display started breaking Turbopack builds ("next/font/google queries have exactly one entry").
const plate = EB_Garamond({
  subsets: ["latin", "greek"],
  weight: ["400", "500"],
  variable: "--font-l3-plate",
  display: "swap",
})

const field = Commissioner({
  subsets: ["latin", "greek"],
  weight: ["400", "500", "600"],
  variable: "--font-l3-field",
  display: "swap",
})

export default function Landing3Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${plate.variable} ${field.variable} min-h-screen bg-hill-paper font-field text-hill-ink antialiased`}>
      {children}
    </div>
  )
}
