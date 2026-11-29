import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CameraView, type Overlay } from './components/CameraView'
import { History, type Message } from './components/History'
import { ListenButton } from './components/ListenButton'
import { SettingsDialog } from './components/SettingsDialog'
import { TeachPanel } from './components/TeachPanel'
import type { HandFrame } from './hooks/useHandTracker'
import { allReady, getHealth, type Health, needsServer, toFrench, translate } from './lib/api'
import { classify } from './lib/classifier'
import { composeLocally } from './lib/compose'
import { Dwell } from './lib/dwell'
import { toFeatures } from './lib/features'
import { play, speakOnDevice, synthesize } from './lib/speech'
import { LangContext, type Lang, STRINGS } from './lib/i18n'
import { emptyModel, loadModel, type Model, saveModel } from './lib/store'
import type { SignDef } from './lib/vocab'

type Tab = 'chat' | 'teach'
type Phase = 'idle' | 'countdown' | 'recording'

const COUNTDOWN_MS = 1500
const RECORD_MS = 3000
const SAMPLE_EVERY_MS = 80

let nextId = 1

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ishara.lang') as Lang) || 'fr')
  const t = (k: keyof (typeof STRINGS)['fr']) => STRINGS[lang][k]
  const [tab, setTab] = useState<Tab>('chat')
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [model, setModelState] = useState<Model>(emptyModel)
  const [glosses, setGlosses] = useState<SignDef[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [overlay, setOverlay] = useState<Overlay>({ label: '', progress: 0, tone: 'idle' })
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(false)
  const [settings, setSettings] = useState(needsServer)
  const [online, setOnline] = useState<boolean | null>(null)
  const [health, setHealth] = useState<Health | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')

  const dwell = useRef(new Dwell())
  const live = useRef({ model, tab, phase, selected, lastSample: 0, lastOverlay: '' })
  useLayoutEffect(() => {
    live.current = { ...live.current, model, tab, phase, selected }
  })

  useEffect(() => {
    loadModel().then(setModelState)
  }, [])

  useEffect(() => {
    localStorage.setItem('ishara.lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  useEffect(() => {
    const check = () =>
      getHealth()
        .then((h) => {
          setHealth(h)
          setOnline(true)
        })
        .catch(() => {
          setHealth(null)
          setOnline(false)
        })
    check()
    const id = setInterval(check, 10000)
    return () => clearInterval(id)
  }, [settings])

  const setModel = useCallback((m: Model) => {
    setModelState(m)
    saveModel(m)
  }, [])

  const show = (o: Overlay) => {
    const key = `${o.label}|${o.tone}|${Math.round(o.progress * 20)}`
    if (key === live.current.lastOverlay) return
    live.current.lastOverlay = key
    setOverlay(o)
  }

  const onFrame = (frame: HandFrame) => {
    const L = live.current
    const s = STRINGS[lang]
    const now = performance.now()

    if (!frame) {
      dwell.current.update(null, now)
      show({ label: s.noHand, progress: 0, tone: 'idle' })
      return
    }
    const f = toFeatures(frame.points, frame.handedness, frame.aspect)

    if (L.tab === 'teach') {
      if (L.phase === 'recording' && L.selected && now - L.lastSample >= SAMPLE_EVERY_MS) {
        L.lastSample = now
        const gloss = L.selected
        setModelState((m) => ({ ...m, samples: [...m.samples, { gloss, f }] }))
      }
      show({ label: L.selected ?? '', progress: 0, tone: 'idle' })
      return
    }

    if (L.model.samples.length === 0) {
      show({ label: s.noSamples, progress: 0, tone: 'idle' })
      return
    }
    const pred = classify(f, L.model.samples)
    const st = dwell.current.update(pred, now)
    const sign = L.model.signs.find((x) => x.gloss === (st.accepted ?? st.candidate ?? pred?.gloss))
    if (st.accepted && sign) {
      setGlosses((g) => [...g, sign])
      navigator.vibrate?.(40) // the signer cannot hear a confirmation sound
    }
    show({
      label: sign ? `${sign.ar} · ${sign.fr}` : s.unknown,
      progress: st.progress,
      tone: st.progress >= 1 ? 'done' : sign ? 'sign' : 'idle',
    })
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

  const voice = async (id: number, text: string) => {
    if (online === false) {
      speakOnDevice(text) // server unreachable: do not wait for a timeout
      return
    }
    setMessages((m) => m.map((x) => (x.id === id ? { ...x, speaking: true } : x)))
    try {
      const audio = await synthesize(text)
      setMessages((m) => m.map((x) => (x.id === id ? { ...x, audio, speaking: false } : x)))
      await play(audio)
    } catch {
      setMessages((m) => m.map((x) => (x.id === id ? { ...x, speaking: false } : x)))
      speakOnDevice(text)
    }
  }

  const replay = (m: Message) => {
    if (m.audio) play(m.audio).catch(() => speakOnDevice(m.darija))
    else voice(m.id, m.darija)
  }

  const say = async () => {
    if (glosses.length === 0) return
    setBusy(true)
    try {
      // Without the server the sentence is built on the phone, so the signer is never stuck.
      const r = online === false ? composeLocally(glosses) : await translate(glosses).catch(() => composeLocally(glosses))
      const id = nextId++
      setMessages((m) => [{ id, who: 'signer', darija: r.darija, french: r.french }, ...m])
      setGlosses([])
      setPicker(false)
      voice(id, r.darija)
    } finally {
      setBusy(false)
    }
  }

  return (
    <LangContext.Provider value={lang}>
      <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-3 bg-slate-50 p-3 pb-8 text-slate-900">
        <header className="flex items-center gap-2">
          <h1 className="text-2xl font-bold">Ishara</h1>
          <span
            title={!online ? t('offline') : health && allReady(health) ? t('online') : t('partial')}
            className={`h-3 w-3 rounded-full ${
              online == null
                ? 'bg-slate-300'
                : !online
                  ? 'bg-red-500'
                  : health && allReady(health)
                    ? 'bg-green-500'
                    : 'bg-amber-400'
            }`}
          />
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
                dwell.current.reset()
              }}
              className={`rounded-md py-2 font-medium ${tab === k ? 'bg-white shadow' : 'text-slate-600'}`}
            >
              {k === 'chat' ? t('conversation') : t('teach')}
            </button>
          ))}
        </nav>

        <CameraView
          facing={facing}
          onFlip={() => setFacing(facing === 'user' ? 'environment' : 'user')}
          onFrame={onFrame}
          overlay={overlay}
        />

        {tab === 'chat' ? (
          <>
            <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
              {glosses.length === 0 && <span className="text-sm text-slate-400">{t('emptyGlosses')}</span>}
              {glosses.map((g, i) => (
                <button
                  key={i}
                  onClick={() => setGlosses((g) => g.filter((_, j) => j !== i))}
                  className="rounded-full bg-sky-100 px-3 py-1"
                >
                  <span dir="rtl">{g.ar}</span> <span className="text-xs text-slate-500">{g.fr}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2">
              <button onClick={() => setPicker(!picker)} className="rounded-lg border bg-white py-3">
                {t('pick')}
              </button>
              <button onClick={() => setGlosses((g) => g.slice(0, -1))} className="rounded-lg border bg-white py-3">
                {t('undo')}
              </button>
              <button onClick={() => setGlosses([])} className="rounded-lg border bg-white py-3">
                {t('clear')}
              </button>
              <button
                onClick={say}
                disabled={busy || glosses.length === 0}
                className="rounded-lg bg-sky-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
              >
                {busy ? t('saying') : t('say')}
              </button>
            </div>

            {picker && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {model.signs.map((s) => (
                  <button
                    key={s.gloss}
                    onClick={() => setGlosses((g) => [...g, s])}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-2"
                  >
                    <div dir="rtl">{s.ar}</div>
                    <div className="text-xs text-slate-500">{s.fr}</div>
                  </button>
                ))}
              </div>
            )}

            <ListenButton
              onText={(text) => {
                const id = nextId++
                setMessages((m) => [{ id, who: 'speaker', darija: text }, ...m])
                toFrench(text)
                  .then((french) => french && setMessages((m) => m.map((x) => (x.id === id ? { ...x, french } : x))))
                  .catch(() => {})
              }}
            />

            <History messages={messages} onReplay={replay} />
          </>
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

        {settings && <SettingsDialog online={online} health={health} onClose={() => setSettings(false)} />}
      </div>
    </LangContext.Provider>
  )
}
