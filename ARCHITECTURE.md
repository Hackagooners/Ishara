# Ishara architecture

Ishara lets a deaf person who signs Moroccan Sign Language (LSM) and a hearing person
who speaks Darija hold a conversation through one phone. This document explains how
it is built and why.

## Overview

```mermaid
flowchart LR
  subgraph Phone["Phone (Android app / browser)"]
    CAM[Camera] --> MP[MediaPipe Hands<br/>21 landmarks]
    MP --> FEAT[Pose features<br/>position, size, hand invariant]
    FEAT --> KNN[k-NN classifier<br/>signer's own samples]
    KNN --> DWELL[Hold to confirm]
    DWELL --> UI[Sentence builder<br/>and history]
    MIC[Microphone] --> UI
  end

  subgraph Server["GPU server (docker compose)"]
    API[FastAPI app]
    TTS[Golha<br/>Darija TTS]
    STT[faster-whisper<br/>Darija model]
  end

  LLM[(DeepSeek)]

  UI -- "signs (names + meanings)" --> API
  API -- "/api/translate" --> LLM
  UI -- "text" --> API
  API -- "/api/speak" --> TTS
  UI -- "voice clip" --> API
  API -- "/api/transcribe" --> STT
```

Two directions share one screen:

1. **Signer → hearing person.** Signs are recognised on the phone and collected into
   an ordered list. **Dire** sends the list to `/api/translate`, which returns one
   Darija sentence (Arabic script) and its French translation. `/api/speak` returns the
   sentence as audio, and the phone plays it.
2. **Hearing person → signer.** The hearing person taps the mic and talks, in Darija or in
   French (a switch next to the mic; staff at counters often answer in French). The clip goes
   to `/api/transcribe` with that language, and the text is shown large in the history; a
   Darija transcript also gets a French translation from `/api/french`. Tapping a message
   shows it full screen.

## Repository layout

| Path | What |
| --- | --- |
| `frontend/` | React + Vite + TypeScript + Tailwind single-page app; Capacitor Android project in `frontend/android/` |
| `frontend/src/lib/` | Recognition core, all pure and unit tested: `features.ts` (pose vector), `augment.ts` (tilt tolerance), `classifier.ts` (k-NN), `dwell.ts` (hold to confirm), `session.ts` (what happens on each frame), `compose.ts` (offline sentence); API clients, i18n |
| `frontend/src/hooks/` | `useHandTracker` (camera + MediaPipe loop, skeleton, adaptive frame rate), `useConversation` (signs, history, both directions, offline behaviour), `useServerHealth`, `useLanguage` |
| `frontend/src/components/` | `CameraView`, `Conversation`, `History`, `ListenButton`, `TeachPanel`, `SettingsDialog`; `App.tsx` only wires them together |
| `backend/app/` | FastAPI service: `llm.py` (DeepSeek), `tts.py` (Golha client), `stt.py` (faster-whisper), `main.py` (routes) |
| `tts/` | Container for the Golha Darija TTS server (Chatterbox Multilingual + Darija LoRA) |
| `Dockerfile`, `docker-compose.yml` | One image for web app + API; compose with the TTS service and an optional tunnel |
| `deploy/desktop/` | Overrides and deploy script for the demo machine (WSL 2 GPU passthrough) |
| `presentation/` | Pitch decks, speaker script, demo runbook |

## Sign recognition (on the phone)

**Hand tracking.** MediaPipe Hand Landmarker (float16, bundled with its WASM runtime so
the app works offline and inside the APK) gives 21 3-D landmarks per frame. Detection
runs at most ~15 times a second and backs off on slow devices so the UI stays
responsive. Where WebGL is software-rendered, the CPU (WASM) path is used, because the
GPU path is then several times slower.

**Features** (`features.ts`). The pose is made independent of where the hand is, how
big it is, and which hand it is:

- translate so the wrist is the origin; scale x by the video aspect ratio;
- mirror left hands onto right hands;
- divide by the wrist → middle-finger-base distance;
- keep 20 points × (x, y, ½·z) plus the 10 fingertip-to-fingertip distances: 70 values.

**Classifier** (`classifier.ts`). Distance-weighted k-nearest neighbours (k = 7, RMS
distance) over samples the signer records in the app. A pose further than 0.3 from
every sample is "no known sign". We chose k-NN because:

