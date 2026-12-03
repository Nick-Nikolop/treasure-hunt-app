import type { CSSProperties } from "react"

export const EASE = [0.16, 1, 0.3, 1] as const

/**
 * Same night, gold and cream as the main landing at `/`, plus the lantern: a warm flame
 * and the brown that lemon juice turns when the paper is heated.
 */
export const PALETTE = {
  "--ci-night": "#0c0907",
  "--ci-ash": "#17130f",
  "--ci-cream": "#f5ecdb",
  "--ci-gold": "#e0b04a",
  "--ci-flame": "#ff9f4a",
  "--ci-scorch": "#5a2a0c",
} as CSSProperties

/** The maintenance countdown keeps the original carnival burgundy and UV violet it shipped with. */
export const MAINT_PALETTE = {
  "--ci-night": "#16020a",
  "--ci-wine": "#6b1024",
  "--ci-cream": "#f5ecdb",
  "--ci-gold": "#e0b04a",
  "--ci-uv": "#8b5cff",
} as CSSProperties
