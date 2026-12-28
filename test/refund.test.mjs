import test from 'node:test'
import assert from 'node:assert/strict'
import { createYard, sample } from '../lib/index.mjs'

test('same store, different refund windows, isolated reset and close', async t => {
  const yard = createYard()
  t.after(() => yard.dispose())
  const [base, change] = await Promise.all(sample.slice(0,2).map(m => yard.open(m)))
  const before = change.inspect()
  const paid = await base.run('checkout')
  assert.equal(paid.receipt.status, 'success')
  assert.deepEqual(change.inspect(), before)
  await change.run('checkout')
  for (const preview of [base, change]) await preview.run('advance', 10)
  assert.equal((await base.run('refund')).receipt.status, 'success')
  assert.equal((await change.run('refund')).receipt.status, 'reverted')
  const held = change.inspect()
  assert.equal(held.state.paid, true)
  await base.reset()
  assert.equal(base.inspect().state.paid, false)
  assert.deepEqual(change.inspect(), held)
  await base.close()
  assert.deepEqual(change.inspect(), held)
})
