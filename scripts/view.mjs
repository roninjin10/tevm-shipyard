import {serve} from './serve.mjs'
import {chromium} from 'playwright'
const {url,server}=await serve()
const browser=await chromium.launch({args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:1360,height:970}})
 page.on('pageerror',console.log)
 page.on('console',m=>console.log(m.text().slice(0,190)))
 await page.goto(url)
 await page.waitForSelector('.row:nth-child(3)',{timeout:10000}).catch(()=>{})
 console.log((await page.locator('body').innerText()).slice(0,700))
 await page.screenshot({path:'review.png'})
}finally{await browser.close();server.close()}
