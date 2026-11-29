import { describe, expect, it } from 'vitest'
import { composeLocally } from './compose'

describe('composeLocally', () => {
  it('joins the meanings in order, in both languages', () => {
    const r = composeLocally([
      { gloss: 'ANA', ar: 'أنا', fr: 'moi' },
      { gloss: 'MRID', ar: 'مريض', fr: 'malade' },
    ])
    expect(r).toEqual({ darija: 'أنا مريض', french: 'moi malade', source: 'offline' })
  })
})
