import {sample,shape,label,parse,check,manifest,snapshot,range,CAP} from '../lib/data.mjs'
export const STORE='shipyard.workspace'
export const blank=()=>({version:2,previews:[],saved:[]})
export const entry=(plan,at=Date.now())=>({key:crypto.randomUUID(),until:at+plan.manifest.ttl*60000,plan})
export const fresh=m=>({version:1,manifest:manifest(m),steps:[]})
export function load(text,at=Date.now()){
  const data=text===null?{version:1,previews:sample}:parse(text,65536)
  check(Array.isArray(data?.previews)&&data.previews.length<=CAP,'Expected up to ten previews')
  if(data.version===1){
    shape(data,['version','previews'])
    return {...blank(),previews:data.previews.map(m=>entry(fresh(m),at))}
  }
  shape(data,['version','previews','saved'])
  check(data.version===2 && Array.isArray(data.saved)&&data.saved.length<=30,'Unsupported workspace version or too many snapshots')
  const keys=new Set()
  const previews=data.previews.map(row=>{
    shape(row,['key','until','plan'])
    const {key,until}=row,plan=snapshot(row.plan)
    check(typeof key==='string'&&/^[a-f0-9-]{36}$/.test(key)&&!keys.has(key),'Invalid preview ID')
    keys.add(key)
    range(until,0,at+plan.manifest.ttl*60000,'Lease deadline')
    return {key,until,plan}
  })
  const saved=data.saved.map(s=>{
    shape(s,['name','plan'])
    return {name:label(s.name),plan:snapshot(s.plan)}
  })
  return {version:2,previews,saved}
}
