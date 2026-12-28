'use strict'
const {_electron}=require('playwright')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')

const root=path.resolve(__dirname,'..')
const temp=path.join(root,'.test')
const dist=process.argv.includes('--packaged')
const screenshot=process.argv.includes('--screenshots')
const mac=process.platform==='darwin'
fs.mkdirSync(temp,{recursive:true})
const user=fs.mkdtempSync(path.join(temp,'ui-'))
const env={...process.env,PAWPAL_TEST_DIR:user}
delete env.ELECTRON_RUN_AS_NODE
let app,main,layer
const errors=[]
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function launch(){
  const executablePath=mac?process.env.PAWPAL_MAC_EXE:path.join(root,'release/win-unpacked/PawPal.exe')
  app=await _electron.launch({...(dist?{executablePath,args:[]}:{args:[root]}),env,timeout:15000})
  app.on('window',watch)
  for(const p of app.windows())watch(p)
  function watch(p){
    p.on('pageerror',err=>errors.push(err.stack))
    p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  }
  for(let i=0;i<100&&(!main||!layer);i++){
    main=app.windows().find(p=>p.url().includes('/index.html'))
    layer=app.windows().find(p=>p.url().includes('/overlay.html'))
    await delay(75)
  }
  assert.ok(main&&layer,'expected both windows')
  main.setDefaultTimeout(12000)
  await main.waitForSelector('#pets canvas')
  await main.waitForFunction(()=>document.querySelector('#status').textContent==='桌面互动已连接',null,{timeout:6000})
  const native=await app.evaluate(({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('overlay.html'))
    return {focus:win.isFocusable(),top:win.isAlwaysOnTop(),handle:win.getNativeWindowHandle().readUInt32LE()}
  })
  assert.equal(native.focus,false);assert.equal(native.top,true)
  if(!mac) {
    const check=spawnSync('powershell.exe',['-NoProfile','-Command',
      'Add-Type -Name Win -Namespace Check -MemberDefinition \'[System.Runtime.InteropServices.DllImport("user32.dll")]public static extern int GetWindowLong(System.IntPtr hwnd, int index);\'; [Check.Win]::GetWindowLong([IntPtr]'+native.handle+',-20) -band 32'],{encoding:'utf8',windowsHide:true})
    assert.equal(check.stdout.trim(),'32','WS_EX_TRANSPARENT must be set')
  }
}
async function snap(name){
  if(!screenshot)return
  await delay(380)
  // Allow the new DOM and an animation tick to reach the compositor, even
  // when the platform throttles an invisible surface to a single frame/s.
  await main.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
  })
  const output=path.join(root,'docs',name+'.png')
  await main.screenshot({path:output,timeout:60000,animations:'disabled'})
}
async function photos(){
  const click=selector=>main.locator(selector).click({force:true})
  for(const id of [0,1,2,3,5,4]){
    await click('#change')
    await main.waitForSelector('#scenery[open]')
    if(id===0)await snap('scenery')
    await click('[data-view="'+id+'"]')
    await main.waitForFunction(id=>settings.scene===id&&stage.frame?.scene===id,id)
    assert.equal(await main.evaluate(()=>document.body.classList.contains('moon')),id===2)
    if(id===5)await snap('winter')
  }
  await click('#change')
  await click('#ambient')
  await click('#scenery .cancel')
  assert.equal(await main.evaluate(()=>settings.ambient),false)
  await click('#change')
  await click('#ambient')
  await click('#scenery .cancel')
  // Exercise the real IPC and encoder without changing the system clipboard
  // or opening a blocking save dialog on the developer's desktop.
  await app.evaluate(({dialog,clipboard})=>{
    dialog.showSaveDialog=async()=>({canceled:true})
    clipboard.writeImage=image=>{global.testCopy=image.getSize()}
  })
  assert.equal(await main.evaluate(()=>window.paw.picture('save',new Uint8Array(14))),'error')
  assert.equal(await main.evaluate(()=>window.paw.picture('gif',new Uint8Array(72))),'error')
  // On a software renderer, drawing these frames can take longer than the
  // three-second history. Hold the last pose until the actual photo shortcut
  // snapshots the timeline, so a live animation tick can't evict the samples.
  const sampleCount=await main.evaluate(()=>{
    const now=performance.now()
    stage.reset()
    stage.last=now-2470
    stage.motion.reset(now-2400)
    stage.motion.action('love',now-2400)
    for(let k=60;k>=0;k--)stage.paint(now-k*40)
    stage.frozen=true
    return stage.moments.take().length
  })
  assert.equal(sampleCount,61,'expected all 61 frames of the 2.4s photo sequence')
  await main.keyboard.press(mac?'Meta+s':'Control+s')
  await main.waitForSelector('#photo[open]')
  const last=await main.evaluate(()=>Number(document.querySelector('#seek').max))
  await click('#earlier')
  assert.equal(Number(await main.inputValue('#seek')),last-1)
  await click('#later')
  await click('#frames button:first-child')
  assert.equal(await main.inputValue('#seek'),'0')
  await main.locator('#seek').focus()
  await main.keyboard.press('End')
  assert.equal(Number(await main.inputValue('#seek')),last)
  await click('#caption')
  assert.equal(await main.getAttribute('#caption','aria-checked'),'false')
  await click('#caption')
  await click('#download')
  await main.waitForFunction(()=>!document.querySelector('#download').disabled)
  assert.equal(await main.textContent('#photoResult'),'')
  for(const type of ['card','sticker']){
    await click('[data-print="'+type+'"]')
    const output=path.join(user,type+'.png')
    await app.evaluate(({dialog},filePath)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath})},output)
    await click('#download')
    await main.waitForFunction(()=>document.querySelector('#photoResult').textContent==='图片已保存')
    const bytes=fs.readFileSync(output)
    assert.equal(bytes.readUInt32BE(16),1600)
    assert.equal(bytes.readUInt32BE(20),type==='card'?1400:1600)
    if(screenshot)fs.copyFileSync(output,path.join(root,'docs',type+'.png'))
    const alpha=await main.evaluate(()=>document.querySelector('#print canvas').getContext('2d').getImageData(0,0,1,1).data[3])
    assert.equal(alpha,type==='card'?255:0)
  }
  await click('#copy')
  await main.waitForFunction(()=>document.querySelector('#photoResult').textContent.includes('已复制'))
  assert.deepEqual(await app.evaluate(()=>global.testCopy),{width:1600,height:1600})
  await click('[data-print=gif]')
  await click('[data-emote=run]')
  await click('#loopPause')
  assert.ok(await main.isHidden('#copy'))
  assert.equal(await main.getAttribute('[data-emote=run]','aria-pressed'),'true')
  for(const id of ['roll','tumble','push','love']){
    await click('[data-emote='+id+']')
    assert.equal(await main.getAttribute('[data-emote='+id+']','aria-pressed'),'true')
  }
  const gif=path.join(user,'PawPal.gif')
  await app.evaluate(({dialog},filePath)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath})},gif)
  await click('#download')
  await main.waitForFunction(()=>!document.querySelector('#download').disabled,null,{timeout:85000})
  assert.equal(await main.textContent('#photoResult'),'表情已保存')
  const bytes=fs.readFileSync(gif)
  assert.equal(bytes.toString('ascii',0,6),'GIF89a')
  assert.equal(bytes.readUInt16LE(6),384)
  assert.equal(bytes.at(-1),59)
  if(screenshot)fs.copyFileSync(gif,path.join(root,'docs','PawPal.gif'))
  await click('[data-print=card]')
  await click('#photo .round.cancel')
  await main.waitForFunction(()=>!stage.frozen)
  console.log('All scenes, print formats, cancel, PNG save and copy dispatch OK')
}
async function drive(name,value){
  await app.evaluate(({BrowserWindow},[channel,payload])=>{
    BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('overlay.html')).webContents.send(channel,payload)
  },[name,value])
}
async function run(){
  if(!dist)assert.equal(spawnSync(process.execPath,['scripts/run.cjs','helper'],{stdio:'inherit',cwd:root}).status,0)
  await launch()
  console.log('Helper, transparent overlay and panel ready')
  // Frozen dialogs in an invisible window can stop Chromium's CDP frame
  // delivery. Render the documentation for these views in tests/preview.cjs.
  await snap('home')
  await toyBox()
  await wardrobe()
  const tap=selector=>main.locator(selector).click({force:true})
  await tap('#cursorOptions')
  await main.waitForSelector('#cursorPrefs[open]')
  for(const id of ['none','paw','yarn','dot','butterfly','fish']){
    await tap('[data-pointer="'+id+'"]')
    assert.equal(await main.evaluate(()=>settings.pointer),id)
    assert.equal(await main.locator('#pointerSize').isDisabled(),id==='none')
  }
  await tap('[data-color="sky"]')
  await tap('#pointerSize')
  await main.keyboard.press('End')
  await tap('[data-toggle=impact]')
  await tap('[data-toggle=impact]')
  await tap('#tryTap')
  await tap('#cursorPrefs .primary')
  await main.waitForFunction(()=>settings.pointerSize===32)
  await layer.waitForFunction(()=>pet.settings.color==='sky'&&pet.settings.pointer==='fish')
  console.log('Pointer toys, click effect, size, color and IPC OK')
  await clickStudio()
  await drive('point',{x:200,y:140})
  await layer.waitForFunction(()=>pet.pos!==null,null,{timeout:4000})
  await layer.waitForFunction(()=>pet.markerContext.getImageData(0,0,pet.marker.width,pet.marker.height).data.some(v=>v))
  await drive('event','left')
  await layer.waitForFunction(()=>pet.motion.act?.target?.x===200)
  await drive('point',{x:280,y:130})
  await layer.waitForFunction(()=>pet.previous==='push',null,{timeout:3000})
  assert.ok(await layer.evaluate(()=>pet.c.getImageData(0,0,pet.canvas.width,pet.canvas.height).data.some(v=>v)))
  await drive('event','up')
  await drive('event','volume')
  assert.equal(await layer.evaluate(()=>pet.motion.act.name),'meow')
  console.log('Overlay paints, receives gestures and handles volume')
  const click=sel=>main.locator(sel).click({force:true})
  for(const pet of ['marmalade','border','panda','capy','coal']){
    await click('[data-pet="'+pet+'"]')
    assert.equal(await main.evaluate(()=>settings.pet),pet)
  }
  for(const a of ['yarn','fish','pat','love','roll','sleep']){
    await click('[data-toy="'+a+'"]')
    assert.equal(await main.evaluate(()=>stage.motion.act.name),a)
  }
  await click('#rename')
  await main.fill('#edit input','月饼')
  await click('#edit button[type="submit"]')
  assert.equal(await main.textContent('#name'),'月饼')
  await click('[data-trail="star"]')
  await click('#size')
  await main.keyboard.press('End')
  await click('#change')
  await click('[data-view="1"]')
  await click('[data-tab=actions]')
  await main.selectOption('#map-typing','none')
  await layer.waitForFunction(()=>pet.settings.bindings.typing==='none')
  await main.selectOption('#map-typing','typing')
  await main.waitForFunction(()=>document.querySelector('#status').textContent==='桌面互动已连接')
  await click('#map-typing + button')
  assert.equal(await main.evaluate(()=>stage.motion.act.name),'typing')
  if(!mac){
    await click('#map-busy + button')
    assert.equal(await main.evaluate(()=>stage.motion.act.name),'busy')
  }
  await main.selectOption('#map-left','love')
  await click('#map-left + button')
  await main.locator('#preview').click()
  assert.equal(await main.evaluate(()=>stage.motion.act.name),'love')
  await main.locator('#preview').click({button:'right'})
  assert.equal(await main.evaluate(()=>stage.motion.act.name),'right')
  await main.mouse.down();await main.mouse.move(220,260)
  assert.ok(await main.evaluate(()=>stage.flags.drag))
  await main.mouse.up()
  await main.mouse.wheel(0,220)
  await main.waitForFunction(()=>stage.motion.act?.name==='roll')
  await click('#change')
  await click('[data-view="2"]')
  await click('[data-tab=focus]')
  await click('[data-m="15"]')
  await click('#timerButton')
  await main.waitForFunction(()=>status.state==='running')
  assert.equal(await layer.evaluate(()=>pet.flags.quiet),true)
  await click('#timerButton')
  await main.waitForFunction(()=>status.state==='paused')
  assert.equal(await main.getAttribute('[data-tab=focus]','aria-pressed'),'true')
  assert.equal(await main.getAttribute('#minutes [aria-pressed=true]','data-m'),'15')
  assert.equal(await main.textContent('#clockState'),'已暂停')
  await click('#timerButton')
  await click('#timerReset')
  await main.waitForFunction(()=>status.state==='idle')
  await main.fill('#custom','38')
  assert.equal(await main.textContent('#time'),'38:00')
  await click('#timerButton')
  await main.waitForFunction(()=>status.state==='running'&&status.total===38)
  await click('#timerReset')
  await main.waitForFunction(()=>status.state==='idle')
  console.log('All eleven companions, six toys, preview gestures, preferences and timer OK')
  await click('[data-tab=home]')
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.isFocusable()).setSize(720,505))
  await main.waitForFunction(()=>document.body.clientWidth>=870&&innerWidth<800)
  const fits=await main.evaluate(()=>[...document.querySelectorAll('main button:not([hidden])')].every(el=>{
    const b=el.getBoundingClientRect()
    return b.right<=innerWidth&&b.bottom<=innerHeight
  }))
  assert.ok(fits,'controls must fit in the smallest window')
  for(const id of ['#openBox','#change','#snap']){
    await click(id)
    if(id==='#snap')await click('[data-print=gif]')
    const modal=main.locator('dialog[open]')
    await modal.waitFor()
    assert.ok(await modal.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.getBoundingClientRect().bottom<=innerHeight))
    await main.keyboard.press('Escape')
  }
  assert.ok(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>!w.isFocusable()).webContents.getZoomFactor()===1))
  await click('[data-tab=wardrobe]')
  assert.ok(await main.evaluate(()=>{
    const panel=document.querySelector('#wardrobe')
    return panel.scrollHeight<=panel.clientHeight+1&&[...panel.querySelectorAll('button')].every(el=>{
      const b=el.getBoundingClientRect()
      return b.width>0&&b.bottom<=innerHeight
    })
  }),'wardrobe should fit 720 x 505')
  await click('[data-tab=home]')
  await click('#enabled')
  await click('#enabled')
  await click('#settings')
  await click('[data-toggle=autoFade]')
  await click('#opacity')
  await main.keyboard.press('Home')
  await layer.waitForFunction(()=>pet.settings.opacity===20&&pet.settings.autoFade)
  await click('#opacity')
  await main.keyboard.press('End')
  await click('[data-toggle=sound]')
  await main.waitForFunction(()=>stage.sound?.readyState>1)
  await click('[data-toggle=sound]')
  await click('#prefs .cancel')
  await click('[data-win=hide]')
  assert.ok(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().every(w=>!w.isVisible())))
  await delay(320)
  await app.close();app=null;main=null;layer=null
  await launch()
  const settings=await main.evaluate(()=>window.paw.init().then(d=>d.settings))
  assert.equal(settings.names.coal,'月饼');assert.equal(settings.bindings.left,'love')
  assert.equal(settings.trail,'star');assert.equal(settings.size,128);assert.equal(settings.enabled,true)
  assert.deepEqual(settings.outfits.ragdoll,{hood:'bunny',coat:'sailor'})
  assert.deepEqual(settings.outfits.coal,{hood:'none',coat:'none'})
  assert.equal(settings.pointerSize,32);assert.equal(settings.pointer,'fish')
  assert.equal(settings.color,'sky');assert.equal(settings.impact,true)
  assert.equal(settings.scene,2);assert.equal(settings.ambient,true)
  assert.equal(settings.autoFade,true);assert.equal(settings.opacity,100)
  assert.deepEqual(errors,[])
  console.log('Settings persisted after close + relaunch. No renderer errors.')
}
async function toyBox(){
  const click=selector=>main.locator(selector).click({force:true})
  for(const trick of ['roll','tumble','push']){
    await click('#openBox')
    if(trick==='roll')await snap('toybox')
    await click('[data-trick='+trick+']')
    assert.equal(await main.evaluate(()=>stage.motion.act.name),trick)
  }
  const bounds=await main.locator('[data-toy=yarn]').boundingBox()
  await main.mouse.move(bounds.x+15,bounds.y+14)
  await main.mouse.down()
  await main.mouse.move(bounds.x+54,bounds.y+40,{steps:4})
  await main.waitForSelector('#bringBack:visible')
  let toy
  for(let i=0;i<50&&!toy;i++){
    toy=app.windows().find(p=>p.url().endsWith('/toy.html'))
    await delay(50)
  }
  assert.ok(toy,'detached toy missing')
  await toy.waitForFunction(()=>state?.kind==='yarn'&&state.held)
  await main.mouse.up()
  await toy.waitForFunction(()=>!state.held)
  for(const kind of ['bell','fish']){
    await click('#openBox')
    await click('[data-detach='+kind+']')
    await toy.waitForFunction(k=>state.kind===k,kind)
  }
  const info=await app.evaluate(({BrowserWindow})=>{
    const w=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('toy.html'))
    return [w.isFocusable(),w.isAlwaysOnTop(),w.getBounds().width]
  })
  assert.deepEqual(info.slice(0,2),[false,true])
  assert.ok(info[2]>=63&&info[2]<=112)
  assert.equal(await toy.evaluate(()=>canvas.clientWidth),64)
  assert.ok(await toy.evaluate(()=>ctx.getImageData(0,0,canvas.width,canvas.height).data.some(n=>n)))
  const checkPass=async expected=>{
    assert.equal(await main.evaluate(()=>settings.toyPass),expected)
    if(mac)return
    const handle=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()
      .find(w=>w.webContents.getURL().endsWith('toy.html')).getNativeWindowHandle().readUInt32LE())
    const check=spawnSync('powershell.exe',['-NoProfile','-Command',
      'Add-Type -Name Win -Namespace Check -MemberDefinition \'[System.Runtime.InteropServices.DllImport("user32.dll")]public static extern int GetWindowLong(System.IntPtr hwnd, int index);\'; [Check.Win]::GetWindowLong([IntPtr]'+handle+',-20) -band 32'],{encoding:'utf8',windowsHide:true})
    assert.equal(check.stdout.trim(),expected?'32':'0')
  }
  await checkPass(true)
  await click('#openBox')
  await click('[data-toggle=toyPass]')
  await checkPass(false)
  await click('#box .cancel')
  await toy.evaluate(()=>canvas.dispatchEvent(new MouseEvent('contextmenu')))
  await main.waitForSelector('#bringBack:visible',{state:'hidden'})
  await click('#openBox')
  await click('[data-toggle=toyPass]')
  await click('[data-detach=yarn]')
  await main.waitForSelector('#bringBack:visible')
  await click('#bringBack')
  await main.waitForSelector('#bringBack:visible',{state:'hidden'})
  console.log('Roll, tumble, push, toy capture, swaps and dismissal OK')
}
async function wardrobe(){
  const click=selector=>main.locator(selector).click({force:true})
  const equipped=()=>main.evaluate(()=>settings.outfits[settings.pet])
  assert.equal(await main.locator('#pets [data-pet]').count(),11)
  await click('[data-tab=wardrobe]')
  await click('[data-pet=lamb]')
  assert.equal(await main.locator('#name').textContent(),'棉花糖')
  await click('[data-hood=bunny]')
  await click('[data-coat=lilac]')
  await layer.waitForFunction(()=>pet.settings.pet==='lamb'&&pet.settings.outfits.lamb.coat==='lilac')
  await click('[data-group="1"]')
  await click('[data-group="0"]')
  assert.deepEqual(await equipped(),{hood:'bunny',coat:'lilac'})
  await click('#undress')
  await click('[data-pet=coal]')
  assert.deepEqual(await equipped(),{hood:'none',coat:'none'})
  await click('[data-hood=frog]')
  assert.deepEqual(await equipped(),{hood:'frog',coat:'none'})
  await click('[data-coat=bee]')
  await layer.waitForFunction(()=>pet.settings.outfits.coal.coat==='bee'&&pet.settings.outfits.coal.hood==='frog')
  await click('[data-hood=none]')
  assert.deepEqual(await equipped(),{hood:'none',coat:'bee'})
  await click('[data-coat=bee]')
  assert.deepEqual(await equipped(),{hood:'none',coat:'none'})
  await click('[data-group="1"]')
  for(const pet of ['british','siamese','silver','calico','ragdoll']){
    await click('[data-pet='+pet+']')
    assert.equal(await main.evaluate(()=>settings.pet),pet)
    assert.deepEqual(await equipped(),{hood:'none',coat:'none'})
    await click('[data-hood=bear]');await click('[data-coat=star]')
    await click('#undress')
    assert.deepEqual(await equipped(),{hood:'none',coat:'none'})
  }
  await click('[data-hood=bunny]')
  await click('[data-coat=sailor]')
  await delay(850)
  await snap('dressing')
  await photos()
  for(const action of ['spin','run','sleep']){
    await click('[data-try='+action+']')
    assert.equal(await main.evaluate(()=>stage.motion.act.name),action)
  }
  await click('[data-group="0"]')
  await click('[data-pet=coal]')
  assert.deepEqual(await equipped(),{hood:'none',coat:'none'})
  await click('[data-group="1"]')
  await click('[data-pet=ragdoll]')
  assert.deepEqual(await equipped(),{hood:'bunny',coat:'sailor'})
  await click('[data-group="0"]')
  await click('[data-pet=coal]')
  await click('[data-tab=home]')
  console.log('Wardrobe: individual slots, combined, remove, per-companion storage, motion and live overlay OK')
}
async function clickStudio(){
  const click=selector=>main.locator(selector).click({force:true})
  await click('#studioToggle')
  await main.selectOption('#clip','run')
  await main.selectOption('#clipRate','.25')
  await click('#clipPlay')
  const start=await main.evaluate(()=>stage.director.time)
  await delay(160)
  assert.equal(await main.evaluate(()=>stage.director.time),start)
  await click('#clipStep')
  await main.waitForFunction(t=>stage.director.time>t,start)
  assert.ok(Math.abs((await main.evaluate(()=>stage.director.time))-start-1000/60)<.002)
  await click('#rotateRight')
  assert.equal(await main.evaluate(()=>stage.director.angle),Math.PI/4)
  await click('#studioToggle')
  assert.equal(await main.evaluate(()=>stage.director),null)
  console.log('Slow motion, pause, single frame step and orbit OK')
}
run().catch(err=>{console.error(err,errors);process.exitCode=1}).finally(async()=>{if(app)await app.close()})
