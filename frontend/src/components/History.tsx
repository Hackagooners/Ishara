import { useT } from '../lib/i18n'

export type Message = {
  id: number
  who: 'signer' | 'speaker'
  darija: string
  french?: string
  audio?: string
  speaking?: boolean
}

export function History({ messages, onReplay }: { messages: Message[]; onReplay: (m: Message) => void }) {
  const t = useT()
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-slate-500">{t('history')}</h2>
      {messages.length === 0 && <p className="text-sm text-slate-400">{t('emptyHistory')}</p>}
      <ul className="flex flex-col gap-2">
        {messages.map((m) => (
          <li
            key={m.id}
            className={`max-w-[90%] rounded-xl px-3 py-2 ${
              m.who === 'signer' ? 'self-end bg-sky-100' : 'self-start bg-amber-100'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-500">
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
            <div dir="auto" className={`leading-snug ${m.who === 'speaker' ? 'text-2xl' : 'text-xl'}`}>
              {m.darija}
            </div>
            {m.french && (
              <div dir="ltr" className="text-sm text-slate-600">
                {m.french}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
