// Builds lib/asset-manifest.json for the admin «Αρχεία» tab: every file in public/ with its size, image
// dimensions, where the code uses it and Greek search words, plus a small webp thumbnail per image
// (public/downloads/asset-thumbs, named by content hash so unchanged images are not redone).
// Runs before every `next build` (package.json) and can be run by hand: node scripts/build-asset-manifest.mjs
// Never fails the build: any problem is logged and the previous manifest is kept.
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { extname, join, relative, sep } from "node:path"

const ROOT = process.cwd()
const PUBLIC = join(ROOT, "public")
const THUMBS_DIR = join(PUBLIC, "downloads", "asset-thumbs")
const OUT = join(ROOT, "lib", "asset-manifest.json")
const SOURCE_DIRS = ["app", "components", "lib", "hooks"]
const SKIP = [/^downloads\//, /^ar-test-tmp\//, /^placeholder/]

const KIND = {
  image: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg", ".ico"],
  video: [".mp4", ".webm", ".mov"],
  audio: [".mp3", ".wav", ".ogg", ".m4a"],
  document: [".pdf", ".zip", ".json", ".txt"],
}
const RASTER = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"])

// English path words → Greek words people actually search with.
const GREEK = {
  poster: "αφίσα", logo: "λογότυπο λογο", mark: "λογότυπο σήμα", brand: "λογότυπο brand", crown: "στέμμα κορώνα",
  carnival: "καρναβάλι", map: "χάρτης", stamp: "σφραγίδα", stamps: "σφραγίδες", compass: "πυξίδα", guard: "φρουρός",
  scroll: "πάπυρος περγαμηνή", seal: "σφραγίδα βουλοκέρι", backdrop: "φόντο", backdrops: "φόντα", bg: "φόντο",
  background: "φόντο", hero: "κεντρική εικόνα", landing: "αρχική", mission: "αποστολή", treasure: "θησαυρός",
  team: "ομάδα", clue: "στοιχείο γρίφος", finale: "φινάλε τέλος", office: "γραφείο", desk: "γραφείο",
  icon: "εικονίδιο", velvet: "βελούδο", ticket: "εισιτήριο", path: "διαδρομή", film: "βίντεο ταινία",
  returns: "επιστρέφει", music: "μουσική", voiceover: "φωνή αφήγηση", trailer: "τρέιλερ βίντεο", og: "κοινοποίηση",
  pythea: "πυθέας", celebration: "γιορτή", equation: "εξίσωση", prologue: "πρόλογος", gold: "χρυσό",
  china: "κίνα", search: "αναζήτηση", lead: "", how: "πώς", play: "παίξε", photo: "φωτογραφία",
}

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

function kindOf(ext) {
  for (const [kind, exts] of Object.entries(KIND)) if (exts.includes(ext)) return kind
  return "other"
}

async function main() {
  const sharp = (await import("sharp")).default
  const sources = SOURCE_DIRS.filter((d) => existsSync(join(ROOT, d)))
    .flatMap((d) => walk(join(ROOT, d)))
    .filter((f) => /\.(tsx?|mjs|css)$/.test(f) && !f.endsWith("asset-manifest.json"))
    .map((f) => ({ file: relative(ROOT, f).split(sep).join("/"), text: readFileSync(f, "utf8") }))

  mkdirSync(THUMBS_DIR, { recursive: true })
  const assets = []
  for (const full of walk(PUBLIC)) {
    const rel = relative(PUBLIC, full).split(sep).join("/")
    if (SKIP.some((re) => re.test(rel))) continue
    const ext = extname(rel).toLowerCase()
    const url = `/${rel}`
    const st = statSync(full)
    const kind = kindOf(ext)
    const entry = { url, name: rel.split("/").pop(), folder: rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "", ext: ext.slice(1), kind, bytes: st.size }

    if (RASTER.has(ext)) {
      try {
        const buf = readFileSync(full)
        const meta = await sharp(buf).metadata()
        entry.width = meta.width
        entry.height = meta.height
        const hash = createHash("sha1").update(buf).digest("hex").slice(0, 16)
        const thumbFile = join(THUMBS_DIR, `${hash}.webp`)
        if (!existsSync(thumbFile)) await sharp(buf).resize(360, 360, { fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toFile(thumbFile)
        entry.thumb = `/downloads/asset-thumbs/${hash}.webp`
      } catch (err) {
        console.warn("[assets] could not read", rel, err.message)
      }
    } else if (ext === ".svg") {
      entry.thumb = url
    }

    entry.usedIn = sources.filter((s) => s.text.includes(url)).map((s) => s.file)
    const words = rel.toLowerCase().split(/[/._\-\s]+/).filter(Boolean)
    entry.keywords = [...new Set(words.flatMap((w) => (GREEK[w] ? [w, ...GREEK[w].split(" ")] : [w])).concat(entry.usedIn.join(" ").toLowerCase().split(/[/._\-]+/)))].filter(Boolean).join(" ")
    assets.push(entry)
  }

  assets.sort((a, b) => a.url.localeCompare(b.url))
  writeFileSync(OUT, `${JSON.stringify({ generatedAt: new Date().toISOString(), assets }, null, 1)}\n`)
  console.log(`[assets] ${assets.length} assets → lib/asset-manifest.json`)
}

main().catch((err) => {
  console.warn("[assets] manifest not rebuilt:", err.message)
})
