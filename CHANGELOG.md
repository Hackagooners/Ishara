# Changelog

Every change went through a pull request with CI (backend, frontend, Android APK, end-to-end
run and accessibility audit). Each release ships the APK, the two presentations and the
recorded demo video.

## 0.3.11 — Stable signing
- Every APK is signed with the same key, so a newer build installs over an older one and keeps
  the signs recorded on the phone. One-page demo cheat sheet.

## 0.3.10 — Opus voice
- The voice is sent as Opus (≈10× smaller than WAV): about a second faster per sentence over
  the Tailscale relay. Speech recognition warms up before it reports ready.
- `deploy/desktop/check.sh`: preflight of every server part with timings.

## 0.3.9 — Clear history
- *Effacer l'historique* clears rehearsal messages. Accessibility audit covers a screen with messages.

## 0.3.8 — Answers in Darija or French
- A switch next to the mic: staff at counters often answer in French, now transcribed word for word.

## 0.3.7 — Tilt-tolerant recognition
- Each recorded pose is also matched at ±8°, so a slightly different hand tilt is still
  recognised. Recordings are stored compactly; storage errors are reported.

## 0.3.6 — Teaching guidance
- Sample counts are red / amber / green so it is clear which signs need another take.
  The camera choice is remembered.

## 0.3.5 — Accessibility audit
- axe-core (WCAG 2.1 A/AA) in CI, 0 violations; contrast and landmark fixes.

## 0.3.4 — Export in the app
- *Exporter* opens the Android share sheet (the WebView ignored downloads).

## 0.3.3 — Text size
- Normal / large / very large text in Settings.

## 0.3.2 — Server status
- Green / amber / red dot and a per-part list in Settings. App code split into a tested
  frame session, hooks and components.

## 0.3.1 — Works without the server
- *Dire* builds the sentence on the phone and speaks with the phone's voice when the server
  cannot be reached.

## 0.3.0 — Reading for the signer
- French translation under the hearing person's Darija, vibration on accepted signs,
  full-screen messages, screen-reader announcements.

## 0.2.1 — Reliable recording
- CPU path where WebGL is software-rendered (recording saved no samples there); a held sign is
  not repeated after *Dire*; Arabic fonts.

## 0.2.0 — Android app
- App icon, splash screen, default server (the demo desktop over Tailscale).

## 0.1.0 — First MVP
- Sign recognition on the phone (MediaPipe + k-NN taught in the app, hold to confirm),
  DeepSeek sentences in Darija + French, Golha Darija voice, Darija Whisper transcription,
  React app wrapped as an Android APK, docker compose deployment.
