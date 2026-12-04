"use client"

import { useMemo, useState } from "react"
import { Download, ExternalLink, FileArchive, FileAudio, FileImage, FileVideo, ImageDown, Search, X } from "lucide-react"
import manifest from "@/lib/asset-manifest.json"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { cn } from "@/lib/utils"

type Asset = {
  url: string
  name: string
  folder: string
  ext: string
  kind: "image" | "video" | "audio" | "document" | "other"
  bytes: number
  width?: number
  height?: number
  thumb?: string
  usedIn: string[]
  keywords: string
}

const ASSETS = manifest.assets as Asset[]
const KINDS = [
  { id: "all", label: "Όλα" },
  { id: "image", label: "Εικόνες" },
  { id: "video", label: "Βίντεο" },
  { id: "audio", label: "Ήχος" },
  { id: "other", label: "Άλλα" },
] as const
type KindFilter = (typeof KINDS)[number]["id"]

/** Lowercase, no Greek accents, so «αφισα» finds «αφίσα». */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
const INDEX = ASSETS.map((a) => fold(`${a.url} ${a.keywords}`))
const CONVERTIBLE = new Set(["webp", "jpg", "jpeg", "avif", "gif"])

function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function matchesKind(a: Asset, k: KindFilter) {
  if (k === "all") return true
  if (k === "other") return a.kind === "document" || a.kind === "other"
  return a.kind === k
}

/** Re-encodes an image in the browser and downloads it as PNG (for webp/jpg files that other apps won't open). */
async function downloadAsPng(a: Asset) {
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.src = a.url
  await img.decode()
  const canvas = document.createElement("canvas")
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  canvas.getContext("2d")?.drawImage(img, 0, 0)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"))
  if (!blob) return
  const href = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = href
  link.download = a.name.replace(/\.[^.]+$/, ".png")
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}

/** The «Αρχεία» tab: every file in public/ (images, logos, posters, videos, music), searchable and downloadable. */
export function AdminAssetsPanel() {
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<KindFilter>("all")

  const tokens = useMemo(() => fold(query).split(/[\s/._\-]+/).filter(Boolean), [query])
  const textHits = useMemo(() => ASSETS.filter((_, i) => tokens.every((t) => INDEX[i].includes(t))), [tokens])
  const shown = textHits.filter((a) => matchesKind(a, kind))

  return (
    <section aria-labelledby="assets-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="assets-title" className="font-serif text-xl text-foreground">
          Αρχεία
        </h2>
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          Όλες οι εικόνες, τα logo, οι αφίσες, τα βίντεο και η μουσική του site. Ψάξε με όνομα, ελληνικά ή σελίδα (π.χ. «αφίσα», «logo», «carnival-intro»).
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Αναζήτηση αρχείου…"
          aria-label="Αναζήτηση αρχείου"
          data-no-track
          className="h-11 w-full rounded-sm border border-border bg-card/60 pl-9 pr-10 font-sans text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Καθαρισμός αναζήτησης"
            className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div role="group" aria-label="Τύπος αρχείου" className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => {
          const count = textHits.filter((a) => matchesKind(a, k.id)).length
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              data-track={`admin-assets-kind-${k.id}`}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 font-sans text-xs font-bold transition-colors",
                kind === k.id ? "border-brass bg-brass text-background" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {k.label}
              <span className="opacity-70">{count}</span>
            </button>
          )
        })}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center font-sans text-sm text-muted-foreground">
          Δεν βρέθηκε αρχείο. Δοκίμασε άλλη λέξη.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
          {shown.map((a) => (
            <AssetCard key={a.url} asset={a} />
          ))}
        </ul>
      )}
    </section>
  )
}

function AssetCard({ asset: a }: { asset: Asset }) {
  const [busy, setBusy] = useState(false)
  const meta = [a.ext.toUpperCase(), a.width && a.height ? `${a.width}×${a.height}` : null, fmtBytes(a.bytes)].filter(Boolean).join(" · ")

  const png = async () => {
    setBusy(true)
    track(EV.adminAsset, { action: "png", asset: a.url, kind: a.kind })
    try {
      await downloadAsPng(a)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col overflow-hidden rounded-sm border border-border bg-card/60">
      <Preview asset={a} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 sm:p-3">
        <p className="break-all font-sans text-[13px] font-bold leading-snug text-foreground sm:text-sm">{a.name}</p>
        <p className="hidden break-all font-mono text-[11px] leading-relaxed text-muted-foreground sm:block">/{a.folder}</p>
        <p className="font-sans text-[11px] font-bold tracking-wide text-muted-foreground sm:tracking-[0.28em]">{meta}</p>
        <p className="hidden font-sans text-[11px] leading-relaxed text-muted-foreground sm:block">
          {a.usedIn.length ? (
            <>
              Χρήση: <span className="break-all font-mono">{a.usedIn[0].replace(/^components\/|^app\//, "")}</span>
              {a.usedIn.length > 1 && ` +${a.usedIn.length - 1}`}
            </>
          ) : (
            <span className="text-brass/80">Δεν χρησιμοποιείται κάπου</span>
          )}
        </p>
      </div>
      <div className="flex gap-1 border-t border-border p-1.5 sm:gap-1.5 sm:p-2">
        <a
          href={a.url}
          download={a.name}
          onClick={() => track(EV.adminAsset, { action: "download", asset: a.url, kind: a.kind })}
          data-no-track
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-sm bg-brass px-2 font-sans text-xs font-bold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Download className="size-4 shrink-0" aria-hidden="true" />
          Λήψη
        </a>
        {CONVERTIBLE.has(a.ext) && (
          <button
            type="button"
            onClick={png}
            disabled={busy}
            data-no-track
            aria-label={`Λήψη ${a.name} ως PNG`}
            className="flex min-h-10 items-center justify-center gap-1 rounded-sm border border-brass/40 px-2 font-sans text-xs font-bold text-brass transition-colors hover:bg-brass/10 disabled:opacity-50"
          >
            <ImageDown className="hidden size-4 shrink-0 sm:block" aria-hidden="true" />
            PNG
          </button>
        )}
        <a
          href={a.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => track(EV.adminAsset, { action: "open", asset: a.url, kind: a.kind })}
          data-no-track
          aria-label={`Άνοιγμα ${a.name} σε νέα καρτέλα`}
          className="flex min-h-10 w-10 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:text-foreground"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

function Preview({ asset: a }: { asset: Asset }) {
  const frame = "flex aspect-[4/3] items-center justify-center bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px]"
  if (a.thumb) {
    return (
      <div className={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized thumbnail, the optimizer is off for this project */}
        <img src={a.thumb} alt={a.name} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain p-2" />
      </div>
    )
  }
  if (a.kind === "video") {
    return (
      <div className="flex aspect-[4/3] items-center justify-center bg-background">
        <video src={a.url} controls preload="metadata" playsInline className="max-h-full max-w-full" aria-label={a.name} />
      </div>
    )
  }
  if (a.kind === "audio") {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 bg-background px-3">
        <FileAudio className="size-8 text-brass" aria-hidden="true" />
        <audio src={a.url} controls preload="none" className="w-full" aria-label={a.name} />
      </div>
    )
  }
  const Icon = a.kind === "image" ? FileImage : a.kind === "document" ? FileArchive : FileVideo
  return (
    <div className="flex aspect-[4/3] items-center justify-center bg-background">
      <Icon className="size-10 text-muted-foreground" aria-hidden="true" />
    </div>
  )
}
