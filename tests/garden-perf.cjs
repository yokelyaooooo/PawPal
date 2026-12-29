'use strict'
// Uses the same test profile as garden-ui. No screenshots or real window data.
const {_electron}=require('playwright')
const path=require('node:path'),fs=require('node:fs')
const root=path.resolve(__dirname,'..')
fs.mkdirSync(path.join(root,'.test'),{recursive:true})
const dir=fs.mkdtempSync(path.join(root,'.test','garden-perf-'))
const env={...process.env,PAWPAL_TEST_DIR:dir}
delete env.ELECTRON_RUN_AS_NODE
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const fixture=path.join(dir,'garden-fixture.json')
const tools=process.argv.slice(2)
const exe=tools.find(arg=>/\.exe$/i.test(arg))
let app
async function run(){
  app=await _electron.launch({...(exe?{executablePath:path.resolve(exe),args:[]}:{args:[root]}),env})
  const page=async name=>{
    for(let i=0;i<150;i++){
      const found=app.windows().find(p=>p.url().endsWith('/'+name+'.html'))
      if(found)return found
      await wait(75)
    }
    throw Error('missing '+name)
  }
  const panel=await page('index')
  await panel.waitForSelector('#pets canvas')
  const bounds=await app.evaluate(({screen})=>screen.getPrimaryDisplay().workArea)
  const w=Math.min(520,Math.floor((bounds.width-110)/2)),h=Math.min(350,Math.floor((bounds.height-180)/2))
  const windows=Array.from({length:4},(_,i)=>({id:String(i),app:'Demo',width:w,height:h,
    x:bounds.x+20+i%2*(w+55),y:bounds.y+102+Math.floor(i/2)*(h+40)}))
  const put=idle=>{
    fs.writeFileSync(fixture+'.tmp',JSON.stringify({windows,idle,alive:windows.map(w=>w.id)}))
    fs.renameSync(fixture+'.tmp',fixture)
  }
  put(0)
  await panel.evaluate(eco=>set({garden:{enabled:true,mode:'same',flower:'sakura',visits:false,density:2,eco}}),tools.includes('--eco'))
  if(tools.includes('--pet')){
    const overlay=await page('overlay')
    await overlay.evaluate(()=>pet.point({x:260,y:245}))
  }
  await wait(3200)
  const layers=app.windows().filter(p=>/\/(garden|overlay)\.html$/.test(p.url()))
  const layer=layers.find(p=>p.url().endsWith('/garden.html'))||layers[0]
  const info=await panel.evaluate(()=>window.paw.garden('info'))
  if(!info.plots)throw Error('no active plots')
  console.log(JSON.stringify({screensize:[bounds.width,bounds.height],windows:info.plots,renderers:layers.length,
    withPet:tools.includes('--pet'),eco:tools.includes('--eco')}))
  await layer.evaluate(()=>{
    const draw=Flora.draw
    window.draws=0
    Flora.draw=(...args)=>{draws++;return draw(...args)}
  })
  const sample=()=>app.evaluate(({app,BrowserWindow})=>{
    const ids=BrowserWindow.getAllWindows().filter(w=>/\/(garden|overlay)\.html$/.test(w.webContents.getURL())).map(w=>w.webContents.getOSProcessId())
    const metrics=app.getAppMetrics().filter(m=>ids.includes(m.pid))
    return {cpu:metrics.reduce((n,m)=>n+m.cpu.cumulativeCPUUsage,0),
      privateMB:Math.round(metrics.reduce((n,m)=>n+(m.memory.privateBytes||m.memory.workingSetSize),0)/1024)}
  })
  for(const phase of ['still','butterflies']){
    if(phase==='butterflies'){put(60);await wait(1000)}
    await layer.evaluate(()=>{draws=0})
    const before=await sample()
    await wait(6000)
    const after=await sample()
    const draws=await layer.evaluate(()=>window.draws)
    const pixels=await Promise.all(layers.map(p=>p.evaluate(()=>[...document.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height,0))))
    console.log(JSON.stringify({phase,seconds:6,privateMB:after.privateMB,cpuMs:Math.round(1000*(after.cpu-before.cpu)),draws,pixels:pixels.reduce((a,b)=>a+b,0)}))
  }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await app?.close()})
