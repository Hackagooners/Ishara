import type { Prediction } from './classifier'

export type DwellState = { candidate: string | null; progress: number; accepted?: string }

/**
 * Accepts a sign once it has been held steadily. After a sign is accepted it is locked:
 * the same sign is not added again until the hand leaves it (no hand, or another sign)
 * for `releaseMs`, so holding a sign longer never repeats it.
 */
export class Dwell {
  private candidate: string | null = null
  private since = 0
  private locked: string | null = null
  private offSince: number | null = null

  holdMs: number
  minConfidence: number
  releaseMs: number

  constructor(holdMs = 700, minConfidence = 0.6, releaseMs = 350) {
    this.holdMs = holdMs
    this.minConfidence = minConfidence
    this.releaseMs = releaseMs
  }

  update(pred: Prediction | null, now: number): DwellState {
    const g = pred && pred.confidence >= this.minConfidence ? pred.gloss : null

    if (this.locked) {
      if (g === this.locked) {
        this.offSince = null
        return { candidate: this.locked, progress: 1 }
      }
      this.offSince ??= now
      if (now - this.offSince < this.releaseMs) return { candidate: null, progress: 0 }
      this.locked = null
    }

    if (g !== this.candidate) {
      this.candidate = g
      this.since = now
    }
    if (!g) return { candidate: null, progress: 0 }

    const progress = Math.min(1, (now - this.since) / this.holdMs)
    if (progress < 1) return { candidate: g, progress }

    this.locked = g
    this.offSince = null
    this.candidate = null
    return { candidate: g, progress: 1, accepted: g }
  }

  reset() {
    this.candidate = this.locked = this.offSince = null
  }
}
