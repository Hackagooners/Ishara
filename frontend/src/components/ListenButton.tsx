import { useRef, useState } from 'react'
import { useT } from '../lib/i18n'
import { type Recording, type SpeechLang, startRecording, transcribe } from '../lib/recorder'

/** Tap to record the hearing person, tap again to turn it into text (in Darija or French). */
export function ListenButton({ onText }: { onText: (text: string, lang: SpeechLang) => void }) {
  const t = useT()
  const [state, setState] = useState<'idle' | 'recording' | 'working'>('idle')
  const [lang, setLang] = useState<SpeechLang>(() => (localStorage.getItem('ishara.speechLang') === 'fr' ? 'fr' : 'ar'))
  const choose = (l: SpeechLang) => {
    localStorage.setItem('ishara.speechLang', l)
    setLang(l)
  }
  const rec = useRef<Recording | null>(null)

  const toggle = async () => {
    if (state === 'idle') {
      try {
        rec.current = await startRecording()
        setState('recording')
      } catch {
        alert(t('micError'))
      }
      return
    }
    if (state !== 'recording' || !rec.current) return
    setState('working')
    try {
      const audio = await rec.current.stop()
      const r = await transcribe(audio, lang)
      if (r.text) onText(r.text, lang)
      else alert(t('nothingHeard'))
    } catch (e) {
      alert(`${t('sttError')}: ${e instanceof Error ? e.message : e}`)
    } finally {
      rec.current = null
      setState('idle')
    }
  }

  const style =
    state === 'recording'
      ? 'bg-red-700 text-white animate-pulse'
      : state === 'working'
        ? 'bg-slate-600 text-white'
        : 'bg-amber-400 text-slate-900'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-sm" role="radiogroup" aria-label={t('speakerLang')}>
        <span className="text-slate-600">{t('speakerLang')}</span>
        {(['ar', 'fr'] as const).map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={lang === l}
            disabled={state !== 'idle'}
            onClick={() => choose(l)}
            className={`rounded-full border px-3 py-0.5 ${lang === l ? 'border-amber-600 bg-amber-100 font-semibold' : 'border-slate-300 bg-white'}`}
          >
            {l === 'ar' ? 'Darija' : 'Français'}
          </button>
        ))}
      </div>
      <button
        onClick={toggle}
        disabled={state === 'working'}
        className={`w-full rounded-lg py-4 text-lg font-semibold ${style}`}
      >
        {state === 'recording' ? `■ ${t('stopListening')}` : state === 'working' ? t('transcribing') : `🎤 ${t('listen')}`}
      </button>
    </div>
  )
}
