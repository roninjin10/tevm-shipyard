import './guide.mjs'
import {paint,titles} from './prints.js'
import {icon as i} from './icons.js'
import {blank,load,entry,fresh,STORE} from './storage.js'
import {sample,seeds,manifest,check,wei,eth,readFixture,label,range,CAP,LIMIT} from '../lib/data.mjs'

const $=s=>document.querySelector(s), D=$('dialog'), main=$('main')
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(act,word='',icon='',cls='',attrs='')=>`<button type="button" data-act="${act}" class="${cls}" ${attrs}>${i(icon)}${word}</button>`
const tiny=(act,name,icon,cls='ghost')=>button(act,'',icon,cls+' square',`aria-label="${name}" title="${name}"`)
const art=n=>`<canvas width="240" height="116" data-art="${n}" role="img" aria-label="${titles[n]} pixel art"></canvas>`
const draw=root=>root.querySelectorAll('canvas').forEach(c=>paint(c,+c.dataset.art))
const branch=n=>`<span class="branch">${i('branch',16)}${n}</span>`
const chip=(s,cls='')=>`<span class="chip ${cls}">${s}</span>`
const option=(v,s,active)=>`<option value="${v}" ${active?'selected':''}>${s}</option>`
const pair=(key,val)=>`<div class="kv"><span>${key}</span><strong>${val}</strong></div>`
const short=s=>s.slice(0,7)+'…'+s.slice(-5)
const pretty=kind=>({deploy:'Contract deployed',checkout:'Checkout',refund:'Refund',advance:'Clock advanced'})[kind]||kind
const stamp=at=>new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const money=v=>`<span class="money">${i('eth',15)}${eth(v)} ETH</span>`
const startButton=()=>button('new','New preview','plus','primary', 'aria-keyshortcuts="n"')
const sampleButton=()=>button('sample','Load sample','play')
const isOld=p=>p.until<=Date.now()
const get=k=>db.previews.find(p=>p.key===k)
const state=k=>results.get(k)?.state
const ready=p=>p&&!isOld(p)&&state(p.key)&&!failed.has(p.key)
const results=new Map(),failed=new Map(), journal=[]
let page='Previews',modal='',person='',menu='',busy=false,toastId,lastFocus
let db,raw,storageError='',blocked=false,filter='All',pairKeys=[],seq=0,worker,pending,deadline,runId=0
const live=()=>db.previews.filter(ready)
function log(p,title,icon,receipt){
  journal.unshift({name:p?.plan.manifest.name||'Workspace',key:p?.key,title,icon,receipt,at:Date.now(),id:++seq})
  if(journal.length>150)journal.pop()
}
function toast(text){
  clearTimeout(toastId)
  const box=D.open?$('#feedback'):$('#toast')
  if(!box) return
  box.textContent=text
  toastId=setTimeout(()=>box.textContent='',4200)
}
function notice(){
  $('#notice').innerHTML=storageError?`<div class="wrap warning">${esc(storageError)} ${button('data','Recovery options','save','small')}</div>`:''
}
function persist(){
  if(!blocked){
    try{
      if(localStorage.getItem(STORE)!==raw)throw Error('Workspace changed in another tab. Export before reloading.')
      const text=JSON.stringify(db)
      localStorage.setItem(STORE,text)
      raw=text
    }catch(e){
      blocked=true
      storageError='Changes stay in this tab. '+e.message
    }
  }
  notice()
}
function halt(reason){
  worker?.terminate()
  worker=null
  clearTimeout(deadline)
  pending?.reject(Error(reason))
  pending=null
}
function request(p,job,args){
  return new Promise((resolve,reject)=>{
    if(!worker){
      worker=new Worker('./engine.js')
      worker.onerror=()=>halt('Engine stopped. Retry to replay the last completed action.')
      worker.onmessage=({data})=>{
        if(data.expired){expire();return}
        if(data.token!==pending?.token)return
        clearTimeout(deadline)
        const current=pending
        pending=null
        if(data.error)current.reject(Error(data.error))
        else current.resolve(data.value)
      }
    }
    pending={token:++runId,resolve,reject}
    deadline=setTimeout(()=>halt('Engine timeout. Retry or reset this preview.'),35000)
    worker.postMessage({key:p.key,token:runId,job,args,plan:p.plan,until:p.until})
  })
}
async function perform(p,job='open',args=[],newEntry=false){
  const k=p.key
  if(job==='close'){
    await request(p,'close')
    results.delete(k);failed.delete(k)
    db.previews=db.previews.filter(row=>row!==p)
    log(p,'Preview closed','close')
    persist()
    return
  }
  check(!isOld(p),'Lease expired. Reopen to replay.')
  if(job==='run')check(p.plan.steps.length<LIMIT,'20 actions reached. Save a snapshot or reset.')
  try{
    const result=await request(p,job,args)
    check(!isOld(p),'Lease expired during request')
    if(newEntry)db.previews.push(p)
    p.plan=result.plan
    results.set(k,result)
    failed.delete(k)
    const rec=result.receipts.at(-1)
    if(job==='open')log(p,result.receipts.length>1?'Preview replayed':'Preview created','cube',rec)
    if(job==='reset')log(p,'Preview reset','reset',rec)
    if(job==='run')log(p,pretty(args[0])+(args[1]?' · +'+args[1]+'d':''),{checkout:'bag',advance:'clock',refund:'refund'}[args[0]],rec)
    persist()
    return rec
  }catch(e){
    if(!newEntry && e.message!=='Cancelled')failed.set(k,e.message)
    log(p,e.message==='Cancelled'?'Cancelled':'Failed · '+e.message,'close')
    throw e
  }
}
async function task(label,work){
  if(busy)return
  busy=true;menu=''
  const box=document.createElement('div')
  box.id='work'
  box.innerHTML=`<span role="status">${esc(label)}…</span>${button('cancel','Cancel','','small')}`
  ;(D.open?D:document.body).append(box)
  document.body.classList.add('working')
  let note=''
  try{note=await work()}catch(e){note=e.message}
  finally{
    busy=false;box.remove()
    document.body.classList.remove('working')
    render()
    if(modal==='compare')compare()
    if(modal==='inspect')inspect(person)
    if(note)toast(note)
  }
}
function expire(){
  if(busy)return
  let dirty=false
  for(const p of db.previews){
    if(!isOld(p)||failed.get(p.key)==='Expired') continue
    dirty=true
    failed.set(p.key,'Expired')
    results.delete(p.key)
    log(p,'Lease expired','clock')
  }
  if(dirty){
    halt('Expired')
    if(['compare','inspect','time'].includes(modal))dismiss()
    render()
    toast('Lease expired. Reopen a preview to replay it.')
  }
}
async function start(list){
  for(const p of list){
    if(isOld(p)){failed.set(p.key,'Expired');continue}
    try{await perform(p)}
    catch(e){if(e.message==='Cancelled')throw e}
    render()
  }
}
function activity(full=false){
  const shown=journal.filter(e=>!full||filter==='All'||(filter==='Reverted'?e.receipt?.status==='reverted':e.key===filter))
  return `<div class="ledger">${shown.slice(0,full?150:3).map(e=>{
    const r=e.receipt,bad=r?.status==='reverted'
    return `<button class="row" data-act="event:${e.id}">
      <span class="action"><span class="symbol ${bad?'bad':e.icon}">${i(e.icon,16)}</span>${esc(e.title)}</span>
      ${branch(e.name)}
      <span class="tx">${r?'Block #'+r.blockNumber:'Lifecycle'}</span>
      <span class="outcome ${bad?'red':''}">${r?i(bad?'close':'check',14)+(bad?'Reverted':'Success'):'—'}</span>
      <time>${stamp(e.at)}</time>${i('next',15)}</button>`
  }).join('')||'<div class="none">No activity yet for this view.</div>'}</div>`
}
function card(p){
  const k=p.key,m=p.plan.manifest,s=state(k),ok=ready(p),ended=isOld(p),err=failed.get(k)
  const title=m.name
  const receipt=results.get(k)?.receipts.at(-1)
  const paid=s?.paid,late=paid&&Number(s.day)-Number(s.bought)>Number(s.window)
  const info=ok?(paid?(late?'Window closed':'Paid · '+(Number(s.window)+Number(s.bought)-Number(s.day))+'d left'):s.window+'-day refunds'):m.window+'-day refunds'
  return `<article aria-label="${title}" class="card">
    <div class="cardhead"><h2>${i('branch',18)}${title}</h2>
      <span class="live ${ok?'':'off'}"><b></b>${ended?'Expired':err?'Failed':ok?'Live':busy?'Starting':'Paused'}</span>
      ${tiny('more:'+k,'Options for '+title,'more','ghost menuBtn" aria-expanded="'+(menu===k)+'" data-k="')}
    </div>
    ${menu===k?`<div class="popup">
      ${ok?button('inspect:'+k,'Inspect preview','expand'):''}
      ${button('fork:'+k,'Edit as copy','branch')}
      ${button('snapshot:'+k,'Save snapshot','camera')}
      ${button('export:'+k,'Export replay','save')}
      ${ok?button('reset:'+k,'Reset preview','reset'):''}
      ${button('close:'+k,'Close preview','trash','danger')}
    </div>`:''}
    <div class="print">${art(m.art)}</div>
    <section>
      <div class="product"><h3>${titles[m.art]}</h3>${money(s?.price||m.price)}</div>
      <div class="policy ${late?'red':''}">${i(paid?'bag':'refund',15)}${info}</div>
      ${err&&!ended?`<p class="red">${esc(err)}</p>`:''}
      <div class="buttons">
      ${ok?button((paid?'refund:':'checkout:')+k,paid?'Refund':'Checkout',paid?'refund':'bag','dark grow')+tiny('inspect:'+k,'Inspect '+title,'expand',''):button('resume:'+k,ended?'Reopen preview':busy?'Starting Tevm…':'Retry preview','play','grow',busy?'disabled':'')}
      </div>
    </section>
    <div class="foot">${ok?`${button('time:'+k,'Day '+s.day+i('down',13),'clock','ghost small','aria-label="Advance time for '+title+'"')}
      <span class="block">${i('cube',15)}Block #${receipt.blockNumber}</span>
      ${tiny('reset:'+k,'Reset '+title,'reset')}`:ended?'Replay to renew your lease':'Local simulation'}</div>
  </article>`
}
function render(){
  const focused=document.activeElement?.dataset.act
  document.title='Shipyard · '+page
  $('#top').innerHTML=`<div class="logo"><img src="./mark.svg" width="35" height="35" alt="">Shipyard</div>
    <nav aria-label="Workspace">${['Previews','Snapshots','Activity'].map((n,j)=>button('page:'+n,n,['grid','layers','pulse'][j],'ghost',page===n?'aria-current="page"':'')).join('')}</nav>
    <div class="local"><b></b>Local Tevm</div>
    ${button('setup','Setup','code','setup')}`
  const list=db.previews
  const count=page==='Previews'?list.length:page==='Snapshots'?db.saved.length:journal.length
  let tools='',body=''
  if(page==='Previews'){
    tools=(live().length>1?button('compare','Compare','compare','','aria-keyshortcuts="c"'):list.length<CAP-2&&!busy?sampleButton():'')+startButton()
    body=list.length?`<div class="cards">${list.map(card).join('')}</div>`:
      `<div class="empty">${i('cube',34)}<h2>No previews</h2><p>Open three print stores to test checkout and compare refund rules.</p>${sampleButton()}</div>`
    if(journal.length)body+=`<div class="subtitle"><h2>Recent activity</h2>${button('page:Activity','View all'+i('right',15),'','ghost link')}</div>${activity()}`
  }else if(page==='Activity'){
    const choices=new Map(journal.map(e=>[e.key,e.name]))
    tools=`<select id="filter" aria-label="Filter activity">${option('All','All activity',filter==='All')+option('Reverted','Reverted',filter==='Reverted')+[...choices].map(([k,v])=>option(k,v+' · '+k.slice(0,5),k===filter)).join('')}</select>`
    body='<p>Latest 150 events in this tab. Open a row to inspect the result.</p>'+activity(true)
  }else{
    tools=startButton()
    body=db.saved.length?`<div class="saves">${db.saved.map(({plan,name},j)=>`<div class="saved">
       ${art(plan.manifest.art)}<div class="grow"><h3>${name}</h3><p>${plan.manifest.name} · ${plan.manifest.seed} · ${plan.steps.length} actions · ${plan.manifest.window}d refunds</p></div>
       ${button('restore:'+j,'Replay','play')}${tiny('download:'+j,'Export '+name,'save')}${tiny('delete:'+j,'Delete '+name,'trash')}</div>`).join('')}</div>`:
      `<div class="empty">${i('layers',36)}<h2>No snapshots yet</h2><p>Choose Save snapshot in a preview’s options to keep its setup and replay its actions later.</p>${button('page:Previews','Back to previews','grid')}</div>`
  }
  main.innerHTML=`<div class="title"><h1>${page}<span>${count}</span></h1><div class="tools">${tools}</div></div>${body}
  <footer>${i('cube',16)} Local simulation · Synthetic ETH only <span></span>${button('guide','Review guide','info','ghost small')}${button('data','Workspace','layers','ghost small')}</footer>`
  draw(main)
  if(focused&&!D.open)document.querySelector('[data-act="'+focused+'"]')?.focus({preventScroll:true})
}
function show(type,title,content,drawer=false){
 if(!D.open)lastFocus=document.activeElement?.dataset.act
 $('#toast').textContent=''
 modal=type
 D.className=drawer?'drawer':''
 D.innerHTML=`<div class="bar"><h2 id="heading" tabindex="-1">${esc(title)}</h2>${tiny('dismiss','Close dialog','close')}</div><div class="inside">${content}</div><div id="feedback" role="status"></div>`
 draw(D)
 if(!D.open)D.showModal()
 ;(D.querySelector('[autofocus]')||$('#heading')).focus({preventScroll:true})
}
function dismiss(){
 modal=''
 D.close()
 D.innerHTML=''
 document.querySelector('[data-act="'+lastFocus+'"]')?.focus({preventScroll:true})
}
function confirm(title,text,act,word,style='primary'){
 show('confirm',title,`<p>${esc(text)}</p><div class="end">${button('dismiss','Cancel')}${button(act,word,'',style)}</div>`)
}
function form(content,title='Create preview'){
 return `<form>${content}<div class="end">${button('dismiss','Cancel')}<button class="primary" type="submit">${title}</button></div></form>`
}
function days(n=10){
 return `<label>Advance by (days)<input name="days" id="days" type="number" value="${n}" min="1" max="365" required></label>`
}
function unique(name){
 let n=name,count=2
 while(db.previews.some(p=>p.plan.manifest.name===n))n=name.slice(0,27)+'-'+count++
 return n
}
function create(source){
 if(db.previews.length>=CAP)return toast('Close a preview first. Maximum 10 per workspace.')
 const m=source?.plan.manifest||sample[0]
 show('new',source?'Edit as copy':'New preview',form(`
 ${source?'<p>Creates an independent branch from the chosen seed. Your current order stays here.</p>':''}
 <label>Branch name<input autofocus name="name" required maxlength="32" placeholder="e.g. weekend-offer" value="${source?unique(m.name.slice(0,26)+'-copy'):''}"></label>
 <fieldset><legend>Store print</legend><div class="thumbs">${titles.map((t,j)=>`<label><input type="radio" name="art" value="${j}" ${j===m.art?'checked':''}>${art(j)}${t}</label>`).join('')}</div></fieldset>
 <div class="cols"><label>Price (ETH)<input name="price" required inputmode="decimal" maxlength="20" value="${eth(m.price)}"></label><label>Refund days<input name="window" type="number" min="0" max="365" value="${m.window}" required></label></div>
 <div class="cols"><label>Seed<select name="seed">${Object.keys(seeds).map((s,j)=>option(s,['Fresh · empty','Returning · paid','Late · paid +31d'][j],m.seed===s)).join('')}</select></label>
 <label>Lease (minutes)<input name="ttl" required type="number" value="${m.ttl}" min="1" max="1440"></label></div>
 <p>Local fixtures only. Use up to 0.9 synthetic ETH.</p>
 <div class="inline">${button('import','Import JSON','file','ghost link')}${button('sample','Load sample trio','play','ghost link')}</div>`))
}
const receiptText=r=>r.status==='reverted'?r.reason:pretty(r.input.kind)+' successful'
function receipt(r){
 return `<div class="result ${r.status==='reverted'?'red':''}">${receiptText(r)} · Block #${r.blockNumber}</div>
 ${pair('Receipt status',r.status)}${pair('Call',r.input.kind+'('+r.input.args.join(', ')+')')}${pair('Value (wei)',r.input.value)}
 ${pair('Gas used',r.gasUsed)}${pair('Gas price (wei)',r.effectiveGasPrice)}${pair('Fee (wei)',r.fee)}
 ${pair('Sender before (wei)',r.before)}${pair('Sender after (wei)',r.after)}
 <details><summary>Hash, events &amp; inputs</summary><pre>${esc(JSON.stringify(r,null,2))}</pre>${button('copy','Copy receipt','copy')}</details>`
}
function inspect(k){
 person=k
 const p=get(k),data=results.get(k)
 if(!ready(p)){dismiss();return}
 const {state:s,receipts}=data,m=p.plan.manifest
 show('inspect',m.name,`<div class="saved">${art(m.art)}<div class="grow"><h3>${titles[m.art]}</h3>${money(s.price)}</div></div>
 <div class="inline">${button('snapshot:'+k,'Save snapshot','camera')}${button('fork:'+k,'Edit as copy','branch')}</div>
 <h3>Contract state</h3>${pair('Order',s.paid?'Paid on day '+s.bought:'No open order')}
 ${pair('Day · refund window',s.day+' · '+s.window+'d')}${pair('Price (wei)',s.price)}${pair('Store (wei)',s.held)}${pair('Buyer (wei)',s.balance)}
 <details><summary>Addresses and code hash</summary><pre>${esc(JSON.stringify(s,null,2))}</pre></details>
 <h3>Fixture inputs</h3>${pair('Seed · initial wei',m.seed+' · '+seeds[m.seed].balance)}${pair('Lease ends',new Date(p.until).toLocaleString())}
 ${pair('Actions',p.plan.steps.length+' / '+LIMIT)}
 <p>One buyer, one print. Inclusive refund window measured in contract days. The print is artwork only. The local buyer pays gas.</p>
 ${button('export:'+k,'Export replay','save')}
 <h3>Mined receipts</h3>${[...receipts].reverse().map(r=>`<details><summary>#${r.blockNumber} · ${pretty(r.input.kind)} · ${r.status}</summary>${receipt(r)}</details>`).join('')}`,true)
}
function compare(){
 const options=live()
 if(options.length<2){if(D.open)dismiss();return toast('Start two live previews first.')}
 if(pairKeys.length!==2||pairKeys.some(k=>!ready(get(k))))pairKeys=options.slice(0,2).map(p=>p.key)
 const selected=pairKeys.map(get),states=pairKeys.map(state)
 const last=selected.map(p=>results.get(p.key).receipts.at(-1))
 function row(title,fn,highlight=false){
   const vals=states.map(fn)
   return `<div class="diff ${highlight&&vals[0]!==vals[1]?'changed':''}"><small>${title}</small><div>${vals.map(v=>`<strong>${v}</strong>`).join('')}</div></div>`
 }
 const refunded=last.every(r=>r.input.kind==='refund')
 const a=last.map(r=>r.status)
 const outcome=refunded?(a[0]===a[1]?(a[0]==='success'?'Both refunds succeeded':'Both refunds reverted'):'Refund outcomes differ'):'Test both stores'
 const n=$('#days')?.valueAsNumber||10
 show('compare','Compare previews',`<p>Same local buyer, separate chains. Actions below change the selected previews.</p>
 <div class="cols">${selected.map((p,j)=>`<div><select aria-label="Preview ${j+1}" data-side="${j}">${options.map(q=>option(q.key,q.plan.manifest.name,q===p)).join('')}</select>${art(p.plan.manifest.art)}</div>`).join('')}</div>
 ${row('Refund window',s=>s.window+' days',true)}
 ${row('Price',s=>money(s.price),true)}
 ${row('Clock',s=>'Day '+s.day,true)}
 ${row('Order',s=>s.paid?'Paid · '+(Number(s.day)-Number(s.bought))+'d old':'No open order',true)}
 ${row('Held by store (wei)',s=>s.held,true)}
 ${row('Last receipt',(_,j)=>`<span class="${a[j]==='reverted'?'red':'green'}">${pretty(last[j].input.kind)} · ${a[j]}</span>`,true)}
 <h3>${outcome}</h3>
 ${refunded?`<p>${last.map((r,j)=>selected[j].plan.manifest.name+' — '+receiptText(r)).join('<br>')}</p>`:'<p>Check out, advance 10 days and try a refund. The final day of each window is included.</p>'}
 <div class="inline test">${button('both:checkout','Checkout'+(states.some(s=>s.paid)?' unpaid':' both'),'bag','dark grow',states.every(s=>s.paid)?'disabled':'')}
 ${button('both:refund','Refund both','refund','grow',states.some(s=>s.paid)?'':'disabled')}</div>
 <div class="inline test">${days(n)}${button('both:advance','Advance both','clock','primary grow')}</div>
 <p>Refund both submits even for an empty order, which reverts and costs local gas.</p>
 <details><summary>Exact balances &amp; receipts</summary>${row('Buyer (wei)',s=>s.balance)}${last.map((r,j)=>`<h3>${selected[j].plan.manifest.name}</h3>${receipt(r)}`).join('')}</details>
 ${button('resetPair','Reset both','reset','ghost link')}`,true)
}
const snippet=`import { createYard, sample, abi } from 'tevm-shipyard'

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
}`
function setup(){
 show('setup','TypeScript setup',`<p>Use Node 24 and an ESM project. Copy the dependency overrides in Shipyard’s package.json to your project root before installing the adjacent checkout.</p>
 <pre>npm install --ignore-scripts --install-links ../tevm-shipyard</pre>${button('copy','Copy command','copy')}
 <h3>Run in a server module</h3><pre>${esc(snippet)}</pre>${button('copy','Copy TypeScript','copy','primary')}
 <p>Use the public client for latest-state reads. Each run() submits an action and mines a receipt.</p>
 ${button('guide','Review guide','info','ghost link')}`)
}
function guide(){
 show('guide','Review guide',`<h3>Test a refund change</h3><ol><li>Checkout on main. The other stores stay empty.</li><li>Open Compare with main and short-refunds. Checkout unpaid to match the orders.</li><li>Advance both by 10 days. Refund both. The 7-day window closes first.</li><li>Inspect a receipt in Activity or reset one store. Save a snapshot from its options to revisit a case.</li></ol>
 <p>Each local chain holds a single order. Deployments may share addresses and transaction hashes. Day starts at zero and changes only when advanced. Close ends a lease. Snapshots preserve inputs and actions.</p>
 <p>Shortcuts — N creates a preview, C compares, Escape dismisses. Use Tab and Enter for all actions.</p>
 ${sampleButton()} ${button('setup','Setup','code')}`)
}
function workspace(){
 show('data','Workspace',`${pair('Preview slots',db.previews.length+' / 10')}${pair('Saved snapshots',db.saved.length+' / 30')}
 <p>This browser profile stores versioned fixtures and replay steps. Receipts are rebuilt on reload. Activity is per tab. Use one tab for edits.</p>
 <div class="inline">${button('backup','Export workspace','save')}${button('restoreData','Restore JSON','file')}</div>
 ${blocked?`<p class="red">${esc(storageError)}</p>${raw?button('raw','Download original','save'):''}`:''}
 <h3>Cleanup</h3><p>Clear previews and saved snapshots from this browser. Export a backup first.</p>
 ${button('clear','Clear workspace','trash','danger')}`)
}
function download(name,obj){
 const url=URL.createObjectURL(new Blob([typeof obj==='string'?obj:JSON.stringify(obj,null,2)],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url;a.download=name.replace(/[^a-z0-9_-]/ig,'_')+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function add(plans){
 check(db.previews.length+plans.length<=CAP,'Close previews to free slots first (10 max).')
 page='Previews'
 task('Creating preview',async()=>{
   for(const plan of plans){
     plan.manifest.name=unique(plan.manifest.name)
     await perform(entry(plan),'open',[],true)
   }
   dismiss()
   return plans.length>1?'Sample ready':'Preview ready'
 })
}
function replace(data){
 halt('Workspace replaced')
 results.clear();failed.clear();journal.length=0
 db=data;blocked=false;storageError='';page='Previews';pairKeys=[]
 try{raw=localStorage.getItem(STORE)}catch{}
 persist()
 dismiss()
 render()
 task('Replaying',()=>start(db.previews))
}
function submit(formEl){
 const f=Object.fromEntries(new FormData(formEl))
 if(modal==='new')add([fresh(manifest({version:1,name:f.name.trim(),art:+f.art,price:wei(f.price),window:+f.window,ttl:+f.ttl,seed:f.seed}))])
 if(modal==='import')add([readFixture(f.json)])
 if(modal==='restoreData'){
   const data=load(f.json)
   show('replace','Replace workspace?',form(`<p>Replace all local data with ${data.previews.length} previews and ${data.saved.length} snapshots?</p><textarea hidden name="json">${esc(f.json)}</textarea>`,'Replace'))
 }
 if(modal==='replace')replace(load(f.json))
 if(modal==='time'){
   const n=range(+f.days,1,365,'Days')
   task('Advancing clock',async()=>{
     await perform(get(person),'run',['advance',n])
     dismiss()
     return 'Clock advanced by '+n+' days'
   })
 }
 if(modal==='snapshot'){
   check(db.saved.length<30,'Delete a saved snapshot first.')
   const name=label(f.name)
   check(!db.saved.some(x=>x.name===name),'Snapshot name already used')
   db.saved.unshift({name,plan:structuredClone(get(person).plan)})
   log(get(person),'Snapshot saved','camera')
   persist();dismiss();render();toast('Snapshot saved')
 }
}
function act(code,node){
 const [a,k]=code.split(':'),p=get(k)
 if(a==='cancel'){halt('Cancelled');return}
 if(busy)return
 if(a==='more'){
   menu=menu===k?'':k;render()
   $('.popup button')?.focus({preventScroll:true})
   return
 }
 if(menu){menu='';render()}
 switch(a){
 case 'page': page=k;filter='All';dismiss();render();main.focus();window.scrollTo(0,0);break
 case 'dismiss': dismiss();break
 case 'guide': guide();break
 case 'setup':setup();break
 case 'data':workspace();break
 case 'sample':add(sample.map(fresh));break
 case 'new':case 'fork':create(p);break
 case 'event':{
   const e=journal.find(e=>e.id===+k)
   show('event',e.title,branch(e.name)+'<p>'+stamp(e.at)+' · '+e.key.slice(0,8)+'</p>'+(e.receipt?receipt(e.receipt):'<p>Local lifecycle event</p>')+(ready(get(e.key))?button('inspect:'+e.key,'Inspect preview','expand'):''))
   break
 }
 case 'copy':{
   const pre=node.previousElementSibling
   navigator.clipboard.writeText(pre.textContent).then(()=>toast('Copied')).catch(()=>toast('Clipboard unavailable. Select text manually.'))
   break
 }
 case 'snapshot': person=k;show(a,'Save snapshot',form(`<p>Keep this seed and ${p.plan.steps.length} actions. Replay will start a new lease.</p><label>Snapshot name<input name="name" required maxlength="32" autofocus value="${p.plan.manifest.name.slice(0,23)}-${db.saved.length+1}"></label>`,'Save snapshot'));break
 case 'time':person=k;show(a,'Advance time',form(`<p>${p.plan.manifest.name} · Day ${state(k).day}. Only the contract clock changes.</p>${days()}`,'Advance'));break
 case 'restore':add([structuredClone(db.saved[k].plan)]);break
 case 'delete':confirm('Delete snapshot?',db.saved[k].name+' will be removed.','remove:'+k,'Delete','danger');break
 case 'remove':db.saved.splice(+k,1);persist();dismiss();render();break
 case 'inspect':inspect(k);break
 case 'compare':compare();break
 case 'both':case 'pairReset':{
   const [l,r]=pairKeys.map(get)
   const args=k==='advance'?[k,range($('#days').valueAsNumber,1,365,'Days')]:[k]
   task('Running comparison',async()=>{
     for(const row of [l,r]){
       if(k==='checkout'&&state(row.key).paid)continue
       await perform(row,a==='pairReset'?'reset':'run',args)
     }
     if(a==='pairReset')modal='compare'
     return 'Comparison updated'
   })
   break
 }
 case 'resetPair':confirm('Reset both previews?','Both stores return to their named seeds.','pairReset','Reset both');break
 case 'resume':task('Replaying',async()=>{
   if(isOld(p))p.until=Date.now()+p.plan.manifest.ttl*60000
   await perform(p)
   return 'Replay complete'
 });break
 case 'checkout':case 'refund':task('Mining '+a,async()=>receiptText(await perform(p,'run',[a])));break
 case 'reset':confirm('Reset '+p.plan.manifest.name+'?','Replace the order and clock with the '+p.plan.manifest.seed+' seed. Other previews stay unchanged.','doReset:'+k,'Reset preview');break
 case 'close':confirm('Close '+p.plan.manifest.name+'?','Remove this preview and its replay steps. Saved snapshots will remain.','doClose:'+k,'Close preview','danger');break
 case 'doClose':case 'doReset':task('Updating preview',async()=>{
   await perform(p,a==='doClose'?'close':'reset');dismiss()
   return a==='doClose'?'Preview closed':'Preview reset'
 });break
 case 'export':download(p.plan.manifest.name,p.plan);break
 case 'download':download(db.saved[k].name,db.saved[k].plan);break
 case 'backup':download('workspace',JSON.stringify(db));break
 case 'raw':download('backup',raw);break
 case 'import':case 'restoreData':{
   const data=a==='restoreData'
   show(a,data?'Restore workspace':'Import fixture',form(`<p>Paste ${data?'a workspace backup (64 KiB)':'a manifest or replay (8 KiB)'}. Synthetic data only.</p><label>JSON<textarea name="json" rows="9" required autofocus></textarea></label>`,data?'Review':'Open preview'))
   break
 }
 case 'clear':confirm('Clear all local data?','This removes every preview and snapshot in this browser profile.','erase','Clear workspace','danger');break
 case 'erase':replace(blank());break
 }
}
document.addEventListener('click',e=>{
 const node=e.target.closest('[data-act]')
 if(node){try{act(node.dataset.act,node)}catch(err){toast(err.message)}}
 else if(menu&&!e.target.closest('.popup')){menu='';render()}
 else if(e.target===D&&!busy){
   const r=D.getBoundingClientRect()
   if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dismiss()
 }
})
D.oncancel=e=>{e.preventDefault();if(!busy)dismiss();else halt('Cancelled')}
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(!busy)try{submit(e.target)}catch(err){toast(err.message)}
})
document.addEventListener('change',e=>{
 const n=e.target
 if(n.id==='filter'){filter=n.value;render();$('#filter').focus()}
 if(n.dataset.side!==undefined&&!busy){
   const j=+n.dataset.side
   if(pairKeys.includes(n.value))pairKeys.reverse()
   else pairKeys[j]=n.value
   compare()
   $('[data-side="'+j+'"]').focus()
 }
})
document.addEventListener('keydown',e=>{
 if(modal||busy||e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return
 if(e.key==='Escape'&&menu){const k=menu;menu='';render();$('[data-act="more:'+k+'"]').focus()}
 if(e.key==='n')create()
 if(e.key==='c')compare()
})
try{
 raw=localStorage.getItem(STORE)
 db=load(raw)
}catch(e){
 db=blank();blocked=true;storageError='Cannot load local data. '+e.message
}
persist()
render()
if(db.previews.length)task('Starting Tevm',()=>start(db.previews))
setInterval(expire,1000)
