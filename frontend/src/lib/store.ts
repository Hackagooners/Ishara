import type { Sample } from './classifier'
import { DEFAULT_SIGNS, type SignDef } from './vocab'

const KEY = 'ishara.model.v1'

export type Model = { version: 1; signs: SignDef[]; samples: Sample[] }

export const emptyModel = (): Model => ({ version: 1, signs: DEFAULT_SIGNS, samples: [] })

function isModel(m: unknown): m is Model {
  const x = m as Model
  return !!x && x.version === 1 && Array.isArray(x.signs) && Array.isArray(x.samples)
}

/** Saved model from this device, else the one bundled with the app (public/model.json). */
export async function loadModel(): Promise<Model> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (isModel(saved)) return saved
  } catch {
    /* fall through */
  }
  try {
    const res = await fetch('./model.json')
    if (res.ok) {
      const bundled = await res.json()
      if (isModel(bundled)) return bundled
    }
  } catch {
    /* fall through */
  }
  return emptyModel()
}

/** Saved rounded (like exports) to stay well inside the browser's storage quota. */
export function saveModel(m: Model) {
  try {
    localStorage.setItem(KEY, exportModel(m))
  } catch (e) {
    console.error('could not save the signs on this device', e)
    alert('Stockage plein : exportez vos signes (Apprendre les signes → Exporter).')
  }
}

export function parseModel(text: string): Model {
  const m = JSON.parse(text)
  if (!isModel(m)) throw new Error('invalid model file')
  return m
}

/** Rounds features so exported files stay small. */
export function exportModel(m: Model): string {
  return JSON.stringify({
    ...m,
    samples: m.samples.map((s) => ({ gloss: s.gloss, f: s.f.map((v) => Math.round(v * 1000) / 1000) })),
  })
}
