// Renders a code-built film to MP4 by stepping its dev frame page (/crownfilm, /returnsfilm) frame by frame
// in headless Chromium and piping the screenshots + soundtrack into ffmpeg.
// Usage: node scripts/render-film.mjs <framePath> <duration> <portrait 0|1> <audio.mp3> <out.mp4> [fps]
// Env: PW (playwright-core dir), CHROME (chromium binary), FFMPEG (ffmpeg binary), BASE (default http://localhost:3000)
import { spawn } from "node:child_process"
import { createRequire } from "node:module"

const [framePath, durationArg, portraitArg, audio, out, fpsArg = "30"] = process.argv.slice(2)
const require = createRequire(`${process.env.PW}/`)
const { chromium } = require("playwright-core")

const duration = Number(durationArg)
const portrait = portraitArg === "1"
const fps = Number(fpsArg)
const base = process.env.BASE ?? "http://localhost:3000"
const viewport = portrait ? { width: 900, height: 1600 } : { width: 1600, height: 900 }
const scale = 1.2

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--disable-gpu-vsync"] })
const context = await browser.newContext({ viewport, deviceScaleFactor: scale })
// No cookie banner (and no analytics) in the recording.
await context.addCookies([{ name: "pythea_cookie_consent", value: encodeURIComponent(JSON.stringify({ decision: "rejected", v: "2026-07-09" })), url: base }])
const page = await context.newPage()
await page.goto(`${base}${framePath}?at=0${portrait ? "&p=1" : ""}`, { waitUntil: "networkidle" })
await page.evaluate(() => document.fonts.ready)
await page.waitForFunction(() => typeof window.__filmSetT === "function")
await page.waitForTimeout(2500)

const ff = spawn(
  process.env.FFMPEG,
  ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-i", "-", "-i", audio,
    "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
  { stdio: ["pipe", "inherit", "inherit"] },
)

const frames = Math.ceil(duration * fps)
for (let i = 0; i < frames; i++) {
  const t = i / fps
  let shot
  for (let attempt = 0; !shot; attempt++) {
    try {
      await page.evaluate(
        (v) => new Promise((r) => { window.__filmSetT(v); requestAnimationFrame(() => requestAnimationFrame(r)) }),
        t,
      )
      shot = await page.screenshot({ type: "jpeg", quality: 92 })
    } catch (err) {
      // A dev-server reload mid-render: wait for the frame page to come back, then redo this frame.
      if (attempt >= 6) throw err
      await page.waitForTimeout(1500)
      await page.waitForFunction(() => typeof window.__filmSetT === "function", null, { timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(1500)
    }
  }
  if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once("drain", r))
  if (i % (fps * 5) === 0) console.log(`${out}: ${t.toFixed(1)}s / ${duration}s`)
}
ff.stdin.end()
await new Promise((r) => ff.on("close", r))
await browser.close()
console.log("done", out)
