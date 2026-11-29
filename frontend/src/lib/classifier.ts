export type Sample = { gloss: string; f: number[] }
export type Prediction = { gloss: string; confidence: number; distance: number }

/** Nearest neighbours above this RMS distance are "no known sign". */
export const REJECT_DISTANCE = 0.3

function rms(a: number[], b: number[]): number {
  let s = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    s += d * d
  }
  return Math.sqrt(s / a.length)
}

/** Distance-weighted k-nearest-neighbour vote over recorded samples. */
export function classify(f: number[], samples: Sample[], k = 7, reject = REJECT_DISTANCE): Prediction | null {
  if (samples.length === 0) return null
  const near = samples
    .map((s) => ({ gloss: s.gloss, d: rms(f, s.f) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
  if (near[0].d > reject) return null

  const votes = new Map<string, number>()
  let total = 0
  for (const n of near) {
    const w = 1 / (n.d + 1e-3)
    votes.set(n.gloss, (votes.get(n.gloss) ?? 0) + w)
    total += w
  }
  let best = near[0].gloss
  for (const [g, w] of votes) if (w > (votes.get(best) ?? 0)) best = g
  const distance = near.find((n) => n.gloss === best)!.d
  return { gloss: best, confidence: (votes.get(best) ?? 0) / total, distance }
}
