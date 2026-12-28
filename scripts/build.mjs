import {build} from 'esbuild'
import {mkdirSync,copyFileSync,rmSync,existsSync} from 'node:fs'
rmSync('dist',{recursive:true,force:true})
mkdirSync('dist')
for (const file of ['index.html','style.css','mark.svg']) if(existsSync('ui/'+file)) copyFileSync('ui/'+file,'dist/'+file)
const font='node_modules/@fontsource-variable/inter/'
copyFileSync(font+'files/inter-latin-wght-normal.woff2','dist/inter.woff2')
copyFileSync(font+'LICENSE','dist/Inter-license.txt')
for(const name of ['app','engine']) if(existsSync('ui/'+name+'.js')) await build({
  entryPoints:['ui/'+name+'.js'],bundle:true,platform:'browser',define:{global:'globalThis','process.env.NODE_ENV':'"production"'},
  inject:name==='engine'?['ui/shim.js']:[],outfile:'dist/'+name+'.js',minify:true,legalComments:'linked',logLevel:'info'
})
