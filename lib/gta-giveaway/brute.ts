import "server-only"
import { normalizeKey } from "@/lib/carnival-intro/key"

/**
 * Server only, never shipped to the browser: spots keys that came out of cryptanalysis instead of the intended path.
 *
 * Two Vigenère passes with a key K and its reverse equal ONE pass with the combined key C[i] = K[i] + K[n-1-i].
 * So every K whose «pair sums» match C (27,646 of them for a 7-letter key) decrypts the message correctly, and a
 * solver that treats the riddle as a single Vigenère finds C itself. Real players following the clues type the key.
 */

const ALPHABET = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ"
const N = ALPHABET.length

/** Words seen in the logs next to the correct message. Only logged (low), never a popup: a human might guess them. */
const SUSPECT_WORDS = ["ΤΑΤΙΝΑΟ", "ΤΑΤΙΑΝΑ", "ΤΟΑΝΑΤΙ", "ΙΤΑΝΑΟΤ", "ΙΤΑΜΑΤΙ", "ΕΞΕΛΕΞΕ", "ΤΕΡΖΑΚΗ", "ΑΓΓΕΛΟΣ", "ΦΡΟΥΡΟΣ"]

export type BruteLevel = "high" | "medium" | "low"
export type BruteCategory = "combined" | "equivalent" | "joined" | "variant" | "anagram" | "suspect"
export type BruteMatch = { level: BruteLevel; category: BruteCategory }

const toIdx = (s: string) => [...s].map((c) => ALPHABET.indexOf(c))
const mod = (x: number) => ((x % N) + N) % N
const sorted = (s: string) => [...s].sort().join("")

type Secret = { key: string; rev: string; combined: number[]; anagrams: Set<string> }
let cached: { raw: string; secret: Secret | null } | null = null

function secret(): Secret | null {
  const raw = process.env.CARNIVAL_INTRO_KEY ?? ""
  if (cached?.raw === raw) return cached.secret
  const key = normalizeKey(raw)
  const idx = toIdx(key)
  let value: Secret | null = null
  if (key.length >= 3 && idx.every((i) => i >= 0)) {
    const n = idx.length
    const combined = idx.map((v, i) => mod(v + idx[n - 1 - i]))
    value = { key, rev: [...key].reverse().join(""), combined, anagrams: equivalentAnagrams(combined, sorted(key)) }
  }
  cached = { raw, secret: value }
  return value
}

/** Letter signatures of every equivalent key (for anagrams of them, a sign of a buggy cracking script). */
function equivalentAnagrams(combined: number[], own: string): Set<string> {
  const n = combined.length
  const half = Math.floor(n / 2)
  const out = new Set<string>()
  const middles: number[] = []
  if (n % 2 === 1) for (let x = 0; x < N; x++) if (mod(2 * x) === combined[half]) middles.push(x)
  const total = N ** half
  if (total > 400_000) return out
  const letters = new Array<number>(n)
  for (let code = 0; code < total; code++) {
    let c = code
    for (let i = 0; i < half; i++) {
      const a = c % N
      c = Math.floor(c / N)
      letters[i] = a
      letters[n - 1 - i] = mod(combined[i] - a)
    }
    for (const m of n % 2 === 1 ? middles : [-1]) {
      if (m >= 0) letters[half] = m
      out.add(sorted(letters.map((i) => ALPHABET[i]).join("")))
    }
  }
  out.delete(own)
  return out
}

function pairSumsOffset(idx: number[], combined: number[]): number | null {
  const n = idx.length
  const d = mod(idx[0] + idx[n - 1] - combined[0])
  for (let i = 1; i < n; i++) if (mod(idx[i] + idx[n - 1 - i] - combined[i]) !== d) return null
  return d
}

function constantShift(idx: number[], target: number[], sign: 1 | -1): number | null {
  const d = mod(idx[0] - sign * target[0])
  for (let i = 1; i < idx.length; i++) if (mod(idx[i] - sign * target[i]) !== d) return null
  return d
}

const near = (d: number | null, allowZero: boolean) => d !== null && (d === 1 || d === N - 1 || (allowZero && d === 0))

function matchSingle(guess: string, s: Secret): BruteMatch | null {
  if (guess.length !== s.key.length || guess === s.key || guess === s.rev) return null
  const idx = toIdx(guess)
  if (idx.some((i) => i < 0)) return null
  const combined = s.combined
  if (idx.every((v, i) => v === combined[i])) return { level: "high", category: "combined" }
  const offset = pairSumsOffset(idx, combined)
  if (offset === 0) return { level: "high", category: "equivalent" }
  // Off-by-one alphabets (Α=1) and the negated shifts some solvers print.
  if (near(offset, false) || near(constantShift(idx, combined, 1), false) || near(constantShift(idx, combined, -1), true)) {
    return { level: "medium", category: "variant" }
  }
  if (sorted(guess) !== sorted(s.key) && s.anagrams.has(sorted(guess))) return { level: "medium", category: "anagram" }
  return null
}

/** Null for anything that looks like an honest guess (including typos of the real key). */
export function detectBruteKey(input: string, phraseOk: boolean): BruteMatch | null {
  const s = secret()
  if (!s) return null
  const guess = normalizeKey(input)
  if (!guess) return null
  const single = matchSingle(guess, s)
  if (single) return single
  const n = s.key.length
  if (guess.length === 2 * n) {
    const a = guess.slice(0, n)
    const b = guess.slice(n)
    const real = (x: string) => x === s.key || x === s.rev
    const hit = (x: string) => real(x) || matchSingle(x, s)?.level === "high"
    if (hit(a) && hit(b) && !(real(a) && real(b))) return { level: "high", category: "joined" }
  }
  if (phraseOk && SUSPECT_WORDS.includes(guess)) return { level: "low", category: "suspect" }
  return null
}
