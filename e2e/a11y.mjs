// Accessibility audit of the running app with axe-core (WCAG 2.1 A/AA rules).
//   node a11y.mjs          URL / CHROME / PROFILE as for drive.mjs; FAIL_ON=serious,critical
import fs from 'node:fs'
import { createRequire } from 'node:module'
import puppeteer from 'puppeteer-core'

const URL_ = process.env.URL ?? 'http://localhost:8787/'
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const b = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--unsafely-treat-insecure-origin-as-secure=${URL_.replace(/\/$/, '')}`],
})
const p = await b.newPage()
await p.setViewport({ width: 412, height: 915 })
const failOn = (process.env.FAIL_ON ?? '').split(',').filter(Boolean)
let failed = 0

async function audit(label, prepare) {
  await p.goto(URL_, { waitUntil: 'load' })
  await p.waitForFunction(() => document.querySelector('nav'), { timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1500))
  if (prepare) await prepare()
  await p.addScriptTag({ content: axeSource })
  const res = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }))
  console.log(`\n== ${label}: ${res.violations.length} rule(s) violated`)
  for (const v of res.violations) {
    console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length})`)
    for (const n of v.nodes.slice(0, 3)) console.log(`      ${n.target.join(' ')} :: ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`)
    if (failOn.includes(v.impact)) failed++
  }
}

const click = (t) => p.evaluate((t) => [...document.querySelectorAll('button')].find((x) => x.innerText.includes(t))?.click(), t)
await audit('conversation (fr)')
await audit('conversation + picker (fr)', () => click('Choisir'))
await audit('conversation with messages (fr)', async () => {
  await click('Choisir')
  await p.evaluate(() => document.querySelector('.grid-cols-3 button')?.click())
  await click('Dire')
  await p.waitForFunction(() => document.querySelectorAll('li').length > 0, { timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1500))
})
await audit('teach (fr)', () => click('Apprendre'))
await audit('settings (fr)', () => p.evaluate(() => document.querySelector('header button[aria-label]')?.click()))
await audit('conversation (ar)', async () => {
  await click('العربية')
  await new Promise((r) => setTimeout(r, 500))
})
await b.close()
if (failed) {
  console.error(`\n${failed} violation(s) at level ${failOn.join('/')}`)
  process.exit(1)
}
