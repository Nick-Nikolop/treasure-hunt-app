/**
 * Everything written (in print or in lemon juice) on the carnival invitation.
 * Client-safe: it's all on the physical invitation anyway. The decryption key lives only in the
 * server env (`CARNIVAL_INTRO_KEY`). Never add solving guidance here or in the UI.
 */

export const CIPHERTEXT = "Ω ΝΙΙΥΜΥΩ ΗΩΒ ΒΣΣΕΔΡ"

/** Cipher letters only (no spaces), the length of the worksheet. */
export const CIPHER_LETTERS = CIPHERTEXT.replace(/\s+/g, "").length

/**
 * Lemon-juice codes on the invitation: invisible until the paper is heated with the lantern,
 * then they brown like the old secret letters did.
 * x / y are fractions of the invitation box, rot in degrees, size in % of its width.
 * Real codes in the order given: B1₍₄₎ – E2₍₂₎ – A3₍₂₎ – D1₍₃₎ – C3₍₁₎ – F1₍₈₎ – K3₍₁₎ (Latin letters).
 * `sub` is the subscript count, rendered with <sub> because the font has no ₍₀₎ glyphs.
 * Placed in the empty paper around the printed text so heated ink never sits on top of it.
 */
export const INK_MARKS: { code: string; sub: string; x: number; y: number; rot: number; size: number; ink: number }[] = [
  { code: "B1", sub: "4", x: 0.74, y: 0.13, rot: -9, size: 4.9, ink: 1 },
  { code: "E2", sub: "2", x: 0.15, y: 0.235, rot: 7, size: 4.6, ink: 1 },
  { code: "A3", sub: "2", x: 0.85, y: 0.6, rot: -6, size: 4.8, ink: 1 },
  { code: "D1", sub: "3", x: 0.14, y: 0.655, rot: 9, size: 4.7, ink: 1 },
  { code: "C3", sub: "1", x: 0.79, y: 0.705, rot: -11, size: 4.9, ink: 1 },
  { code: "F1", sub: "8", x: 0.25, y: 0.735, rot: 5, size: 4.8, ink: 1 },
  { code: "K3", sub: "1", x: 0.6, y: 0.748, rot: -7, size: 4.6, ink: 1 },
]

export const INK_TOTAL = INK_MARKS.length
