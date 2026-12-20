// Visor overlay for shield hits and recharge. The overlay is masked to the
// screen edge so the reticle and the target behind it stay readable.

// Fraction of the inscribed ellipse that stays fully clear. Recharge runs for
// seconds while the player is still fighting, so it keeps a wider clear zone
// than the brief hit flash.
export const hitClear = 0.62
export const rechargeClear = 0.74

// Reduced motion is applied in CSS, which pins the overlay to a faint static tint.
export function shieldVeil(impact: number, charge: boolean, percent: number) {
  if (charge) {
    const done = Math.min(1, Math.max(0, percent / 100))
    return {
      // Settle as the shield fills so the end of a long recharge does not linger.
      opacity: 0.36 * (1 - 0.45 * done),
      // Sweep the band from the bottom edge to the top edge only.
      front: 60 - 120 * done,
      clear: rechargeClear,
    }
  }
  return {
    opacity: impact * 0.46,
    front: undefined,
    clear: hitClear,
  }
}
