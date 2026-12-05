/**
 * Things a person does in the browser to inspect or take the page. Client-safe (no server deps), shared by the
 * page watcher and the route that records them. Only these names are ever stored.
 */
export const INSPECT_SIGNALS = [
  "save_page", // Ctrl/Cmd+S
  "view_source", // Ctrl/Cmd+U, Cmd+Opt+U
  "devtools_key", // F12, Ctrl+Shift+I/J/C, Cmd+Opt+I/J/C
  "devtools_open", // window size says a docked DevTools panel is open (weak)
  "big_copy", // copied a large block of text
  "select_all", // Ctrl/Cmd+A outside a text field (weak)
  "print_page", // Ctrl/Cmd+P (weak, can be «save as PDF»)
] as const

export type InspectSignal = (typeof INSPECT_SIGNALS)[number]

export const INSPECT_SEVERITY: Record<InspectSignal, "info" | "watch" | "high"> = {
  save_page: "high",
  view_source: "watch",
  devtools_key: "watch",
  big_copy: "watch",
  devtools_open: "info",
  select_all: "info",
  print_page: "info",
}

/** Hosts where the live site legitimately runs. A page opened anywhere else is a saved or mirrored copy. */
export function isOwnHost(hostname: string) {
  const h = hostname.toLowerCase()
  return (
    h === "thehunt.gr" ||
    h.endsWith(".thehunt.gr") ||
    h === "localhost" ||
    h === "127.0.0.1" ||
    h.endsWith(".vercel.app") ||
    h.endsWith(".vercel.run") ||
    h.endsWith(".vusercontent.net") ||
    h.endsWith(".v0.app") ||
    h.endsWith(".v0.dev")
  )
}
