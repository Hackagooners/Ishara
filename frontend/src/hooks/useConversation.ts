import { useState } from 'react'
import type { Message } from '../components/History'
import { toFrench, translate } from '../lib/api'
import { composeLocally } from '../lib/compose'
import { play, speakOnDevice, synthesize } from '../lib/speech'
import type { SignDef } from '../lib/vocab'

let nextId = 1

/**
 * The conversation: signs collected so far, the message history, and the two directions
 * (signs → spoken sentence, transcript → text with French). `online === false` skips the
 * server entirely so nothing waits for a timeout.
 */
export function useConversation(online: boolean | null) {
  const [glosses, setGlosses] = useState<SignDef[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [busy, setBusy] = useState(false)

  const patch = (id: number, change: Partial<Message>) =>
    setMessages((m) => m.map((x) => (x.id === id ? { ...x, ...change } : x)))

  const voice = async (id: number, text: string) => {
    if (online === false) {
      speakOnDevice(text)
      return
    }
    patch(id, { speaking: true })
    try {
      const audio = await synthesize(text)
      patch(id, { audio, speaking: false })
      await play(audio)
    } catch {
      patch(id, { speaking: false })
      speakOnDevice(text)
    }
  }

  /** Signs → one sentence, spoken. Built on the phone when the server cannot help. */
  const say = async () => {
    if (glosses.length === 0) return false
    setBusy(true)
    try {
      const r = online === false ? composeLocally(glosses) : await translate(glosses).catch(() => composeLocally(glosses))
      const id = nextId++
      setMessages((m) => [{ id, who: 'signer', darija: r.darija, french: r.french }, ...m])
      setGlosses([])
      voice(id, r.darija)
      return true
    } finally {
      setBusy(false)
    }
  }

  /** What the hearing person said; a Darija transcript also gets French when the server can. */
  const heard = (text: string, lang: 'ar' | 'fr' = 'ar') => {
    const id = nextId++
    setMessages((m) => [{ id, who: 'speaker', darija: text }, ...m])
    if (lang !== 'ar') return
    toFrench(text)
      .then((french) => french && patch(id, { french }))
      .catch(() => {})
  }

  const replay = (m: Message) => {
    if (m.audio) play(m.audio).catch(() => speakOnDevice(m.darija))
    else voice(m.id, m.darija)
  }

  return {
    glosses,
    messages,
    busy,
    add: (s: SignDef) => setGlosses((g) => [...g, s]),
    removeAt: (i: number) => setGlosses((g) => g.filter((_, j) => j !== i)),
    undo: () => setGlosses((g) => g.slice(0, -1)),
    clear: () => setGlosses([]),
    clearHistory: () => setMessages([]),
    say,
    heard,
    replay,
  }
}
