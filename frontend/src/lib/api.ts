import { Capacitor } from '@capacitor/core'
import type { SignDef } from './vocab'

const KEY = 'ishara.api'

/** Server address: saved in settings, else build-time VITE_API_URL, else same origin. */
export function apiBase(): string {
  return (localStorage.getItem(KEY) ?? import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
}

/** The installed app has no page origin to fall back on, so it needs an address. */
export const needsServer = () => apiBase() === '' && Capacitor.isNativePlatform()

export function setApiBase(url: string) {
  if (url.trim()) localStorage.setItem(KEY, url.trim())
  else localStorage.removeItem(KEY)
}

async function call<T>(path: string, init?: RequestInit, timeoutMs = 30000): Promise<T> {
  const res = await fetch(apiBase() + path, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error?.message ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

export type Health = { status: string; llm: boolean; tts?: boolean; stt?: boolean }

/** True when every part of the server is ready (sentences, voice, listening). */
export const allReady = (h: Health) => h.llm && h.tts !== false && h.stt !== false

export const getHealth = () => call<Health>('/api/health', undefined, 4000)

export type Translation = { darija: string; french: string; source: 'llm' | 'fallback' | 'offline' }

export const translate = (signs: SignDef[]) =>
  call<Translation>('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ signs }),
  })

/** French for a Darija transcript; null when the server cannot translate. */
export const toFrench = (text: string) =>
  call<{ french: string | null }>('/api/french', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  }).then((r) => r.french)
