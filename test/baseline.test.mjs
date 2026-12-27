import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createMemoryClient } from '@tevm/memory-client'

test('isolated Tevm clients execute bytecode and keep independent state', async () => {
  const address = '0x000000000000000000000000000000000000abcd'
  const left = createMemoryClient()
  const right = createMemoryClient()
  await left.tevmSetAccount({ address, deployedBytecode: '0x602a60005260206000f3' })
  const result = await left.request({ method: 'eth_call', params: [{ to: address }, 'latest'] })
  assert.equal(BigInt(result), 42n)
  assert.equal(await right.request({ method: 'eth_call', params: [{ to: address }, 'latest'] }), '0x')
  await left.tevmSetAccount({ address, deployedBytecode: '0x60006000fd' })
  await assert.rejects(left.request({ method: 'eth_call', params: [{ to: address }, 'latest'] }), /revert/i)
})
