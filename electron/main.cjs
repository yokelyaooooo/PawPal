'use strict'
const {app, BrowserWindow,ipcMain,screen,Tray,Menu,nativeImage,globalShortcut,Notification,powerMonitor,dialog,clipboard}=require('electron')
const fs=require('node:fs')
const {loadPreferences,savePreferences}=require('./preferences.cjs')
const path=require('node:path')
const readline=require('node:readline')
const {spawn}=require('node:child_process')
const Paw=require('../src/core.js')
const root=path.resolve(__dirname,'..'), mac=process.platform==='darwin'
const icon=path.join(root,'assets/icon.png')
const prefsFile=()=>path.join(app.getPath('userData'),'preferences.json')
let garden,panel,overlay,tray,toys,settings,child,saveJob,shortcut,helperReady=false,quitting=false
let loading=false,active=false,ready=false,displayBounds,overlayOrigin,last,locked=false,watchId,lastMove=0
let retryJob,retries=0,stableJob
const retryDelays=[750,2000,5000]
const timer=new Paw.Timer(), water=new Paw.WaterReminder()
let completedNotice,dayKey
const key='CommandOrControl+Shift+P'
const keys=(mac?'⌘ ⇧ ':'Ctrl + Shift + ')+'P'
const test=process.env.PAWPAL_TEST_DIR
if(test)app.setPath('userData',path.resolve(test))
if(!app.requestSingleInstanceLock())app.quit()
else {
  app.on('second-instance',open)
  app.on('activate',open)
  app.on('before-quit',()=>{
    quitting=true;clearTimeout(watchId);garden?.stop();toys?.dismiss()
    globalShortcut.unregisterAll()
    stopHelper()
    if(saveJob)write()
  })
  app.on('window-all-closed',()=>{if(!quitting)app.quit()})
  app.whenReady().then(start)
}
function send(win,channel,value){
  if(win && !win.isDestroyed() && !win.webContents.isDestroyed())win.webContents.send(channel,value)
}
function write(){
  clearTimeout(saveJob);saveJob=null
  try {
    savePreferences(prefsFile(),settings)
  } catch {send(panel,'message','偏好保存失败，请检查用户目录权限')}
}
function health(){
  return {enabled:settings.enabled,ready:helperReady,retrying:!!retryJob,keys:settings.shortcut&&!shortcut?
    keys+' 被占用，可使用托盘菜单':keys+'  开启或暂停跟随'}
}
function register(){
  if(shortcut)globalShortcut.unregister(key)
  shortcut=false
  if(settings.shortcut && !test)shortcut=globalShortcut.register(key,toggle)
  send(panel,'health',health())
}
function save(value,fromPanel=false){
  const prev=settings
  settings=Paw.clean(value)
  // Only the main clock can credit a session. A stale settings IPC message
  // from the window must not replace a just-completed round.
  if(fromPanel){settings.today=prev.today;settings.focusMinutes=prev.focusMinutes}
  if(settings.water!==prev.water)water.reset(Date.now(),settings.water)
  if(settings.shortcut!==prev.shortcut)register()
  if(settings.enabled!==prev.enabled) {
    if(settings.enabled)startHelper()
    else {toys.dismiss();hidePet();stopHelper()}
  }
  if(settings.toyPass!==prev.toyPass)toys.syncInput()
  if(settings.enabled&&prev.enabled&&(settings.bindings.typing==='none')!==(prev.bindings.typing==='none')){
    stopHelper();send(overlay,'event','clear');startHelper()
  }
  if(!fromPanel)send(panel,'settings',settings)
  send(overlay,'settings',settings)
  setQuiet()
  if(settings.garden.enabled!==prev.garden.enabled||settings.pet!==prev.pet||settings.names[settings.pet]!==prev.names[settings.pet]||prev.enabled!==settings.enabled||prev.sound!==settings.sound||prev.shortcut!==settings.shortcut||prev.autoFade!==settings.autoFade||prev.toyPass!==settings.toyPass)menu()
  clearTimeout(saveJob);saveJob=setTimeout(write,240)
}
function toggle(){save({...settings,enabled:!settings.enabled})}
function open(){
  if(!panel||panel.isDestroyed())return
  if(panel.isMinimized())panel.restore()
  panel.show();panel.focus()
}
function play(action){
  if(!settings.enabled)save({...settings,enabled:true})
  send(panel,'action',action)
  send(overlay,'action',action)
}
function menu(){
  if(!tray)return
  clockTooltip()
  const mode=timer.kind==='break'?'休息':'专注'
  const inRound=timer.state==='running'||timer.state==='paused'
  const timerItems=inRound?[
    {label:(timer.state==='running'?'暂停':'继续')+mode,click:()=>tick(timer.state==='running'?'pause':'resume')},
    {label:'结束本轮',click:()=>tick('reset')}
  ]:[
    {label:'专注 '+settings.focusMinutes+' 分钟',click:()=>tick('start',settings.focusMinutes)},
    {label:'休息 5 分钟',click:()=>tick('break',5)}
  ]
  const items=[
    {label:'打开 PawPal',click:open},
    {label:settings.enabled?'暂停跟随':'恢复跟随',accelerator:shortcut?key:undefined,registerAccelerator:false,click:toggle},
    {label:'窗台花园',type:'checkbox',checked:settings.garden.enabled,click:()=>save({...settings,garden:{...settings.garden,enabled:!settings.garden.enabled}})},
    {label:'选择伙伴',submenu:Object.keys(Paw.species).map(pet=>({
      label:settings.names[pet].replaceAll('&','&&')+' · '+Paw.species[pet][1],type:'radio',checked:settings.pet===pet,click:()=>save({...settings,pet})
    }))},
    {label:'专注时钟',submenu:timerItems},
    {label:'互动一下',submenu:['wave','sip','yarn','pat','fish','love','roll','tumble','push','typing','busy','sleep','meow','wake','spin'].map(a=>({label:Paw.acts[a],click:()=>play(a)}))},
    {label:'玩具鼠标穿透',type:'checkbox',checked:settings.toyPass,click:()=>save({...settings,toyPass:!settings.toyPass})},
    {label:'收起桌面玩具',click:()=>toys.dismiss()},
    {label:'互动音效',type:'checkbox',checked:settings.sound,click:()=>save({...settings,sound:!settings.sound})},
    {label:'自动淡出',type:'checkbox',checked:settings.autoFade,click:()=>save({...settings,autoFade:!settings.autoFade})},
    {type:'separator'},{label:'退出 PawPal',click:()=>app.quit()}
  ]
  tray.setContextMenu(Menu.buildFromTemplate(items))
}
function startHelper(){
  if(child||quitting||locked||!settings.enabled)return
  clearTimeout(retryJob);retryJob=null
  const file=path.join(app.isPackaged?process.resourcesPath:path.join(root,'.generated'),mac?'PawInput':'PawInput.exe')
  const proc=spawn(file,settings.bindings.typing==='none'?[]:['--typing'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  child=proc
  proc.stdin.on('error',()=>{})
  const input=readline.createInterface({input:proc.stdout})
  input.on('line',name=>{
    if(proc!==child)return
    if(name==='ready'){
      helperReady=true
      clearTimeout(stableJob)
      stableJob=setTimeout(()=>{retries=0},20000)
      send(panel,'health',health());return
    }
    if(name==='typing'){
      if(test||settings.bindings.typing==='none'||locked||!settings.enabled||toys.target()||
         (settings.quiet&&timer.focusing))return
      samplePointer()
      if(active)send(overlay,'event',name)
      else if(panel.isVisible()&&panel.isFocused())send(panel,'event',name)
      return
    }
    if(name==='busy'||name==='clear'){
      loading=name==='busy'
      if(active)send(overlay,'event',name)
      return
    }
    if(!['volume','left','right','up','middle','wheel'].includes(name))return
    if(toys.input(name))return
    if(name==='left'||name==='up')garden.input(name)
    // Sample in display points before dispatch so a fast click between polls
    // uses the new hotspot and monitor. Keep just one polling timer.
    if(['left','right','middle','up'].includes(name))samplePointer()
    if(active)send(overlay,'event',name)
    else if(name==='volume'&&settings.enabled&&panel.isVisible()&&!(settings.quiet&&timer.focusing))send(panel,'action',settings.bindings.volume)
  })
  const end=()=>{
    if(proc!==child)return
    child=null;helperReady=false;loading=false
    clearTimeout(stableJob)
    if(active){send(overlay,'reset');last=null}
    if(settings.enabled&&!locked&&!quitting){
      if(retries<retryDelays.length)retryJob=setTimeout(startHelper,retryDelays[retries++])
      else send(panel,'message','鼠标按键组件未连接，可切换跟随开关重试')
    }
    send(panel,'health',health())
  }
  proc.once('error',end);proc.once('exit',end)
}
function stopHelper(){
  clearTimeout(retryJob);clearTimeout(stableJob);retryJob=null;retries=0
  const proc=child
  child=null;helperReady=false;loading=false
  if(proc){proc.stdin.end();proc.kill()}
  send(panel,'health',health())
}
function hidePet(){
  if(!active)return
  active=false;last=null
  if(!garden?.sharing())overlay.hide()
  send(overlay,'reset')
}
function samplePointer(){
  let delay=120
  if(settings.enabled&&!locked&&ready&&!test){
    const pos=toys.target()||screen.getCursorScreenPoint()
    if(!pos.play&&last&&(last.x!==pos.x||last.y!==pos.y))garden.pointerMoved()
    const b=!pos.play&&panel.isFocused()&&panel.isVisible()&&!panel.isMinimized()?panel.getBounds():null
    const overPanel=b&&pos.x>=b.x&&pos.x<b.x+b.width&&pos.y>=b.y&&pos.y<b.y+b.height
    if(overPanel) {hidePet();delay=55}
    else {
      const now=Date.now()
      if(!last||pos.x!==last.x||pos.y!==last.y||pos.token!==last.token){
        // Display metrics events invalidate this rectangle. Same-display motion
        // needs no monitor enumeration or JSON allocation on the hot path.
        let bounds=displayBounds
        const switched=!bounds||pos.x<bounds.x||pos.y<bounds.y||
          pos.x>=bounds.x+bounds.width||pos.y>=bounds.y+bounds.height
        if(switched){
          bounds=displayBounds=screen.getDisplayNearestPoint(pos).bounds
          send(overlay,'reset')
          // Keep Windows from classifying the overlay as a fullscreen app.
          overlay.setBounds({...bounds,height:bounds.height-1},false)
          overlay.setIgnoreMouseEvents(true)
          overlayOrigin=overlay.getContentBounds()
        }
        send(overlay,'point',{x:pos.x-overlayOrigin.x,y:pos.y-overlayOrigin.y,play:pos.play,token:pos.token})
        const showing=!active
        if(showing) {
          overlay.showInactive()
          active=true
        }
        if(loading&&(showing||switched))send(overlay,'event','busy')
        last=pos;lastMove=now
      }
      delay=now-lastMove<450?8:30
    }
  }
  return delay
}
function track(){
  if(!quitting)watchId=setTimeout(track,samplePointer())
}
function setQuiet(){
  const quiet=settings.quiet&&timer.focusing
  if(quiet&&toys?.exists())toys.dismiss()
  send(overlay,'quiet',quiet)
  garden?.sync(quiet||locked)
}
function clockState(now=Date.now()){
  return {...timer,focusMinutes:settings.focusMinutes,today:Paw.focusToday(settings.today,now)}
}
function clockTooltip(){
  const active=timer.state==='running'||timer.state==='paused'
  const s=Math.ceil(timer.left/1000)
  const remain=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  const clock=active?' · '+(timer.kind==='break'?'休息':'专注')+' '+remain+(timer.state==='paused'?' 已暂停':''):''
  tray?.setToolTip('PawPal · '+settings.names[settings.pet]+(settings.enabled?'':' · 跟随已暂停')+clock)
}
function notify(title,body,action){
  if(!test&&!locked&&Notification.isSupported()){
    completedNotice=new Notification({title,body,icon,silent:true})
    completedNotice.on('click',open)
    completedNotice.show()
  }
  send(panel,'message',body)
  send(panel,'action',action)
  if(settings.enabled&&!locked)send(overlay,'action',action)
}
function tick(cmd,minutes,now=Date.now()){
  const before=timer.state
  const finished=timer.update(cmd,now,minutes)
  const resting=timer.kind==='break'
  if(before!==timer.state){
    if(cmd==='start'&&timer.focusing&&settings.focusMinutes!==timer.total){
      settings.focusMinutes=timer.total
      write()
    }
    setQuiet()
    menu()
  }else clockTooltip()
  if(finished){
    if(!resting){
      settings.today=Paw.focusToday(settings.today,timer.deadline,timer.total)
      write()
    }
    const body=settings.names[settings.pet]+(resting?' 提醒你，休息结束啦。':' 陪你专注了 '+timer.total+' 分钟，起来活动一下吧。')
    notify(resting?'休息结束':'专注完成',body,resting?'wave':'love')
    // Keep a deferred water reminder from obscuring the completion animation.
    if(water.due)water.due=Math.max(water.due,now+15000)
  }else if(cmd==='break'&&before!==timer.state){
    send(panel,'action','sip')
    if(settings.enabled)send(overlay,'action','sip')
  }
  send(panel,'timer',clockState(now))
}
function updateClock(){
  garden.clock()
  const now=Date.now()
  if(timer.state==='running')tick(null,null,now)
  const day=new Date(now).toDateString()
  if(day!==dayKey){
    dayKey=day
    send(panel,'timer',clockState(now))
  }
  if(water.check(now,settings.water,locked||timer.focusing)){
    notify('喝口水吧',settings.names[settings.pet]+' 捧起了小杯子，和你一起喝水。','sip')
  }
}
function start(){
  if(mac){
    app.setName('PawPal')
    app.setAboutPanelOptions({applicationName:'PawPal',applicationVersion:app.getVersion()})
  }
  app.setAppUserModelId('com.pawpal.cursor')
  const stored=loadPreferences(prefsFile())
  settings=stored.settings
  dayKey=new Date().toDateString()
  water.reset(Date.now(),settings.water)
  Menu.setApplicationMenu(mac?Menu.buildFromTemplate([
    {label:'PawPal',submenu:[
      {role:'about',label:'关于 PawPal'},
      {label:'偏好设置…',accelerator:'Command+,',click:()=>{open();send(panel,'preferences')}},
      {type:'separator'},{role:'hide',label:'隐藏 PawPal'},{role:'quit',label:'退出 PawPal'}
    ]},
    {role:'editMenu'},
    {label:'窗口',submenu:[
      {label:'打开 PawPal',click:open},
      {label:'最小化',accelerator:'Command+M',click:()=>panel.minimize()},
      {label:'关闭面板',accelerator:'Command+W',click:()=>panel.close()}
    ]}
  ]):null)
  const webPreferences={preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}
  app.on('web-contents-created',(_,contents)=>{
    contents.setWindowOpenHandler(()=>({action:'deny'}))
    contents.on('will-navigate',e=>e.preventDefault())
  })
  const screenBounds=screen.getPrimaryDisplay().workAreaSize
  panel=new BrowserWindow({
    width:Math.min(1080,screenBounds.width),height:Math.min(754,screenBounds.height),minWidth:680,minHeight:470,
    frame:false,show:false,icon,backgroundColor:'#faf9f5',title:'PawPal',
    webPreferences:{...webPreferences,partition:'pawpal-panel',backgroundThrottling:!test}
  })
  panel.on('close',e=>{if(!quitting){e.preventDefault();panel.hide()}})
  panel.once('ready-to-show',()=>{if(!test)open()})
  if(stored.recovered)panel.webContents.once('did-finish-load',()=>{
    send(panel,'message','已从本机备份恢复上次的偏好设置')
    write()
  })
  overlay=new BrowserWindow({
    x:0,y:0,width:390,height:330,frame:false,transparent:true,hasShadow:false,backgroundColor:'#00000000',
    focusable:false,show:false,skipTaskbar:true,alwaysOnTop:true,fullscreenable:false,
    type:mac?'panel':undefined,webPreferences:{...webPreferences,backgroundThrottling:false}
  })
  overlay.setIgnoreMouseEvents(true)
  overlay.on('move',()=>{overlayOrigin=overlay.getContentBounds();last=null})
  overlay.setAlwaysOnTop(true,'screen-saver')
  toys=require('./toys.cjs')({panel,overlay,webPreferences,send,test,passThrough:()=>settings.toyPass,canPlay:()=>
    !settings.enabled||locked?'先开启桌面跟随，再放出玩具':settings.quiet&&timer.focusing?'伙伴正在安静陪伴，稍后再玩吧':''})
  garden=require('./garden.cjs')({panel,overlay,webPreferences,send,test,settings:()=>settings,
    petVisible:()=>active,canVisit:()=>active&&!loading&&!toys.target()})
  if(mac)overlay.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
  overlay.webContents.on('did-finish-load',()=>{
    send(overlay,'settings',settings);setQuiet();ready=true;last=null
  })
  overlay.webContents.on('render-process-gone',()=>{ready=false;garden.clear();hidePet();if(!quitting)overlay.reload()})
  for(const ev of ['display-metrics-changed','display-removed','display-added'])screen.on(ev,()=>{last=null;displayBounds=null;toys.dismiss();garden.clear()})
  for(const ev of ['lock-screen','suspend'])powerMonitor.on(ev,()=>{locked=true;garden.stop();toys.dismiss();hidePet();stopHelper()})
  for(const ev of ['unlock-screen','resume'])powerMonitor.on(ev,()=>{
    locked=false;setQuiet();water.reset(Date.now(),settings.water);startHelper()
  })
  ipcMain.handle('init',()=>({settings,timer:clockState(),health:health(),version:app.getVersion()}))
  let saving=false
  ipcMain.handle('picture',async(e,kind,bytes)=>{
    if(e.sender!==panel.webContents||saving||!['copy','save','gif'].includes(kind))return 'error'
    if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>10*1024*1024)return 'error'
    const data=Buffer.from(bytes)
    const animated=kind==='gif',ext=animated?'gif':'png'
    if(animated){
      if(data.toString('ascii',0,6)!=='GIF89a'||data.readUInt16LE(6)!==384||
         data.readUInt16LE(8)!==384||data.at(-1)!==0x3b)return 'error'
    }else if(data.readBigUInt64BE(0)!==0x89504e470d0a1a0an||data.readUInt32BE(8)!==13||
       data.toString('ascii',12,16)!=='IHDR'||data.readUInt32BE(16)!==1600||
       ![1000,1400,1600].includes(data.readUInt32BE(20)))return 'error'
    saving=true
    try{
      if(!animated){
        const image=nativeImage.createFromBuffer(data)
        if(image.isEmpty())return 'error'
        if(kind==='copy'){clipboard.writeImage(image);return 'copied'}
      }
      const filename='PawPal-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.'+ext
      const {canceled,filePath}=await dialog.showSaveDialog(panel,{
        title:animated?'保存动态表情':'保存图片',defaultPath:path.join(app.getPath('pictures'),filename),
        filters:[{name:ext.toUpperCase(),extensions:[ext]}]
      })
      if(canceled||!filePath)return 'cancel'
      if(path.extname(filePath).toLowerCase()!=='.'+ext)return 'extension'
      await fs.promises.writeFile(filePath,data)
      return 'saved'
    }catch{return 'error'}
    finally{saving=false}
  })
  ipcMain.on('save',(e,value)=>{if(e.sender===panel.webContents)save(value,true)})
  ipcMain.on('timer',(e,cmd,minutes)=>{if(e.sender===panel.webContents)tick(cmd,minutes)})
  ipcMain.on('window',(e,cmd)=>{
    if(e.sender!==panel.webContents)return
    if(cmd==='quit')app.quit()
    if(cmd==='min')panel.minimize()
    if(cmd==='hide')panel.hide()
  })
  const trayIcon=nativeImage.createFromPath(icon).resize({width:mac?20:24,height:mac?20:24})
  tray=new Tray(trayIcon)
  if(!mac)tray.on('click',open)
  register();menu()
  panel.loadFile(path.join(root,'src/index.html'))
  overlay.loadFile(path.join(root,'src/overlay.html'))
  startHelper()
  setInterval(updateClock,500)
  track()
}
