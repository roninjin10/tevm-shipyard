// First-run experiment and a local index of controls on the current screen.
const title = "Isolate a checkout"
const steps = [
  "Open Compare and choose two preview stores. Note their refund rules.",
  "Close the comparison and check out in only one store.",
  "Reload and compare again. Verify that only the selected store has a paid order."
]

function installGuide() {
  const host = document.createElement('tevm-finder')
  host.setAttribute('role', 'region')
  host.setAttribute('aria-label', 'Field guide')
  host.setAttribute('data-guide', '')
  const root = host.attachShadow({mode:'open'})
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`
    :host{all:initial;font:normal 15px/1.45 system-ui,sans-serif;color:#17313c;color-scheme:light}
    *{box-sizing:border-box}
    button,input{font:inherit;color:inherit;border:0;background:transparent}
    button{cursor:pointer}
    #launch{position:fixed;right:0;top:68%;z-index:90;border-radius:10px 0 0 10px;
      color:white;background:#143641;box-shadow:0 2px 9px #001b2f33;
      font-size:12px;font-weight:650;letter-spacing:.2px;padding:8px 7px;border:1px solid #fff6}
    #launch span{display:block;font-size:17px;line-height:1}
    dialog{color:inherit;background:#fbfcfa;border:0;width:min(470px,94vw);padding:20px;
      border-radius:18px;box-shadow:0 20px 85px #01142440;max-height:88dvh;overscroll-behavior:contain}
    dialog::backdrop{background:#05162380}
    header,footer{display:flex;align-items:center;justify-content:space-between;gap:8px}
    header{font-size:13px;color:#426960;font-weight:700}
    #close{width:36px;height:36px;border-radius:50%;background:#e5efed;font-size:22px}
    h2{font-size:21px;margin:4px 0;line-height:1.2;letter-spacing:-.5px}
    ol{font-size:14px;margin:14px 0 20px;padding-left:22px}
    li{padding:2px 0 2px 2px}
    input{width:100%;padding:11px 12px;background:white;border:1px solid #a4bdb8;
      font-size:16px;border-radius:9px}
    :focus-visible{outline:3px solid #008c86;outline-offset:2px}
    section{margin:10px 0;max-height:28dvh;overflow:auto;overscroll-behavior:contain}
    section button{width:100%;display:block;text-align:left;padding:10px;overflow-wrap:anywhere;
      border-radius:7px;border-bottom:1px solid #e0ebe9;font-size:14px}
    section button:hover,section button:focus{background:#dcefeb;outline-offset:-3px}
    footer{color:#4c6769;font-size:12px}
    @media(max-width:600px){#launch{writing-mode:vertical-rl;min-height:62px;padding:9px}#launch span{display:none}}
    @media print{#launch,dialog{display:none}}
  `)
  root.adoptedStyleSheets = [sheet]
  // Only constant markup enters this template. All app labels are plain text.
  root.innerHTML = `<button id="launch" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k"
    title="Find a control (Ctrl / ⌘ K)"><span aria-hidden="true">⌕</span>Find</button>
    <dialog aria-labelledby="title"><header>FIELD GUIDE<button id="close" aria-label="Close guide">×</button></header>
    <h2 id="title"></h2><ol></ol>
    <input type="search" placeholder="Find a control on this screen" aria-label="Find a control" autocomplete="off">
    <section aria-label="Matching controls"></section>
    <footer><output aria-live="polite"></output><span>Enter to focus · Esc to close</span></footer></dialog>`
  const get = selector => root.querySelector(selector)
  const dialog = get('dialog'), search = get('input'), list = get('section')
  const launch = get('#launch')
  get('h2').textContent = title
  for (const text of steps) {
    const li = document.createElement('li')
    li.textContent = text
    get('ol').append(li)
  }
  const controls = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button][tabindex]'
  function available(el) {
    return el.isConnected && !el.matches(':disabled,[aria-disabled=true]') &&
      !el.closest('[inert],[aria-hidden=true]') && el.getClientRects().length &&
      getComputedStyle(el).visibility === 'visible'
  }
  function render() {
    const query = search.value.trim().toLocaleLowerCase()
    dialog.querySelector('ol').hidden = Boolean(query)
    list.replaceChildren()
    let count = 0
    for (const el of document.querySelectorAll(controls)) {
      if (!available(el)) continue
      const label = (el.getAttribute('aria-label') || el.title || el.labels?.[0]?.innerText ||
        el.placeholder || el.innerText || '').replace(/\s+/g,' ').trim()
      if (!label || !label.toLocaleLowerCase().includes(query)) continue
      const hit = document.createElement('button')
      hit.textContent = label.slice(0,120)
      hit.onclick = () => {
        if (!available(el)) { render(); search.focus(); return }
        dialog.close()
        el.scrollIntoView({block:'center',inline:'nearest'})
        el.focus({preventScroll:true})
        el.animate([{outline:'4px solid #00b2a2', outlineOffset:'2px'},
          {outline:'4px solid transparent', outlineOffset:'5px'}], {duration:1600})
      }
      list.append(hit)
      count++
    }
    get('output').textContent = count ? count + (count === 1 ? ' match' : ' matches') : 'No matches. Try another word.'
    list.scrollTop = 0
  }
  // If the guide opens during the initial replay, pick up controls as the app renders.
  const ready = new MutationObserver(() => {
    if (!dialog.open || list.childElementCount) return
    render()
    if (list.childElementCount) ready.disconnect()
  })
  dialog.addEventListener('close', () => ready.disconnect())
  function open() {
    if (dialog.open || document.querySelector('dialog[open]')) return
    root.append(dialog)
    search.value = ''
    render()
    if (!list.childElementCount) ready.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']})
    dialog.showModal()
    dialog.scrollTop = 0
    search.focus()
  }
  dialog.addEventListener('close', () => { if (!dialog.open) dialog.remove() })
  dialog.remove()
  launch.onclick = open
  dialog.querySelector('#close').onclick = () => dialog.close()
  search.oninput = render
  root.addEventListener('keydown', e => {
    if (!dialog.open) return
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); dialog.close() }
    if (e.key === 'Enter' && e.target === search) { e.preventDefault(); list.firstChild?.click() }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = e.target === search ? (e.key === 'ArrowDown' ? list.firstChild : list.lastChild)
        : (e.key === 'ArrowDown' ? e.target.nextElementSibling : e.target.previousElementSibling)
      ;(next || search).focus()
    }
  })
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey &&
      !e.target.closest?.('input,textarea,select,[contenteditable]') && !document.querySelector('dialog[open]')) {
      e.preventDefault()
      e.stopImmediatePropagation()
      open()
    }
  },true)
  document.body.append(host)
  // Keep the tab off the app's touch targets as the document scrolls.
  let frame
  function place() {
    frame = 0
    const w = launch.offsetWidth, h = launch.offsetHeight
    // Exclude every control that crosses the tab's full width, including
    // controls aligned near the edge after an asynchronous replay.
    const edge = document.documentElement.clientWidth - w - 5
    const occupied = Array.from(document.querySelectorAll(controls + ", .money"), node => node.getBoundingClientRect())
      .filter(r => r.width && r.height && r.right > edge && r.left < innerWidth &&
        r.bottom > 0 && r.top < innerHeight)
    const start = Math.round(innerHeight * .68)
    const positions = [start, ...occupied.flatMap(r => [Math.ceil(r.bottom + 5), Math.floor(r.top - h - 5)])]
    const best = positions.filter(y => y >= 4 && y + h <= innerHeight - 4 &&
      occupied.every(r => y >= r.bottom + 4 || y + h + 4 <= r.top))
      .sort((a,b) => Math.abs(a-start) - Math.abs(b-start))[0]
    launch.style.top = (best ?? start) + 'px'
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(place) }
  addEventListener('resize',schedule)
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('load',schedule)
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true})
  document.fonts.ready.then(schedule)
  schedule()
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installGuide, {once:true})
else installGuide()
