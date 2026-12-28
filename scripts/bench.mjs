import {performance} from 'node:perf_hooks'
import {cpus,arch,platform} from 'node:os'
const before=performance.now()
const {createYard,sample}=await import('../lib/index.mjs')
const loaded=performance.now()
const yard=createYard()
const durations=[]
const ms=n=>Math.round(n*10)/10
for(let i=0;i<6;i++){
 const t=performance.now()
 const p=await yard.open(sample[0])
 durations.push(ms(performance.now()-t))
 p.close()
}
const large={version:1,manifest:{...sample[0],seed:'late'},steps:Array.from({length:20},(_,j)=>j%2?['advance',1]:['refund'])}
const t=performance.now()
const p=await yard.open(large)
const largest=ms(performance.now()-t)
const count=p.inspect().receipts.length
p.close()
const start=performance.now()
await Promise.all(Array.from({length:10},()=>yard.open(sample[0])))
const ten=ms(performance.now()-start)
console.log(JSON.stringify({node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0].model,importMs:ms(loaded-before),firstOpenMs:durations[0],coldToOpenMs:ms(loaded-before+durations[0]),warmMs:durations.slice(1),replayReceipts:count,maxReplayMs:largest,tenOpenMs:ten,rssMiB:ms(process.memoryUsage().rss/1048576)}))
yard.dispose()
