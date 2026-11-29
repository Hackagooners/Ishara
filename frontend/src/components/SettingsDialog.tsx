import { useState } from 'react'
import { apiBase, type Health, setApiBase } from '../lib/api'
import { useT } from '../lib/i18n'

type Props = { online: boolean | null; health: Health | null; onClose: () => void }

export function SettingsDialog({ online, health, onClose }: Props) {
  const t = useT()
  const [url, setUrl] = useState(apiBase())

  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-3 text-lg font-semibold">{t('settings')}</h2>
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
        <p className="mt-1 text-xs text-slate-500">{t('serverHint')}</p>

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
              <span className={ok ? 'text-green-700' : ok === false ? 'text-amber-700' : 'text-slate-400'}>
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
            className="rounded bg-sky-600 px-3 py-2 text-white"
          >
            {t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}
