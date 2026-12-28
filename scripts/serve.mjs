import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'
export function serve(port=0) {
 const server=createServer(async(req,res)=>{
   const file=req.url==='/'?'index.html':req.url.slice(1)
   const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'}
   if(!/^[a-z0-9._-]+$/i.test(file)||!Object.hasOwn(mime,extname(file))) return res.writeHead(404).end()
   try{
    const data=await readFile(new URL('../dist/'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':mime[extname(file)],'Content-Security-Policy':"default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",'Cache-Control':'no-cache'})
    res.end(data)
   }catch{res.writeHead(404).end()}
 })
 return new Promise(resolve=>server.listen(port,'127.0.0.1',()=>resolve({url:'http://127.0.0.1:'+server.address().port,server})))
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) console.log((await serve(Number(process.argv[2]||4173))).url)
