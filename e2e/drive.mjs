// Drives the deployed (or local) app in headless Chrome with a fake camera and microphone.
//   node drive.mjs <camera.y4m> teach <GLOSS>   record 3 s of samples for a sign
//   node drive.mjs <camera.y4m> recognize       hold the sign, print the overlay and the chips
//   node drive.mjs <camera.y4m> say             recognise, then Dire; print the history
//   MIC=<speech.wav> node drive.mjs <camera.y4m> listen   mic → transcript (+ French)
//   (SPEECH_LANG=fr picks « Français » for the hearing person first)
// Env: URL (default http://localhost:8787/), PROFILE (Chrome profile dir, keeps the taught signs),
//      EXPECT / REJECT (exit code 1 unless the output contains / does not contain this text; CI).
import puppeteer from 'puppeteer-core'

const [video, action, gloss] = process.argv.slice(2)
const URL_ = process.env.URL ?? 'http://localhost:8787/'
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome-stable'
const b = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  userDataDir: process.env.PROFILE ?? new URL('./.profile', import.meta.url).pathname,
  args: [
    '--no-sandbox',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-video-capture=${video}`,
    ...(process.env.MIC ? [`--use-file-for-fake-audio-capture=${process.env.MIC}`] : []),
    `--unsafely-treat-insecure-origin-as-secure=${URL_.replace(/\/$/, '')}`,
    '--autoplay-policy=no-user-gesture-required',
  ],
})
const p = await b.newPage()
await p.setViewport({ width: 412, height: 915 })
p.on('dialog', async (d) => { console.log('DIALOG', d.message()); await d.dismiss() })
p.on('pageerror', (e) => console.log('pageerror', e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (t) => p.evaluate((t) => {
  const btn = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(t))
  btn?.click()
  return !!btn
}, t)
let output = ''
const report = (...parts) => {
  const line = parts.join(' ')
  output += line + '\n'
  console.log(line)
}
const history = () => p.evaluate(() => [...document.querySelectorAll('li')].map((l) => l.innerText.replace(/\n/g, ' | ')))

await p.goto(URL_, { waitUntil: 'load' })
await p.waitForFunction(() => /Montrez|Aucun signe|Signe inconnu|·/.test(document.body.innerText), { timeout: 180000 }) // first load downloads ~22 MB of model files
await wait(2500)

if (action === 'teach') {
  await click('Apprendre')
  await wait(500)
  await p.evaluate((g) => [...document.querySelectorAll('button')].find((x) => x.innerText.split('\n')[0] === g)?.click(), gloss)
  await wait(300)
  await click('Enregistrer 3 s')
  await wait(5500)
  report('taught:', await p.evaluate((g) => [...document.querySelectorAll('button')].find((x) => x.innerText.split('\n')[0] === g)?.innerText.replace(/\n/g, ' | '), gloss))
} else if (action === 'listen') {
  if (process.env.SPEECH_LANG === 'fr') await click('Français')
  if (process.env.SPEECH_LANG === 'ar') await click('Darija')
  await click('Écouter')
  await wait(3500)
  await click('Terminer')
  await wait(9000)
  report('history:', JSON.stringify(await history()))
} else {
  await wait(4000) // hold the sign
  const label = await p.evaluate(() => document.querySelector('.text-center.text-lg')?.textContent)
  const chips = await p.evaluate(() => [...document.querySelectorAll('.rounded-full.bg-sky-100')].map((c) => c.innerText.replace(/\n/g, ' ')))
  report('overlay:', label, '| chips:', JSON.stringify(chips))
  if (action === 'say') {
    await click('Dire')
    await wait(6000)
    report('history:', JSON.stringify(await history()))
  }
}
await b.close()
if (process.env.EXPECT && !output.includes(process.env.EXPECT)) {
  console.error(`expected output to contain ${JSON.stringify(process.env.EXPECT)}`)
  process.exit(1)
}
if (process.env.REJECT && output.includes(process.env.REJECT)) {
  console.error(`output must not contain ${JSON.stringify(process.env.REJECT)}`)
  process.exit(1)
}
