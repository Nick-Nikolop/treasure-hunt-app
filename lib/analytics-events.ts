// ─────────────────────────────────────────────────────────────────────────
//  Analytics event taxonomy (shared, dependency-free).
//
//  Pure constants so BOTH the client tracker (lib/analytics-client.ts) and the
//  server module (lib/analytics.ts) can import the same names without dragging
//  server-only DB code into the client bundle. Keep names dotted and stable;
//  renaming one orphans its history.
// ─────────────────────────────────────────────────────────────────────────

export const EV = {
  // Navigation / engagement
  pageView: "page.view",
  pageLeave: "page.leave", // carries durationMs (time on page)
  sessionStart: "session.start",
  pageScroll: "page.scroll", // props: { depth: 25 | 50 | 75 | 100, path }
  uiClick: "ui.click", // props: { label, el, href? } (auto-captured, never field values)
  appError: "app.error", // props: { message, file? }
  langToggle: "settings.language_toggle",
  themeToggle: "settings.theme_toggle",
  liteToggle: "settings.lite_toggle",
  // Landing / CTA
  ctaClick: "cta.click", // props: { id, location }
  landingLoaded: "landing.loaded", // durationMs; props: { path, assets, loaded, timedOut }
  // "Τι είναι αυτό;" interactive video on /landing2
  explainerStart: "explainer.start", // props: { trigger: "auto" | "play" | "jump" | "replay" }
  explainerInteract: "explainer.interact", // props: { step: "riddle" | "scan", option?, correct, auto }
  explainerJump: "explainer.jump", // props: { chapter }
  explainerComplete: "explainer.complete", // durationMs; props: { interactions }
  // /landing6 hub + /landing6/hunts chooser
  landing6Cta: "landing6.cta", // props: { where: "hero" | "topbar" | "join" | "menu", target }
  landing6Hunt: "landing6.hunt", // props: { hunt: "carnival" | "pythea" | "next", where: "banner" | "chooser", action: "open" | "standings" | "locked" }
  landing6Social: "landing6.social", // props: { network: "instagram" | "tiktok" | "facebook" | "email" }
  landing6Film: "landing6.film", // «Το TheHunt επιστρέφει» film; props: { action: "open" | "pause" | "mute" | "unmute" | "complete" | "replay" | "cta" | "close", at?: seconds, finished? }
  landing6Menu: "landing6.menu", // mobile menu; props: { action: "open" | "close" }
  landing6Nav: "landing6.nav", // top bar link; props: { bar: "site" | "hunt", where: "topbar" | "menu", target: nav id | "all-hunts" | "sign-in" | "team" }
  // Site-wide maintenance screen with the countdown (never the typed email or password)
  maintenanceShown: "maintenance.shown", // props: { hoursLeft }
  maintenanceCountdown: "maintenance.countdown", // props: { action: "zero" (ran out while watching) | "auto_reload" (reloaded itself into the open site) | "refresh" }
  maintenanceAdmin: "maintenance.admin", // hidden admin sign-in; props: { action: "reveal" | "signed_in" | "denied" | "wrong" | "error" }
  // Next hunt home (admin preview at /next-hunt/preview until the reveal)
  crownCta: "crown.cta", // scrolls to the "choose how you join" section. props: { where: "hero" | "treasure" | "steps" | "experience" | "crew" | "faq" (older: "story" | "band" | "teams"), target: "paths" (older: "carnival-intro") }
  crownPath: "crown.path", // picked a way into the hunt. props: { path: "prologue" | "full" | "carnival", target } (target "too-early" = registration not open, showed the popup)
  crownEarly: "crown.early", // «Είναι ακόμα νωρίς» popup. props: { action: "close" | "instagram" | "film", path }
  crownFilm: "crown.film", // «Δύο διαδρομές, ένα στέμμα» explainer film. props: { action: "open" | "pause" | "mute" | "unmute" | "seek" | "complete" | "replay" | "instagram" | "close", where?, at?, from?, finished? }
  adminFilm: "admin.film", // admin «Βίντεο» tab. props: { action: "play" | "download", film: AdminFilm id, format: "landscape" | "portrait" }
  adminAsset: "admin.asset", // admin «Αρχεία» tab. props: { action: "download" | "png" | "open", asset: public path, kind } (never the search text)
  crownSwipe: "crown.swipe", // phone card rows: first time a card is reached. props: { section: "steps" | "experience" | "paths", card: 1-based }
  crownFaq: "crown.faq", // props: { question, action: "open" | "close" } (never the search text)
  crownFont: "crown.font", // retired with the design-review font picker; kept so old journeys still read. props: { font }
  crownSocial: "crown.social", // props: { network: "instagram" | "tiktok" | "facebook" | "email" }
  // /ar-lab image recognition tech demo
  arTargetCreate: "ar.target_create", // props: { quality: "good" | "ok" | "poor", features }
  arTargetDelete: "ar.target_delete",
  arScanStart: "ar.scan_start", // props: { source: "camera" | "photo", targets }
  arScanEnd: "ar.scan_end", // durationMs; props: { found }
  arCameraError: "ar.camera_error", // props: { reason }
  arLiveMatch: "ar.live_match", // durationMs = time to first lock; props: { targetId, source }
  arAiCheck: "ar.ai_check", // props: { matched, confidence, screen } or { error }
  // /carnival-intro poster puzzle (never the typed key, only outcomes)
  carnivalOpening: "carnival.opening", // durationMs; props: { action: "finished" | "skipped" }
  // landing office walk-in opening (phone hero)
  officeIntro: "office.intro", // durationMs; props: { action: "finished" | "skipped", device }
  carnivalUv: "carnival.uv_toggle", // OLD (UV torch, before the lantern); kept so old journeys still read
  carnivalLantern: "carnival.lantern", // props: { on, first }
  carnivalMarks: "carnival.marks_found", // props: { mark, total } (once per mark, when the lantern has heated it)
  carnivalPosterOpen: "carnival.poster_open", // the invitation opened full screen; props: { fullscreen }
  carnivalPosterClose: "carnival.poster_close", // durationMs; props: { lantern, zoomed } (older rows: { uv, zoomed })
  carnivalNotesOpen: "carnival.notes_open", // props: { where: "poster" | "page" }
  carnivalWorksheet: "carnival.worksheet", // props: { filled, total } (never the letters)
  carnivalKeyCheck: "carnival.key_check", // props: { result: "correct" | "close" | "wrong" | "unset" | "cooldown", attempt, remaining }
  carnivalResetPrompt: "carnival.reset_prompt", // "start over" confirm popup; props: { action: "shown" | "cancel" }
  carnivalKeyGate: "carnival.key_gate", // signed-out sign-in popup; props: { action: "shown" | "sign_up" | "sign_in" | "dismiss", step: "type" | "submit" (older rows: "key" | "phrase") }
  carnivalPhraseCheck: "carnival.phrase_check", // props: { result: "correct" | "wrong" | "locked" | "unset" | "auth", attempt, filled }
  // Since Dec 4 2026 the key and the message are checked TOGETHER (4 checks per hour); key_check/phrase_check are older rows.
  carnivalSolveCheck: "carnival.solve_check", // props: { result: "correct" | "wrong" | "unset" | "cooldown", attempt, remaining?, keyFilled, phraseFilled } (never the typed text)
  carnivalSteps: "carnival.steps", // Instagram steps popup after sign-in; props: { action: "shown" | "open_post" | "open_account" | "tick" | "confirm" | "error" | "dismiss", why?: "type" | "submit" | "return", step?, reason? }
  carnivalPhraseHelp: "carnival.phrase_help", // «?» next to the decrypted-text field; props: { open: boolean }
  nextHuntView: "nexthunt.view", // «Έρχεται σύντομα» screen on the secret next-hunt pages; props: { page: "home" | "team" | "join", via: "old-link" | "direct" } or { page, action: "instagram" }
  carnivalCrownPopup: "carnival.crown_popup", // next-hunt popup/card after solving; props: { action: "shown" | "open" | "later" | "close", trigger: "solve" | "return" | "card" }
  carnivalExplanation: "carnival.explanation", // explanation after a correct answer; props: { action: "submit" | "error" | "rewrite" | "show_text", length?, reason? } (never the text)
  carnivalAdminPreview: "carnival.admin_preview", // superadmin preview buttons on /gta-giveaway; props: { view }
  carnivalReset: "carnival.reset",
  carnivalScroll: "carnival.scroll", // guards scroll after the key; props: { action: "open" | "close" | "zoom" | "narrate_play" | "narrate_pause" | "narrate_end", from?, at? }
  carnivalTip: "carnival.tip", // poster viewer tip box; props: { action: "open" | "close", uv }
  carnivalDock: "carnival.dock", // mobile action bar; props: { action: "poster" | "key" | "decrypt" | "notes", step }
  // Auth funnel (durationMs on the success events where relevant)
  authView: "auth.view", // props: { mode: "sign_in" | "sign_up" | "reset" }
  authFieldFocus: "auth.field_focus",
  registerSubmit: "auth.register.submit",
  registerSuccess: "auth.register.success", // durationMs = form fill time
  registerError: "auth.register.error", // props: { reason }
  loginSubmit: "auth.login.submit",
  loginSuccess: "auth.login.success", // durationMs = form fill time
  loginError: "auth.login.error", // props: { reason }
  verifyOpen: "auth.verify.open",
  verifyResent: "auth.verify.resent",
  resetRequest: "auth.reset.request",
  resetComplete: "auth.reset.complete",
  logout: "auth.logout",
  // /profile account page
  profileUpdate: "auth.profile.update", // props: { ok, reason? } (never the typed values)
  passwordChange: "auth.password.change", // props: { ok, reason? }
  sessionsRevoke: "auth.sessions.revoke", // signed out every other device. props: { ok }
  profileLink: "auth.profile.link", // props: { target: "team" | "prologue" | "hunts" }
  profileConfirm: "auth.profile.confirm", // confirmation popup before a change. props: { kind, action: "shown" | "confirm" | "cancel" }
  passwordForm: "auth.password.form", // opened / closed the hidden change-password form. props: { open }
  // Hunt
  scanResult: "hunt.scan_result", // props: { status, leadOrder }
  leadUnlocked: "hunt.lead_unlocked", // props: { leadOrder, source }
  cooldownShown: "hunt.cooldown_shown", // props: { leadOrder }
  cooldownRetry: "hunt.cooldown_retry",
  proofOpen: "hunt.proof_open", // props: { context } "denied" | "too_far"
  proofSubmitted: "hunt.proof_submitted", // props: { context, photoCount }
  proofDecision: "hunt.proof_decision", // props: { decision } seen by explorer
  journalOpen: "hunt.journal_open",
  journalLeadView: "hunt.journal_lead_view", // props: { leadOrder }
  huntFinished: "hunt.finished",
  // Hints
  hintOpen: "hint.open", // props: { leadOrder }
  // Teams
  teamCreate: "team.create",
  teamJoin: "team.join",
  teamLeave: "team.leave",
  inviteCopy: "team.invite_copy",
  pastCrewView: "team.past_crew_view", // props: { hunt, position }
  // Founder tools
  adminGta: "admin.gta", // admin «GTA VI» tab + winner alert. props: { action: "timeline" | "reset" | "winner_alert" | "winner_open" | "review_alert" | "review_open" | "approved" | "rejected" | "tab_<sub>" | "log_<filter|range|result|per_player|order|admins>", ok?, withReason? }
  // /gta-giveaway promotion on the landings (popup + top-bar chip)
  gtaPopup: "gta.popup", // props: { action: "shown" | "open" | "later" | "close", variant: "soon" | "open" | "continue" | "solved" | "closed" }
  gtaCheckNotice: "gta.check_notice", // brute-force notice after a check (video popup); props: { action: "shown" | "video_start" | "video_end" | "ack", penalized: boolean }
  gtaReviewNotice: "gta.review_notice", // site-wide notice of the admins' decision on the explanation; props: { action: "shown" | "open" | "dismiss", status: "approved" | "rejected" }
  gtaChip: "gta.chip", // top-bar «GTA VI Giveaway» chip. props: { solved, where: "topbar" | "nav" | "menu" }
  adminTraffic: "admin.traffic", // admin «Επισκεψιμότητα» tab. props: { action: "range" | "refresh" | "page_open" | "pages_sort" | "pages_device" | "pages_group" | "pages_attention" | "pages_active_only" | "pages_search" | "pages_reset" | "pages_csv", days?, device?, path?, by?, group? } (never the typed search text)
  adminAiTracker: "admin.ai_tracker", // admin «AI Tracker» tab. props: { action: "range" | "refresh" | "admins" | "account" | "kind" | "clear" | "expand" | "alert" | "alert_open" | "alert_dismiss" (founder-only site-wide notification), days?, count?, severity?, on?, kind? } (never ids or emails)
  adminSettings: "admin.settings", // props: { action: "open" }
  adminViewAs: "admin.view_as", // props: { action: "start" | "stop", ok? }
  // Leaderboard
  leaderboardView: "leaderboard.view",
} as const

/** Coarse category buckets for filtering in the dashboard. */
export type AnalyticsCategory =
  | "page"
  | "auth"
  | "hunt"
  | "hint"
  | "team"
  | "leaderboard"
  | "nav"
  | "cta"
  | "settings"
  | "engagement"
  | "general"

export type EventName = (typeof EV)[keyof typeof EV] | string
