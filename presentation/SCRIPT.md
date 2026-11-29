# Ishara: presentation scripts and demo runbook

Open a deck in a browser: `pitch-3min.html` or `demo-5min.html`. Use ← → to move
and **F** for fullscreen. Each slide's speaker text is also in the HTML (`<aside class="notes">`).
The PDFs are the same slides, for a venue laptop without the repo.

---

## 3-minute pitch (`pitch-3min.html`, 6 slides)

| Time | Slide | Say |
| --- | --- | --- |
| 0:00 | 1 · Ishara | Ishara means "sign". It lets a deaf person who signs Moroccan Sign Language and a hearing person who only speaks Darija hold a conversation, through one phone. |
| 0:20 | 2 · The problem | Around 200 000 Moroccans live with some degree of deafness. Interpreters are rare and never at the pharmacy counter. Darija has no standard spelling, so passing notes is slow and excludes many. Today, deaf people depend on gestures, paper or a relative. |
| 0:55 | 3 · Our solution | One phone, two directions. The deaf person signs; each sign is recognised and Ishara speaks a natural Darija sentence. The hearing person answers by talking; the deaf person reads it on screen. |
| 1:30 | 4 · How it works | Hand tracking runs on the phone, so no video is uploaded. The signer teaches each sign in 3 seconds, so it works with their hands and their variant. A language model turns sign order into natural Darija plus French. Open Darija models speak it and transcribe the answer, on one gaming GPU, in about 2 seconds. |
| 2:05 | 5 · Built this weekend | Not a mock-up: an Android app and a live server. About 1 s to build the sentence, under 1 s to speak it, 0.6 s to transcribe the answer. 18 everyday signs, any new one in 3 seconds. |
| 2:35 | 6 · Next | Real LSM data with deaf associations, signs in motion, and start at pharmacies, hospitals and administrations. Select us, and we will show you a live conversation. |

---

## 5-minute finalist presentation (`demo-5min.html`, 10 slides)

| Time | Slide | Say / do |
| --- | --- | --- |
| 0:00 | 1 · Ishara | Thank you for selecting us. Today we will not describe Ishara, we will show it. |
| 0:15 | 2 · A scene | A deaf woman at a pharmacy signs that she is sick and needs a doctor. The pharmacist does not sign, and his Darija answer is lost on her. Gestures, paper, or a relative. At every counter. |
| 0:45 | 3 · The problem | ~200 000 Moroccans with some degree of deafness; few interpreters; LSM only sporadic in media, schools and administrations; Darija has no standard spelling. |
| 1:05 | 4 · Ishara | Both sides on one phone: signs become spoken Darija, spoken Darija becomes text. Let us show you. |
| 1:25 | 5 · **Live demo** | See the runbook below. 90 seconds. |
| 2:55 | 6 · How it works | Hand tracking on the phone; pose normalised and matched against the signer's own recordings; DeepSeek writes Darija + French (checked, with a fallback); Golha Darija voice and a Darija-tuned Whisper on one RTX 3060. |
| 3:30 | 7 · Design choices | Private (no video leaves the phone), personal (teach a sign in 3 s, no dataset needed), grammar handled by the language model, Darija first. |
| 4:00 | 8 · Measured | ~1 s sentence, 0.9 s voice, 0.6 s transcription; 10 of 12 GB GPU memory; 20 MB app. |
| 4:20 | 9 · Limits and next | Today: static hand shapes, one hand, signs taught per signer, needs our server. Next: sequence models and two hands, a shared LSM dataset with deaf associations, smaller models on the phone. |
| 4:45 | 10 · Close | Every counter can understand sign language, starting with pharmacies, hospitals and administrations. Thank you. |

### Live demo runbook (slide 5)

Two people: the **signer** holds the phone (front camera), and the **pharmacist** stands next to them.

1. Signer signs **أنا · مريض · بغيت · الطبيب** (ANA, MRID, BGHIT, TBIB), holding each sign
   until the bar under the camera fills. The chips appear one by one. Tap **Dire**: the phone says
   the Darija sentence and shows the French.
2. Pharmacist taps **🎤 Écouter l'interlocuteur**, says *«الطبيب كاين فالطابق الأول»* ("the doctor is on
   the first floor"), and taps **Terminer**. The text appears large in the history.
3. If there is time: **Apprendre les signes** → pick a sign with 0 samples → **Enregistrer 3 s** →
   back to **Conversation** → the new sign is recognised.

Backup plans, in order:

- A sign is not recognised → **Choisir un signe** and tap it. The rest of the flow is identical.
- The voice takes long → the phone's own voice speaks if the server voice fails.
- The server dot is red → check that Tailscale is on (see the checklist).

---

## Morning checklist (15 minutes)

1. **Server**: `curl http://100.78.82.98:8787/api/health` from any device on the tailnet must
   show `"llm":true,"tts":true,"stt":true`. If not, on the desktop:
   `cd ~/Hackaton/Ishara && docker compose -f docker-compose.yml -f deploy/desktop/compose.yml up -d app`.
   The old stack's `ishara-tts-1` container (Golha) must be running; it provides the voice.
2. **Phone**: install `ishara.apk` from the latest GitHub release. Turn on the **Tailscale** app,
   signed in to the same tailnet. Open Ishara: the dot next to the title must be green.
3. **Record the signs** (the step only you can do): **Apprendre les signes** → for each demo sign
   (ANA, MRID, BGHIT, TBIB, SALAM, SHUKRAN at least) do 2–3 takes of **Enregistrer 3 s** in the
   room's light, moving the hand a little. Then **Exporter** to keep a copy of `model.json`.
4. **Rehearse** the runbook twice. Hold each sign still until the bar is full; lower the hand
   between two identical signs.
5. Phone volume up, battery charged, screen timeout off.
