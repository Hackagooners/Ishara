/**
 * Small in-plane rotations of a pose vector from features.ts (20 points × [x, y, z], then
 * 10 fingertip distances). Recording each pose a few degrees either way makes recognition
 * tolerate a slightly different hand tilt; the fingertip distances do not change.
 */
const POINTS = 20

export function rotate(f: number[], degrees: number): number[] {
  const a = (degrees * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const out = f.slice()
  for (let i = 0; i < POINTS; i++) {
    const x = f[i * 3]
    const y = f[i * 3 + 1]
    out[i * 3] = x * cos - y * sin
    out[i * 3 + 1] = x * sin + y * cos
  }
  return out
}

/** Angles added for every recorded pose. */
export const TILTS = [-8, 8]

export const withTilts = (f: number[]) => [f, ...TILTS.map((d) => rotate(f, d))]

/** Training set for the classifier: every recorded pose plus its tilted copies (kept in memory only). */
export const expandSamples = <S extends { gloss: string; f: number[] }>(samples: S[]) =>
  samples.flatMap((s) => withTilts(s.f).map((f) => ({ gloss: s.gloss, f })))
