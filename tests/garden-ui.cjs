'use strict'
const {_electron}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),dist=process.argv.includes('--packaged')
const temp=path.join(root,'.test')
fs.mkdirSync(temp,{recursive:true})
const dir=fs.mkdtempSync(path.join(temp,'garden-'))
const fixture=path.join(dir,'garden-fixture.json')
const album=path.join(dir,'WindowGarden')
const env={...process.env,PAWPAL_TEST_DIR:dir}
delete env.ELECTRON_RUN_AS_NODE
const delay=n=>new Promise(r=>setTimeout(r,n))
async function until(fn){
  for(let i=0;i<120;i++){
    const value=await fn()
    if(value)return value
    await delay(100)
  }
  throw Error('Timed out: '+fn)
}
let app
const pages=name=>app.windows().filter(p=>p.url().endsWith('/'+name+'.html'))
const errors=[]
async function run(){
  const exe=process.platform==='darwin'?process.env.PAWPAL_MAC_EXE:path.join(root,'release/win-unpacked/PawPal.exe')
  app=await _electron.launch({...(dist?{executablePath:exe,args:[]}:{args:[root]}),env})
  const watch=p=>p.on('pageerror',e=>errors.push(e.stack))
  app.on('window',watch)
  for(const page of app.windows())watch(page)
  const main=await until(()=>pages('index')[0])
  const overlay=await until(()=>pages('overlay')[0])
  main.setDefaultTimeout(8500)
  await main.waitForSelector('#pets canvas')
  const area=await app.evaluate(({screen})=>screen.getPrimaryDisplay().workArea)
  const w=Math.min(310,Math.floor((area.width-120)/2))
  const a={id:'a',x:area.x+20,y:area.y+145,width:w,height:245}
  const b={...a,id:'b',x:a.x+w+53}
  const today=new Date(2026,5,1,23,59,56).getTime()
  const put=(windows,idle=0,now=today,alive=windows.map(w=>w.id))=>{
    fs.writeFileSync(fixture+'.tmp',JSON.stringify({windows,idle,now,alive}))
    fs.renameSync(fixture+'.tmp',fixture)
  }
  put([a,b])
  const click=s=>main.locator(s).click({force:true})
  await click('[data-tab=garden]')
  assert.equal(await main.getAttribute('[data-garden=enabled]','aria-checked'),'false')
  assert.equal(pages('garden').length,0)
  assert.equal(await main.getAttribute('[data-plant-mode=random]','aria-pressed'),'true')
  for(const key of ['sakura','daisy','ivy'])await click('[data-plant='+key+']')
  await click('[data-plant=tulip]')
  assert.deepEqual(await main.evaluate(()=>settings.garden.flowers),['tulip'])
  await main.selectOption('#density','3')
  await click('[data-garden=enabled]')
  const single=await app.evaluate(({screen})=>screen.getAllDisplays().length===1)
  const layer=single?overlay:await until(()=>pages('garden')[0])
  layer.setDefaultTimeout(9000)
  await layer.waitForFunction(()=>GardenSurface.frame?.links.length===1)
  if(single)assert.equal(pages('garden').length,0)
  assert.deepEqual(await layer.evaluate(()=>GardenSurface.frame.plots.map(p=>p.plant)),['tulip','tulip'])
  await click('[data-plant=lavender]')
  await click('#shufflePlants')
  await click('[data-plant-mode=same]')
  await click('[data-plant=sun]')
  await layer.waitForFunction(()=>GardenSurface.frame.plots.every(p=>p.plant==='sun'))
  await click('[data-plant-mode=random]')
  await layer.waitForFunction(()=>GardenSurface.frame.plots.every(p=>['lavender','tulip'].includes(p.plant)))
  await click('[data-garden=eco]')
  await layer.waitForFunction(()=>GardenSurface.frame.eco&&!GardenSurface.busy)
  assert.equal(await layer.evaluate(()=>GardenSurface.frame.density),3)
  assert.ok(await layer.evaluate(()=>[...document.querySelectorAll('#sprouts canvas')].every(c=>
    c.height<innerHeight&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0))))
  const unchanged=await layer.evaluate(()=>{
    window.plantRepaints=0
    const draw=Flora.draw
    Flora.draw=(c,frame,...args)=>{if(frame.plots.length)window.plantRepaints++;return draw(c,frame,...args)}
    return GardenSurface.frame.plots[0].plant
  })
  put([{...a,x:a.x+12},b])
  await layer.waitForFunction(()=>GardenSurface.frame.plots[0].x===32)
  assert.equal(await layer.evaluate(()=>window.plantRepaints),0)
  assert.equal(await layer.evaluate(()=>GardenSurface.frame.plots[0].plant),unchanged)
  put([a,b])
  await layer.waitForFunction(()=>GardenSurface.frame.plots[0].x===20)
  await click('[data-garden=eco]')
  const props=await app.evaluate(({BrowserWindow},shared)=>{
    const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith(shared?'/overlay.html':'/garden.html'))
    return {focus:w.isFocusable(),top:w.isAlwaysOnTop(),handle:w.getNativeWindowHandle().readUInt32LE()}
  },single)
  assert.equal(props.focus,false);assert.equal(props.top,true)
  if(process.platform==='win32'){
    const check=spawnSync('powershell.exe',['-NoProfile','-Command',
      'Add-Type -Name Win -Namespace Garden -MemberDefinition \'[System.Runtime.InteropServices.DllImport("user32.dll")]public static extern int GetWindowLong(System.IntPtr hwnd, int index);\'; [Garden.Win]::GetWindowLong([IntPtr]'+props.handle+',-20) -band 32'],{encoding:'utf8',windowsHide:true})
    assert.equal(check.stdout.trim(),'32','Windows garden overlay must ignore mouse clicks')
  }
  console.log('Shared rendering, selection, random pool, eco, pixel coverage and input transparency OK')
  await overlay.evaluate(()=>pet.point({x:200,y:202}))
  put([a,b],42)
  await layer.waitForFunction(()=>GardenSurface.frame.butterflies&&document.querySelectorAll('.flight').length===2)
  await overlay.waitForFunction(()=>!!pet.gardenVisit,undefined,{timeout:6000})
  await overlay.evaluate(()=>pet.point({x:211,y:208}))
  assert.equal(await overlay.evaluate(()=>pet.gardenVisit),null)
  const pick=await layer.evaluate(()=>GardenSurface.frame.plots[0].plant)
  put([b],0,today,['a','b'])
  await layer.waitForFunction(()=>GardenSurface.frame.plots.length===1)
  assert.equal(await layer.evaluate(()=>GardenSurface.bursts),0)
  put([a,b])
  await layer.waitForFunction(()=>GardenSurface.frame.plots.length===2)
  assert.equal(await layer.evaluate(()=>GardenSurface.frame.plots[0].plant),pick)
  put([b])
  await layer.waitForFunction(()=>GardenSurface.bursts>0||matchMedia('(prefers-reduced-motion: reduce)').matches)
  await click('[data-garden=butterflies]')
  put([b],61)
  await overlay.waitForFunction(()=>pet.gardenVisit&&!pet.gardenVisit.flutter)
  assert.equal(await layer.evaluate(()=>GardenSurface.frame.butterflies),false)
  console.log('Idle visits, input return, minimize, falling petals and toggles OK')
  const checkCard=async day=>{
    const file=path.join(album,day+'.png')
    await until(()=>fs.existsSync(file))
    const data=fs.readFileSync(file)
    assert.ok(data.length>20000)
    assert.equal(data.readUInt32BE(16),1600);assert.equal(data.readUInt32BE(20),1000)
    return data
  }
  await click('#saveGarden')
  await checkCard('2026-06-01')
  fs.renameSync(path.join(album,'2026-06-01.png'),path.join(dir,'manual.png'))
  put([a,b],0,today+8000)
  await until(()=>fs.readFileSync(path.join(dir,'garden.json'),'utf8').includes('2026-06-02'))
  await until(()=>!JSON.parse(fs.readFileSync(path.join(dir,'garden.json'),'utf8')).pending.length)
  await checkCard('2026-06-01')
  const journal=fs.readFileSync(path.join(dir,'garden.json'),'utf8')
  assert.doesNotMatch(journal,/Reader|Code|windows|width|pdf|480/)
  await click('[data-garden=daily]')
  put([b],0,today+86409000)
  await until(()=>fs.readFileSync(path.join(dir,'garden.json'),'utf8').includes('2026-06-03'))
  assert.equal(fs.existsSync(path.join(album,'2026-06-02.png')),false)
  await main.evaluate(()=>window.paw.timer('start',25))
  const empty=async()=>single?await overlay.evaluate(()=>!GardenSurface.frame&&!document.querySelector('#sprouts canvas')):!pages('garden').length
  await until(empty)
  await main.evaluate(()=>window.paw.timer('reset'))
  await until(async()=>!(await empty()))
  await click('[data-garden=enabled]')
  await until(empty)
  assert.deepEqual(errors,[])
  console.log('Manual card, rollover, daily opt-out, privacy, focus pause and layer teardown OK')
}
run().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(async()=>{await app?.close()})
