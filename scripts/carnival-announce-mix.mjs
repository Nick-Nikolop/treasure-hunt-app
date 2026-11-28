// Builds assets/films/carnival-announce/mix.mp3 for the Instagram announcement «The Hunt × Καλαματιανό Καρναβάλι».
// Suno "The Final Clue" (30 s, used whole) under the ElevenLabs voice-over, which starts 1.2 s in so
// «Το TheHunt ενώνει…» lands on the music's first big hit (2.25 s). Cues: `CUE` in components/films/carnival-announce/scene.tsx.
//
// Balance: the voice is evened out with a light compressor, the music only dips about 8 dB under it (it used to
// drop 15–25 dB and vanish), its quiet opening is lifted, and a few soft effects mark the cuts.
// Usage: node scripts/carnival-announce-mix.mjs <ffmpeg> [stemsDir]   (stemsDir = also write voice/music/sfx wavs to check levels)
import { execFileSync } from "node:child_process"

const [FF, STEMS] = process.argv.slice(2)
const P = "assets/films/carnival-announce"
const DUR = 30
const VO_DELAY_MS = 1200

/** Code-built effects: [lavfi source, gain, start times in seconds]. */
const SFX = {
  whoosh: ["anoisesrc=d=0.7:c=pink:a=0.6,highpass=f=450,lowpass=f=5200,volume='pow(sin(PI*t/0.7),3)':eval=frame", 0.85, [6.15, 7.95, 9.95, 11.95, 16.85, 20.95, 27.05]],
  boom: ["aevalsrc='sin(2*PI*(46+30*exp(-9*t))*t)*exp(-3.6*t)':d=1.4", 0.3, [15.9]],
  chime: ["aevalsrc='0.5*sin(2*PI*1318.5*t)*exp(-3*t)+0.3*sin(2*PI*1975.5*t)*exp(-4*t)+0.2*sin(2*PI*2637*t)*exp(-5.5*t)':d=1.8", 0.22, [15.92, 18.8]],
  ticks: ["aevalsrc='sin(2*PI*2300*t)*exp(-110*mod(t,0.2))':d=1.6", 0.1, [17.15]],
  click: ["aevalsrc='0.7*sin(2*PI*1050*t)*exp(-70*t)+0.6*sin(2*PI*170*t)*exp(-32*t)':d=0.2", 0.3, [24.8]],
  pops: ["aevalsrc='sin(2*PI*(587+147*floor(t/0.11))*t)*exp(-30*mod(t,0.11))':d=0.33", 0.16, [25.5]],
}

const inputs = ["-i", `${P}/voiceover.mp3`, "-i", `${P}/music.mp3`]
const sfx = []
let n = 2
for (const [src, gain, times] of Object.values(SFX)) {
  for (const at of times) {
    inputs.push("-f", "lavfi", "-i", src)
    const ms = Math.round(at * 1000)
    sfx.push(`[${n}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=${gain},adelay=${ms}|${ms}[s${n}]`)
    n++
  }
}
const sfxIn = Array.from({ length: n - 2 }, (_, i) => `[s${i + 2}]`).join("")

const f = [
  `[0:a]aformat=sample_rates=44100:channel_layouts=stereo,acompressor=threshold=-18dB:ratio=2:attack=8:release=160:makeup=5dB,adelay=${VO_DELAY_MS}|${VO_DELAY_MS},apad=whole_dur=${DUR},atrim=0:${DUR},asplit=3[vo][sc][voStem]`,
  // The opening bars are almost silent in the track: lift them, then hand over to the full level on the first hit.
  `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${DUR},volume='if(lt(t,1.9),2.6,if(lt(t,2.25),2.6-1.6*(t-1.9)/0.35,1))':eval=frame,volume=-2dB[mu]`,
  `[mu][sc]sidechaincompress=threshold=0.035:ratio=3:attack=40:release=480,asplit=2[duck][muStem]`,
  ...sfx,
  `${sfxIn}amix=inputs=${n - 2}:normalize=0,apad=whole_dur=${DUR},atrim=0:${DUR},asplit=2[fx][fxStem]`,
  `[duck][vo][fx]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[out]`,
].join(";")

const stems = STEMS ? ["-map", "[voStem]", `${STEMS}/voice.wav`, "-map", "[muStem]", `${STEMS}/music.wav`, "-map", "[fxStem]", `${STEMS}/sfx.wav`] : []
const drop = STEMS ? "" : ";[voStem]anullsink;[muStem]anullsink;[fxStem]anullsink"

execFileSync(FF, ["-y", "-hide_banner", "-loglevel", "error", ...inputs, "-filter_complex", f + drop, "-map", "[out]", "-ar", "44100", "-ac", "2", "-b:a", "192k", `${P}/mix.mp3`, ...stems], { stdio: "inherit" })
console.log("wrote", `${P}/mix.mp3`)
