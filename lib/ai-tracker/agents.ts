/**
 * Who is behind a User-Agent string, as far as it says so itself.
 * - crawler: AI companies collecting pages (training / search index)
 * - assistant: an AI fetching a page because a person asked it to right now
 * - automation: scripts and remote-controlled browsers (Playwright, curl, Python…)
 * Ordinary search engines (Googlebot, bingbot…) are not AI and return null.
 */
export type AgentType = "crawler" | "assistant" | "automation"

export type AgentMatch = { name: string; vendor: string; type: AgentType }

const AGENTS: { re: RegExp; name: string; vendor: string; type: AgentType }[] = [
  // Assistants first: a person is waiting on the other end.
  { re: /ChatGPT-User/i, name: "ChatGPT-User", vendor: "OpenAI", type: "assistant" },
  { re: /ChatGPT Agent|OpenAI-Operator|Operator\//i, name: "ChatGPT Agent", vendor: "OpenAI", type: "assistant" },
  { re: /Claude-User/i, name: "Claude-User", vendor: "Anthropic", type: "assistant" },
  { re: /Perplexity-User/i, name: "Perplexity-User", vendor: "Perplexity", type: "assistant" },
  { re: /MistralAI-User/i, name: "MistralAI-User", vendor: "Mistral", type: "assistant" },
  { re: /DuckAssistBot/i, name: "DuckAssistBot", vendor: "DuckDuckGo", type: "assistant" },
  { re: /Meta-ExternalFetcher/i, name: "Meta-ExternalFetcher", vendor: "Meta", type: "assistant" },
  { re: /Google-Gemini|Gemini-Deep-Research/i, name: "Gemini", vendor: "Google", type: "assistant" },
  { re: /Devin/i, name: "Devin", vendor: "Cognition", type: "assistant" },
  { re: /Manus/i, name: "Manus", vendor: "Manus", type: "assistant" },
  { re: /FirecrawlAgent|firecrawl/i, name: "Firecrawl", vendor: "Firecrawl", type: "assistant" },
  { re: /Jina|r\.jina\.ai/i, name: "Jina Reader", vendor: "Jina AI", type: "assistant" },
  { re: /Crawl4AI/i, name: "Crawl4AI", vendor: "Crawl4AI", type: "assistant" },
  // Crawlers.
  { re: /GPTBot/i, name: "GPTBot", vendor: "OpenAI", type: "crawler" },
  { re: /OAI-SearchBot/i, name: "OAI-SearchBot", vendor: "OpenAI", type: "crawler" },
  { re: /ClaudeBot/i, name: "ClaudeBot", vendor: "Anthropic", type: "crawler" },
  { re: /Claude-SearchBot/i, name: "Claude-SearchBot", vendor: "Anthropic", type: "crawler" },
  { re: /anthropic-ai/i, name: "anthropic-ai", vendor: "Anthropic", type: "crawler" },
  { re: /PerplexityBot/i, name: "PerplexityBot", vendor: "Perplexity", type: "crawler" },
  { re: /Google-CloudVertexBot/i, name: "Google-CloudVertexBot", vendor: "Google", type: "crawler" },
  { re: /GoogleOther/i, name: "GoogleOther", vendor: "Google", type: "crawler" },
  { re: /Bytespider/i, name: "Bytespider", vendor: "ByteDance", type: "crawler" },
  { re: /CCBot/i, name: "CCBot", vendor: "Common Crawl", type: "crawler" },
  { re: /Amazonbot/i, name: "Amazonbot", vendor: "Amazon", type: "crawler" },
  { re: /meta-externalagent/i, name: "meta-externalagent", vendor: "Meta", type: "crawler" },
  { re: /FacebookBot/i, name: "FacebookBot", vendor: "Meta", type: "crawler" },
  { re: /cohere-ai|cohere-training-data-crawler/i, name: "Cohere", vendor: "Cohere", type: "crawler" },
  { re: /Diffbot/i, name: "Diffbot", vendor: "Diffbot", type: "crawler" },
  { re: /YouBot/i, name: "YouBot", vendor: "You.com", type: "crawler" },
  { re: /AI2Bot/i, name: "AI2Bot", vendor: "Allen AI", type: "crawler" },
  { re: /ImagesiftBot|Timpibot|Kangaroo Bot|omgili|webzio/i, name: "AI data crawler", vendor: "Other", type: "crawler" },
  // Automation: remote-controlled browsers and HTTP scripts.
  { re: /HeadlessChrome/i, name: "Headless Chrome", vendor: "Automation", type: "automation" },
  { re: /PhantomJS/i, name: "PhantomJS", vendor: "Automation", type: "automation" },
  { re: /Puppeteer/i, name: "Puppeteer", vendor: "Automation", type: "automation" },
  { re: /Playwright/i, name: "Playwright", vendor: "Automation", type: "automation" },
  { re: /Selenium|webdriver/i, name: "Selenium", vendor: "Automation", type: "automation" },
  { re: /python-requests|python-urllib|httpx|aiohttp/i, name: "Python script", vendor: "Script", type: "automation" },
  { re: /Scrapy/i, name: "Scrapy", vendor: "Script", type: "automation" },
  { re: /HTTrack|SiteSucker|WebCopier|Teleport/i, name: "Site copier", vendor: "Script", type: "automation" },
  { re: /^curl\//i, name: "curl", vendor: "Script", type: "automation" },
  { re: /^Wget/i, name: "Wget", vendor: "Script", type: "automation" },
  { re: /Go-http-client/i, name: "Go script", vendor: "Script", type: "automation" },
  { re: /node-fetch|axios|undici|^node$/i, name: "Node script", vendor: "Script", type: "automation" },
]

export function classifyAgent(ua: string | null | undefined): AgentMatch | null {
  if (!ua) return { name: "No user agent", vendor: "Script", type: "automation" }
  for (const a of AGENTS) if (a.re.test(ua)) return { name: a.name, vendor: a.vendor, type: a.type }
  return null
}

/** Browser-side automation signals the probe may report. Anything else is dropped. */
export const PROBE_SIGNALS = [
  "webdriver",
  "headless_ua",
  "playwright",
  "puppeteer",
  "selenium",
  "phantom",
  "no_languages",
  "zero_size_window",
] as const
export type ProbeSignal = (typeof PROBE_SIGNALS)[number]
