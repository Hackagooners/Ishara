# Ishara: presentation scripts, Q&A and demo runbook

Rules from the opening ceremony: preliminary round **3 min pitch + 1 min Q&A**, final
round (5 finalists) **5 min pitch + 2 min Q&A**, order drawn live, all three members
present. Submission by **Sunday 12:00 PM**: GitHub link + presentation as a **PDF or
PowerPoint file** (not a link). The jury also reviews the repository's design and architecture.

Open a deck in a browser (`pitch-3min.html`, `demo-5min.html`): ← → to move, **F** for
fullscreen, **N** to show the speaker notes of the current slide, **T** to start a rehearsal
timer (amber in the last 30 s, red when over time). Neither appears in the PDF.
The PDFs are the same slides. `cheat-sheet.pdf` fits all of this on one A4 page to keep at hand.

## How the slides map to the judging (4 × 25 points)

| Criterion | 3-min slides | 5-min slides |
| --- | --- | --- |
| Innovation and theme alignment | 2 Who is left out, 3 What stands in the way, 4 What we built | 2, 3, 6 Recognition without a dataset |
| Problem-solving and business viability | 2, 3, 6 Why it will succeed | 2, 9 Why it will succeed |
| Technical execution and engineering | 5 Proof, not just a pitch | 4 Live demo, 5 Architecture, 6, 7 Engineering |
| Design, accessibility and pitch | 4 | 4, 8 Designed for inclusion |

---

## 3-minute preliminary pitch (`pitch-3min.html`, 6 slides)

| Time | Slide | Say |
| --- | --- | --- |
| 0:00 | 1 · Ishara | Imagine walking into a pharmacy, sick, and nobody understands you. For deaf Moroccans that is every day. We are team bits, and this is Ishara, "sign": one phone between a deaf person who signs LSM and a hearing person who speaks Darija. |
| 0:25 | 2 · Who is left out? | Around 200 000 Moroccans live with some degree of deafness. Interpreters are rare and never at the counter: pharmacy, doctor, bank, police. These are the people everyday services do not reach. |
| 0:50 | 3 · What stands in the way? | Language: sign language has its own grammar and the pharmacist speaks Darija. Access: interpreters are rare and costly. Writing: Darija has no standard spelling, so notes are slow and exclude many. |
| 1:15 | 4 · What we built | One phone, two directions. Signs become a spoken Darija sentence; the answer comes back as text in Darija and French. No interpreter, no typing, nothing to install for the pharmacist. |
| 1:45 | 5 · Proof, not just a pitch | **10-second live mini-demo**: sign أنا and مريض, tap **Dire**, the phone speaks. Then: built this weekend: Android app, GPU server with Darija voice and speech recognition, 45 tests, an end-to-end test on every change; ~2 s from the last sign to the voice. |
| 2:25 | 6 · Why it will succeed | Feasible today on one consumer GPU, no per-minute interpreter cost. Private: no video leaves the phone. Personal: any signer teaches a sign in 3 s. First users: pharmacies, hospitals, administrations, with deaf associations. Select us, and we will show you a live conversation. |

If the mini-demo misbehaves, say "we will show it in full in the final" and move on; the slide carries the proof.

## 5-minute final pitch (`demo-5min.html`, 10 slides)

| Time | Slide | Say / do |
| --- | --- | --- |
| 0:00 | 1 · Ishara | Thank you for selecting us. Today we will not describe Ishara, we will show it. |
| 0:10 | 2 · Who is left out? | The pharmacy scene; ~200 000 deaf Moroccans; few interpreters; no standard spelling for Darija. |
| 0:35 | 3 · What we built | Both sides on one phone. Let us show you. |
| 0:55 | 4 · **Live demo** | See the runbook below (80 s). |
| 2:15 | 5 · Design and architecture | Phone: hand tracking + recognition, no image uploaded. DeepSeek writes Darija + French, validated, with a fallback. Golha voice and Darija Whisper on our RTX 3060. React + Capacitor, FastAPI, docker compose. |
| 2:45 | 6 · Recognition without a dataset | No public LSM dataset, so: normalise the pose into 70 numbers, match against the signer's own 3-second recordings, hold 0.7 s to confirm. Honest limit: static hand shapes; next, sequence models for signs in motion. |
| 3:15 | 7 · Engineering | 0.8 s / 0.9 s / 0.5 s, 10 of 12 GB; 45 tests and 4 CI jobs on every PR (backend, frontend, APK, end-to-end run in Chrome with hand photos as the camera); architecture documented in the repo. |
| 3:45 | 8 · Designed for inclusion | Readable by both sides (FR/AR, Darija + French), adapts to the signer (variants, limited mobility), never a dead end (picker, phone voice), private. |
| 4:15 | 9 · Why it will succeed | Free for deaf users; institutions pay for a counter tablet, cheaper than an on-call interpreter; low running cost; pilot → shared LSM dataset → signs in motion. |
| 4:45 | 10 · Close | Every counter can understand sign language. Thank you; questions welcome. |

### Live demo runbook (slide 4)

Two people: the **signer** holds the phone (front camera), the **pharmacist** stands next to them.

1. Signer signs **أنا · مريض · بغيت · الطبيب** (ANA, MRID, BGHIT, TBIB), holding each sign until
   the bar under the camera fills. Tap **Dire**: the phone says the Darija sentence and shows the French.
2. Pharmacist taps **🎤 Écouter l'interlocuteur**, says *«واخا، غادي نعطيك الدوا دابا»* ("OK, I'll give you the medicine now"; short everyday phrases transcribe best), taps **Terminer**.
   The text appears large in the history.
