import { useRef, useState } from 'react'
import { useT } from '../lib/i18n'
import { shareFile } from '../lib/shareFile'
import { exportModel, type Model, parseModel } from '../lib/store'

/** About two takes on a phone (a 3 s take records ~35 samples); the help text asks for 2–3. */
const ENOUGH_SAMPLES = 40

const countColor = (n: number) => (n === 0 ? 'text-red-700' : n < ENOUGH_SAMPLES ? 'text-amber-700' : 'text-green-700')

type Props = {
  model: Model
  setModel: (m: Model) => void
  selected: string | null
  setSelected: (g: string) => void
  phase: 'idle' | 'countdown' | 'recording'
  onRecord: () => void
}

export function TeachPanel({ model, setModel, selected, setSelected, phase, onRecord }: Props) {
  const t = useT()
  const file = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({ gloss: '', ar: '', fr: '' })
  const counts = new Map<string, number>()
  for (const s of model.samples) counts.set(s.gloss, (counts.get(s.gloss) ?? 0) + 1)

  const addSign = () => {
    const gloss = form.gloss.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
    if (!gloss || !form.ar.trim() || !form.fr.trim() || model.signs.some((s) => s.gloss === gloss)) return
    setModel({ ...model, signs: [...model.signs, { gloss, ar: form.ar.trim(), fr: form.fr.trim() }] })
    setForm({ gloss: '', ar: '', fr: '' })
    setSelected(gloss)
  }

  const download = () =>
    shareFile('model.json', exportModel(model)).catch((e) => {
      if (!(e instanceof Error && e.name === 'AbortError')) alert(String(e))
    })

  const upload = async (f: File | undefined) => {
    if (!f) return
    try {
      setModel(parseModel(await f.text()))
    } catch (e) {
      alert(String(e))
    }
  }

  const sel = model.signs.find((s) => s.gloss === selected)

  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">{t('teachHelp')}</p>
      <p className="text-xs text-slate-600">
        <span className="text-red-700">● 0</span> · <span className="text-amber-700">● &lt; {ENOUGH_SAMPLES}</span> ·{' '}
        <span className="text-green-700">● {ENOUGH_SAMPLES}+</span> {t('samples')}
      </p>

      <div className="flex items-center gap-2">
        <button
          disabled={!selected || phase !== 'idle'}
          onClick={onRecord}
          className="flex-1 rounded-lg bg-red-600 px-4 py-3 text-lg font-semibold text-white disabled:opacity-50"
        >
          {phase === 'countdown' ? t('getReady') : phase === 'recording' ? t('recording') : t('record')}
        </button>
      </div>
      {sel && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">
            {sel.gloss} · {sel.ar} · {sel.fr} — {counts.get(sel.gloss) ?? 0} {t('samples')}
          </span>
          <button
            className="rounded border px-2 py-1"
            onClick={() => setModel({ ...model, samples: model.samples.filter((s) => s.gloss !== sel.gloss) })}
          >
            {t('deleteSamples')}
          </button>
          <button
            className="rounded border border-red-300 px-2 py-1 text-red-700"
            onClick={() =>
              setModel({
                ...model,
                signs: model.signs.filter((s) => s.gloss !== sel.gloss),
                samples: model.samples.filter((s) => s.gloss !== sel.gloss),
              })
            }
          >
            {t('deleteSign')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {model.signs.map((s) => (
          <button
            key={s.gloss}
            onClick={() => setSelected(s.gloss)}
            className={`rounded-lg border px-2 py-2 text-start ${
              s.gloss === selected ? 'border-sky-600 bg-sky-50' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="text-sm font-semibold">{s.gloss}</div>
            <div className="text-xs text-slate-600">
              {s.ar} · {s.fr}
            </div>
            <div className={`text-xs ${countColor(counts.get(s.gloss) ?? 0)}`}>
              {counts.get(s.gloss) ?? 0} {t('samples')}
            </div>
          </button>
        ))}
      </div>

      <details className="rounded-lg border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer font-medium">{t('addSign')}</summary>
        <div className="mt-2 flex flex-col gap-2">
          <input
            dir="ltr"
            placeholder={t('gloss')}
            value={form.gloss}
            onChange={(e) => setForm({ ...form, gloss: e.target.value })}
            className="rounded border border-slate-300 px-2 py-2"
          />
          <input
            dir="rtl"
            placeholder={t('darija')}
            value={form.ar}
            onChange={(e) => setForm({ ...form, ar: e.target.value })}
            className="rounded border border-slate-300 px-2 py-2"
          />
          <input
            dir="ltr"
            placeholder={t('french')}
            value={form.fr}
            onChange={(e) => setForm({ ...form, fr: e.target.value })}
            className="rounded border border-slate-300 px-2 py-2"
          />
          <button onClick={addSign} className="rounded bg-slate-800 px-3 py-2 text-white">
            {t('add')}
          </button>
        </div>
      </details>

      <div className="flex gap-2">
        <button onClick={download} className="flex-1 rounded border px-3 py-2">
          {t('exportModel')}
        </button>
        <button onClick={() => file.current?.click()} className="flex-1 rounded border px-3 py-2">
          {t('importModel')}
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
    </section>
  )
}
