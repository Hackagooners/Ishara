import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { Capacitor } from '@capacitor/core'
import { apiBase } from './api'

let current: HTMLAudioElement | null = null

/** Darija speech from the server (Golha). Returns an object URL for the WAV. */
export async function synthesize(text: string): Promise<string> {
  const res = await fetch(apiBase() + '/api/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(90000),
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
