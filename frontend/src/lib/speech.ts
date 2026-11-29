import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { Capacitor } from '@capacitor/core'
import { apiBase } from './api'

let current: HTMLAudioElement | null = null

/** Darija speech from the server (Golha). Returns an object URL for the audio (Opus or WAV). */
export async function synthesize(text: string): Promise<string> {
  const res = await fetch(apiBase() + '/api/speak', {
    method: 'POST',
    // Opus is ~10× smaller than WAV, which matters over a relayed or mobile connection.
    headers: { 'Content-Type': 'application/json', Accept: 'audio/webm, audio/wav;q=0.5' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(45000),
  })
  if (!res.ok) throw new Error(`tts ${res.status}`)
  return URL.createObjectURL(await res.blob())
}

export function play(url: string): Promise<void> {
  current?.pause()
  current = new Audio(url)
  return current.play()
}

/** Last resort when the server has no voice: the device's own text-to-speech. */
export function speakOnDevice(text: string, lang = 'ar-MA'): boolean {
  if (Capacitor.isNativePlatform()) {
    TextToSpeech.speak({ text, lang })
      .catch(() => TextToSpeech.speak({ text, lang: 'ar' }))
      .catch((e) => console.warn('device tts failed', e))
    return true
  }
  if (!('speechSynthesis' in window)) return false
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  const voice =
    speechSynthesis.getVoices().find((v) => v.lang === lang) ??
    speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)))
  if (voice) u.voice = voice
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
  return true
}

const words = new Map<string, Promise<string>>()

/**
 * One signed word, spoken right away. Server voice when it answers (cached per word, so a
 * repeated sign plays instantly), otherwise the device's voice.
 */
export function speakWord(text: string, online: boolean | null) {
  if (online === false) {
    speakOnDevice(text)
    return
  }
  let audio = words.get(text)
  if (!audio) {
    audio = synthesize(text)
    words.set(text, audio)
    audio.catch(() => words.delete(text))
  }
  audio.then(play).catch(() => speakOnDevice(text))
}
