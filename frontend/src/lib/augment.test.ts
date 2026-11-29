import { describe, expect, it } from 'vitest'
import { expandSamples, rotate, withTilts } from './augment'
import { classify } from './classifier'
import { type Point, toFeatures } from './features'

// An "L"-like hand: thumb out to the side, index up, other fingers folded.
const hand: Point[] = [
  { x: 0.5, y: 0.8, z: 0 },
  ...[0.46, 0.42, 0.38, 0.34].map((x, i) => ({ x, y: 0.76 - i * 0.02, z: 0 })), // thumb
  ...[0.7, 0.6, 0.5, 0.4].map((y) => ({ x: 0.52, y, z: 0 })), // index
  ...[0.55, 0.58, 0.6].flatMap((x) => [0.68, 0.66, 0.68, 0.7].map((y) => ({ x, y, z: 0 }))), // folded
]
const tilted = (deg: number) => {
  const a = (deg * Math.PI) / 180
  return hand.map((p) => ({
    x: 0.5 + (p.x - 0.5) * Math.cos(a) - (p.y - 0.8) * Math.sin(a),
    y: 0.8 + (p.x - 0.5) * Math.sin(a) + (p.y - 0.8) * Math.cos(a),
    z: p.z,
  }))
}

describe('rotate', () => {
  it('keeps the fingertip distances and the vector length', () => {
    const f = toFeatures(hand, 'Right', 1)
    const r = rotate(f, 10)
    expect(r.slice(60)).toEqual(f.slice(60))
    expect(r.length).toBe(f.length)
  })

  it('matches the features of a really tilted hand', () => {
    const r = rotate(toFeatures(hand, 'Right', 1), 8)
    const real = toFeatures(tilted(8), 'Right', 1)
    r.forEach((v, i) => expect(v).toBeCloseTo(real[i], 6))
  })
})

describe('withTilts', () => {
  it('lets a sign recorded upright be recognised when tilted by 14°', () => {
    const other = toFeatures(tilted(90), 'Right', 1)
    const plain = [{ gloss: 'L', f: toFeatures(hand, 'Right', 1) }, { gloss: 'X', f: other }]
    const augmented = [...withTilts(toFeatures(hand, 'Right', 1)).map((f) => ({ gloss: 'L', f })), { gloss: 'X', f: other }]
    const probe = toFeatures(tilted(14), 'Right', 1)
    const reject = 0.08
    expect(classify(probe, plain, 1, reject)).toBeNull()
    expect(classify(probe, augmented, 1, reject)?.gloss).toBe('L')
  })
})

describe('expandSamples', () => {
  it('adds two tilted copies per recorded pose, keeping the sign', () => {
    const out = expandSamples([{ gloss: 'L', f: toFeatures(hand, 'Right', 1) }])
    expect(out.length).toBe(3)
    expect(out.every((s) => s.gloss === 'L')).toBe(true)
  })
})
