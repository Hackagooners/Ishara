export type Point = { x: number; y: number; z: number }

const TIPS = [4, 8, 12, 16, 20]

/**
 * Turns 21 MediaPipe hand landmarks into a pose vector that ignores where the hand is in
 * the frame, how big it is, and which hand it is (left hands are mirrored onto right).
 * `aspect` is video width / height, so x and y are measured in the same units.
 */
export function toFeatures(points: Point[], handedness: string, aspect: number): number[] {
  const flip = handedness === 'Left' ? -1 : 1
  const p = points.map((q) => ({ x: (q.x - points[0].x) * aspect * flip, y: q.y - points[0].y, z: q.z }))
  const scale = Math.hypot(p[9].x, p[9].y) || 1

  const out: number[] = []
  for (let i = 1; i < 21; i++) out.push(p[i].x / scale, p[i].y / scale, (p[i].z / scale) * 0.5)
  for (let i = 0; i < TIPS.length; i++) {
    for (let j = i + 1; j < TIPS.length; j++) {
      const a = p[TIPS[i]]
      const b = p[TIPS[j]]
      out.push(Math.hypot(a.x - b.x, a.y - b.y) / scale)
    }
  }
  return out
}
