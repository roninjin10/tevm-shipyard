import type { Address, Hex, PublicClient, Abi } from 'viem'
export interface Manifest {
  version:1
  name:string
  art:0|1|2
  seed:'fresh'|'returning'|'late'
  price:string
  window:number
  ttl:number
}
export type Step=['advance',number]|['checkout']|['refund']
export interface Snapshot { version:1; manifest:Manifest; steps:Step[] }
export interface Receipt {
  status:'success'|'reverted'; reason:string|null; blockNumber:string; transactionHash:Hex; blockHash:Hex;
  before:string; after:string; gasUsed:string; effectiveGasPrice:string; fee:string;
  input:{kind:Step[0]|'deploy';args:string[];from:Address;to:Address|null;value:string}
  events:{eventName:string;args:Record<string,string>}[]
}
export interface State {
 address:Address; codeHash:Hex; buyer:Address; customer:Address; price:string; window:string
 day:string; bought:string; paid:boolean; balance:string; held:string
}
interface Options { signal?:AbortSignal }
interface View { state:State; receipts:Receipt[] }
export interface Preview {
 readonly id:number; readonly until:number; readonly address:Address
 readonly client:Pick<PublicClient,'getCode'|'getBalance'|'getTransactionReceipt'|'readContract'|'call'>
 inspect():View
 snapshot():Snapshot
 run(kind:Step[0],days?:number,options?:Options):Promise<{receipt:Receipt;state:State}>
 reset(options?:Options):Promise<View>
 close():void
}
export function createYard(config?:{timeout?:number;capacity?:number;now?:()=>number}):{
 open(input:Manifest|Snapshot,options?:Options):Promise<Preview>
 stats():{allocated:number;capacity:number;busy:number;total:number;steps:number;reclaimed:number}
 subscribe(fn:(event:{type:string;name:string;at:number;id:number;receipt?:Receipt;state?:State;op?:string;until?:number})=>void):()=>void
 sweep():void
 dispose():void
}
export const sample:readonly Manifest[]
export const abi:Abi
export const buyer:Address
export const seeds:Record<Manifest['seed'],{balance:string;steps:Step[]}>
export function manifest(value:unknown):Manifest
export function snapshot(value:unknown):Snapshot
export function readFixture(json:string):Snapshot
