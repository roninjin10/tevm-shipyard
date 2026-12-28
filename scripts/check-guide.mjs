import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const proc = spawn(process.execPath, ['scripts/serve.mjs','4173'], {
  stdio:'inherit', env:{...process.env, PORT:'4173', HOST:'127.0.0.1', BUILT:'1'}
})
const url = 'http://127.0.0.1:4173/'
let browser
try {
  for (let retry = 0; retry < 100; retry++) {
    if (proc.exitCode !== null) throw Error('Local server stopped')
    if (await fetch(url).then(r => r.ok, () => false)) break
    await delay(100)
  }
  browser = await chromium.launch({args:['--no-sandbox']})
  for (const width of [390,1366]) {
    const p = await browser.newPage({viewport:{width,height:844},hasTouch:width===390})
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.goto(url)
    const guide = p.locator('[data-guide]')
    const field = guide.locator('input')
    await p.waitForSelector('[data-act=compare]')
    await p.waitForFunction(() => [...document.querySelectorAll('button:enabled')].some(b => b.getClientRects().length))
    await p.evaluate(() => document.fonts.ready)
    await p.waitForFunction(() => {
      const tab = document.querySelector('[data-guide]').shadowRoot.querySelector('#launch').getBoundingClientRect()
      return [...document.querySelectorAll('button, input, select, a[href], .money')].every(node => {
        const r = node.getBoundingClientRect()
        return !r.width || !r.height || r.right <= tab.left || r.left >= tab.right ||
          r.bottom <= tab.top || r.top >= tab.bottom
      })
    }, null, {timeout:8000})
    if (width === 390) await guide.locator('#launch').tap()
    else await p.keyboard.press('Control+k')
    await field.waitFor({timeout:8000})
    assert.equal(await guide.locator('li').count(),3)
    await field.fill('zzzz-no-match-34042')
    assert.match(await guide.locator('output').innerText(), /No matches/)
    await field.fill('')
    const first = guide.locator('section button').first()
    const label = await first.innerText({timeout:5000})
    await field.fill(label.slice(0,8))
    await field.press('ArrowDown')
    assert.ok(await first.evaluate(el => el.matches(':focus')))
    await p.keyboard.press('Enter')
    await guide.locator('dialog').waitFor({state:'hidden'})
    assert.ok(await p.evaluate(() => !document.activeElement.matches('body,[data-guide]')))
    await guide.locator('#launch').click()
    await p.keyboard.press('Escape')
    await guide.locator('dialog').waitFor({state:'hidden'})
    assert.deepEqual(errors, [])
    console.log('Field guide navigation passed at ' + width + 'px')
    await p.close()
  }
} finally {
  proc.kill()
  await browser?.close()
}
