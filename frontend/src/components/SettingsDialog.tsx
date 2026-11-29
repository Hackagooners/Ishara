import { useState } from 'react'
import { TEXT_SCALES, type TextScale } from '../hooks/useTextScale'
import { apiBase, type Health, setApiBase } from '../lib/api'
import { useT } from '../lib/i18n'

type Props = {
  online: boolean | null
  health: Health | null
  textScale: TextScale
  setTextScale: (s: TextScale) => void
  speakEach: boolean
  setSpeakEach: (on: boolean) => void
  onClose: () => void
}

export function SettingsDialog({ online, health, textScale, setTextScale, speakEach, setSpeakEach, onClose }: Props) {
  const t = useT()
  const [url, setUrl] = useState(apiBase())

  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-md rounded-xl bg-white p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="settings-title" className="mb-3 text-lg font-semibold">
          {t('settings')}
        </h2>
        <label className="block text-sm font-medium">
          {t('server')}
          <input
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://192.168.1.20:8787"
            inputMode="url"
            className="mt-1 w-full rounded border border-slate-300 px-2 py-2"
          />
        </label>
        <p className="mt-1 text-xs text-slate-600">{t('serverHint')}</p>

        <div className="mt-4">
          <div className="text-sm font-medium">{t('textSize')}</div>
          <div className="mt-1 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('textSize')}>
            {TEXT_SCALES.map((sc, i) => (
              <button
                key={sc}
                role="radio"
                aria-checked={textScale === sc}
                onClick={() => setTextScale(sc)}
                className={`rounded border py-2 ${textScale === sc ? 'border-sky-600 bg-sky-50 font-semibold' : 'border-slate-300'}`}
                style={{ fontSize: `${0.9 + i * 0.2}rem` }}
              >
                A{'+'.repeat(i)}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-4 flex items-start gap-3">
          <input
            type="checkbox"
            checked={speakEach}
            onChange={(e) => setSpeakEach(e.target.checked)}
            className="mt-1 h-5 w-5 accent-sky-700"
          />
          <span>
            <span className="block text-sm font-medium">{t('speakEach')}</span>
            <span className="block text-xs text-slate-600">{t('speakEachHint')}</span>
          </span>
        </label>

        <ul className="mt-4 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
          {(
            [
              ['svcServer', online ?? undefined],
              ['svcSentence', health?.llm],
              ['svcVoice', health?.tts],
              ['svcListen', health?.stt],
            ] as const
          ).map(([k, ok]) => (
            <li key={k} className="flex justify-between">
              <span>{t(k)}</span>
              <span className={ok ? 'text-green-700' : ok === false ? 'text-amber-700' : 'text-slate-600'}>
                {ok ? `✓ ${t('ready')}` : ok === false ? `… ${t('notReady')}` : '—'}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded px-3 py-2 text-slate-600">
            {t('close')}
          </button>
          <button
            onClick={() => {
              setApiBase(url)
              onClose()
            }}
            className="rounded bg-sky-700 px-3 py-2 text-white"
          >
            {t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}
