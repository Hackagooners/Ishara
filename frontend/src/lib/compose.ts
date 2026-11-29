import type { Translation } from './api'
import type { SignDef } from './vocab'

/** Sentence built on the phone when the server cannot be reached: the sign meanings in order. */
export function composeLocally(signs: SignDef[]): Translation {
  return {
    darija: signs.map((s) => s.ar).join(' '),
    french: signs.map((s) => s.fr).join(' '),
    source: 'offline',
  }
}
