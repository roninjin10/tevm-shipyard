import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'

const {server, url} = await serve()
let browser
try {
  browser = await chromium.launch({args:['--no-sandbox']})
  for (const width of [1366, 390]) {
    const p = await browser.newPage({viewport:{width,height:844}})
    p.setDefaultTimeout(20000)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.goto(url)
    await p.locator('[data-act=compare]').waitFor()
    const checkouts = p.locator('[data-act^="checkout:"]')
    const refunds = p.locator('[data-act^="refund:"]')
    await p.waitForFunction(() => document.querySelectorAll('[data-act^="checkout:"],[data-act^="refund:"]').length === 3)
    await p.click('[data-act=compare]')
    assert.match(await p.innerText('dialog[open]'), /Compare previews/)
    assert.equal(await p.locator('dialog [data-side]').count(), 2)
    await p.keyboard.press('Escape')
    const before = await refunds.count()
    const key = (await checkouts.first().getAttribute('data-act')).split(':')[1]
    await checkouts.first().click()
    await p.locator('[data-act="refund:' + key + '"]').waitFor()
    assert.equal(await refunds.count(), before + 1)
    assert.equal(await checkouts.count(), 2 - before)
    await p.reload()
    await p.locator('[data-act="refund:' + key + '"]').waitFor()
    assert.equal(await refunds.count(), before + 1)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow at ' + width)
    assert.deepEqual(errors, [])
    console.log('Browser journey passed at ' + width + 'px')
    await p.close()
  }
} finally {
  await browser?.close()
  server.close()
}
