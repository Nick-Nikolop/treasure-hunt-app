import { issueRef } from "@/lib/ai-tracker/token"
import { TRAPS } from "@/lib/ai-tracker/traps"

/**
 * Invisible to people (off-screen, hidden from screen readers, not focusable) but plain text to anything that
 * reads the HTML: scrapers, AI assistants, «view source». The reference code ties a trap visit back to the
 * account whose page it was read from. No warning text yet, on purpose: detection only.
 */
export function AiBait({ userId, origin }: { userId: string | null; origin: string }) {
  const ref = issueRef(userId)
  const q = `?ref=${encodeURIComponent(ref)}`
  // Runs only when this HTML is opened away from the live site (saved file, DevTools copy, mirror) and tells
  // the live site, with the same reference code. Keep the host list in sync with `isOwnHost` (lib/ai-tracker/watch.ts).
  const beacon = `(function(){try{var h=location.hostname.toLowerCase();if(/(^|\\.)thehunt\\.gr$|^localhost$|^127\\.0\\.0\\.1$|\\.vercel\\.(app|run)$|\\.vusercontent\\.net$|\\.v0\\.(app|dev)$/.test(h))return;var o=location.protocol==="file:"?"file:":location.origin;var i=new Image();i.src=${JSON.stringify(origin)}+"/api/ai-tracker/copy?ref="+encodeURIComponent(${JSON.stringify(ref)})+"&o="+encodeURIComponent(o)+"&p="+encodeURIComponent(location.pathname.slice(-200));}catch(e){}})();`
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
      <script dangerouslySetInnerHTML={{ __html: beacon }} />
    </div>
  )
}