- **there is no public LSM dataset** to train on; teach-by-example works from day one;
- one 3-second recording gives ~30 samples, enough for static hand shapes;
- it adapts to the person: their hands, their regional variant, and limited hand
  mobility, with no retraining;
- it is tiny, deterministic and fast (well under a millisecond for hundreds of samples).

**Tilt tolerance** (`augment.ts`). The pose vector keeps orientation on purpose (some signs
differ only by it), so a hand tilted a little more than during recording moves away from
its samples. Every recorded pose is therefore also matched in two copies rotated ±8° in the
image plane (fingertip distances are rotation-invariant and stay as they are). The copies
exist only in memory; storage keeps the recorded poses, rounded to 3 decimals, which also
keeps a full vocabulary well under the browser's storage quota.

**Hold to confirm** (`dwell.ts`). A sign is accepted after being held for 700 ms at
≥ 0.6 vote confidence. It is then locked and is not added again until the hand leaves
it for 350 ms, so holding a sign never repeats it and two identical signs in a row
need the hand to drop in between. A manual sign picker gives the same result without
the camera.

Models (sign list + samples) are stored on the device, and can be exported and imported
as JSON or bundled with the app as `public/model.json`.

## Server

`backend/app/main.py`, FastAPI; request and response bodies are typed in
`backend/app/schemas.py`, and the interactive OpenAPI docs are served at `/docs`. All
responses are JSON except `/api/speak`. All errors use one envelope:
`{"error": {"code", "message"}}`.

