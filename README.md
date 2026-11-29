# Ishara

[![CI](https://github.com/Hackagooners/Ishara/actions/workflows/ci.yml/badge.svg)](https://github.com/Hackagooners/Ishara/actions/workflows/ci.yml)

Ishara helps a deaf person who signs Moroccan Sign Language (LSM) and a hearing
person who speaks Darija talk to each other through one phone.

- **Signer → hearing person:** the phone camera reads the hand signs, the signs
  become one Darija sentence (and its French translation), and the phone says it
  out loud.
- **Hearing person → signer:** the hearing person taps the mic and talks, in Darija or
  French; the phone shows what they said, in large text (with a French translation of
  Darija), for the signer to read.

<p align="center"><img src="docs/demo.gif" width="720" alt="Recorded demo: signs become a spoken Darija sentence, the pharmacist's spoken answer appears in Darija and French"></p>
<p align="center"><sub>Recorded on the deployed app, with simulated inputs (sample hand photos as the camera, synthesised Darija as the microphone). Full video with sound: <code>ishara-demo.mp4</code> on the latest release.</sub></p>

## For the jury

| What | Where |
| --- | --- |
| What changed, release by release | [CHANGELOG.md](CHANGELOG.md) |
| How it is built and why | [ARCHITECTURE.md](ARCHITECTURE.md): components, data flow, API, design decisions, failure handling, privacy, inclusive design |
| The app | latest [release](https://github.com/Hackagooners/Ishara/releases/latest): `ishara.apk`, the slides, and `ishara-demo.mp4` (a 43 s recorded demo) |
| Tests | `backend/tests` (pytest), `frontend/src/lib/*.test.ts` (vitest), [`e2e/`](e2e/README.md): the real app in Chrome with hand photos as the camera; all of it runs in [CI](.github/workflows/ci.yml) on every pull request |
| Recognition core | [`frontend/src/lib/`](frontend/src/lib): `features.ts` → `classifier.ts` → `dwell.ts` → `session.ts` |
| Server | [`backend/app/`](backend/app): `main.py` routes, `schemas.py` API types, `llm.py`, `tts.py`, `stt.py`; OpenAPI docs at `/docs` |
| Presentations | [`presentation/`](presentation): the 3- and 5-minute decks and the speaker script |

<table>
  <tr>
    <td><img src="docs/screenshots/1-sign.png" width="200" alt="A sign recognised: شكرا · merci"></td>
    <td><img src="docs/screenshots/2-conversation.png" width="200" alt="History with the signer's sentence and the hearing person's answer in Darija and French"></td>
    <td><img src="docs/screenshots/3-enlarged.png" width="200" alt="An answer shown full screen"></td>
    <td><img src="docs/screenshots/4-teach.png" width="200" alt="Teaching signs"></td>
  </tr>
  <tr>
    <td>Hold a sign until the bar fills</td>
    <td>Sentence spoken; the answer is transcribed, with French</td>
    <td>Tap a message to show it full screen</td>
    <td>Teach any sign in 3 seconds</td>
  </tr>
</table>

<sub>Screenshots of the deployed app; the camera input was a sample hand photo from MediaPipe and the microphone input synthesised Darija speech.</sub>

```
 phone (app)                                  desktop with the GPU (docker compose)
 ┌───────────────────────────┐                ┌──────────────────────────────────────────┐
 │ camera → MediaPipe Hands  │                │ app :8787                                │
 │   → k-NN sign classifier  │  signs ─────▶  │   /api/translate  → DeepSeek (Darija+FR) │
 │   → hold-to-confirm       │  text  ─────▶  │   /api/speak      → tts :8020 (Golha)    │
 │ mic recording             │  audio ─────▶  │   /api/transcribe → Whisper Darija (GPU) │
 │ history, FR / AR UI       │  ◀──── result  │   serves the web app at /                │
 └───────────────────────────┘                └──────────────────────────────────────────┘
```

How it is built and why: [ARCHITECTURE.md](ARCHITECTURE.md).

Hand tracking and sign recognition run on the phone. Only sign names, text and
the mic recording go to the server; no camera image ever leaves the phone.

## Run the server (the gaming desktop)

Needs Docker with NVIDIA GPU support:

- **Windows:** Docker Desktop with the WSL 2 backend and a recent NVIDIA driver
  (GPU support is built in).
- **Linux:** Docker plus the NVIDIA Container Toolkit.

```bash
cp .env.example .env          # put the DeepSeek key in DEEPSEEK_API_KEY
docker compose up -d --build
docker compose logs -f        # first start downloads ~3.5 GB (TTS) + ~1.5 GB (STT)
```

Open `http://localhost:8787`. The dot next to the title is green when the server
answers. `http://localhost:8787/api/health` shows which parts are ready
(`llm`, `tts`, `stt`). TTS needs a few minutes after the first start.

Both models fit together on a 12 GB RTX 3060.

### Reaching the server from the phone

- **Same Wi-Fi:** use the desktop's LAN address, e.g. `http://192.168.1.20:8787`
  (on Windows, allow port 8787 through the firewall).
- **Anywhere (venue Wi-Fi, mobile data):** start the tunnel and use the
  `https://….trycloudflare.com` address it prints:

  ```bash
  docker compose --profile tunnel up -d
  docker compose logs tunnel | grep trycloudflare
  ```

  The address changes each time the tunnel restarts.

Enter the address in the app under **⚙ Réglages**. The https address also works
straight in the phone's browser (camera access in a browser needs https).

### desktop-jogfo07 (the demo machine)

WSL 2 without the NVIDIA container runtime, so `deploy/desktop/compose.yml`
passes the GPU in through `/dev/dxg`. Golha (~8.6 GB) and Whisper (~2 GB) share
the 3060 (10.1 / 12 GB in total). Golha's weights are reused from the
`ishara-backend_golha-models` volume. On that machine `.env` sets `COMPOSE_FILE`,
so a plain `docker compose up -d` in `~/Hackaton/Ishara` includes the overrides.

```bash
DEEPSEEK_API_KEY=... deploy/desktop/deploy.sh   # from a laptop on the tailnet; key only the first time
deploy/desktop/check.sh                          # preflight: every part of the server, OK / FAIL
```

It is reachable on the tailnet at `http://100.78.82.98:8787`
(`http://desktop-jogfo07.galago-ayu.ts.net:8787`), which is also the Android
app's default server. The phone needs the Tailscale app, signed in to the same
tailnet.

## The Android app

Download `ishara.apk` from the latest
[release](https://github.com/Hackagooners/Ishara/releases) (or the `ishara-apk`
artifact of any CI run), open it on the phone, and allow installing from that
source. On first launch the app asks for the server address; it also asks for
camera and microphone access.

To build it yourself (JDK 21 and the Android SDK, `ANDROID_HOME` set):

```bash
cd frontend && npm install && npm run apk
# → frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

## Teaching the signs

The app ships with a starter list of 18 signs (greetings, needs, health,
directions) but no recordings. Recognition is based on recordings of the person
who will sign:

1. Open **Apprendre les signes**, pick a sign, tap **Enregistrer 3 s**, and hold
   the sign in front of the camera, moving the hand a little.
2. Make 2–3 takes per sign, in the light and at the distance of the demo, until the
   sign's count turns green (40+ samples; red = none, amber = not enough yet).
3. Add any sign with **Ajouter un signe** (identifier, Darija, French).

   Recognition works on a still hand shape: give each sign a shape that differs from the
   others in the fingers, not only in where the hand is.
4. **Exporter** saves everything as `model.json` (in the Android app it opens the share
   sheet: Drive, WhatsApp, Files…). Put that file in
   `frontend/public/model.json` and rebuild, and every fresh install starts with
   those signs.

In **Conversation**, hold a sign until the bar fills (about 0.7 s). Lower the
hand or change sign to add the next one. **Choisir un signe** adds a sign by
hand if recognition has trouble. **Dire** builds the sentence and says it.

## Presentations

`presentation/` holds the 3-minute pitch and the 5-minute finalist deck (HTML and PDF), a
one-page `cheat-sheet.pdf` for the demo, plus
[`SCRIPT.md`](presentation/SCRIPT.md): what to say on each slide, the live-demo runbook and a
morning checklist.

## Development

```bash
# API on :8787 (no GPU needed; leave STT_MODEL / TTS_URL empty to turn those off)
cd backend && uv sync && uv run uvicorn app.main:app --reload --port 8787

# web app on :5173, proxies /api to :8787
cd frontend && npm install && npm run dev
```

Tests: `cd backend && uv run pytest` and `cd frontend && npm test`. End-to-end runs with a
simulated camera and microphone: [`e2e/`](e2e/README.md).

| Variable | Default | Meaning |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | — | Turns on sentence building. Without it the sign meanings are joined. |
| `DEEPSEEK_MODEL` | `deepseek-chat` | Chat model. |
| `TTS_URL` | — (compose: `http://tts:8020`) | Golha server. Empty = no server voice; the phone uses its own voice. |
| `TTS_TEMPERATURE` | `0.1` | Low = the same sentence sounds the same each time. |
| `STT_MODEL` | — (compose: `kawtarBld/Morocco-Darija-STT-large-ct2`) | Whisper model. Empty = no transcription. |
| `STT_DEVICE` / `STT_COMPUTE_TYPE` | `auto` / `default` (compose: `cuda` / `int8_float16`) | Where Whisper runs. |
| `STT_LANGUAGE` | `ar` | Default language for transcription. |
| `ALLOWED_ORIGINS` | `*` | CORS allowlist. |

## Licences of the models

- Golha Darija TTS (`Oussamamaat/golha-darija-tts`): CC-BY-NC-4.0, demo and
  non-commercial use only.
- Morocco-Darija-STT-large (CTranslate2 build `kawtarBld/Morocco-Darija-STT-large-ct2`): Apache-2.0.
- MediaPipe Hand Landmarker: Apache-2.0.
