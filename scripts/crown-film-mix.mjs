// Builds public/crown/film/film-v3.mp3: Suno music (first 3.4 s trimmed) ducked under the ElevenLabs narration.
// Each narration line is placed on its cue in the film (`B` table in components/crown/film/scene.tsx).
// Usage: node scripts/crown-film-mix.mjs <narration.mp3> <ffmpeg> [voiceGainDb]
import { execFileSync } from "node:child_process"

const [voice, FF, voGain = "0"] = process.argv.slice(2)
const P = "public/crown/film"
const DUR = 71.6

// narration line [start, end] in the voice file -> film second where the line starts
const SEGS = [
  [0.0, 1.19, 0.68],
  [1.64, 2.62, 2.15],
  [3.19, 6.92, 3.8],
  [7.34, 12.15, 7.99],
  [12.55, 14.27, 14.1],
  [14.64, 17.6, 16.26],
  [17.97, 23.05, 20.16],
  [23.44, 25.25, 26.1],
  [25.56, 29.41, 28.36],
  [29.88, 30.52, 33.32],
  [30.78, 32.54, 34.08],
  [33.06, 37.12, 36.29],
  [37.31, 40.25, 41.16],
  [40.71, 41.89, 44.98],
  [42.38, 45.0, 46.95],
  [45.44, 53.77, 50.17],
  [54.14, 55.21, 60.04],
  [55.56, 56.81, 61.48],
  [57.08, 58.7, 63.04],
  [59.19, 60.995, 65.31],
]

let f = ""
let m = ""
SEGS.forEach(([s, e, at], i) => {
  const ps = Math.max(0, s - 0.06)
  const pe = e + 0.14
  const d = Math.round((at - (s - ps)) * 1000)
  f += `[0:a]atrim=${ps.toFixed(3)}:${pe.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(pe - ps - 0.06).toFixed(3)}:d=0.06,adelay=${d}|${d}[v${i}];`
  m += `[v${i}]`
})
f += `${m}amix=inputs=${SEGS.length}:normalize=0,volume=${voGain}dB,apad=whole_dur=${DUR},atrim=0:${DUR},asplit=2[vo][sc];`
f += `[1:a]atrim=start=3.4,asetpts=PTS-STARTPTS,atrim=0:${DUR},volume='1-0.5*min(max((t-66.6)/0.7\\,0)\\,1)':eval=frame,afade=t=out:st=68.4:d=3.2[mu];`
f += `[mu][sc]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=450[duck];`
f += `[duck][vo]amix=inputs=2:normalize=0,alimiter=limit=0.89[out]`

execFileSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", voice, "-i", `${P}/music.mp3`, "-filter_complex", f, "-map", "[out]", "-ar", "44100", "-ac", "2", "-b:a", "160k", `${P}/film-v3.mp3`], { stdio: "inherit" })
console.log("wrote", `${P}/film-v3.mp3`)
