import type { Metadata, Viewport } from 'next'
import { Alegreya, Alegreya_Sans } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { getRequestSession } from '@/lib/admin'
import { classifyAgent } from '@/lib/ai-tracker/agents'
import { recordAiHit } from '@/lib/ai-tracker/store'
import { AiBait } from '@/components/ai-tracker/bait'
import { AiProbe } from '@/components/ai-tracker/probe'
import { AiTrackerFounderAlert } from '@/components/ai-tracker/founder-alert'
import { InspectWatch } from '@/components/ai-tracker/inspect-watch'
import { detectScrape } from '@/lib/ai-tracker/scrape'
import { ThemeProvider } from '@/components/theme-provider'
import { LanguageProvider } from '@/components/pythea/language-provider'
import { LiteModeProvider } from '@/components/pythea/lite-mode-provider'
import { PhaseProvider } from '@/components/pythea/phase-provider'
import { AnalyticsProvider } from '@/components/pythea/analytics-provider'
import { BehaviorTracker } from '@/components/pythea/behavior-tracker'
import { CookieConsent } from '@/components/pythea/cookie-consent'
import { SourceTracker } from '@/components/pythea/source-tracker'
import { getPhaseContext, getPublicPhase } from '@/lib/phase-guard'
import { isHeldByMaintenance } from '@/lib/site-maintenance'
import { MaintenanceScreen } from '@/components/pythea/maintenance-screen'
import { ViewAsBanner } from '@/components/landing6/view-as-banner'
import { GtaSuspectAlert, GtaWinnerAlert } from '@/components/gta-giveaway/winner-alert'
import { GtaReviewNotice } from '@/components/gta-giveaway/review-notice'
import { GtaCheckNotice } from '@/components/gta-giveaway/check-notice'
import { getViewAsState, VIEW_AS_COOKIE } from '@/lib/view-as'
import { DEFAULT_LOCALE, isLocale, LANG_COOKIE, type Locale } from '@/lib/i18n'
import { SITE, TEASER, SITE_URL, KEYWORDS, BRAND, BRAND_NAME_EN, VERIFICATION } from '@/lib/seo'
import './globals.css'

const alegreya = Alegreya({
  subsets: ['greek', 'latin'],
  weight: ['400', '500', '700', '800', '900'],
  style: ['normal', 'italic'],
  variable: '--font-alegreya',
  display: 'swap',
})

