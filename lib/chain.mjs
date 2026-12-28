import {createMemoryClient} from '@tevm/memory-client'
import {decodeErrorResult, decodeEventLog, encodeDeployData, encodeFunctionData, keccak256, zeroAddress} from 'viem'
import artifact from './artifact.json' with {type:'json'}
import {check,seeds} from './data.mjs'

export const buyer='0x1000000000000000000000000000000000000001'
export const abi=artifact.abi
const encode=(functionName,args=[])=>encodeFunctionData({abi,functionName,args})
const json=value=>JSON.parse(JSON.stringify(value,(_,v)=>typeof v==='bigint'?v.toString():v))
const explain=raw=>{
  try {return decodeErrorResult({abi,data:raw}).args[0]} catch {return 'EVM revert'}
}

export async function deploy(m,guard){
  const client=createMemoryClient({miningConfig:{type:'manual'}})
  const receipts=[]
  let address, state, codeHash
  await client.tevmSetAccount({address:buyer,balance:BigInt(seeds[m.seed].balance)})
  async function transact([kind,days]){
    guard()
    const args=kind==='deploy'?[BigInt(m.price),BigInt(m.window)]:days?[BigInt(days)]:[]
    const value=kind==='checkout'?BigInt(m.price):0n
    const data=kind==='deploy'?encodeDeployData({...artifact,args}):encode(kind,args)
    const before=await client.getBalance({address:buyer})
    guard()
    const result=await client.tevmCall({from:buyer,to:address,data,value,gas:2000000n,addToMempool:true,throwOnFail:false})
    guard()
    check(result.txHash,'Tevm did not submit the transaction')
    await client.tevmMine()
    guard()
    const mined=await client.getTransactionReceipt({hash:result.txHash})
    if(kind==='deploy'){
      check(mined.status==='success' && mined.contractAddress,'Deployment failed')
      address=mined.contractAddress
      const code=await client.getCode({address})
      check(code && code!=='0x','No runtime code')
      codeHash=keccak256(code)
    }
    const [price,window,day,bought,customer]=await client.readContract({address,abi,functionName:'inspect'})
    const balance=await client.getBalance({address:buyer})
    const held=await client.getBalance({address})
    guard()
    state=json({price,window,day,bought,customer,paid:customer!==zeroAddress,balance,held,address,codeHash,buyer})
    const {transactionHash,blockHash,blockNumber,gasUsed,effectiveGasPrice,status,logs}=mined
    const receipt=json({transactionHash,blockHash,blockNumber,gasUsed,effectiveGasPrice,status,
      fee:gasUsed*effectiveGasPrice,reason:status==='reverted'?explain(result.rawData):null,
      events:logs.map(log=>decodeEventLog({abi,data:log.data,topics:log.topics})),before,after:balance,
      input:{kind,args,value,from:buyer,to:kind==='deploy'?null:address}})
    receipts.push(receipt)
    return {receipt,state}
  }
  await transact(['deploy'])
  for(const step of seeds[m.seed].steps) await transact(step)
  return {
    transact,
    view:()=>structuredClone({state,receipts}),
    async read({method,params}){
      const arg=params?.[0]
      if(method==='eth_call'){
        check(typeof arg?.data==='string' && ['inspect','price','window','day','buyer','bought','checkout','refund'].some(k=>encode(k)===arg.data) && arg.to?.toLowerCase()===address.toLowerCase(),'Only store calls allowed')
        const value=arg.value??'0x0'
        check(typeof value==='string' && /^0x[\da-f]{1,16}$/i.test(value),'Invalid call value')
        return client.request({method,params:[{from:buyer,to:address,data:arg.data,value},'latest']})
      }
      if(method==='eth_getBalance'||method==='eth_getCode'){
        check(typeof arg==='string' && [address.toLowerCase(),buyer].includes(arg.toLowerCase()),'Unknown local account')
        return client.request({method,params:[arg,'latest']})
      }
      if(method==='eth_getTransactionReceipt' && receipts.some(r=>r.transactionHash===arg))
        return client.request({method,params:[arg]})
      throw Error('Unsupported preview read')
    }
  }
}
