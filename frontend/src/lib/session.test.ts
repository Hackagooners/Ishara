import { describe, expect, it } from 'vitest'
import { type FrameContext, SAMPLE_EVERY_MS, SignSession } from './session'

const signs = [
  { gloss: 'A', ar: 'ألف', fr: 'a' },
  { gloss: 'B', ar: 'باء', fr: 'b' },
]
const samples = [
  ...Array.from({ length: 5 }, () => ({ gloss: 'A', f: [0, 0, 0] })),
  ...Array.from({ length: 5 }, () => ({ gloss: 'B', f: [1, 1, 1] })),
]
const text = { noHand: 'no hand', noSamples: 'no samples', unknown: 'unknown' }
const chat: FrameContext = { mode: 'chat', signs, samples, recording: null, selected: null, text }

describe('SignSession', () => {
  it('reports when no hand is visible', () => {
    expect(new SignSession().step(null, 0, chat).overlay.label).toBe('no hand')
  })

  it('asks for recordings before it can recognise anything', () => {
    expect(new SignSession().step([0, 0, 0], 0, { ...chat, samples: [] }).overlay.label).toBe('no samples')
  })

  it('accepts a held sign once and shows its meaning', () => {
    const s = new SignSession()
    const first = s.step([0, 0, 0], 0, chat)
    expect(first.overlay).toMatchObject({ label: 'ألف · a', tone: 'sign' })
    expect(first.accepted).toBeUndefined()
    const held = s.step([0, 0, 0], 700, chat)
    expect(held.accepted?.gloss).toBe('A')
    expect(held.overlay.tone).toBe('done')
    expect(s.step([0, 0, 0], 1500, chat).accepted).toBeUndefined()
  })

  it('shows unknown poses as unknown', () => {
    expect(new SignSession().step([0.5, 0.5, 0.5], 0, chat).overlay).toMatchObject({ label: 'unknown', tone: 'idle' })
  })

  it('records samples at a steady rate while teaching', () => {
    const s = new SignSession()
    const teach: FrameContext = { ...chat, mode: 'teach', recording: 'B', selected: 'B' }
    const got = [0, 30, SAMPLE_EVERY_MS, SAMPLE_EVERY_MS + 10, 2 * SAMPLE_EVERY_MS].map((t) => s.step([1, 1, 1], t, teach))
    expect(got.filter((r) => r.sample).length).toBe(3)
    expect(got[0].sample).toEqual({ gloss: 'B', f: [1, 1, 1] })
    expect(got[0].overlay.label).toBe('B')
  })

  it('does not record when teaching without a recording in progress', () => {
    const r = new SignSession().step([1, 1, 1], 0, { ...chat, mode: 'teach', selected: 'B' })
    expect(r.sample).toBeUndefined()
  })
})
