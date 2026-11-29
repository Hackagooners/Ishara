# End-to-end tests

These scripts drive the real app in headless Chrome. Chrome's fake media devices play a video
file as the camera and a WAV file as the microphone, so the whole chain runs as it does on a
phone: MediaPipe hand tracking, sign teaching and recognition, hold-to-confirm, `/api/translate`,
`/api/speak`, `/api/transcribe` and `/api/french`.

```bash
cd e2e && npm install
./make-inputs.sh                      # sample hand photos → inputs/*.y4m
export URL=http://100.78.82.98:8787/  # the demo server (default: http://localhost:8787/)

node drive.mjs inputs/thumb_up.y4m teach SALAM
node drive.mjs inputs/victory.y4m teach SHUKRAN
node drive.mjs inputs/thumb_up.y4m recognize   # overlay: السلام · bonjour | chips: ["السلام bonjour"]
node drive.mjs inputs/victory.y4m say          # history: ["Signeur | 🔊 | شكرا | merci"]

# microphone: any Darija speech, e.g. a sentence from the server's own voice
curl -s -o inputs/speech.wav -XPOST "$URL/api/speak" -H 'content-type: application/json' \
  -d '{"text":"واخا، غادي نعطيك الدوا دابا."}'
ffmpeg -y -i inputs/speech.wav -af apad=pad_dur=6 -ar 48000 inputs/speech48.wav
MIC=inputs/speech48.wav node drive.mjs inputs/victory.y4m listen
```

Taught signs are kept in the Chrome profile (`.profile`, or `PROFILE=...`). `EXPECT=...` /
`REJECT=...` make a run fail unless its output contains / does not contain a text; the `e2e`
job in CI uses them on every pull request.

`node a11y.mjs` audits the conversation (empty, with the sign picker, and with messages), teach
and settings screens, in French and Arabic, with [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2.1 A/AA and best
practices). CI fails on any violation (`FAIL_ON=minor,moderate,serious,critical`). The first audit
found low-contrast hint texts and mic button, and a missing `main` landmark; all fixed.

What these runs caught before the demo:

- recording a sign saved no samples where WebGL is software-rendered (now uses the CPU path);
- a sign still being held was added again right after **Dire**;
- Arabic was rendered unjoined in some desktop browsers;
- quick taps in the sign picker dropped a sign, and full-rate detection froze the page.
