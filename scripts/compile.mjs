import solc from 'solc'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const file = 'Countertop.sol'
const product = 'lib/artifact.json'
const request = {
  language:'Solidity',
  sources:{[file]:{content: readFileSync('contracts/'+file, 'utf8')}},
  settings:{
    evmVersion:'shanghai', optimizer:{enabled:true,runs:200},
    outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}
  }
}
const result = JSON.parse(solc.compile(JSON.stringify(request)))
if(result.errors?.length) throw Error(result.errors.map(e=>e.formattedMessage).join('\n'))
const {abi,evm} = result.contracts[file].Countertop
const output = JSON.stringify({compiler:solc.version(),abi,bytecode:'0x'+evm.bytecode.object}, null,2)+'\n'
if(process.argv.includes('--check')) assert.equal(output,readFileSync(product,'utf8'), 'Run npm run compile')
else writeFileSync(product,output)
console.log('Countertop compiled',solc.version(), evm.bytecode.object.length/2, 'bytes')
