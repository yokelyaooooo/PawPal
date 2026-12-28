// Exercise the normal desktop tracking loop. Move only the sampled point for simulation,
// never change the real pointer. Use a faint nonzero surface only during Windows hit testing.
const {app,BrowserWindow,screen}=require('electron')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const dir=path.resolve(__dirname,'../.test')
fs.mkdirSync(dir,{recursive:true})
const profile=fs.mkdtempSync(path.join(dir,'screen-'))
app.setPath('userData',profile)
fs.writeFileSync(path.join(profile,'preferences.json'),JSON.stringify({shortcut:false,pet:'british',outfits:{british:{hood:'bunny',coat:'bee'}}}))
let overlay,toy
app.on('browser-window-created',(_,window)=>{
  if(window.isFocusable())window.show=()=>{}
  else if(!overlay){overlay=window;window.setOpacity(0)}
  else {toy=window;window.setOpacity(0)}
})
const children=require('node:child_process'),spawn=children.spawn
const helpers=[]
children.spawn=(file,...args)=>{
  const proc=spawn(file,...args)
  if(/^PawInput(\.exe)?$/i.test(path.basename(file)))helpers.push(proc)
  return proc
}
require('../electron/main.cjs')
children.spawn=spawn
app.whenReady().then(async()=>{
  try{
    for(let n=0;n<80&&!overlay?.isVisible();n++)await wait(100)
    assert.ok(overlay?.isVisible(),'live desktop layer not shown')
    const read=expression=>overlay.webContents.executeJavaScript(expression)
    assert.equal(overlay.isFocused(),false)
    let actual=screen.getCursorScreenPoint()
    let b=screen.getDisplayNearestPoint(actual).bounds
    for(let i=0;i<3;i++){
      const offset=(i+1)*80
      screen.getCursorScreenPoint=()=>({x:b.x+offset,y:b.y+offset})
      // IPC can update the pointer before the first frame for this position.
      // Wait for the direction-change hold to finish as well as the spring.
      let settled=false
      for(let j=0;j<90;j++){
        settled=await read('pet.pointer?.x==='+offset+' && !!pet.pos && pet.last-pet.motion.moved>=265 && !pet.easing')
        if(settled)break
        await wait(35)
      }
      assert.ok(settled,'desktop did not settle at '+offset)
      const p=await read('pet.pointer')
      assert.equal(p.x,offset);assert.equal(p.y,offset)
      const follow=await read('[pet.pos.x,pet.pos.y,pet.followSide,pet.previous,pet.pointer.x]')
      console.log('Follow sample',follow)
      assert.ok(Math.abs(follow[0]-follow[4])>20)
    }
    assert.ok(await read('pet.pos.x<pet.pointer.x'),'the running pet should trail behind rightward travel')
    if(process.argv.includes('--frames')){
      const metrics=await read(`new Promise(resolve=>{
        const deltas=[],start=performance.now()
        let last=start
        function sample(now){
          const t=(now-start)/1000
          pet.point({x:410+230*Math.sin(t*4.2),y:300+154*Math.cos(t*2.7)})
          if(t>.35)deltas.push(now-last)
          last=now
          if(t<3.35)return requestAnimationFrame(sample)
          deltas.sort((a,b)=>a-b)
          resolve({webgl:Model.active(),count:deltas.length,p50:deltas[Math.floor(deltas.length*.5)],p95:deltas[Math.floor(deltas.length*.95)],max:deltas.at(-1)})
        }
        requestAnimationFrame(sample)
      })`)
      console.log('3s follow sample, frame times (ms)',metrics)
      assert.equal(metrics.webgl,true)
    }
    const panel=BrowserWindow.getAllWindows().find(w=>w!==overlay)
    const control=code=>panel.webContents.executeJavaScript(code)
    const followToy=async test=>{
      for(let n=0;n<105;n++){
        if(await read(test))return
        await wait(32)
      }
      throw Error('Unexpected toy state '+test+' '+JSON.stringify(await read('[pet.pointer,pet.previous,pet.motion.act,pet.pos]')))
    }
    // Simulate only the helper's fixed vocabulary. Never synthesize an OS
    // event or put keyboard contents into the renderer.
    const pulse=event=>helpers[0].stdout.push(Buffer.from(event+'\n'))
    pulse('typing')
    await followToy("pet.previous==='typing'&&pet.anim.channels.typing>.6")
    pulse('busy')
    await followToy("pet.previous==='busy'&&pet.anim.channels.waiting>.6")
    pulse('clear')
    await followToy("pet.previous==='sit'")
    pulse('typing')
    await followToy("pet.previous==='typing'")
    pulse('left')
    await followToy("pet.previous==='left'")
    pulse('up')
    console.log('Typing, waiting, clear and mouse priority OK')
    await control("window.paw.toy('begin','yarn')")
    await followToy('pet.pointer?.play')
    assert.ok(toy&&!toy.isFocusable())
    screen.getCursorScreenPoint=()=>({x:b.x+400,y:b.y+250})
    await followToy('pet.pointer.x===400&&pet.pointer.y===250')
    await wait(155)
    await control("window.paw.toy('release')")
    await followToy('pet.motion.act?.toyToken>0')
    await followToy('pet.pointer.play&&Math.abs(pet.pointer.x-400)>35')
    await followToy('!pet.pointer.play')
    assert.equal(await read('pet.pointer.x'),400)
    if(process.platform==='win32'){
      const handle=win=>String(win.getNativeWindowHandle().readUInt32LE())
      await wait(500)
      assert.equal(await read('pet.settings.toyPass'),true)
      overlay.setOpacity(.012);toy.setOpacity(.012)
      await wait(90)
      const point=await read('[pet.pos.x/innerWidth,pet.pos.y/innerHeight]')
      const probe=children.spawnSync('powershell.exe',['-NoProfile','-File',path.join(__dirname,'hit.ps1'),
        handle(overlay),handle(toy),...point.map(String)],{windowsHide:true,encoding:'utf8',timeout:6000})
      overlay.setOpacity(0);toy.setOpacity(0)
      assert.equal(probe.status,0,probe.stderr)
      console.log(probe.stdout.trim())
    }
    await control("window.paw.toy('dismiss')")
    await wait(100)
    assert.ok(toy.isDestroyed())
    console.log('Detached toy followed, contact triggered rebound, mouse tracking restored')
    panel.setSize(720,505)
    await wait(1350)
    const layout=await panel.webContents.executeJavaScript(`[innerWidth,innerHeight,document.body.clientWidth,
      document.querySelector('.toys').getBoundingClientRect().bottom,document.querySelector('.toys').getBoundingClientRect().right]`)
    console.log('Small window CSS bounds',layout)
    assert.ok(layout[2]>=870&&layout[3]<=layout[1]&&layout[4]<=layout[0])
    assert.equal(overlay.webContents.getZoomFactor(),1)
    assert.equal(helpers.length,1)
    helpers[0].stdin.end()
    for(let k=0;k<70&&helpers.length<2;k++)await wait(60)
    assert.equal(helpers.length,2)
    for(let k=0;k<60;k++){
      if(await panel.webContents.executeJavaScript('window.paw.init().then(d=>d.health.ready)'))break
      await wait(60)
    }
    assert.ok(await panel.webContents.executeJavaScript('window.paw.init().then(d=>d.health.ready)'))
    assert.equal(overlay.isFocusable(),false)
    console.log('Native helper reconnected after interruption')
    helpers[1].stdin.end()
    await wait(150)
    await panel.webContents.executeJavaScript('document.querySelector("#enabled").click()')
    await wait(1100)
    assert.equal(helpers.length,2,'pause must cancel pending reconnection')
    assert.equal(overlay.isVisible(),false)
    console.log('Desktop loop OK: display offsets, pointer following, no focus, pause')
    app.quit()
  }catch(e){console.error(e);process.exitCode=1;app.quit()}
})
