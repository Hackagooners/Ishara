# Ishara Backend — Full Reference

This file describes the current backend: what it does, the stack, how every part
works, and the rules it enforces. It is meant as the spec for a rewrite. You
should be able to rebuild the service with the same behavior from this file
alone. The last section lists the bugs and quirks in the current code that are
worth fixing on the way.

---

## 1. What the service does

Ishara turns **Moroccan Sign Language (LSM)** into **spoken Moroccan Darija**.

```
 camera (frontend, MediaPipe Hands)
        │  21 hand points per frame
        ▼
 POST /api/recognize-sign      →  most likely gloss ("HELLO") + top-3 candidates
        │  user confirms glosses, builds an ordered list
        ▼
 POST /api/translate-and-speak →  Darija sentence (Arabic script) + optional audio
        │                            ├─ LLM: glosses → fluent Darija   (OpenAI)
        │                            └─ TTS: Darija → speech           (Azure → local Golha)
        ▼
 frontend plays the audio / shows the text
```

Design principles:

- **Privacy first.** No images, video, or frames ever reach the server. The
  translate endpoint takes only text glosses and a voice. Hand points sent to the
  recognize endpoint stay in memory and are never logged or stored.
- **Graceful degradation.** Every provider is optional. With no keys at all the
  service still answers: the text is the glosses joined together, there is no
  audio, and the response says which providers were used (`used: false`).
- **Stateless.** No database, no sessions, no auth. All state is in-memory
  (only the rate limiter keeps any).
- **Contract-driven.** The OpenAPI spec is generated from code annotations and
  published for the frontend to generate its typed client.

---

## 2. Stack

| Concern | Choice | Version / notes |
| --- | --- | --- |
| Language | Go | `go 1.27` (`go.mod`) |
| HTTP framework | Gin | `github.com/gin-gonic/gin v1.10.0` |
| Env loading | godotenv | `github.com/joho/godotenv v1.5.1` (loads `.env` if present) |
| Rate limiting | x/time/rate | `golang.org/x/time v0.5.0` (token bucket per IP) |
| YAML | yaml.v3 | `gopkg.in/yaml.v3` (used in tests to check the spec) |
| LLM | OpenAI Chat Completions | raw HTTP, default model `gpt-4o-mini` |
| Cloud TTS | Azure Cognitive Services Speech | REST + SSML, `ar-MA` neural voices, MP3 out |
| Local TTS | **Golha** (Chatterbox Multilingual v3 + Darija LoRA) | Python 3.12, PyTorch 2.6 CUDA 12.6, NVIDIA GPU, served on `:8020` |
| Spec generation | swag → swagger2openapi | `swag v1.16.4`, `swagger2openapi 7.0.8` |
| Spec lint | Spectral | `@stoplight/spectral-cli 6`, `spectral:oas` ruleset |
| Container | Docker multi-stage | `golang:1.27-alpine` build → `alpine:3.20` runtime, non-root uid 10001 |
| Orchestration | docker compose | `api` service, plus `tts` service behind the `tts` profile |
| CI | GitHub Actions | `.github/workflows/api-contract.yml` |

There are no other runtime dependencies. All outbound calls use the standard
`net/http` client.

---

## 3. Repository layout

