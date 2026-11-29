import { Fira_Sans_Extra_Condensed, Roboto } from "next/font/google"

/** Heavy condensed face with Greek, close to the GTA poster lettering. */
export const gtaCondensed = Fira_Sans_Extra_Condensed({ subsets: ["greek", "latin"], weight: ["600", "800", "900"], style: ["normal", "italic"], display: "block" })

/** The typeface of the Instagram app on Android, for the screens inside the conditions scene. */
export const igSans = Roboto({ subsets: ["greek", "latin"], weight: ["400", "500", "700"], display: "block" })
