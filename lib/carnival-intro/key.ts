import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"

/** Latin letters that look like Greek capitals, so a key typed on the wrong keyboard still counts. */
const LATIN_TO_GREEK: Record<string, string> = {
  A: "Α", B: "Β", E: "Ε", Z: "Ζ", H: "Η", I: "Ι", K: "Κ", M: "Μ", N: "Ν", O: "Ο", P: "Ρ", T: "Τ", Y: "Υ", X: "Χ",
}

export function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/Σ|ς/gi, "Σ")
    .replace(/[A-Z]/g, (c) => LATIN_TO_GREEK[c] ?? c)
    .replace(/[^\p{L}\p{N}]/gu, "")
}

const digest = (s: string) => createHash("sha256").update(s).digest()
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))
const sorted = (s: string) => [...s].sort().join("")

/** "close" = every letter of the key is there, but not in the right order. */
export type KeyVerdict = "correct" | "close" | "wrong" | "unset"

export function verifyKey(input: string): KeyVerdict {
  const secret = normalizeKey(process.env.CARNIVAL_INTRO_KEY ?? "")
  if (!secret) return "unset"
  const guess = normalizeKey(input)
  if (same(guess, secret)) return "correct"
  return same(sorted(guess), sorted(secret)) ? "close" : "wrong"
}

/** The decrypted message exactly as it should be shown once solved (never sent before that). */
export function solvedPhrase(): string {
  return (process.env.CARNIVAL_INTRO_PHRASE ?? "").trim().toLocaleUpperCase("el-GR")
}

export interface SolutionVerdict {
  /** "unset" = the key or the message is missing from the server env. */
  verdict: "correct" | "wrong" | "unset"
  /** Admin timeline only. Players are never told which half was wrong. */
  key: KeyVerdict
  phraseOk: boolean
}

/** Both halves are checked together: the answer counts only when the key AND the message are right. */
export function verifySolution(key: string, phrase: string): SolutionVerdict {
  const secretPhrase = normalizeKey(process.env.CARNIVAL_INTRO_PHRASE ?? "")
  const keyVerdict = verifyKey(key)
  if (!secretPhrase || keyVerdict === "unset") return { verdict: "unset", key: keyVerdict, phraseOk: false }
  const phraseOk = !!normalizeKey(phrase) && same(normalizeKey(phrase), secretPhrase)
  return { verdict: keyVerdict === "correct" && phraseOk ? "correct" : "wrong", key: keyVerdict, phraseOk }
}