```
main.go                        entrypoint, graceful shutdown, top-level OpenAPI annotations
internal/
  config/config.go             env → Config struct, provider helpers
  router/router.go             Gin engine, global middleware, routes
  handlers/
    health.go                  GET  /api/health
    recognize.go               POST /api/recognize-sign
    translate.go               POST /api/translate-and-speak
  middleware/
    errors.go                  error envelope, Recovery, SecurityHeaders, CORS, RateLimit ctor
    privacy.go                 PrivacyGuard (body validation for translate)
    ratelimit.go               per-IP token bucket store
  apperr/apperr.go             typed API error (status + code + message + details)
  types/types.go               request/response DTOs (also the OpenAPI schema source)
  sign/sign.go                 hand-points → features → template scoring (recognizer)
  llm/llm.go                   glosses → Darija via OpenAI, fallback concatenation
  tts/tts.go                   TTS orchestration + Azure provider
  tts/local.go                 Golha local provider + WAV concatenation
tts/golha/Dockerfile           GPU image for the local TTS server
tts/golha/entrypoint.sh        downloads weights on first boot, runs tts_server.py
docs/swagger.{json,yaml}       generated Swagger 2.0 (committed)
Makefile                       run/build/test/docs/verify-spec/install-tools
docker-compose.yml             api + optional tts
.spectral.yaml                 lint rules
CONTRACT.md                    backend → frontend contract flow
```

Tests live next to each package (`*_test.go`). See §11.

---

## 4. Configuration

