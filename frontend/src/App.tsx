import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CameraView } from './components/CameraView'
import { Conversation } from './components/Conversation'
import { SettingsDialog } from './components/SettingsDialog'
import { TeachPanel } from './components/TeachPanel'
import { useConversation } from './hooks/useConversation'
import type { HandFrame } from './hooks/useHandTracker'
import { useLanguage } from './hooks/useLanguage'
import { useServerHealth } from './hooks/useServerHealth'
import { useSpeakEach } from './hooks/useSpeakEach'
import { useTextScale } from './hooks/useTextScale'
import { allReady, type Health, needsServer } from './lib/api'
import { expandSamples } from './lib/augment'
import { toFeatures } from './lib/features'
import { type Key, LangContext, STRINGS } from './lib/i18n'
import { type Overlay, SignSession } from './lib/session'
import { speakWord } from './lib/speech'
import { emptyModel, loadModel, type Model, saveModel } from './lib/store'

type Tab = 'chat' | 'teach'
type Phase = 'idle' | 'countdown' | 'recording'

const COUNTDOWN_MS = 1500
const RECORD_MS = 3000

export default function App() {
  const [lang, setLang] = useLanguage()
  const [textScale, setTextScale] = useTextScale()
  const [speakEach, setSpeakEach] = useSpeakEach()
  const t = (k: Key) => STRINGS[lang][k]
  const [tab, setTab] = useState<Tab>('chat')
  const [facing, setFacing] = useState<'user' | 'environment'>(() =>
    localStorage.getItem('ishara.facing') === 'environment' ? 'environment' : 'user',
  )
  const [model, setModelState] = useState<Model>(emptyModel)
  const [overlay, setOverlay] = useState<Overlay>({ label: '', progress: 0, tone: 'idle' })
  const [settings, setSettings] = useState(needsServer)
  const [selected, setSelected] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const { online, health } = useServerHealth(settings)
  const convo = useConversation(online)

  // The camera loop runs outside React renders, so it reads the latest state from a ref.
  const session = useRef(new SignSession())
  const training = useMemo(() => expandSamples(model.samples), [model.samples])
  const live = useRef({ model, training, tab, phase, selected, lang, speakEach, online, lastOverlay: '' })
  useLayoutEffect(() => {
    live.current = { ...live.current, model, training, tab, phase, selected, lang, speakEach, online }
  })

  useEffect(() => {
    loadModel().then(setModelState)
  }, [])

  const setModel = useCallback((m: Model) => {
    setModelState(m)
    saveModel(m)
  }, [])

  const onFrame = (frame: HandFrame) => {
    const L = live.current
    const features = frame && toFeatures(frame.points, frame.handedness, frame.aspect)
    const r = session.current.step(features, performance.now(), {
      mode: L.tab,
      signs: L.model.signs,
      samples: L.training,
      recording: L.tab === 'teach' && L.phase === 'recording' ? L.selected : null,
      selected: L.selected,
      text: STRINGS[L.lang],
    })
    if (r.sample) {
      const sample = r.sample
      setModelState((m) => ({ ...m, samples: [...m.samples, sample] }))
    }
    if (r.accepted) {
      convo.add(r.accepted)
      navigator.vibrate?.(40) // the signer cannot hear a confirmation sound
      if (L.speakEach) speakWord(r.accepted.ar, L.online)
    }
    // Re-render only when what is shown changes (progress in 5 % steps).
    const key = `${r.overlay.label}|${r.overlay.tone}|${Math.round(r.overlay.progress * 20)}`
    if (key !== L.lastOverlay) {
      L.lastOverlay = key
      setOverlay(r.overlay)
    }
  }

  const record = () => {
    setPhase('countdown')
    setTimeout(() => {
      setPhase('recording')
      setTimeout(() => {
        setPhase('idle')
        setModelState((m) => {
          saveModel(m)
          return m
        })
      }, RECORD_MS)
    }, COUNTDOWN_MS)
  }

  return (
    <LangContext.Provider value={lang}>
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-3 bg-slate-50 p-3 pb-8 text-slate-900">
        <header className="flex items-center gap-2">
          <h1 className="text-2xl font-bold">Ishara</h1>
          <StatusDot online={online} health={health} t={t} />
          <div className="ms-auto flex gap-2">
            <button
              onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
              className="rounded border border-slate-300 bg-white px-3 py-1"
            >
              {lang === 'fr' ? 'العربية' : 'Français'}
            </button>
            <button
              onClick={() => setSettings(true)}
              aria-label={t('settings')}
              className="rounded border border-slate-300 bg-white px-3 py-1"
            >
              ⚙
            </button>
          </div>
        </header>

        <nav className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200 p-1">
          {(['chat', 'teach'] as const).map((k) => (
            <button
              key={k}
              onClick={() => {
                setTab(k)
                session.current.reset()
              }}
              className={`rounded-md py-2 font-medium ${tab === k ? 'bg-white shadow' : 'text-slate-600'}`}
            >
              {k === 'chat' ? t('conversation') : t('teach')}
            </button>
          ))}
        </nav>

        <main className="flex flex-col gap-3">
        <CameraView
          facing={facing}
          onFlip={() => {
            const next = facing === 'user' ? 'environment' : 'user'
            localStorage.setItem('ishara.facing', next)
            setFacing(next)
          }}
          onFrame={onFrame}
          overlay={overlay}
        />

        {tab === 'chat' ? (
          <Conversation convo={convo} signs={model.signs} />
        ) : (
          <TeachPanel
            model={model}
            setModel={setModel}
            selected={selected}
            setSelected={setSelected}
            phase={phase}
            onRecord={record}
          />
        )}
        </main>

        {settings && (
          <SettingsDialog
            online={online}
            health={health}
            textScale={textScale}
            setTextScale={setTextScale}
            speakEach={speakEach}
            setSpeakEach={setSpeakEach}
            onClose={() => setSettings(false)}
          />
        )}
      </div>
    </LangContext.Provider>
  )
}

/** Green: everything ready. Amber: server answers but a part is not ready. Red: unreachable. */
function StatusDot({ online, health, t }: { online: boolean | null; health: Health | null; t: (k: Key) => string }) {
  const ready = !!health && allReady(health)
  const color = online == null ? 'bg-slate-300' : !online ? 'bg-red-500' : ready ? 'bg-green-500' : 'bg-amber-400'
  const title = !online ? t('offline') : ready ? t('online') : t('partial')
  return <span title={title} className={`h-3 w-3 rounded-full ${color}`} />
}
