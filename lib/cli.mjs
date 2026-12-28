#!/usr/bin/env node
import {open} from 'node:fs/promises'
import {createYard,readFixture,sample} from './index.mjs'
import {check,LIMIT} from './data.mjs'

async function fixture(path){
 const file=await open(path,'r')
 try{
  const stat=await file.stat()
  check(stat.isFile()&&stat.size<=8192,'Expected a regular JSON file up to 8192 bytes')
  const bytes=Buffer.alloc(8193)
  const {bytesRead}=await file.read(bytes)
  check(bytesRead===stat.size && bytesRead<=8192,'Cannot read fixture')
  return readFixture(bytes.toString('utf8',0,bytesRead))
 }finally{await file.close()}
}
const yard=createYard()
const events=[]
yard.subscribe(({type,name})=>events.push({type,name}))
const stop=new AbortController()
process.once('SIGINT',()=>stop.abort())
const signal=stop.signal
const [cmd,path,...steps]=process.argv.slice(2)
try{
 if(cmd==='pr'){
   const stores=await Promise.all(sample.slice(0,2).map(m=>yard.open(m,{signal})))
   for(const p of stores){
     await p.run('checkout',undefined,{signal})
     await p.run('advance',10,{signal})
     await p.run('refund',undefined,{signal})
   }
   const observed=stores.map(p=>({...p.inspect(),fixture:p.snapshot()}))
   const expected=['success','reverted']
   const pass=observed.every((r,n)=>r.receipts.at(-1).status===expected[n]&&r.state.paid===Boolean(n))
   console.log(JSON.stringify({pass,expected,observed,resources:yard.stats(),events},null,2))
   if(!pass)process.exitCode=1
 }else if(['run','snapshot'].includes(cmd)){
   check(steps.length<=LIMIT,'Maximum 20 CLI steps')
   const p=await yard.open(await fixture(path),{signal})
   for(const step of steps){
     if(step==='reset'){await p.reset({signal});continue}
     const match=/^advance:([1-9]\d{0,2})$/.exec(step)
     await p.run(match?'advance':step,match?Number(match[1]):undefined,{signal})
   }
   const plan=p.snapshot()
   const report=cmd==='snapshot'?plan:{plan,...p.inspect(),resources:yard.stats(),events}
   p.close()
   console.log(JSON.stringify(report,null,2))
 }else{
   console.log('shipyard pr\nshipyard run|snapshot fixture.json [checkout|advance:10|refund|reset] ...')
   if(cmd && cmd!=='--help')process.exitCode=1
 }
}catch(error){
 console.error('Shipyard:',error.message.slice(0,400))
 process.exitCode=1
}finally{yard.dispose()}
