import { useState } from 'react'
import { useT } from '../lib/i18n'

export type Message = {
  id: number
  who: 'signer' | 'speaker'
  darija: string
  french?: string
  audio?: string
  speaking?: boolean
}

type Props = { messages: Message[]; onReplay: (m: Message) => void; onClear: () => void }

export function History({ messages, onReplay, onClear }: Props) {
  const t = useT()
  const [big, setBig] = useState<Message | null>(null)
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-600">{t('history')}</h2>
        {messages.length > 0 && (
          <button onClick={onClear} className="rounded px-2 py-1 text-sm text-slate-600 underline">
            {t('clearHistory')}
          </button>
        )}
      </div>
      {messages.length === 0 && <p className="text-sm text-slate-600">{t('emptyHistory')}</p>}
      <ul className="flex flex-col gap-2" aria-live="polite">
        {messages.map((m) => (
          <li
            key={m.id}
            className={`max-w-[90%] rounded-xl px-3 py-2 ${
              m.who === 'signer' ? 'self-end bg-sky-100' : 'self-start bg-amber-100'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-600">
              {t(m.who)}
              {m.who === 'signer' && (
                <button
                  onClick={() => onReplay(m)}
                  disabled={m.speaking}
                  aria-label={t('replay')}
                  className="ms-auto rounded bg-white/70 px-2 py-0.5 text-base disabled:opacity-40"
                >
                  {m.speaking ? '…' : '🔊'}
                </button>
              )}
            </div>
            <button
              onClick={() => setBig(m)}
              title={t('enlarge')}
              dir="auto"
              className={`block w-full text-start leading-snug ${m.who === 'speaker' ? 'text-2xl' : 'text-xl'}`}
            >
              {m.darija}
            </button>
            {m.french && (
              <div dir="ltr" className="text-sm text-slate-600">
                {m.french}
              </div>
            )}
          </li>
        ))}
      </ul>

      {big && (
        <button
          onClick={() => setBig(null)}
          aria-label={t('close')}
          className="fixed inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-white p-6 text-center"
        >
          <span dir="auto" className="text-5xl leading-tight font-semibold text-slate-900">
            {big.darija}
          </span>
          {big.french && (
            <span dir="ltr" className="text-3xl text-slate-600">
              {big.french}
            </span>
          )}
          <span className="text-sm text-slate-600">{t('tapToClose')}</span>
        </button>
      )}
    </section>
  )
}
