// Soundtrack for the GTA VI giveaway reel (no voice-over).
// The user's music bed is 20 s of a 126 BPM groove built from one 8-bar phrase (bar 8 repeats bar 0), first kick
// at 0.2 s. The film is 38.3 s (0.2 s lead + 20 bars), so the phrase runs two and a half times: each repeat jumps back
// to the first kick just before a downbeat, with a 10 ms crossfade, which keeps every kick on the same grid.
// The last bar and a bit fades out, and the result is normalised to -14 LUFS for Instagram.
// Usage: node scripts/gta6-giveaway-mix.mjs <path-to-ffmpeg>
import { execFileSync, spawnSync } from "node:child_process"

const ffmpeg = process.argv[2] || "ffmpeg"
const dir = "assets/films/gta6-giveaway"

const SR = 48000
const CH = 2
const FIRST = 0.2
const BAR = (60 / 126) * 4
const PHRASE_BARS = 8
const TOTAL = 38.3
const FADE_OUT = 2.3
/** The jump sits this far before the kick, so the kick's attack is never touched. */
const LEAD = 0.012
const XFADE = 0.01

const raw = execFileSync(ffmpeg, ["-v", "error", "-i", `${dir}/music.m4a`, "-f", "f32le", "-ar", String(SR), "-ac", String(CH), "-"], { maxBuffer: 1 << 28 })
const src = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
const srcFrames = src.length / CH

const frame = (seconds) => Math.round(seconds * SR)
const loopStart = frame(FIRST - LEAD)
const loopEnd = frame(FIRST + PHRASE_BARS * BAR - LEAD)
const xfade = frame(XFADE)
const totalFrames = frame(TOTAL)

const out = new Float32Array(totalFrames * CH)
let write = 0
let read = 0
let seams = 0
while (write < totalFrames) {
  if (read >= loopEnd) {
    read = loopStart
    seams++
    // Blend the phrase's own continuation into the restart, so the tail of the last bar is not cut dead.
    for (let i = 0; i < xfade && write + i < totalFrames; i++) {
      const w = i / xfade
      for (let c = 0; c < CH; c++) {
        const tail = loopEnd + i < srcFrames ? src[(loopEnd + i) * CH + c] : 0
        out[(write + i) * CH + c] = tail * (1 - w) + src[(read + i) * CH + c] * w
      }
    }
    write += xfade
    read += xfade
    continue
  }
  for (let c = 0; c < CH; c++) out[write * CH + c] = src[read * CH + c]
  write++
  read++
}

const fadeFrames = frame(FADE_OUT)
for (let i = 0; i < fadeFrames; i++) {
  const g = 0.5 + 0.5 * Math.cos((i / fadeFrames) * Math.PI)
  const at = totalFrames - fadeFrames + i
  for (let c = 0; c < CH; c++) out[at * CH + c] *= g
}

const result = spawnSync(
  ffmpeg,
  ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", String(CH), "-i", "-", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", String(SR), "-b:a", "256k", `${dir}/mix.mp3`],
  { input: Buffer.from(out.buffer), stdio: ["pipe", "inherit", "inherit"], maxBuffer: 1 << 28 },
)
if (result.status !== 0) process.exit(result.status ?? 1)
console.log(`wrote ${dir}/mix.mp3 (${TOTAL}s, ${seams} loop joins)`)
