import { createYard, sample, abi } from 'tevm-shipyard'

const yard = createYard()
try {
  const store = await yard.open(sample[0])
  const window = await store.client.readContract({
    abi, address: store.address, functionName: 'window'
  })
  const order = await store.run('checkout')
  console.log(window, order.receipt.status)
} finally {
  yard.dispose()
}