const alegreyaSans = Alegreya_Sans({
  subsets: ['greek', 'latin'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-alegreya-sans',
  display: 'swap',
})
async function resolveLocale(): Promise<Locale> {
  const store = await cookies()
  const cookieLang = store.get(LANG_COOKIE)?.value
  return isLocale(cookieLang) ? cookieLang : DEFAULT_LOCALE
}

// Localized, per-request metadata. Greek is the default; the language is chosen
// via cookie and served from the SAME URL, so the canonical is the bare origin
// and the two languages are declared through Open Graph locale alternates.
// The Open Graph + Twitter images are supplied automatically by the file-based
// conventions app/opengraph-image.tsx and app/twitter-image.tsx.
export async function generateMetadata(): Promise<Metadata> {
  const [locale, publicPhase] = await Promise.all([resolveLocale(), getPublicPhase()])
  const isEl = locale === 'el'
  const site = SITE[locale]

  // While the site is sealed (Phase 1) a shared link must stay mysterious: use
  // the teaser copy that never mentions a treasure hunt or teams. The page
  // <title> template still uses the real brand template so tab titles read
  // naturally; only the sharable title/description are swapped.
  const isTeaser = publicPhase === 1
  const shareTitle = isTeaser ? TEASER[locale].title : site.title
  const shareDescription = isTeaser ? TEASER[locale].description : site.description

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: shareTitle,
      template: site.titleTemplate,
    },
    description: shareDescription,
    applicationName: BRAND_NAME_EN,
    generator: 'v0.app',
    keywords: KEYWORDS,
    authors: [{ name: 'Pythea' }],
    creator: 'Pythea',
    publisher: 'Pythea',
    category: isEl ? 'Εκδηλώσεις' : 'Events',
    referrer: 'origin-when-cross-origin',
    alternates: {
      canonical: '/',
      languages: {
        'el-GR': '/',
        en: '/',
        'x-default': '/',
      },
    },
    // Favicon + apple touch icon are provided by the file-based conventions
    // app/icon.png and app/apple-icon.png (lightweight, properly sized crops of
    // the compass logo). Do not re-add an `icons` field here, it would override
    // those files and point back at the heavy 1024px source image.
    openGraph: {
      title: shareTitle,
      description: shareDescription,
      siteName: shareTitle,
      type: 'website',
      url: '/',
      locale: isEl ? 'el_GR' : 'en_US',
      alternateLocale: isEl ? ['en_US'] : ['el_GR'],
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description: shareDescription,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    // Search-engine ownership verification. Only emitted when the matching env
    // var is set (GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION), so the
    // owner can verify in Google Search Console + Bing and submit the sitemap.
    verification: {
      ...(VERIFICATION.google ? { google: VERIFICATION.google } : {}),
      ...(VERIFICATION.bing ? { other: { 'msvalidate.01': VERIFICATION.bing } } : {}),
    },
    formatDetection: {
      telephone: false,
      address: false,
      email: false,
    },
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: BRAND.background },
    { media: '(prefers-color-scheme: light)', color: BRAND.cream },
  ],
  colorScheme: 'dark light',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Read the saved language from the cookie so the very first paint renders in
  // the right language (no flash), defaulting to Greek.
  const store = await cookies()
  const cookieLang = store.get(LANG_COOKIE)?.value
  const locale = isLocale(cookieLang) ? cookieLang : DEFAULT_LOCALE

  // Resolve the phased-rollout context once per request so every page shares
  // the same effective phase and open tabs can auto-advance at each boundary.
  const phaseCtx = await getPhaseContext()
  const heldByMaintenance = await isHeldByMaintenance()
  const viewAs = store.get(VIEW_AS_COOKIE) ? await getViewAsState() : null

  // AI Tracker: whose page this is (for the hidden bait) and, when a known AI / script opens it, a quiet log.
  const reqHeaders = await headers()
  const viewerId = (await getRequestSession().catch(() => null))?.user?.id ?? null
  const agent = classifyAgent(reqHeaders.get('user-agent'))
  if (agent) {
    const snapshot = new Headers(reqHeaders)
    after(() =>
      recordAiHit({
        kind: 'agent_visit',
        severity: agent.type === 'crawler' ? 'info' : 'watch',
        target: agent.type,
        path: snapshot.get('x-pathname'),
        method: 'GET',
        headers: snapshot,
        userId: viewerId,
        dedupe: true,
      }),
    )
  }
  const scrape = detectScrape(reqHeaders, reqHeaders.get('x-pathname'))
  if (scrape) {
    const snapshot = new Headers(reqHeaders)
    after(() =>
      recordAiHit({
        kind: 'scrape',
        severity: scrape.severity,
        target: scrape.reason,
        // No path on purpose: one row per crawler per 30 minutes, not one per page it pulls.
        path: null,
        method: 'GET',
        headers: snapshot,
        userId: viewerId,
        signals: scrape.signals,
        dedupe: true,
      }),
    )
  }
  const siteHost = reqHeaders.get('x-forwarded-host') ?? reqHeaders.get('host') ?? 'www.thehunt.gr'
  const siteOrigin = `${/^(localhost|127\.0\.0\.1)(:|$)/.test(siteHost) ? 'http' : 'https'}://${siteHost}`
  const phaseValue = {
    phase: phaseCtx.phase,
    isSuperadmin: phaseCtx.isSuperadmin,
    journalLocked: phaseCtx.journalLocked,
    override: phaseCtx.settings.override,
    phase2UnlockMs: phaseCtx.settings.phase2UnlockMs,
    journalUnlockMs: phaseCtx.settings.journalUnlockMs,
    // So an open tab redirects itself to the celebration landing the instant the
    // hunt closes. Superadmins never get huntClosed, so they are not bounced.
    huntCloseMs: phaseCtx.huntCloseMs,
    isHuntClosedNow: phaseCtx.huntClosed,
  }

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${alegreya.variable} ${alegreyaSans.variable} scroll-smooth bg-background`}
    >
      <body className="font-serif antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          themes={['light', 'dark']}
          enableSystem={false}
          disableTransitionOnChange
        >
          <LanguageProvider initialLocale={locale}>
            <LiteModeProvider>
              <PhaseProvider value={phaseValue}>
                {heldByMaintenance ? (
                  <MaintenanceScreen />
                ) : (
                  children
                )}
              </PhaseProvider>
            </LiteModeProvider>
            {/* EVERY SITE-WIDE POPUP IS INTENTIONALLY DISABLED. The hunt is over,
                so the cookie banner, the notification layer, the hold toast and
                wait notice, the compass-pickup countdown, the admin alerts, the
                announcement modal and the floating contact widget were all
                unmounted here: nothing may appear over the page uninvited.
                The components themselves are untouched, so re-mounting one is a
                one-line change if it is ever wanted back.
                Exception: the cookie banner is back, because identified
                analytics only run after the visitor accepts it. */}
            <CookieConsent />
            {/* Superadmins only: new GTA VI explanations to review. Nobody else polls or sees it. */}
            <GtaWinnerAlert />
            <GtaSuspectAlert />
            {/* Signed-in players: the admins' decision on their GTA VI explanation, shown once. */}
            <GtaReviewNotice />
            {/* Signed-in players who checked a cryptanalysis key: video popup (+ penalty), decided on the server. */}
            <GtaCheckNotice />
            {/* Founder only (nick_nikol@hotmail.gr): new suspicious AI Tracker hits. Other admins never poll. */}
            <AiTrackerFounderAlert />
            {viewAs && <ViewAsBanner name={viewAs.name} email={viewAs.email} />}
          </LanguageProvider>
          <AnalyticsProvider />
          <BehaviorTracker />
          <SourceTracker />
          <AiProbe />
          <InspectWatch />
        </ThemeProvider>
        <AiBait userId={viewerId} origin={siteOrigin} />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