| Endpoint | In | Out |
| --- | --- | --- |
| `GET /api/health` | — | `{status, llm, tts, stt}`: which parts are ready (the app's header dot is green / amber / red, and ⚙ lists each part) |
| `POST /api/translate` | `{signs: [{gloss, ar, fr}]}`, 1–32 signs | `{darija, french, source: "llm" \| "fallback"}` |
| `POST /api/french` | `{text}`, ≤ 600 chars (a Darija transcript) | `{french}`, `null` when unavailable |
| `POST /api/speak` | `{text}`, ≤ 400 chars | `audio/webm` (Opus) if accepted, else `audio/wav`; or `503 TTS_UNAVAILABLE` |
| `POST /api/transcribe` | multipart `audio` (≤ 10 MB), optional `language` ar/fr | `{text, language}`, or `503 STT_UNAVAILABLE` |

**Sentence building** (`llm.py`). Sign languages have their own grammar; a list of signs
is not a Darija sentence. DeepSeek (`deepseek-chat`, temperature 0.2, JSON output)
receives the ordered signs with their meanings and returns `{darija, french}`. The output
is checked: valid JSON, both fields present, ≤ 300 characters, and Darija actually in
Arabic script. Anything else, or any network error, falls back to joining the meanings.

**Speech** (`tts.py`). Golha's `/prepare` normalises the text (numbers, French segments)
and splits it into sentences; `/synth` renders each one; the parts are merged into one
WAV. Temperature 0.1 so the same sentence sounds the same each time. When the client
accepts `audio/webm` (the app does), the WAV is re-encoded as Opus with PyAV (`audio.py`):
a sentence goes from ~100 KB to ~10 KB in ~35 ms, which saved about a second per sentence over
the Tailscale relay (voice over Tailscale: 2.1–3.0 s → ~1.6 s).

**Transcription** (`stt.py`). faster-whisper with `kawtarBld/Morocco-Darija-STT-large-ct2`
(a CTranslate2 build of a Darija-tuned Whisper large), int8/float16 on the GPU, VAD on.
It loads in a background thread so the API is up immediately, and `/api/health` reports
when it is ready. One GPU job at a time.

We measured the settings with `backend/scripts/eval_stt.py` on 8 pharmacy-style Darija
phrases spoken by Golha: mean character error rate ≈ 0.22 with the current settings, and
neither turning VAD off, adding a Darija context prompt, nor padding the start with silence
changed it meaningfully (0.21–0.25). The same words failed in every variant, which points at
the synthetic voice rather than the recogniser; the script is there to repeat the test with
real recordings.

## When something fails

Every part degrades instead of breaking the conversation:

| Failure | What the user gets |
| --- | --- |
| No DeepSeek key, or DeepSeek down / bad output | The sign meanings joined, in Darija and French |
| Server unreachable (no network, Tailscale off) | The sentence is built on the phone from the sign meanings and spoken with the phone's own voice, without waiting for a timeout |
| Server voice unavailable | The phone's own text-to-speech (Android TTS / Web Speech) |
| A sign is not recognised | Pick it from the sign list |
| Speech recognition not ready | Clear message; the conversation can continue by signs and picker |
| Slow phone | Fewer detections per second, CPU path on software GPUs |

## Privacy

- Camera frames never leave the phone; only sign names, the sentence text and the
  short voice clip are sent.
- The server stores nothing: no database, no logs of request bodies, no audio kept.
- Sign recordings stay on the device unless the user exports them.

## Inclusive design

- One screen, large touch targets, large text for what the hearing person said, and a
  full-screen view of any message to show to the other person.
- The phone vibrates when a sign is accepted: the signer gets no audio confirmation.
- New messages are announced to screen readers (`aria-live`).
- Audited with axe-core (WCAG 2.1 A/AA) on every pull request: 0 violations on the
  conversation, picker, teach and settings screens, in French and Arabic.
- Text size (normal / large / very large) in Settings, remembered on the device; the whole
  interface is in `rem`, so everything scales.
- French and Arabic interface with right-to-left layout; output in Darija (Arabic
  script) and French, so both literate audiences can read it.
- Teach-by-example works for any signer, including people whose hand shapes differ
  from a textbook.
- A path without the camera (sign picker) and a path without the server voice
  (device TTS).
- Runs on any recent Android phone; hand tracking works offline.

## Deployment

`docker compose up -d --build` starts the app (web build + API + Whisper on the GPU) and
Golha. The demo machine is a desktop with an RTX 3060 (12 GB) under WSL 2; there,
`deploy/desktop/compose.yml` passes the GPU through `/dev/dxg` because WSL has no NVIDIA
container runtime. Golha (~8.6 GB) and Whisper (~2 GB) share the card. The phone reaches
the server over Tailscale.

The Android app is the same web build wrapped with Capacitor 8. It is served from
`http://localhost` inside the app, which keeps camera and microphone access, and talks
to the server over HTTP on the private network.

## Testing and CI

- `backend/tests`: 25 tests (pytest) for validation, the DeepSeek client and its
  fallbacks, WAV merging, TTS and STT endpoints, with mocked upstreams.
- `frontend/src/lib/*.test.ts`: 20 tests (vitest) for feature invariance (position, size,
  mirrored hands), the classifier (nearest sign, rejection), the hold-to-confirm state
  machine, the per-frame session (sampling rate while teaching, accept-once, unknown poses),
  tilt augmentation (a 14° tilt is recognised only with it) and the on-phone sentence fallback.
- GitHub Actions on every pull request: backend lint (ruff) + tests, frontend lint
  (oxlint) + tests + build, an Android APK build uploaded as an artifact, and an
  end-to-end job that serves the built app from the real API and drives it in headless
  Chrome with hand photos as the camera: teach two signs, recognise each, say one.
- End to end (`e2e/`): the app is driven in headless Chrome with real hand photos as the
  camera and synthesised Darija speech as the microphone, against the deployed server:
  teach → recognise → hold to confirm → sentence → voice, and mic → transcript → French.
  These runs found four bugs before the demo (listed in `e2e/README.md`).

## Measured on the demo server

| Step | Time |
| --- | --- |
| Signs → Darija + French sentence | 0.8 s |
| Sentence → speech (Opus) | 0.9 s |
| Darija speech → text | 0.5 s |

Median of 5 warm runs on the RTX 3060, measured on the machine itself. Over Tailscale's
relay from another network add roughly 0.3–0.7 s per request.

## Known limits

- Static hand shapes, one hand. Signs with motion need a sequence model over landmark
  streams (planned).
- Each signer teaches their own signs; a shared LSM dataset built with deaf associations
  would remove that step.
- Voice and transcription need the server; smaller on-device models are the next step.
- Golha is CC-BY-NC-4.0 (non-commercial); a commercial product needs another Darija voice.