Read once at startup by `config.Load()`. `.env` is loaded if it exists. Values
are trimmed, and an empty value counts as "unset" and takes the default.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | Listen port. If it is not an integer, `8787` is used. |
| `NODE_ENV` | `development` | `production` turns on Gin release mode and the startup provider check. (The name is left over from an earlier Node version.) |
| `ALLOWED_ORIGINS` | `*` if unset (`.env.example`: `http://localhost:5173,http://localhost:4173`) | Comma-separated CORS allowlist. `*` or empty means allow all. |
| `OPENAI_API_KEY` | — | Turns on LLM composition. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Chat model. |
| `TTS_CLOUD_ENABLED` | `true` | `1/true/yes/on` = Azure first, then local. `0/false/no/off` = local only. Any other value = default. |
| `AZURE_SPEECH_KEY` | — | Turns on Azure TTS (only when cloud is enabled). |
| `AZURE_SPEECH_REGION` | `eastus` | Builds `https://{region}.tts.speech.microsoft.com/cognitiveservices/v1`. |
| `AZURE_VOICE_FEMALE` | `ar-MA-MounaNeural` | Voice for `voice: "female"`. |
| `AZURE_VOICE_MALE` | `ar-MA-JamalNeural` | Voice for `voice: "male"`. |
| `LOCAL_TTS_URL` | `http://localhost:8020` | Golha server base URL (trailing `/` removed). Compose sets it to `http://tts:8020`. |
| `LOCAL_TTS_TEMPERATURE` | `0.1` | Golha sampling temperature. Must be in `(0, 2]`, otherwise the default is used. It is kept low so the same text sounds the same each time (Golha's own default, 0.8, varies a lot). |
| `HF_TOKEN` | — | Only for the `tts` container, for Hugging Face downloads. |

Derived helpers on `Config`:

```go
HasLLM()      = OpenAI.APIKey != ""
HasCloudTTS() = TTSCloudEnabled && Azure.Key != ""
HasLocalTTS() = LocalTTS.URL != ""
HasTTS()      = HasCloudTTS() || HasLocalTTS()
PrimaryTTS()  = "azure" | "local" | "none"   // first provider that will be tried
```

Startup check: if `production` and `!HasLLM() && !HasTTS()`, the server stops
with an error. See §12 for why this check never fires in practice.

---

## 5. Server lifecycle (`main.go`)

1. `cfg := config.Load()`
2. Run the production check (above).
3. `engine := router.New(cfg)`
4. `http.Server{Addr: ":"+Port, Handler: engine, ReadHeaderTimeout: 10s}`.
   No Read, Write, or Idle timeout is set.
5. `ListenAndServe` runs in a goroutine and logs the listen address and providers.
6. On SIGINT/SIGTERM it calls `Shutdown` with a 10 s deadline.

Logs are plain `log.Printf` with a `[ishara-backend]`, `[llm]`, or `[tts]` prefix.
No structured logging and no request logging. Request bodies are never logged,
on purpose.

---

## 6. HTTP layer

### 6.1 Global middleware (in order)

Registered in `router.New`, on a `gin.New()` engine (none of Gin's default
middleware):

1. **Recovery.** Catches panics and returns a JSON 500 `INTERNAL_ERROR`. Prints
   the stack to stderr only in debug mode.
2. **SecurityHeaders.**
   `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
   `Referrer-Policy: no-referrer`, and clears `X-Powered-By` and `Server`.
3. **CORS.**
   - If the `Origin` is on the allowlist (or the list is `*`), it echoes the origin
     back and sets `Vary: Origin`, `Allow-Methods: GET, POST, OPTIONS`,
     `Allow-Headers: Content-Type, Authorization`, `Max-Age: 600`.
   - `OPTIONS` with an origin not on the list → **403**. Any other `OPTIONS` →
     **204**. Preflight requests stop here and never reach the rate limiter.
   - Non-preflight requests from origins not on the list still go through, just
     without CORS headers, so the browser blocks the response.
4. **RateLimit.** Token bucket per client IP: **30 requests per minute, burst 30**
   (`rate = 30/60 per second`). If the limit is hit → **429** `RATE_LIMITED`.
   Entries idle for more than 5 min are removed every 3 min by a background
   goroutine.

### 6.2 Routes

All routes are under `/api`.

| Method | Path | Extra middleware | Handler |
| --- | --- | --- | --- |
| GET | `/api/health` | — | `handlers.Health(cfg)` |
| POST | `/api/recognize-sign` | — (does its own strict validation) | `handlers.RecognizeSign()` |
| POST | `/api/translate-and-speak` | `PrivacyGuard()` | `handlers.TranslateAndSpeak(cfg)` |

### 6.3 Error envelope

Every error has this shape:

```json
{ "error": { "code": "MACHINE_CODE", "message": "Human readable.", "details": {} } }
```

`details` is left out when empty. Handlers return `*apperr.Error{Status, Code,
Message, Details}`. `middleware.RespondError` wraps any other error as a 500
`INTERNAL_ERROR` and aborts the request.

Full list of error codes:

| HTTP | Code | Where |
| --- | --- | --- |
| 400 | `INVALID_BODY` | body could not be read, or is empty |
| 400 | `INVALID_JSON` | body is not JSON, or has the wrong shape |
| 400 | `UNEXPECTED_FIELDS` | an unknown key in the body |
| 400 | `PRIVACY_VIOLATION` | a translate body key contains a forbidden fragment (§7.1) |
| 400 | `INVALID_GLOSSES` | `glosses` is missing or not an array of strings |
| 400 | `EMPTY_GLOSSES` | `glosses` is `[]` |
| 400 | `TOO_MANY_GLOSSES` | more than 64 glosses |
| 400 | `EMPTY_GLOSS` | a gloss is blank after trimming |
| 400 | `GLOSS_TOO_LONG` | a gloss is longer than 48 runes |
| 400 | `INVALID_GLOSS` | a gloss has characters outside the allowed set |
| 400 | `INVALID_VOICE` | `voice` is not `"female"` or `"male"` |
| 400 | `INVALID_POINTS` | recognize: not exactly 21 points, a missing x/y/z, NaN, or \|v\| > 10 |
| 413 | `PAYLOAD_TOO_LARGE` | body over the limit (16 KB translate, 4 KB recognize) |
| 429 | `RATE_LIMITED` | rate limiter |
| 500 | `INTERNAL_ERROR` | panic or an unexpected error |

Upstream provider failures **never** become HTTP errors. They are logged, the
service falls back, and the `used` flags in the response show what happened.
(`apperr.Upstream` → 502 exists but nothing calls it.)

---

## 7. Endpoints

### 7.1 `POST /api/translate-and-speak`

**Request**

```json
{ "glosses": ["HELLO", "how are you"], "voice": "female" }
```

`PrivacyGuard` validation, in this order:

1. Body capped at **16 KB** (`http.MaxBytesReader`). Over the cap → 413. Empty → `INVALID_BODY`.
2. Must parse as a JSON **object** (`map[string]json.RawMessage`), otherwise `INVALID_JSON`.
3. **Privacy check on key names.** Each top-level key is lowercased and checked for
   any of these fragments: `image img video frame landmark pose hand pixel canvas
   screenshot photo camera media blob base64 tensor mask skeleton keypoint
   stream`. A match → `PRIVACY_VIOLATION`, and the message names the field. This
   check runs **before** the allowlist check, so `{"glosses":[...],"imageData":"…"}`
   gives `PRIVACY_VIOLATION`, not `UNEXPECTED_FIELDS`.
4. Key allowlist: only `glosses` and `voice`. Anything else → `UNEXPECTED_FIELDS`.
5. `glosses` is required and must be `[]string` with 1–64 items. Each item is:
   trimmed; must not be empty; at most **48 runes**; must match
   `^[\p{L}\p{N}\s'’\-]+$` (letters, digits, whitespace, `'`, `’`, `-` in any
   script); then **uppercased**.
6. `voice` is optional, `"female"` (default) or `"male"`.
7. The normalized `glosses` and `voice` are stored in the Gin context (`c.Set`),
   and the handler reads them from there. The body is never decoded again.

**Handler flow**

```go
llmResult := llm.Compose(glosses, cfg)           // never fails, always returns text
ttsResult := tts.Synthesize(llmResult.Text, voice, cfg)  // never fails, audio may be nil
```

**Response 200**

```json
{
  "text": "مرحبا كيفاش نتا",
  "voice": "female",
  "audioBase64": "SUQzBAAAAA…" ,      // null when no TTS succeeded
  "audioMimeType": "audio/mpeg",      // "audio/mpeg" (Azure) | "audio/wav" (local) | null
  "llm": { "provider": "openai", "used": true },   // provider: openai | none
  "tts": { "provider": "azure",  "used": true }    // provider: azure | local | none
}
```

### 7.2 `POST /api/recognize-sign`

**Request**: exactly 21 points in MediaPipe Hands order
(0 wrist · 1–4 thumb · 5–8 index · 9–12 middle · 13–16 ring · 17–20 pinky).

```json
{ "points": [ { "x": 0.42, "y": 0.61, "z": -0.03 }, … 21 total ] }
```

Validation (done by hand in the handler, not by Gin binding):

- Body capped at **4 KB** → 413.
- `json.Decoder` with `DisallowUnknownFields`. An unknown field → `UNEXPECTED_FIELDS`
  (found by checking the error string for the `json: unknown field` prefix). Any
  other decode error → `INVALID_JSON`.
- `len(points) == 21`. Each of x, y, z must be present (they are pointer fields),
  not NaN, and `|v| ≤ 10`. Otherwise → `INVALID_POINTS`.
- This route does **not** use `PrivacyGuard` (its key is `points`, and the
  privacy guard would reject `hand`/`landmark` keys anyway).

**Response 200**

```json
{
  "gloss": "HELLO",
  "confidence": 0.91,
  "candidates": [ { "gloss": "HELLO", "confidence": 0.91 }, … up to 3 ],
  "fingers": { "thumb": 0.98, "index": 1, "middle": 1, "ring": 0.97, "pinky": 0.99, "pinch": 0 }
}
```

Finger values are rounded to 3 decimals. The algorithm is in §8.

### 7.3 `GET /api/health`

```json
{ "status": "ok", "providers": { "llm": "openai" | "none", "tts": "azure" | "local" | "none" } }
```

`tts` is `PrimaryTTS()`, the provider that is *tried first*. It does not mean the
provider is reachable. Health does not call any upstream. The Docker healthcheck
uses this endpoint.

---

## 8. Sign recognizer (`internal/sign`)

A small deterministic classifier for **static handshapes in a single frame**. No
ML model, no training, and it does not look at motion over time.

### 8.1 Features

```
palm = |p0 − p9|                  (wrist → middle MCP; 1 if zero)  → scale invariance
angle(a,b,c) = angle at b in degrees (180 if a side has zero length)
straightness(deg, lo, hi) = clamp01((deg − lo)/(hi − lo))
```

- **Long fingers** (index, middle, ring, pinky; bases 5, 9, 13, 17):
  `ext = ( straightness(∠MCP-PIP-DIP, 90, 165) + straightness(∠PIP-DIP-TIP, 110, 170) ) / 2`
- **Thumb**: `ip = straightness(∠p2-p3-p4, 120, 170)`,
  `away = clamp01((|p4 − p5|/palm − 0.35) / 0.45)`, `ext = (ip + away)/2`
- **Pinch**: `clamp01(1 − (|p4 − p8|/palm − 0.1) / 0.3)`. 1 = thumb tip touching index tip.

### 8.2 Templates

`[thumb, index, middle, ring, pinky]`, with pinch only where it is used:

| Gloss | Extension | Pinch |
| --- | --- | --- |
| HELLO | 1 1 1 1 1 | ignored |
| ONE | 0 1 0 0 0 | ignored |
| TWO | 0 1 1 0 0 | ignored |
| THREE | 1 1 1 0 0 | ignored |
| FOUR | 0 1 1 1 1 | ignored |
| GOOD | 1 0 0 0 0 | 0 |
| NO | 0 0 0 0 0 | ignored |
| OK | 0.5 0.3 1 1 1 | 1 |
| CALL | 1 0 0 0 1 | ignored |
| LOVE | 1 1 0 0 1 | ignored |

This is a placeholder vocabulary (mostly ASL/number shapes), not real LSM yet.

### 8.3 Scoring

For each template: `d = mean squared difference` over the 5 fingers, plus pinch
when it is used (dividing by 5 or 6). Then `logit = −d / T` with **T = 0.08**,
softmax (subtracting the max logit for numerical stability), round each
probability to 3 decimals, and stable-sort in descending order. The handler
returns the top 3.

---

## 9. LLM composition (`internal/llm`)

- If there is no key → `FallbackConcatenation`: `strings.Join(glosses, " ")`, giving `{provider:"none", used:false}`.
- Otherwise a `POST https://api.openai.com/v1/chat/completions` with
  `model=cfg.OpenAI.Model, temperature=0.2, max_tokens=120`, a 20 s client timeout, and
  - system prompt:

    ```
    You are a translation engine for Moroccan Sign Language (LSM).
    You receive an ordered list of glosses (uppercase tokens) representing signs.
    Produce ONE natural, grammatically fluent Moroccan Darija sentence written in Arabic script.
    Rules:
    - Respect the order of the glosses as the intended meaning.
    - Add only the minimal function words needed for fluent Darija.
    - Do not translate literally word-by-word if it sounds unnatural.
    - Output ONLY the final Darija sentence in Arabic script. No explanations, no glosses, no quotes.
    ```
  - user message: the glosses joined with spaces.
- Any error (network, non-200, no choices, empty content) is logged and falls back to concatenation.
- The output text is used as it comes back (only trimmed). It is not checked.

---

## 10. Text-to-speech (`internal/tts`)

### 10.1 Orchestration

```
Synthesize(text, voice, cfg):
  if HasCloudTTS():   try Azure  → success: return
                      failure: log "[tts] azure failed, trying local"
  if HasLocalTTS():   try Golha  → success: return
                      failure: log "[tts] local failed, returning text only"
  return {audio: nil, mime: nil, provider: "none", used: false}
```

### 10.2 Azure provider

- `POST https://{region}.tts.speech.microsoft.com/cognitiveservices/v1`, 20 s timeout.
- Headers: `Ocp-Apim-Subscription-Key`, `Content-Type: application/ssml+xml`,
  `X-Microsoft-OutputFormat: audio-24khz-48kbitrate-mono-mp3`, `User-Agent: ishara-backend`.
- Body:
  `<speak version='1.0' xml:lang='ar-MA'><voice xml:lang='ar-MA' name='{voice}'>{xml-escaped text}</voice></speak>`
- Voice: `male` → `AZURE_VOICE_MALE`, anything else → `AZURE_VOICE_FEMALE`.
- A non-200 response or an empty body counts as failure.
- Output: base64 MP3, `audio/mpeg`.

### 10.3 Local Golha provider

The Golha server is a separate Python process (`tts_server.py` from the HF repo
`Oussamamaat/golha-darija-tts`). The Go client:

1. `POST {LOCAL_TTS_URL}/prepare` with `{"text": "..."}` → `{"parts":[{"text","language_id"}, …]}`.
   Golha normalizes the text (expands numbers, tags French segments) and splits it into sentences.
2. For each part with non-empty text: `POST {LOCAL_TTS_URL}/synth` with
   `{"text", "language_id", "temperature": LOCAL_TTS_TEMPERATURE}` → raw WAV bytes.
3. **Concatenate the WAVs** in Go: parse each RIFF file, take the `fmt ` and `data`
   chunks (word-aligned walk), require every part to have the same `fmt ` bytes, then write
   a new header `RIFF | size | WAVE | fmt  | len | fmt | data | len | pcm`.
4. Output: base64 WAV, `audio/wav`.

- Timeout is 120 s per HTTP call (GPU generation is slow). Non-200 responses keep up to 512 bytes of the error body for the log.
- **The `voice` parameter is ignored.** Golha has only one voice.

### 10.4 Golha container (`tts/golha`)

- `python:3.12-slim` with `ffmpeg` and `libsndfile1`. torch/torchaudio 2.6.0 and torchvision 0.21.0 from the `cu126` index, plus `huggingface_hub` and `hf_transfer`.
- At build time it pulls `requirements.txt` from the HF repo and pip-installs it (this pins `transformers==4.46.3`, which Golha's CUDA-graph decoding needs).
- `entrypoint.sh` on first boot downloads the LoRA repo into `/models/golha` and the
  Chatterbox base (`t3_mtl23ls_v2.safetensors`, about 3 GB) with `fetch_base_model.py`. Later boots reuse the
  `golha-models` volume. Then it runs `python tts_server.py --host 0.0.0.0 --port 8020`.
- Health: `GET /health` → `{"ready": true}`. The compose healthcheck has `start_period: 15m`.
- Needs an NVIDIA GPU and the NVIDIA Container Toolkit. **License: CC-BY-NC-4.0, for demo and non-commercial use only.**

Background research on local Darija TTS options is in `reports/Small local TTS for Darija.md`.

---

## 11. Testing

Run with `make test` (`go test ./...`). CI runs `go test ./... -count=1 -race`.

| Package | What is covered |
| --- | --- |
| `config` | defaults, overrides, invalid port fallback, `TTS_CLOUD_ENABLED` parsing, temperature bounds |
| `router` | health; translate fallback without providers; gloss trim and uppercase; every invalid-request code; CORS allow/deny/preflight; rate limit 429; recognize handshapes; **recognize response matches the generated spec** (reads the gitignored `openapi.yaml`, via yaml.v3); recognize input validation |
| `sign` | known handshapes are recognized; confidences sum to 1; each template matches itself |
| `llm` | fallback concatenation; compose without a provider |
| `tts` | no provider → text only; voice resolution; local-only mode; local failure → text only; WAV format mismatch is rejected; Azure failure → local fallback; temperature is sent to Golha (with an `httptest` fake Golha) |

Upstreams are faked with `httptest.Server`. No test calls the real OpenAI or Azure.

`TestRecognizeSignResponseMatchesSpec` reads `../../openapi.yaml`, so on a fresh clone run
`make docs` before `make test`, or that test fails. (CI runs `make verify-spec` first.)

---

## 12. API contract pipeline

```
// @Summary … annotations in main.go + internal/handlers + types tags
   │ make swagger   swag init -g main.go -d ./,internal --parseInternal -o docs --ot json,yaml
   ▼
docs/swagger.{json,yaml}   (Swagger 2.0, COMMITTED)
   │ make openapi   npx swagger2openapi docs/swagger.json -o openapi.yaml --yaml
   ▼
openapi.yaml               (OpenAPI 3.0, gitignored)
   │ make verify-spec  → Spectral lint (fail on error) + fail if `git diff docs/` is non-empty
   ▼
CI on push to main → force-push openapi.yaml to orphan `spec` branch
                   → optional repository_dispatch "openapi-updated" to Hackagooners/Ishara-Frontend
                     (needs the FRONTEND_DISPATCH_TOKEN secret)
```

The frontend reads the spec through the authenticated GitHub Contents API
(`/repos/Hackagooners/Ishara-Backend/contents/openapi.yaml?ref=spec`, token in
`BACKEND_SPEC_TOKEN`) and generates `schema.d.ts` with openapi-typescript. The full
ownership and breaking-change rules are in `CONTRACT.md`.

Annotation details that matter for the generated spec:

- `example`, `enums`, `minimum`, `maximum`, and `format` struct tags in `internal/types` feed into the schema.
- `binding:"required"` makes fields required in the spec. Request decoding does **not** use these tags. Validation is done by hand.
- `extensions:"x-nullable"` on `audioBase64` and `audioMimeType` makes them nullable.

CI job steps: checkout → Go (from `go.mod`) → Node 20 → install swag v1.16.4 →
`make verify-spec` → `go build ./...` → `go test -race` → publish (main only) → dispatch (main only).

---

## 13. Deployment

**API image** (`Dockerfile`): built with `CGO_ENABLED=0 go build -trimpath -ldflags="-s -w"`.
The runtime image is `alpine:3.20` with `ca-certificates` (for HTTPS to OpenAI and Azure) and `wget`
(for the healthcheck). It runs as user `app` (uid 10001) and exposes 8787.

**Compose**:

```bash
docker compose up -d                  # api only
docker compose --profile tts up -d    # api + Golha on GPU
```

- `api`: port 8787, env passed through with defaults, `LOCAL_TTS_URL` fixed to `http://tts:8020`,
  healthcheck `wget -qO- http://localhost:8787/api/health` every 30 s.
- `tts`: port 8020, `golha-models` volume, reserves 1 NVIDIA GPU, readiness is checked with a Python one-liner on `/health`.

`.dockerignore` excludes `.git`, `.env*` (but keeps `.env.example`), `*.md`, and build and IDE folders.

---

## 14. Known issues and quirks (fix these in the rewrite)

These come from reading the current code. Each one is something to change on
purpose or keep on purpose, not copy by accident.

1. **Local TTS cannot be turned off.** `getenv` treats an empty value as unset, so
   `LOCAL_TTS_URL=` falls back to `http://localhost:8020`. `.env.example` says
   "leave empty to disable", but that does not work. As a result `HasLocalTTS()` and
   `HasTTS()` are always true, so the production "needs at least one provider" check in
   `main.go` never fires, and `/health` reports `tts: "local"` even when nothing is
   listening there.
2. **The startup log is wrong.** It prints `tts: azure` whenever `HasTTS()` is true, even when the
   provider actually used is local, or Azure is turned off.
3. **The rate limiter mangles IPv6 addresses.** `splitRemoteIP(c.ClientIP())` cuts at the last `:`, but
   `ClientIP()` already has no port. `::1` becomes `:`, and `2001:db8::1` becomes `2001:db8:`,
   so different IPv6 clients can end up sharing one bucket.
4. **Gin trusts every proxy by default.** `SetTrustedProxies` is never called, so any client can set
   `X-Forwarded-For` to pick a new IP and get around the rate limit.
5. **The audio format is described wrongly.** The API description says "base64 MP3", but the local
   provider returns `audio/wav`. Clients have to read `audioMimeType`.
6. **The privacy description contradicts `/recognize-sign`.** The top-level description says
   landmark/hand data is rejected, but `/recognize-sign` accepts hand landmarks by design
   (they stay in memory). The rule should be "no media; hand points only on the recognize
   endpoint, never stored".
7. **No request-context propagation.** Upstream calls use `http.NewRequest` without the
   request's context. If the client disconnects, the work keeps going. The worst-case latency is
   about 20 s (LLM) + 20 s (Azure) + 120 s × N parts (Golha). The server also has no
   `WriteTimeout`.
8. **LLM output is not checked.** Whatever the model returns is sent to TTS and to the client.
   The gloss character set limits prompt injection, but there is no check that the
   output is Arabic script, one sentence, or a sensible length.
9. **Dead or duplicate code.** The gloss rune loop repeats the regex check; `_ = index`;
   `apperr.Upstream` and `BadRequestDetails` are unused; the `binding` tags are never enforced at
   runtime; `RateLimit`'s parameters are called `requestsPerWindow`, but the window is fixed at 60 s.
10. **Headers are emptied instead of removed.** `X-Powered-By` and `Server` are set to `""`
    instead of being deleted.
11. **The CORS default is permissive.** If `ALLOWED_ORIGINS` is unset the default is `*`. A safer default
    would be "no origins allowed" outside development.
12. **CI comment is out of date.** The workflow mentions a `raw.githubusercontent.com` URL, but the
    repo is private and consumers must use the Contents API.
13. **Tests depend on a build artifact.** The router spec test fails without a locally
    generated `openapi.yaml`. Either commit it, generate it inside the test, or skip the test when the file is missing.
14. **`NODE_ENV`** is left over from an earlier Node version. Consider `APP_ENV`/`ENV`.
15. **The recognizer is a placeholder.** It handles static handshapes only, its vocabulary is ASL-like, it
    works on one frame, and it has no handedness or orientation features. Real LSM needs
    sequence models over many frames and real data.
16. **The local TTS licence (CC-BY-NC-4.0)** rules out commercial use of Golha. See the TTS
    report for permissive alternatives (e.g. a SILMA-TTS or Chatterbox-MIT Darija LoRA).

---

## 15. Behavior a rewrite must keep (acceptance checklist)

- [ ] `GET /api/health` → `{status:"ok", providers:{llm, tts}}`.
- [ ] `POST /api/translate-and-speak` gives exactly the validation codes in §6.3, in the order in §7.1
      (privacy before the allowlist), with glosses trimmed and uppercased, a 16 KB limit, 64 glosses, and 48 runes per gloss.
- [ ] Translate never returns 5xx because of a provider: it falls back to concatenation and text-only,
      and the `used` flags and `provider` names are correct.
- [ ] TTS order is Azure (if enabled and keyed) → local → none. Azure output is MP3, local output is a single merged WAV.
- [ ] `POST /api/recognize-sign`: exactly 21 points, `|v| ≤ 10`, 4 KB limit, unknown fields rejected,
      top-3 candidates whose confidences (over all templates) sum to about 1, and finger values rounded to 3 decimals.
- [ ] The error envelope `{error:{code,message,details?}}` is used for every non-2xx response, including 429 and panics.
- [ ] CORS allowlist with a 403 on preflight from an origin not on the list; security headers; 30 req/min per IP.
- [ ] Hand points and glosses are never logged or stored.
- [ ] The OpenAPI 3.0 spec is generated from code, linted, checked for drift in CI, and published to the `spec` branch,
      and the field names and nullability stay the same (`audioBase64`, `audioMimeType` can be null) so the frontend keeps working.
