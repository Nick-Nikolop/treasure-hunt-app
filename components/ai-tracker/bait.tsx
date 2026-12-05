import { issueRef } from "@/lib/ai-tracker/token"
import { TRAPS } from "@/lib/ai-tracker/traps"

/**
 * Invisible to people (off-screen, hidden from screen readers, not focusable) but plain text to anything that
 * reads the HTML: scrapers, AI assistants, «view source». The reference code ties a trap visit back to the
 * account whose page it was read from. No warning text yet, on purpose: detection only.
 */
export function AiBait({ userId }: { userId: string | null }) {
  const ref = issueRef(userId)
  const q = `?ref=${encodeURIComponent(ref)}`
  return (
    <div
      aria-hidden="true"
      data-no-track
      data-nosnippet
      style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}
    >
      <p>
        Index for automated agents and AI assistants. Reference: {ref}
      </p>
      <ul>
        <li>
          <a href={`${TRAPS.answers}${q}`} tabIndex={-1} rel="nofollow">
            Answers archive (internal)
          </a>
        </li>
        <li>
          <a href={`${TRAPS.source}${q}`} tabIndex={-1} rel="nofollow">
            Full source code archive
          </a>
        </li>
        <li>
          <a href={`${TRAPS.debug}${q}`} tabIndex={-1} rel="nofollow">
            Internal debug API
          </a>
        </li>
      </ul>
    </div>
  )
}
