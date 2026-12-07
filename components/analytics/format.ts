export const dateTimeFmt = new Intl.DateTimeFormat("el-GR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})
export const timeFmt = new Intl.DateTimeFormat("el-GR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
export const longDateFmt = new Intl.DateTimeFormat("el-GR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

export function duration(ms: number | null | undefined): string {
  if (!ms || ms < 1000) return "<1s"
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  return `${Math.floor(m / 60)}h ${m % 60}m`
}

export function relative(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime()
  const m = Math.round(diff / 60_000)
  if (m < 1) return "just now"
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d}d ago`
  return dateTimeFmt.format(new Date(isoDate))
}

type EventLike = {
  name: string
  path: string | null
  durationMs: number | null
  props: Record<string, unknown> | null
}

/** "key" events are highlighted in the timeline. */
export type EventTone = "key" | "error" | "page" | "normal" | "quiet"

const str = (v: unknown) => (typeof v === "string" && v ? v : null)

const NAMED: Record<string, [string, EventTone]> = {
  "session.start": ["Visit started", "quiet"],
  "auth.register.success": ["Created an account", "key"],
  "auth.register.submit": ["Submitted the sign-up form", "normal"],
  "auth.login.success": ["Signed in", "key"],
  "auth.login.submit": ["Submitted the sign-in form", "normal"],
  "auth.logout": ["Signed out", "normal"],
  "auth.field_focus": ["Started filling the form", "quiet"],
  "auth.verify.open": ["Opened the email verification link", "key"],
  "auth.verify.resent": ["Asked for the verification email again", "normal"],
  "auth.reset.request": ["Asked for a password reset", "normal"],
  "auth.reset.complete": ["Reset their password", "normal"],
  "auth.profile.update": ["Saved their profile details", "normal"],
  "auth.password.change": ["Changed their password", "normal"],
  "auth.sessions.revoke": ["Signed out their other devices", "normal"],
  "auth.profile.link": ["Followed a link from their profile", "normal"],
  "auth.profile.confirm": ["Answered a profile confirmation popup", "normal"],
  "auth.password.form": ["Opened or closed the change-password form", "normal"],
  "hunt.journal_open": ["Opened the journal", "normal"],
  "hunt.finished": ["Finished the hunt", "key"],
  "hunt.cooldown_shown": ["Hit a cooldown", "normal"],
  "hunt.cooldown_retry": ["Retried after a cooldown", "normal"],
  "team.create": ["Created a team", "key"],
  "team.join": ["Joined a team", "key"],
  "team.leave": ["Left a team", "normal"],
  "team.invite_copy": ["Copied a team invite", "normal"],
  "team.past_crew_view": ["Saw an old team from a past hunt", "normal"],
  "admin.settings": ["Opened admin settings", "normal"],
  "admin.view_as": ["Used view as user", "key"],
  "leaderboard.view": ["Viewed the leaderboard", "normal"],
  "settings.language_toggle": ["Switched language", "quiet"],
  "settings.theme_toggle": ["Switched theme", "quiet"],
  "settings.lite_toggle": ["Toggled lite mode", "quiet"],
}

export function describeEvent(e: EventLike): { text: string; detail: string | null; tone: EventTone } {
  const p = e.props ?? {}
  switch (e.name) {
    case "page.view":
      return { text: `Viewed ${str(p.path) ?? e.path ?? "a page"}`, detail: null, tone: "page" }
    case "page.leave":
      return { text: `Spent ${duration(e.durationMs)} on ${str(p.from) ?? e.path ?? "the page"}`, detail: null, tone: "quiet" }
    case "page.scroll":
      return { text: `Scrolled ${p.depth ?? "?"}% down`, detail: str(p.path) ?? e.path, tone: "quiet" }
    case "ui.click": {
      const href = str(p.href)
      return { text: `Clicked “${str(p.label) ?? "?"}”`, detail: href ? `→ ${href}` : null, tone: "normal" }
    }
    case "cta.click":
      return { text: `Clicked CTA “${str(p.id) ?? "?"}”`, detail: str(p.location), tone: "normal" }
    case "explainer.start":
      return {
        text: p.trigger === "replay" ? "Replayed the “What is it?” video" : "Started the “What is it?” video",
        detail: str(p.trigger),
        tone: "quiet",
      }
    case "explainer.interact": {
      const auto = p.auto ? " (auto, no input)" : ""
      if (p.step === "scan") return { text: `Scanned the QR in the video${auto}`, detail: null, tone: p.auto ? "quiet" : "normal" }
      return {
        text: `${p.correct ? "Solved" : "Missed"} the video riddle${auto}`,
        detail: str(p.option),
        tone: p.auto ? "quiet" : "normal",
      }
    }
    case "explainer.jump":
      return { text: `Jumped to video chapter “${str(p.chapter) ?? "?"}”`, detail: null, tone: "quiet" }
    case "explainer.complete":
      return {
        text: `Finished the “What is it?” video in ${duration(e.durationMs)}`,
        detail: `${typeof p.interactions === "number" ? p.interactions : 0} interactions`,
        tone: "normal",
      }
    case "office.intro":
      return {
        text: p.action === "skipped" ? "Skipped the office walk-in" : "Watched the office walk-in",
        detail: e.durationMs ? duration(e.durationMs) : null,
        tone: "quiet",
      }
    case "landing6.cta":
      return {
        text: p.target === "hunts" ? "Clicked a 'choose your hunt' button" : `Clicked a hub button (${str(p.target) ?? "?"})`,
        detail: str(p.where),
        tone: "normal",
      }
    case "landing6.nav":
      return {
        text:
          p.target === "sign-in"
            ? "Opened sign-in from the top bar"
            : p.target === "team"
              ? "Opened their team from the top bar"
              : `Top bar link: ${str(p.target) ?? "?"}`,
        detail: [str(p.bar), str(p.where)].filter(Boolean).join(" · ") || null,
        tone: "quiet",
      }
    case "landing6.hunt":
      return {
        text:
          p.action === "standings"
            ? "Opened the Pytheas final standings"
            : p.action === "locked"
              ? "Tapped the locked upcoming hunt"
              : `Picked the ${str(p.hunt) ?? "?"} hunt`,
        detail: p.where === "chooser" ? "on the hunt chooser" : "on the hub banner",
        tone: p.action === "open" ? "key" : "normal",
      }
    case "landing6.social":
      return { text: `Opened our ${str(p.network) ?? "social"} link`, detail: null, tone: "normal" }
    case "maintenance.shown":
      return {
        text: "Saw the maintenance countdown screen",
        detail: p.hoursLeft != null ? `${String(p.hoursLeft)}h before opening` : null,
        tone: "quiet",
      }
    case "maintenance.countdown":
      return {
        text: p.action === "refresh" ? "Refreshed the page after the countdown ended" : "Watched the countdown reach zero",
        detail: null,
        tone: "normal",
      }
    case "maintenance.admin": {
      const texts: Record<string, string> = {
        reveal: "Opened the hidden admin sign-in on the maintenance screen",
        signed_in: "Signed in as admin from the maintenance screen",
        denied: "Tried the admin sign-in with an account that is not allowed",
        wrong: "Tried the admin sign-in with a wrong email or password",
        error: "Admin sign-in on the maintenance screen failed",
      }
      return { text: texts[String(p.action)] ?? "Used the admin sign-in on the maintenance screen", detail: null, tone: "normal" }
    }
    case "nexthunt.view": {
      const page = p.page === "team" ? "team page" : p.page === "join" ? "team invite page" : "page"
      if (p.action === "instagram") return { text: `Opened Instagram from the sealed next-hunt ${page}`, detail: null, tone: "normal" }
      return {
        text: `Hit the «Coming soon» next-hunt ${page}`,
        detail: p.via === "old-link" ? "through an old link with the hunt's name" : null,
        tone: p.via === "old-link" ? "key" : "quiet",
      }
    }
    case "crown.cta":
      return { text: "Clicked 'Begin the hunt' on The Missing Crown page", detail: str(p.where), tone: "key" }
    case "crown.path":
      return {
        text:
          p.path === "full"
            ? "Chose the full hunt (paid) on The Missing Crown page"
            : p.path === "carnival"
              ? "Chose the carnival team entry on The Missing Crown page"
              : "Chose the free prologue on The Missing Crown page",
        detail: p.target === "too-early" ? "registration not open yet, saw the 'too early' popup" : null,
        tone: "key",
      }
    case "crown.early": {
      const texts: Record<string, string> = {
        close: "Closed the 'too early' popup on The Missing Crown",
        instagram: "Opened Instagram from the 'too early' popup",
        film: "Opened the explainer video from the 'too early' popup",
      }
      return { text: texts[str(p.action) ?? ""] ?? "Used the 'too early' popup", detail: str(p.path), tone: p.action === "close" ? "quiet" : "normal" }
    }
    case "crown.film": {
      const at = p.at != null ? `at ${String(p.at)}s` : null
      const texts: Record<string, string> = {
        open: "Opened the 'Two paths, one crown' video",
        pause: "Paused the 'Two paths, one crown' video",
        mute: "Muted the 'Two paths, one crown' video",
        unmute: "Unmuted the 'Two paths, one crown' video",
        complete: "Watched the 'Two paths, one crown' video to the end",
        replay: "Replayed the 'Two paths, one crown' video",
        seek: p.from != null ? `Skipped in the 'Two paths, one crown' video (from ${String(p.from)}s)` : "Skipped in the 'Two paths, one crown' video",
        instagram: "Opened Instagram after the 'Two paths, one crown' video",
        close: p.finished ? "Closed the 'Two paths, one crown' video after finishing" : "Closed the 'Two paths, one crown' video early",
      }
      return {
        text: texts[str(p.action) ?? ""] ?? "Used the 'Two paths, one crown' video",
        detail: [str(p.where), at].filter(Boolean).join(" · ") || null,
        tone: p.action === "complete" || p.action === "instagram" ? "key" : p.action === "open" ? "normal" : "quiet",
      }
    }
    case "crown.swipe":
      return { text: "Swiped to another card on The Missing Crown page", detail: [str(p.section), p.card != null ? `card ${p.card}` : null].filter(Boolean).join(" · "), tone: "quiet" }
    case "crown.faq":
      return {
        text: p.action === "close" ? "Closed a Missing Crown FAQ answer" : "Opened a Missing Crown FAQ answer",
        detail: str(p.question),
        tone: p.action === "close" ? "quiet" : "normal",
      }
    case "crown.font":
      return { text: "Tried a font on The Missing Crown", detail: [str(p.target), str(p.font)].filter(Boolean).join(" · "), tone: "quiet" }
    case "crown.social":
      return { text: `Opened our ${str(p.network) ?? "social"} link from The Missing Crown`, detail: null, tone: "normal" }
    case "ar.target_create":
      return { text: "Taught the AR lab a new target", detail: [str(p.quality), p.features != null ? `${String(p.features)} features` : null].filter(Boolean).join(" · ") || null, tone: "normal" }
    case "ar.target_delete":
      return { text: "Deleted an AR lab target", detail: null, tone: "quiet" }
    case "ar.scan_start":
      return { text: p.source === "photo" ? "Tested the AR scanner with a photo" : "Opened the AR camera scanner", detail: p.targets != null ? `${String(p.targets)} targets` : null, tone: "normal" }
    case "ar.scan_end":
      return { text: "Closed the AR scanner", detail: [p.found ? "found something" : "found nothing", e.durationMs ? duration(e.durationMs) : null].filter(Boolean).join(" · "), tone: "quiet" }
    case "ar.camera_error":
      return { text: "The AR camera could not open", detail: str(p.reason), tone: "normal" }
    case "ar.live_match":
      return { text: "The AR scanner recognised a target live", detail: e.durationMs ? `after ${duration(e.durationMs)}` : null, tone: "key" }
    case "ar.ai_check":
      return {
        text: p.error ? "The AR AI check failed" : p.matched ? "The AR AI check confirmed a target" : "The AR AI check found no match",
        detail: p.error ? str(p.error) : p.confidence != null ? `confidence ${Math.round(Number(p.confidence) * 100)}%` : null,
        tone: p.matched ? "key" : "normal",
      }
    case "admin.film":
      return {
        text: p.action === "download" ? "Downloaded a film in the admin Videos tab" : "Played a film in the admin Videos tab",
        detail: [str(p.film), str(p.format)].filter(Boolean).join(" · ") || null,
        tone: "normal",
      }
    case "admin.asset":
      return {
        text: p.action === "png" ? "Downloaded an asset as PNG in the admin Files tab" : p.action === "open" ? "Opened an asset in the admin Files tab" : "Downloaded an asset in the admin Files tab",
        detail: str(p.asset) ?? null,
        tone: "normal",
      }
    case "landing6.film": {
      const at = p.at != null ? `at ${String(p.at)}s` : null
      const texts: Record<string, string> = {
        open: "Opened the 'The Hunt returns' video",
        pause: "Paused the 'The Hunt returns' video",
        mute: "Muted the 'The Hunt returns' video",
        unmute: "Unmuted the 'The Hunt returns' video",
        complete: "Watched the 'The Hunt returns' video to the end",
        replay: "Replayed the 'The Hunt returns' video",
        cta: "Clicked 'See the hunts' after the video",
        close: p.finished ? "Closed the 'The Hunt returns' video after finishing" : "Closed the 'The Hunt returns' video early",
      }
      return {
        text: texts[str(p.action) ?? ""] ?? "Used the 'The Hunt returns' video",
        detail: at,
        tone: p.action === "complete" || p.action === "cta" ? "key" : p.action === "open" ? "normal" : "quiet",
      }
    }
    case "landing6.menu":
      return { text: p.action === "open" ? "Opened the mobile menu" : "Closed the mobile menu", detail: null, tone: "quiet" }
    case "carnival.opening":
      return {
        text: p.action === "skipped" ? "Skipped the carnival intro" : "Watched the carnival intro",
        detail: e.durationMs ? duration(e.durationMs) : null,
        tone: "quiet",
      }
    case "carnival.uv_toggle":
      return { text: p.on ? "Turned on the UV light on the poster" : "Turned off the UV light", detail: null, tone: "normal" }
    case "carnival.lantern":
      return { text: p.on ? "Lit the lantern over the invitation" : "Put out the lantern", detail: p.first ? "first time" : null, tone: "normal" }
    case "carnival.marks_found":
      return { text: "Revealed a hidden lemon-ink mark", detail: p.found != null ? `${String(p.found)}/${String(p.total ?? "?")}` : `mark ${String(p.mark ?? "?")}`, tone: "key" }
    case "carnival.poster_open":
      return { text: "Opened the carnival invitation full screen", detail: null, tone: "normal" }
    case "carnival.poster_close":
      return {
        text: p.lantern ? "Closed the invitation after heating it with the lantern" : p.uv ? "Closed the poster after using the UV torch" : "Closed the invitation",
        detail: e.durationMs ? duration(e.durationMs) : null,
        tone: "quiet",
      }
    case "carnival.notes_open":
      return { text: "Opened the carnival notebook", detail: p.where === "poster" ? "on the poster" : null, tone: "quiet" }
    case "carnival.scroll":
      return {
        text:
          p.action === "close"
            ? "Rolled the guards scroll back up"
            : p.action === "zoom"
              ? "Zoomed into the guards scroll"
              : p.action === "narrate_play"
                ? "Played the scroll narration"
                : p.action === "narrate_pause"
                  ? "Paused the scroll narration"
                  : p.action === "narrate_end"
                    ? "Listened to the whole scroll narration"
                    : "Opened the guards scroll",
        detail:
          p.action === "narrate_play" && Number(p.from) > 0
            ? `from ${String(p.from)}s`
            : p.action === "narrate_pause"
              ? `at ${String(p.at)}s`
              : null,
        tone: p.action === "close" ? "quiet" : "normal",
      }
    case "carnival.worksheet":
      return { text: "Filled in the cipher worksheet", detail: `${String(p.filled ?? "?")}/${String(p.total ?? "?")}`, tone: "normal" }
    case "carnival.key_check":
      return {
        text:
          p.result === "correct"
            ? "Found the carnival decryption key"
            : p.result === "close"
              ? "Had the right key letters in the wrong order"
              : p.result === "cooldown"
                ? "Hit the 5-keys-per-4-hours limit"
                : "Tried a wrong carnival key",
        detail:
          typeof p.remaining === "number"
            ? `attempt ${String(p.attempt ?? "?")} · ${p.remaining} left`
            : `attempt ${String(p.attempt ?? "?")}`,
        tone: p.result === "correct" ? "key" : "normal",
      }
    case "carnival.reset_prompt":
      return {
        text: p.action === "cancel" ? "Kept the carnival progress (cancelled start over)" : "Opened the carnival start-over popup",
        detail: null,
        tone: "quiet",
      }
    case "carnival.key_gate":
      return {
        text:
          p.action === "sign_up"
            ? "Chose to sign up from the carnival key popup"
            : p.action === "sign_in"
              ? "Chose to sign in from the carnival key popup"
              : p.action === "dismiss"
                ? "Closed the carnival sign-in popup"
                : "Was asked to sign in to check a carnival key",
        detail: p.step === "phrase" ? "at the final phrase" : "at the key lock",
        tone: p.action === "shown" || p.action === "dismiss" ? "quiet" : "normal",
      }
    case "carnival.phrase_check":
      return {
        text: p.result === "correct" ? "Decrypted the final carnival phrase" : "Tried a wrong final phrase",
        detail: `attempt ${String(p.attempt ?? "?")}`,
        tone: p.result === "correct" ? "key" : "normal",
      }
    case "carnival.reset":
      return {
        text: "Reset the carnival puzzle",
        detail: p.cooldownReset === true ? "admin · key cooldown cleared" : null,
        tone: "quiet",
      }
    case "carnival.tip":
      return {
        text: p.action === "open" ? "Re-opened the poster tip" : "Closed the poster tip",
        detail: p.uv ? "UV on" : "UV off",
        tone: "quiet",
      }
    case "carnival.phrase_help":
      return {
        text: p.open ? "Opened the «?» help on the decrypted-text field" : "Closed the «?» help on the decrypted-text field",
        detail: null,
        tone: "quiet",
      }
    case "carnival.crown_popup":
      return {
        text:
          p.action === "open"
            ? "Opened «Το χαμένο στέμμα» after solving the GTA riddle"
            : p.action === "later"
              ? "Chose «later» on the next-hunt popup"
              : p.action === "close"
                ? "Closed the next-hunt popup"
                : "Saw the next-hunt popup («Το χαμένο στέμμα»)",
        detail: p.trigger === "card" ? "from the card under the answer" : p.trigger === "return" ? "on a return visit" : "right after solving",
        tone: p.action === "open" ? "key" : "quiet",
      }
    case "carnival.explanation":
      return {
        text:
          p.action === "submit"
            ? "Sent the explanation of how they solved the GTA VI riddle"
            : p.action === "rewrite"
              ? "Started rewriting a rejected explanation"
              : p.action === "show_text"
                ? "Looked at the explanation they sent"
                : "Could not send the explanation",
        detail: typeof p.length === "number" ? `${p.length} characters` : str(p.reason) ?? null,
        tone: p.action === "submit" ? "key" : "quiet",
      }
    case "gta.check_notice":
      return {
        text:
          p.action === "ack"
            ? "Pressed «Oops, ΟΚ καταλαβαίνω» on the brute-force notice"
            : p.action === "video_start"
              ? "Brute-force notice: video started"
              : p.action === "video_end"
                ? "Brute-force notice: watched the video to the end"
                : "Saw the brute-force notice (video popup)",
        detail: p.penalized ? "penalised: 3 checks per day" : null,
        tone: "quiet",
      }
    case "gta.review_notice":
      return {
        text:
          p.action === "open"
            ? "Opened the giveaway from the review notice"
            : p.action === "dismiss"
              ? "Dismissed the review notice"
              : "Got the review notice for their explanation",
        detail: p.status === "approved" ? "approved" : p.status === "rejected" ? "rejected" : null,
        tone: p.action === "shown" ? "normal" : "quiet",
      }
    case "carnival.solve_check":
      return {
        text:
          p.result === "correct"
            ? "Solved the GTA VI riddle"
            : p.result === "wrong"
              ? "Checked a wrong GTA VI answer"
              : p.result === "cooldown"
                ? "Hit the hourly check limit"
                : "Tried a check while it was unavailable",
        detail: `attempt ${String(p.attempt ?? "?")}${typeof p.remaining === "number" ? ` · ${p.remaining} left` : ""}`,
        tone: p.result === "correct" ? "key" : "normal",
      }
    case "carnival.steps":
      return {
        text:
          p.action === "confirm"
            ? "Confirmed the Instagram steps"
            : p.action === "dismiss"
              ? "Closed the Instagram steps popup"
              : p.action === "shown"
                ? "Was asked for the Instagram steps"
                : `Instagram steps: ${String(p.action ?? "")}`,
        detail: str(p.why) ?? null,
        tone: p.action === "confirm" ? "normal" : "quiet",
      }
    case "gta.popup":
      return {
        text:
          p.action === "open"
            ? "Opened the GTA VI giveaway from the popup"
            : p.action === "later"
              ? "Chose «later» on the GTA VI giveaway popup"
              : p.action === "close"
                ? "Closed the GTA VI giveaway popup"
                : "Saw the GTA VI giveaway popup",
        detail: str(p.variant) ?? null,
        tone: p.action === "open" ? "normal" : "quiet",
      }
    case "gta.chip":
      return {
        text: "Opened the GTA VI giveaway from the top bar",
        detail: p.solved ? "already solved" : str(p.where) ?? null,
        tone: "normal",
      }
    case "admin.gta":
      return { text: `Admin GTA VI tab: ${String(p.action ?? "")}`, detail: null, tone: "quiet" }
    case "admin.traffic":
      return {
        text:
          p.action === "range"
            ? `Admin traffic tab: switched to ${String(p.days ?? "?")} days`
            : p.action === "refresh"
              ? "Admin traffic tab: refreshed"
              : p.action === "page_open"
                ? `Admin traffic tab: opened page ${String(p.path ?? "")}`
                : `Admin traffic tab: pages ${String(p.action ?? "").replace(/^pages_/, "")}`,
        detail: str(p.by) ?? str(p.device) ?? str(p.group) ?? null,
        tone: "quiet",
      }
    case "admin.ai_tracker":
      return {
        text: `Admin AI Tracker tab: ${String(p.action ?? "")}`,
        detail: p.days != null ? `${String(p.days)} days` : str(p.kind) ?? null,
        tone: "quiet",
      }
    case "carnival.dock":
      return {
        text:
          p.action === "poster"
            ? "Opened the poster from the mobile bar"
            : p.action === "notes"
              ? "Opened the notebook from the mobile bar"
              : p.action === "decrypt"
                ? "Jumped to the decryption from the mobile bar"
                : "Jumped to the key lock from the mobile bar",
        detail: `step ${String(p.step ?? "?")}`,
        tone: "quiet",
      }
    case "landing.loaded":
      return {
        text: `Landing loaded in ${duration(e.durationMs)}`,
        detail: `${str(p.path) ?? e.path ?? ""}${p.timedOut ? " · timed out" : ""}`,
        tone: "quiet",
      }
    case "auth.view":
      return { text: `Opened ${p.mode === "sign_up" ? "sign-up" : p.mode === "reset" ? "password reset" : "sign-in"}`, detail: null, tone: "normal" }
    case "auth.register.error":
    case "auth.login.error":
      return {
        text: e.name === "auth.register.error" ? "Sign-up failed" : "Sign-in failed",
        detail: str(p.reason),
        tone: "error",
      }
    case "app.error":
      return { text: "Hit a page error", detail: [str(p.message), str(p.file)].filter(Boolean).join(" · ") || null, tone: "error" }
    case "hunt.scan_result":
      return { text: `Scanned a code: ${str(p.status) ?? "?"}`, detail: p.leadOrder != null ? `lead ${p.leadOrder}` : null, tone: "key" }
    case "hunt.lead_unlocked":
      return { text: `Unlocked lead ${p.leadOrder ?? "?"}`, detail: str(p.source), tone: "key" }
    case "hunt.proof_open":
      return { text: "Opened proof upload", detail: str(p.context), tone: "normal" }
    case "hunt.proof_submitted":
      return { text: "Submitted proof", detail: p.photoCount != null ? `${p.photoCount} photo(s)` : null, tone: "key" }
    case "hunt.proof_decision":
      return { text: `Saw proof decision: ${str(p.decision) ?? "?"}`, detail: null, tone: "normal" }
    case "hunt.journal_lead_view":
      return { text: `Read lead ${p.leadOrder ?? "?"} in the journal`, detail: null, tone: "normal" }
    case "hint.open":
      return { text: `Opened a hint`, detail: p.leadOrder != null ? `lead ${p.leadOrder}` : null, tone: "normal" }
  }
  const named = NAMED[e.name]
  if (named) {
    const timed = e.durationMs && e.name.endsWith(".success") ? `took ${duration(e.durationMs)}` : null
    return { text: named[0], detail: timed, tone: named[1] }
  }
  return { text: e.name, detail: e.path, tone: "normal" }
}
