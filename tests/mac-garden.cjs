'use strict'
// Exercise the installed Swift helper against an ordinary macOS window owned
// by this test. Never move a user's window or send keyboard or mouse events.
const {spawn,spawnSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
if(!process.versions.electron){
  const env={...process.env}
  delete env.ELECTRON_RUN_AS_NODE
  const run=spawnSync(require('electron'),[__filename,path.resolve(process.argv[2])],{env,stdio:'inherit',timeout:40000})
  if(run.error)throw run.error
  process.exit(run.status??1)
}
const {app,BrowserWindow,screen}=require('electron')
const {createInterface}=require('node:readline')
const {scene}=require('../electron/growth.cjs')
const {surfaceArea}=require('../electron/tracking.cjs')
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'pawpal-test-')))
const helper=process.argv[2]
async function check(){
  const display=screen.getPrimaryDisplay()
  const work=display.workArea
  const regular=new BrowserWindow({width:380,height:240,show:false,title:'PawPal'})
  regular.showInactive()
  const overlay=new BrowserWindow({frame:false,transparent:true,show:false,focusable:false,type:'panel',
    hasShadow:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false,
      preload:path.resolve(__dirname,'../electron/preload.cjs')}})
  overlay.setIgnoreMouseEvents(true)
  overlay.setAlwaysOnTop(true,'screen-saver')
  overlay.setBounds({...display.bounds,height:display.bounds.height-1},false)
  await overlay.loadFile(path.resolve(__dirname,'../src/garden.html'))
  overlay.showInactive()
  const proc=spawn(helper,['--garden','0','--watch'],{stdio:['pipe','pipe','inherit']})
  const source=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  async function sample(mode){
    proc.stdin.write(mode+'\n')
    for(;;){
      const {done,value}=await source.next()
      assert.ok(!done,'native window reader stopped')
      if(!value.startsWith('{'))continue
      return JSON.parse(value).windows.find(w=>w.id.startsWith(process.pid+'-')&&w.width<600)
    }
  }
  try{
    let samples=0,largest=0
    for(const [dx,dy] of [[36,100],[47,105],[66,119],[85,124],[107,137],[130,148],[104,50],[41,0]]){
      regular.setPosition(work.x+dx,work.y+dy,false)
      const expected=regular.getBounds()
      let win
      for(let n=0;n<40;n++){
        win=await sample(samples===0?'scan':'motion')
        if(win&&Math.abs(expected.x-win.x)<=1&&Math.abs(expected.y-win.y)<=1)break
        await delay(12)
      }
      assert.ok(win,'Test window should be visible to the garden')
      const frame=scene([{...win,plant:'ivy',born:Date.now()-3000}],work,null,{density:2})
      assert.equal(frame.plots.length,1)
      const content=overlay.getContentBounds()
      overlay.webContents.send('gardenFrame',{...frame,density:2,eco:false,falls:[],area:surfaceArea(work,content)})
      const measured=await overlay.webContents.executeJavaScript(
        "(()=>{const c=document.querySelector('#sprouts canvas'),r=c.getBoundingClientRect();"+
        "return [r.left+44,r.top+(GardenSurface.frame.plots[0].down?15:55),r.right-46]})()")
      largest=Math.max(largest,Math.abs(measured[0]+content.x-expected.x),
        Math.abs(measured[1]+content.y-expected.y),Math.abs(measured[2]+content.x-expected.x-expected.width))
      samples++
    }
    console.log('Quartz to Electron garden alignment:',samples,'positions, max error',largest,'pt at scale',display.scaleFactor)
    assert.ok(largest<=1,'The garden must stay on the test window edges')
  }finally{
    proc.stdin.end()
    regular.destroy()
    overlay.destroy()
  }
}
app.whenReady().then(check).then(()=>app.exit(0),e=>{console.error(e);app.exit(1)})
