// Copies MediaPipe's WASM runtime into public/ so the app works offline (and inside the APK).
import { cpSync, mkdirSync } from 'node:fs'

const from = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url)
const to = new URL('../public/mediapipe/', import.meta.url)
mkdirSync(to, { recursive: true })
cpSync(from, to, { recursive: true })
console.log('copied mediapipe wasm → public/mediapipe')
