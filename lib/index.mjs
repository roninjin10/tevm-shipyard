import {createPublicClient,custom} from 'viem'
import {deploy} from './chain.mjs'
import {action,check,manifest,range,snapshot,CAP,LIMIT} from './data.mjs'
export {buyer,abi} from './chain.mjs'
export {sample,seeds,readFixture,manifest,snapshot} from './data.mjs'

export function createYard({now=Date.now,timeout=30000,capacity=CAP}={}){
  range(timeout,1,120000,'Request timeout')
  range(capacity,1,CAP,'Capacity')
  const slots=new Map(), listeners=new Set()
  let next=0,disposed=false,total=0,reclaimed=0
  function sweep(){
    for(const slot of slots.values()) if(slot.until<=now()) slot.stop('expired')
  }
  async function open(input,{signal}={}){
    const {manifest:m,steps}=input?.manifest?snapshot(input):{manifest:manifest(input),steps:[]}
    sweep()
    check(!disposed,'Manager disposed')
    check(!signal?.aborted,'cancelled')
    check(slots.size<capacity,'Preview limit reached. Close a preview first.')
    const id=++next
    const until=now()+m.ttl*60000
    const history=[]
    let chain,busy=false,closed,deadline=Infinity
    const event=(type,detail={})=>{
      const record={id,name:m.name,at:now(),type,...detail}
      for(const fn of listeners) {
        try {fn(structuredClone(record))} catch { /* an observer cannot veto a commit */ }
      }
    }
    function reclaim(){
      if(slots.delete(id)) reclaimed++
    }
    const alarm=setTimeout(()=>stop('expired'),m.ttl*60000)
    alarm.unref?.()
    function stop(reason){
      if(closed) return
      closed=reason
      chain=undefined
      clearTimeout(alarm)
      if(!busy) reclaim()
      event(reason)
    }
    function guard(){
      if(until<=now()) stop('expired')
      if(deadline<=now()) stop('timed out')
      if(closed) throw Error('Preview '+closed)
    }
    async function lock(op,signal,write,fn){
      guard()
      check(!busy,'Preview busy')
      check(!signal?.aborted,'cancelled')
      const cancel=()=>stop('cancelled')
      signal?.addEventListener('abort',cancel,{once:true})
      busy=true
      deadline=now()+timeout
      const timer=setTimeout(()=>stop('timed out'),timeout)
      timer.unref?.()
      try{
        event('started',{op})
        guard()
        const value=await fn()
        guard()
        return value
      }catch(error){
        if(!closed && write) { stop('failed'); throw error }
        guard()
        throw error
      }finally{
        busy=false
        deadline=Infinity
        clearTimeout(timer)
        signal?.removeEventListener('abort',cancel)
        if(closed) reclaim()
      }
    }
    const view=()=>{guard();check(!busy,'Preview busy');return chain.view()}
    const restore=async replay=>{
      chain=await deploy(m,guard)
      for(const step of replay){
        await chain.transact(step)
        guard()
      }
      history.splice(0,history.length,...replay)
    }
    const publicClient=createPublicClient({transport:custom({
      request:req=>lock('read',null,false,()=>chain.read(req))
    },{retryCount:0}),cacheTime:0})
    const preview={
      id,until,client:publicClient,
      inspect:view,
      get address(){return view().state.address},
      snapshot(){
        view()
        return structuredClone({version:1,manifest:m,steps:history})
      },
      async run(kind,days,options={}){
        const step=action(kind,days)
        check(history.length<LIMIT,'Action limit reached. Reset or create a new preview.')
        const value=await lock(kind,options.signal,true,async()=>{
          const result=await chain.transact(step)
          guard()
          history.push(step)
          total++
          return structuredClone(result)
        })
        guard()
        event(kind,value)
        return value
      },
      async reset(options={}){
        await lock('reset',options.signal,true,()=>restore([]))
        const current=view()
        event('reset')
        return current
      },
      close(){stop('closed')}
    }
    slots.set(id,{until,stop,get busy(){return busy},history})
    await lock('open',signal,true,()=>restore(steps))
    guard()
    event('opened',{until})
    return preview
  }
  return {
    open,sweep,
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    stats(){
      sweep()
      const active=[...slots.values()]
      return {capacity,allocated:active.length,busy:active.filter(s=>s.busy).length,
        steps:active.reduce((n,s)=>n+s.history.length,0),total,reclaimed}
    },
    dispose(){
      disposed=true
      for(const slot of slots.values()) slot.stop('closed')
      listeners.clear()
    }
  }
}
