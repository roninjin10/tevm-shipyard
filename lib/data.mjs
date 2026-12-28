import examples from '../fixtures/pull-request.json' with {type:'json'}
export const sample = Object.freeze(examples.map(Object.freeze))
export const LIMIT = 20
export const CAP = 10
export const seeds = Object.freeze({
  fresh: {balance:'5000000000000000000', steps:[]},
  returning: {balance:'2500000000000000000', steps:[['checkout']]},
  late: {balance:'1000000000000000001', steps:[['checkout'],['advance',31]]}
})
for(const seed of Object.values(seeds)){
  seed.steps.forEach(Object.freeze)
  Object.freeze(seed.steps)
  Object.freeze(seed)
}
export function check(valid, message) {
  if (!valid) throw new Error(message)
}
export function shape(input, keys) {
  check(input && Object.getPrototypeOf(input) === Object.prototype &&
    Reflect.ownKeys(input).length === keys.length && keys.every(key => {
      const desc = Object.getOwnPropertyDescriptor(input,key)
      return desc?.enumerable && Object.hasOwn(desc,'value')
    }), 'Expected only these fields — '+keys.join(', '))
}
export function range(n, min, max, label) {
  check(Number.isSafeInteger(n) && n>=min && n<=max, label+' must be an integer from '+min+' to '+max)
  return n
}
export function label(name) {
  check(typeof name==='string' && name.length<=32 && /^[a-z0-9][a-z0-9./_-]*$/i.test(name),'Use 1–32 letters, numbers, dots, /, _ or - starting with a letter or number')
  return name
}
export function manifest(m){
  shape(m,['version','name','art','seed','window','price','ttl'])
  check(m.version===1,'Expected manifest version 1')
  label(m.name)
  range(m.art,0,2,'Print')
  check(typeof m.seed==='string' && Object.hasOwn(seeds,m.seed),'Unknown seed. Choose fresh, returning or late')
  range(m.window,0,365,'Refund window')
  check(typeof m.price==='string' && m.price.length<=18 && /^[1-9][0-9]*$/.test(m.price) && BigInt(m.price)<=900000000000000000n,'Price must be 1 to 900000000000000000 wei in a decimal string')
  range(m.ttl,1,1440,'Lifetime in minutes')
  return {...m}
}
export function action(kind, days) {
  if(kind==='advance') return [kind,range(days,1,365,'Days')]
  check((kind==='checkout'||kind==='refund') && days===undefined,'Expected checkout, advance with days, or refund')
  return [kind]
}
export function steps(list) {
  check(Array.isArray(list) && list.length<=LIMIT,'Maximum '+LIMIT+' actions. Reset to start again')
  return Array.from(list,s=>{
    check(Array.isArray(s) && s.length===(s[0]==='advance'?2:1),'Invalid replay step')
    return action(s[0],s[1])
  })
}
export function snapshot(input) {
  shape(input,['version','manifest','steps'])
  check(input.version===1,'Unknown replay version')
  return {version:1,manifest:manifest(input.manifest), steps:steps(input.steps)}
}
export function parse(text,max=8192) {
  check(typeof text==='string' && text.length<=max && new TextEncoder().encode(text).length<=max,'JSON exceeds '+max+' bytes')
  try {return JSON.parse(text)} catch {throw Error('Invalid JSON. Check quotes and commas.')}
}
export function readFixture(text){
  const input=parse(text)
  return input?.manifest?snapshot(input):{version:1,manifest:manifest(input),steps:[]}
}
export function wei(text){
  check(typeof text==='string' && /^0?\.\d{1,18}$/.test(text),'Enter a fractional ETH amount with up to 18 digits after the decimal')
  return String(BigInt(text.split('.')[1].padEnd(18,'0')))
}
export function eth(value) {
  const n=String(value).padStart(19,'0')
  return (n.slice(0,-18)+'.'+n.slice(-18)).replace(/0+$/,'').replace(/\.$/,'')
}
