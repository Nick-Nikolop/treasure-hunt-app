/**
 * Everything written (in print or in lemon juice) on the carnival invitation.
 * Client-safe: it's all on the physical invitation anyway. The decryption key and the message live only in the
 * server env (`CARNIVAL_INTRO_KEY`, `CARNIVAL_INTRO_PHRASE`). Never add solving guidance here or in the UI.
 */

/** As printed on the invitation (v2, Dec 4 2026): one unbroken line, no word breaks. */
export const CIPHERTEXT = "ΩΝΙΙΥΜΥΩΗΩΒΙΕΒΥΧΒΩΒΖΛΣΖΒΞΣΩΙΡ"

/** Cipher letters in order (no spaces). */
export const CIPHER_CHARS = [...CIPHERTEXT.replace(/\s+/g, "")]

/**
 * Lemon-juice codes on the invitation: invisible until the paper is heated with the lantern,
 * then they brown like the old secret letters did.
 * x / y are fractions of the invitation box (centre of the code), rot in degrees, size in % of its width.
 * Real codes in the order given: B1₍₄₎ – E2₍₂₎ – A3₍₂₎ – D1₍₃₎ – C3₍₁₎ – F1₍₈₎ – K3₍₁₎ (Latin letters).
 * `sub` is the subscript count, rendered with <sub> because the font has no ₍₀₎ glyphs.
 * Placed in the empty paper of invitation v2 so heated ink never sits on the printed text.
 */
export const INK_MARKS: { code: string; sub: string; x: number; y: number; rot: number; size: number; ink: number }[] = [
  { code: "B1", sub: "4", x: 0.2, y: 0.1, rot: -9, size: 4.9, ink: 1 },
  { code: "E2", sub: "2", x: 0.8, y: 0.12, rot: 7, size: 4.6, ink: 1 },
  { code: "A3", sub: "2", x: 0.87, y: 0.385, rot: -6, size: 4.8, ink: 1 },
  { code: "D1", sub: "3", x: 0.14, y: 0.41, rot: 9, size: 4.7, ink: 1 },
  { code: "C3", sub: "1", x: 0.84, y: 0.655, rot: -11, size: 4.9, ink: 1 },
  { code: "F1", sub: "8", x: 0.85, y: 0.74, rot: 5, size: 4.8, ink: 1 },
  { code: "K3", sub: "1", x: 0.29, y: 0.2, rot: -7, size: 4.6, ink: 1 },
]

export const INK_TOTAL = INK_MARKS.length
