import {createYard} from '../lib/index.mjs'
const manager=createYard()
const live=new Map()
manager.subscribe(event=>{
  if(event.type==='expired'){
    for(const [key,p] of live) if(p.id===event.id){
      live.delete(key)
      postMessage({expired:key})
    }
  }
})
self.onmessage=async({data:{token,key,job,plan,args,until}})=>{
  try{
    let p=live.get(key)
    if(job==='close'){
      p?.close()
      live.delete(key)
      postMessage({token})
      return
    }
    if(!p){
      p=await manager.open(plan)
      live.set(key,p)
    }
    if(job==='run') await p.run(...args)
    if(job==='reset') await p.reset()
    if(until<=Date.now()) throw Error('Preview expired')
    postMessage({token,value:{...p.inspect(),plan:p.snapshot()},stats:manager.stats()})
  }catch(e){
    live.get(key)?.close()
    live.delete(key)
    postMessage({token,error:e.message?.slice(0,200)||'Preview failed'})
  }
}
