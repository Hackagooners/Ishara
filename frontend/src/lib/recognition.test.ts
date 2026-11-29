import { describe, expect, it } from 'vitest'
import { classify } from './classifier'
import { Dwell } from './dwell'
import { type Point, toFeatures } from './features'

const hand = (spread: number): Point[] =>
  Array.from({ length: 21 }, (_, i) => ({ x: 0.5 + (i % 5) * spread, y: 0.8 - Math.floor(i / 5) * 0.05, z: 0 }))

describe('toFeatures', () => {
  it('ignores position and size', () => {
    const a = hand(0.02)
    const moved = a.map((p) => ({ x: p.x * 2 + 0.1, y: p.y * 2 - 0.3, z: p.z * 2 }))
    const fa = toFeatures(a, 'Right', 1)
    const fb = toFeatures(moved, 'Right', 1)
    fa.forEach((v, i) => expect(v).toBeCloseTo(fb[i], 6))
  })

  it('mirrors left hands onto right hands', () => {
    const right = hand(0.02)
    const left = right.map((p) => ({ ...p, x: 1 - p.x }))
    const fr = toFeatures(right, 'Right', 1)
    const fl = toFeatures(left, 'Left', 1)
    fr.forEach((v, i) => expect(v).toBeCloseTo(fl[i], 6))
  })
})

describe('classify', () => {
  const samples = [
    ...Array.from({ length: 5 }, () => ({ gloss: 'A', f: [0, 0, 0] })),
    ...Array.from({ length: 5 }, () => ({ gloss: 'B', f: [1, 1, 1] })),
  ]

  it('picks the nearest sign', () => {
    expect(classify([0.05, 0, 0], samples)?.gloss).toBe('A')
    expect(classify([0.95, 1, 1], samples)?.gloss).toBe('B')
  })

  it('rejects poses far from every sample', () => {
    expect(classify([0.5, 0.5, 0.5], samples)).toBeNull()
  })

  it('returns nothing without samples', () => {
    expect(classify([0], [])).toBeNull()
  })
})

describe('Dwell', () => {
  const p = (gloss: string, confidence = 1) => ({ gloss, confidence, distance: 0 })

  it('accepts a sign held long enough, once', () => {
    const d = new Dwell(700, 0.6, 350)
    expect(d.update(p('A'), 0).accepted).toBeUndefined()
    expect(d.update(p('A'), 400).progress).toBeCloseTo(400 / 700)
    expect(d.update(p('A'), 700).accepted).toBe('A')
    expect(d.update(p('A'), 2000).accepted).toBeUndefined()
  })

  it('repeats a sign only after the hand releases it', () => {
    const d = new Dwell(700, 0.6, 350)
    d.update(p('A'), 0)
    d.update(p('A'), 700)
    d.update(null, 800)
    d.update(null, 1200)
    d.update(p('A'), 1200)
    expect(d.update(p('A'), 1900).accepted).toBe('A')
  })

  it('ignores low-confidence predictions', () => {
    const d = new Dwell(700, 0.6, 350)
    d.update(p('A', 0.4), 0)
    expect(d.update(p('A', 0.4), 1000).accepted).toBeUndefined()
  })

  it('restarts the hold when the sign changes', () => {
    const d = new Dwell(700, 0.6, 350)
    d.update(p('A'), 0)
    d.update(p('B'), 500)
    expect(d.update(p('B'), 1000).accepted).toBeUndefined()
    expect(d.update(p('B'), 1200).accepted).toBe('B')
  })
})
