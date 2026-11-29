import { useState } from 'react'
import { apiBase, setApiBase } from '../lib/api'
import { useT } from '../lib/i18n'

export function SettingsDialog({ onClose }: { onClose: () => void }) {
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