3. If there is time: **Apprendre les signes** → a sign with 0 samples → **Enregistrer 3 s** →
   **Conversation** → the new sign is recognised.

Backups, in order: a missed sign → **Choisir un signe**; slow server voice → the phone's own voice
speaks; nothing works → play `ishara-demo.mp4` from the latest release (a recorded video is accepted).

---

## Q&A preparation

**Is this real LSM?** The app recognises whatever signs the signer records. We demo with
signs we recorded ourselves; real LSM vocabulary needs to be recorded with deaf signers,
which is the first step of our pilot.

**Why not train a deep model?** There is no public LSM dataset. k-nearest neighbours on a
normalised pose works from three seconds of recordings, adapts to each person, and runs in
under a millisecond on the phone. When a shared dataset exists, a trained model can replace
the matcher without changing anything else.

**What about signs with movement?** Today we handle static hand shapes with one hand. The
next step is a sequence model over the landmark stream (the same 21 points per frame), plus
two-hand support.

**What does the language model add?** Sign languages have their own grammar; a list of signs
is not a sentence. DeepSeek adds the small words and word order that make it natural Darija,
plus French. Its output is validated (Arabic script, length, JSON) and falls back to the
plain meanings if anything is wrong, so a model failure never blocks the conversation.

**Privacy?** No camera image leaves the phone: only sign names, the sentence and a short
voice clip are sent, over a private network. The server stores nothing.

**What does it cost to run?** One consumer GPU (RTX 3060, 12 GB) runs the voice and the speech
recognition for the demo; the language model is paid per use and costs very little per sentence.
No per-minute fees.

**Who pays?** Free for deaf users. Pharmacies, hospitals and administrations pay for a tablet
at the counter, which is cheaper than an on-call interpreter.

**What if the person at the counter speaks French?** The switch next to the mic sets
Darija or French; French is transcribed as French (tested word for word), Darija also gets
a French translation.

**Does it work offline?** Hand tracking and sign recognition do. Sentence building, voice and
transcription need the server today; smaller on-phone models are on the roadmap. If the server
voice fails, the phone's own voice speaks.

**How accurate is the Darija speech recognition?** We use a Whisper large model fine-tuned on
Darija. On 8 pharmacy-style phrases spoken by our synthetic Darija voice, the character error rate
is about 22 %: most sentences come back usable, a few words are misheard. We measured it with a
script in the repo and can rerun it on real recordings. The transcript and its French are shown,
so the signer sees what was understood.

**Licences?** Golha's Darija voice is CC-BY-NC (non-commercial), fine for a demo; a commercial
product needs a licensed Darija voice. The speech-recognition model and MediaPipe are Apache-2.0.

---

## Recorded demo video

`ishara-demo.mp4` (43 s, 1080p, on the v0.3.1 release) is a recording of the deployed app, with
captions: the signer signs أنا · مريض · الطبيب, **Dire** speaks "أنا مريض، بغيت الطبيب", the pharmacist
answers "واخا، غادي نعطيك الدوا دابا", the answer appears in Darija and French, then full screen.
Its inputs are simulated (sample hand photos as the camera, synthesised Darija as the microphone)
and the video says so. If there is time in the morning, also screen-record a real run on the phone
with your own hands; it is a stronger backup.

## Morning checklist

1. **Server**: from a laptop on the tailnet, `deploy/desktop/check.sh` must print `All good.`
   (it tests health, sentence, voice, transcription and French, with timings). Or at least
   `curl http://100.78.82.98:8787/api/health` must show `"llm":true,"tts":true,"stt":true`. If not, on the desktop:
   `cd ~/Hackaton/Ishara && docker compose up -d`, then wait ~2 minutes for the voice to warm up.
2. **Phone**: install `ishara.apk` from the latest GitHub release (from 0.3.11 on, every APK has
   the same signature, so later updates install over it and keep the recorded signs; an
   older one has to be uninstalled first), turn on the **Tailscale** app
   (same tailnet), open Ishara: the dot next to the title must be green. Amber means the server
   answers but a part is still warming up; ⚙ Réglages shows which (sentences, voice, listening).
3. **Record the signs** (only you can do this): **Apprendre les signes** → for each demo sign
   (ANA, MRID, BGHIT, TBIB, SALAM, SHUKRAN at least) do 2–3 takes of **Enregistrer 3 s** in the
   room's light, moving the hand a little, until each count turns green (40+ samples).
   **Exporter** opens the share sheet: save `model.json` to Drive or send it to yourself.
   **Choosing the hand shapes.** Ishara recognises a still hand shape, one hand. For each demo
   word, record the most recognisable still moment of its LSM sign (for a sign with movement,
   its start or end position), and make sure no two demo words share the same hand shape:
   vary the fingers, not just the position of the hand. Then check in **Conversation** that
   each one is recognised as itself before moving on.
4. **Rehearse** the runbook twice. Hold each sign still until the bar is full; lower the hand
   between two identical signs.
5. Phone volume up, battery charged, screen timeout off. After rehearsing, tap
   **Effacer l'historique** so the jury sees a clean conversation.
6. **The repository is private.** The jury reviews it, so before submitting either make it public
   (Settings → General → Danger zone → Change visibility) or add the jurors' GitHub accounts as
   collaborators. Check the link in a private browser window.
7. **Submit before 12:00**: GitHub link + `pitch-3min.pdf` and `demo-5min.pdf` (files, not links).
