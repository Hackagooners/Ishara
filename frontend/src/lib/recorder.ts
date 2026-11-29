import { apiBase } from './api'

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

export type Recording = { stop: () => Promise<Blob> }

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  })
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.start()
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop())
          resolve(new Blob(chunks, { type: rec.mimeType }))
        }
        rec.stop()
      }),
  }
}

export type SpeechLang = 'ar' | 'fr'

export async function transcribe(audio: Blob, language: SpeechLang = 'ar'): Promise<{ text: string; language: string }> {
  const form = new FormData()
  form.append('audio', audio, audio.type.includes('mp4') ? 'speech.m4a' : 'speech.webm')
  form.append('language', language)
  const res = await fetch(apiBase() + '/api/transcribe', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error?.message ?? `HTTP ${res.status}`)
  }
  return res.json()
}
