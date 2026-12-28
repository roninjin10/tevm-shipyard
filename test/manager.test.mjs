import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {encodeFunctionData,keccak256} from 'viem'
import {abi,buyer,createYard,sample,readFixture,manifest,snapshot} from '../lib/index.mjs'
import {load} from '../ui/storage.js'
import {wei,eth} from '../lib/data.mjs'

function manage(t,config){
 const y=createYard(config)
 t.after(()=>y.dispose())
 return y
}
test('ten concurrent stores isolate deployed code, logical clock, fees and balances',async t=>{
 const y=manage(t)
 const list=await Promise.all(Array.from({length:10},(_,i)=>y.open({...sample[0],window:i,price:String(10n**16n+BigInt(i))})))
 assert.equal(y.stats().allocated,10)
 await assert.rejects(y.open(sample[2]),/limit/)
 const code=await Promise.all(list.map(p=>p.client.getCode({address:p.address})))
 assert.equal(new Set(code).size,10)
 await Promise.all(list.map(async(p,j)=>{
   if(j%2)await p.run('checkout')
   await p.run('advance',j+1)
 }))
 for(const [j,p] of list.entries()){
   const {state,receipts}=p.inspect()
   const debit=j%2?10000000000000000n+BigInt(j):0n
   const fees=receipts.reduce((n,r)=>n+BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice),0n)
   assert.equal(BigInt(state.balance),5000000000000000000n-fees-debit)
   assert.equal(await p.client.getBalance({address:buyer}),BigInt(state.balance))
   assert.equal(await p.client.getBalance({address:p.address}),debit)
   assert.equal(state.day,String(j+1))
   assert.equal(state.codeHash,keccak256(code[j]))
   assert.equal(await p.client.readContract({abi,address:p.address,functionName:'window'}),BigInt(j))
 }
 const views=list.map(p=>p.inspect())
 await list[0].reset()
 list[1].close()
 list.slice(2).forEach((p,j)=>assert.deepEqual(p.inspect(),views[j+2]))
 const replacement=await y.open(sample[0])
 assert.equal(replacement.inspect().state.day,'0')
 assert.equal(replacement.inspect().state.held,'0')
 y.dispose()
 assert.equal(y.stats().allocated,0)
 assert.equal(y.stats().reclaimed,11)
})
test('read-only viem adapter simulates a payable call, rejects writes and returns mined receipt',async t=>{
 const p=await manage(t).open(sample[0])
 const before=p.inspect()
 const data=encodeFunctionData({abi,functionName:'checkout'})
 await p.client.call({to:p.address,account:buyer,data,value:80000000000000000n})
 assert.deepEqual(p.inspect(),before)
 await assert.rejects(p.client.request({method:'eth_sendTransaction',params:[{}]}),/Unsupported/)
 const {receipt}=await p.run('checkout')
 assert.equal(receipt.events[0].eventName,'Checkout')
 assert.equal(receipt.events[0].args.amount,'80000000000000000')
 assert.equal((await p.client.getTransactionReceipt({hash:receipt.transactionHash})).status,'success')
 assert.equal(p.inspect().state.held,'80000000000000000')
 const dup=await p.run('checkout')
 assert.equal(dup.receipt.status,'reverted')
 assert.equal(dup.receipt.reason,'Already purchased')
 assert.equal(dup.state.held,'80000000000000000')
})
test('inclusive boundary, reset to named seed, immutable replay and independent managers',async t=>{
 const y=manage(t), other=manage(t)
 const p=await y.open({...sample[1],seed:'returning'})
 await p.run('advance',7)
 const plan=p.snapshot()
 const q=await other.open(plan)
 plan.steps[0][1]=100
 assert.equal((await p.run('refund')).state.held,'0')
 await q.run('advance',1)
 const failure=await q.run('refund')
 assert.equal(failure.receipt.reason,'Refund window closed')
 assert.equal(failure.state.day,'8')
 assert.equal(failure.state.held,'80000000000000000')
 await p.reset()
 assert.equal(p.inspect().state.day,'0')
 assert.equal(p.inspect().state.paid,true)
 y.dispose()
 assert.deepEqual(q.inspect().state,failure.state)
})
test('request cancellation, clock expiry and timeouts retire dirty slots before reuse',async t=>{
 for(const mode of ['expired','cancelled','timed out']){
   let now=0
   const y=manage(t,{now:()=>now,timeout:10000,capacity:1})
   const controller=new AbortController()
   const events=[]
   y.subscribe(e=>events.push(e.type))
   const p=await y.open({...sample[0],ttl:1})
   const request=p.run('checkout',undefined,{signal:controller.signal})
   assert.equal(y.stats().busy,1)
   if(mode==='cancelled')controller.abort()
   else now=mode==='expired'?60001:10001
   await assert.rejects(request,new RegExp(mode))
   assert(!events.includes('checkout'))
   assert(events.includes(mode))
   assert.throws(()=>p.inspect(),new RegExp(mode))
   assert.equal(y.stats().allocated,0)
   assert.equal((await y.open(sample[0])).inspect().state.held,'0')
 }
})
test('busy writes are rejected, expired leases swept, aborted open allocates nothing',async t=>{
 let now=0
 const y=manage(t,{now:()=>now})
 await assert.rejects(y.open(sample[0],{signal:AbortSignal.abort()}),/cancelled/)
 assert.equal(y.stats().allocated,0)
 const p=await y.open(sample[0])
 const request=p.run('checkout')
 await assert.rejects(p.reset(),/busy/)
 await request
 now=3600000
 y.sweep()
 assert.equal(y.stats().allocated,0)
 assert.throws(()=>p.snapshot(),/expired/)
})
test('crashed process leaves no shared state, last committed JSON replays in fresh process',async t=>{
 const child=spawn(process.execPath,['--input-type=module','-e',`
   import {createYard,sample} from './lib/index.mjs'
   const p=await createYard().open(sample[0])
   await p.run('checkout')
   const snapshot=p.snapshot()
   await p.run('refund')
   process.send(snapshot)
   setInterval(()=>{},10000)`],{stdio:['ignore','ignore','inherit','ipc']})
 t.after(()=>child.kill('SIGKILL'))
 const [plan]=await Promise.race([once(child,'message'),once(child,'exit').then(()=>{throw Error('child exited early')})])
 const ended=once(child,'exit')
 child.kill('SIGKILL')
 assert.equal((await ended)[1],'SIGKILL')
 const y=manage(t)
 const a=await y.open(sample[0])
 const b=await y.open(plan)
 assert.equal(a.inspect().state.held,'0')
 assert.equal(b.inspect().state.held,'80000000000000000')
})
test('declarative validation, exact amounts, import limits and migration',()=>{
 for(const patch of [{seed:'constructor'},{name:'<script>'},{code:'0x'},{window:-1},{ttl:1441},{price:0.2},{price:'1e3'},{version:2},{price:'900000000000000001'},{seed:()=>1}]){
   assert.throws(()=>manifest({...sample[0],...patch}))
 }
 for(const steps of [[['advance',0]],[['run','rpc']],[['refund',1]],Array(21).fill(['refund'])]){
   assert.throws(()=>snapshot({version:1,manifest:sample[0],steps}))
 }
 assert.equal(eth(wei('0.000000000000000001')),'0.000000000000000001')
 assert.throws(()=>wei('0.0000000000000000009'))
 assert.throws(()=>readFixture(' '.repeat(8193)))
 assert.throws(()=>load('x'.repeat(65537)))
 assert.throws(()=>load('{"version":12,"previews":[]}'))
 const migrated=load(readFileSync('fixtures/workspace-v1.json','utf8'),0)
 assert.equal(migrated.version,2)
 assert.equal(migrated.previews[0].plan.manifest.price,'25000000000000001')
 assert.deepEqual(load(JSON.stringify(migrated),0),migrated)
})
