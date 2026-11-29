import { useState } from 'react'
import type { useConversation } from '../hooks/useConversation'
import { useT } from '../lib/i18n'
import type { SignDef } from '../lib/vocab'
import { History } from './History'
import { ListenButton } from './ListenButton'

type Props = { convo: ReturnType<typeof useConversation>; signs: SignDef[] }

/** The signs being collected, the actions on them, the mic, and the history. */
export function Conversation({ convo, signs }: Props) {
  const t = useT()
  const [picker, setPicker] = useState(false)

  return (
    <>
      <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
        {convo.glosses.length === 0 && <span className="text-sm text-slate-600">{t('emptyGlosses')}</span>}
        {convo.glosses.map((g, i) => (
          <button key={i} onClick={() => convo.removeAt(i)} className="rounded-full bg-sky-100 px-3 py-1">
            <span dir="rtl">{g.ar}</span> <span className="text-xs text-slate-600">{g.fr}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2">
        <button onClick={() => setPicker(!picker)} className="rounded-lg border bg-white py-3">
          {t('pick')}
        </button>
        <button onClick={convo.undo} className="rounded-lg border bg-white py-3">
          {t('undo')}
        </button>
        <button onClick={convo.clear} className="rounded-lg border bg-white py-3">
          {t('clear')}
        </button>
        <button
          onClick={() => convo.say().then((said) => said && setPicker(false))}
          disabled={convo.busy || convo.glosses.length === 0}
          className="rounded-lg bg-sky-700 py-3 text-lg font-semibold text-white disabled:opacity-50"
        >
          {convo.busy ? t('saying') : t('say')}
        </button>
      </div>

      {picker && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {signs.map((s) => (
            <button
              key={s.gloss}
              onClick={() => convo.add(s)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-2"
            >
              <div dir="rtl">{s.ar}</div>
              <div className="text-xs text-slate-600">{s.fr}</div>
            </button>
          ))}
        </div>
      )}

      <ListenButton onText={convo.heard} />

      <History messages={convo.messages} onReplay={convo.replay} onClear={convo.clearHistory} />
    </>
  )
}
