/**
 * The moment the maintenance screen counts down to: the poster riddle opens at 17:00 in Kalamata.
 * December is EET (UTC+2), so that is 15:00 UTC. `label` is what visitors read and must name the same moment.
 */
export const REOPENING = {
  at: Date.UTC(2026, 11, 4, 15, 0, 0),
  label: "Παρασκευή 4 Δεκεμβρίου · 17:00",
} as const
