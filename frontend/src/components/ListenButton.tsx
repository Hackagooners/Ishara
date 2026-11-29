import { useRef, useState } from 'react'
import { useT } from '../lib/i18n'
import { type Recording, startRecording, transcribe } from '../lib/recorder'

/** Tap to record the hearing person, tap again to turn it into text. */
export function ListenButton({ onText }: { onText: (text: string) => void }) {
  const t = useT()
  const [state, setState] = useState<'idle' | 'recording' | 'working'>('idle')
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
      const r = await transcribe(audio)
      if (r.text) onText(r.text)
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
    <button
      onClick={toggle}
      disabled={state === 'working'}
      className={`w-full rounded-lg py-4 text-lg font-semibold ${style}`}
    >
      {state === 'recording' ? `■ ${t('stopListening')}` : state === 'working' ? t('transcribing') : `🎤 ${t('listen')}`}
    </button>
  )
}
