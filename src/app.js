'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const api=window.paw
let settings=Paw.clean(), stage, notice, minutes=25, status={state:'idle'},version=''
const names={sit:'正在发呆',walk:'慢慢散步',run:'追着你跑',sleep:'呼呼大睡',left:'拍拍左爪',right:'拍拍右爪',
  both:'双爪拍拍',yarn:'追毛线球',dizzy:'晕乎乎',meow:'喵～',fish:'吃得好香',pat:'好舒服呀',love:'喜欢你',busy:'陪你等一等',typing:'一起敲键盘'}
function set(patch) {
  const clean=Paw.clean({...settings,...patch})
  render(clean)
  api.save(clean)
}
function toast(message) {
  clearTimeout(notice)
  $('#toast').textContent=message
  $('#toast').hidden=false
  notice=setTimeout(()=>$('#toast').hidden=true,2100)
}
function button(container,title,props) {
  const el=document.createElement('button')
  el.title=title;el.setAttribute('aria-label',title)
  Object.assign(el.dataset,props)
  $(container).append(el)
  return el
}
function thumbnail(el,w,fn,h=w){
  const node=document.createElement('canvas')
  node.setAttribute('aria-hidden',true)
  el.append(node)
  node.width=w*3;node.height=h*3
  const c=node.getContext('2d')
  c.scale(3,3)
  fn(c)
}
function range(container,key,text,symbol,unit) {
  const [min,max]=Paw.ranges[key]
  const row=document.createElement('div');row.className='slider'
  row.innerHTML='<label for="'+key+'">'+icon(symbol)+text+'</label><input type="range" id="'+key+'" min="'+min+'" max="'+max+'"><output for="'+key+'"></output>'
  const input=row.querySelector('input')
  const update=()=>{
    input.style.setProperty('--fill',(input.value-min)*100/(max-min)+'%')
    row.querySelector('output').textContent=input.value+unit
  }
  input.oninput=()=>set({[key]:Number(input.value)})
  input.sync=value=>{input.value=value;update()}
  if(key==='volume')input.onchange=()=>stage.meow()
  $(container).append(row)
}
function setupPointer(){
  const dialog=$('#cursorPrefs')
  for(const [id,label] of Object.entries(Paw.pointers)){
    const el=button('#pointers',label,{pointer:id})
    if(id==='none')el.innerHTML=icon('cursor')
    else thumbnail(el,36,()=>{})
    el.append(label)
    el.onclick=()=>{set({pointer:id});tryTap()}
  }
  const label={honey:'蜂蜜黄',berry:'草莓红',mint:'薄荷绿',sky:'晴空蓝',lilac:'丁香紫'}
  for(const [id,color] of Object.entries(Paw.colors)){
    const el=button('#colors',label[id],{color:id})
    el.style.setProperty('--swatch',color)
    el.onclick=()=>set({color:id})
  }
  range('#pointerSetting','pointerSize','玩具大小','size',' px')
  const anim=new Rig.Animator(),c=$('#tryTap canvas').getContext('2d')
  let start,last
  function tryTap(){start=performance.now()}
  function paint(now){
    if(!dialog.open)return
    const phase=Math.max(0,(now-start)/Paw.duration.left)
    const f={name:phase<1?'left':'sit',t:now/1000,phase,lookX:-.86,lookY:.73,
      target:{x:-90,y:97,side:-1},renderSize:113,outfit:settings.outfits[settings.pet]}
    f.pose=anim.frame(f,Math.max(0,Math.min(.05,(now-last)/1000)),0,0,0)
    last=now
    const color=Paw.colors[settings.color],q={x:178,y:99}
    c.save();c.scale(2,2);c.clearRect(0,0,410,115)
    PointerArt.draw(c,settings.pointer,q.x,q.y,settings.pointerSize,color,f.t,f.pose.tap?.pin)
    if(settings.pointer==='none'){
      const {path}=Art.pen(c)
      path('M178 99 l-7 12 6 -1 2 4 3 -1 -2 -5 5 -1Z','#473e35','#fff',1.3)
    }
    const height=f.outfit.hood==='bunny'?88:102
    f.target={x:(q.x-220)*220/height,y:(q.y-54)*220/height,side:-1}
    f.pose.target=f.target
    Art.draw(c,settings.pet,220,54,height,f)
    if(settings.impact&&phase<1)PointerArt.feedback(c,q,phase,110,color)
    c.restore()
    requestAnimationFrame(paint)
  }
  $('#cursorOptions').onclick=()=>{
    dialog.showModal()
    last=performance.now()
    start=last+220
    requestAnimationFrame(paint)
  }
  $('#tryTap').onclick=tryTap
}
function renderPointer(s){
  const paint=(node,id)=>{
    const c=node.getContext('2d'),w=node.width
    c.resetTransform()
    c.clearRect(0,0,w,w)
    PointerArt.draw(c,id,w/2,w/2,w*.7,Paw.colors[s.color])
  }
  $('#cursorOptions canvas').hidden=s.pointer==='none'
  paint($('#cursorOptions canvas'),s.pointer)
  for(const b of $$('[data-pointer]')){
    if(b.dataset.pointer!=='none')paint(b.querySelector('canvas'),b.dataset.pointer)
  }
  for(const el of $$('#colors button,#pointerSize'))el.disabled=s.pointer==='none'
}
function showGroup(group){
  $$('[data-group]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.group)===group))
  const ids=Paw.groups[group]
  $('#pets').style.setProperty('--columns',ids.length)
  $$('[data-pet]').forEach(el=>el.hidden=!ids.includes(el.dataset.pet))
}
function wear(patch){
  const {pet,outfits}=settings
  set({outfits:{...outfits,[pet]:{...outfits[pet],...patch}}})
}
function setupWardrobe(){
  $$('[data-group]').forEach(el=>el.onclick=()=>showGroup(Number(el.dataset.group)))
  $('#undress').onclick=()=>wear({hood:'none',coat:'none',charm:false})
  $('#charm').onclick=()=>wear({charm:!settings.outfits[settings.pet].charm})
  for(const [slot,items] of [['hood',Paw.hoods],['coat',Paw.coats]]){
    for(const [id,label] of Object.entries(items)){
      const el=button('#'+slot+'s',label,{[slot]:id})
      if(id==='none')el.innerHTML=icon('none',30)
      else thumbnail(el,64,c=>{if(slot==='coat')shirtIcon(c,id)})
      el.insertAdjacentHTML('beforeend','<span>'+label+'</span><i>'+icon('check',12)+'</i>')
      el.onclick=()=>wear({[slot]:settings.outfits[settings.pet][slot]===id?'none':id})
    }
  }
  for(const b of $$('[data-try]'))b.onclick=()=>{
    if(stage.director){$('#clip').value=b.dataset.try;$('#clip').onchange()}
    else stage.action(b.dataset.try)
  }
}
function renderWardrobe(s,changed){
  const outfit=s.outfits[s.pet]
  const present=outfit.hood!=='none'||outfit.coat!=='none'||outfit.charm
  $('#charm').setAttribute('aria-pressed',!!outfit.charm)
  $('#undress').disabled=!present
  $('#wearing').textContent=Paw.species[s.pet][1]+' · '+s.names[s.pet]+' 的搭配会单独保存'
  $('#hoodName').textContent=Paw.hoods[outfit.hood]
  $('#coatName').textContent=Paw.coats[outfit.coat]
  for(const slot of ['hood','coat'])for(const el of $$('[data-'+slot+']')){
    const id=el.dataset[slot]
    el.setAttribute('aria-pressed',id===outfit[slot])
    if(changed&&slot==='hood'&&id!=='none'){
      const c=el.querySelector('canvas').getContext('2d')
      c.clearRect(0,0,64,64)
      Art.draw(c,s.pet,32,33,62,{outfit:{hood:id}},true)
    }
  }
  if(changed)showGroup(Paw.groups.findIndex(group=>group.includes(s.pet)))
}
function setupBox(){
  const box=$('#box')
  const blocked=()=>!settings.enabled?'请先开启桌面跟随，即可放出玩具':settings.quiet&&status?.state==='running'&&status.kind==='focus'?'伙伴正在安静陪伴，专注结束后再玩吧':''
  function attach(el,kind,click){
    let origin,drag=false
    el.onpointerdown=e=>{
      if(e.button!==0)return
      drag=false
      origin={x:e.clientX,y:e.clientY,id:e.pointerId}
      el.setPointerCapture(e.pointerId)
    }
    el.onpointermove=e=>{
      if(!origin||origin.id!==e.pointerId||drag||Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<7)return
      drag=true
      if(!blocked())api.toy('begin',kind)
    }
    el.onpointerup=e=>{
      if(!origin||origin.id!==e.pointerId)return
      origin=null
      if(!drag)return
      box.close()
      if(blocked())toast(blocked())
      else api.toy('release')
    }
    el.onlostpointercapture=()=>{
      if(drag&&origin)api.toy('release')
      origin=null
    }
    el.onclick=e=>{if(!drag||!e.detail)click()}
  }
  $('#bringBack').onclick=$('#putAway').onclick=()=>api.toy('dismiss')
  api.on('play',kind=>{
    $('#bringBack').hidden=$('#putAway').hidden=!kind
    if(kind&&settings.toyPass)toast('鼠标可穿透玩具，点「收起玩具」即可收回')
    $('#bringBack').title=kind?'收起'+Play.types[kind].name:''
  })
  for(const [kind,type] of Object.entries(Play.types)){
    const el=button('#loose',type.name,{detach:kind})
    thumbnail(el,70,c=>Play.draw(c,35,34,1.11,{kind}))
    el.append(type.name)
    const hint=document.createElement('small')
    hint.textContent=type.hint
    el.append(hint)
    attach(el,kind,()=>{
      box.close()
      if(blocked())toast(blocked())
      else api.toy('toss',kind)
    })
  }
  const yarn=$('[data-toy=yarn]')
  yarn.title='点击陪玩，或拖到桌面上'
  attach(yarn,'yarn',yarn.onclick)
  $('#openBox').onclick=()=>{
    $('#toyHelp').textContent=blocked()||'拖到桌面再松手，或点一下扔出去。'
    $('#tricks').replaceChildren()
    for(const [name,phase] of [['roll',.49],['tumble',.58],['push',.54],['wave',.43],['sip',.56]]){
      const el=button('#tricks',Paw.acts[name],{trick:name})
      thumbnail(el,66,c=>{
        const anim=new Rig.Animator(),steps=Math.ceil(phase*Paw.duration[name]/16.66)
        const f={name,folder:name==='push',outfit:settings.outfits[settings.pet]}
        for(let i=0;i<=steps;i++){
          f.phase=i/steps*phase;f.t=i/60
          f.pose=anim.frame(f,1/60,0,0,0)
        }
        Art.draw(c,settings.pet,f.folder?26:33,name==='tumble'?41:32,f.folder?49:58,f)
      })
      el.append(Paw.acts[name])
      el.onclick=()=>{
        box.close()
        if(stage.director)stage.selectClip($('#clip').value=name)
        else stage.action(name)
      }
    }
    box.showModal()
  }
}
function setup(){
  GardenPanel.setup()
  $$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
  for(const [id,[name,type]] of Object.entries(Paw.species)) {
    const el=button('#pets',name,{pet:id})
    thumbnail(el,Paw.sheep.includes(id)?108:80,()=>{},80)
    el.insertAdjacentHTML('beforeend','<span></span><small>'+type+'</small><i>'+icon('check',13)+'</i>')
    el.onclick=()=>{if(id===settings.pet)stage.action('love');else set({pet:id})}
  }
  for(const [id,text] of Object.entries(Paw.trails)){
    const el=button('#trails',text,{trail:id})
    if(id==='none')el.innerHTML=icon('none')
    else thumbnail(el,32,c=>Art.symbol(c,id,16,16,.87,id==='paw'?-.32:0))
    el.onclick=()=>{set({trail:id});toast(id==='none'?'已关闭拖尾':text+'拖尾 · 移动鼠标试试')}
  }
  for(const [id,color] of Object.entries({yarn:'#fff0e9',fish:'#e8f6ff',pat:'#fff4da',love:'#ffedf1',roll:'#f1edff',sleep:'#ebf1ff'})){
    const el=button('#toys',Paw.acts[id],{toy:id})
    el.style.setProperty('--toy',color)
  }
  setupPointer()
  setupWardrobe()
  range('#sliders','size','宠物大小','size',' px')
  range('#sliders','gap','跟随距离','gap',' px')
  range('#sliders','speed','跟随速度','speed',' 档')
  range('#restSetting','rest','闲置入睡','timer',' 秒')
  range('#soundSetting','volume','音效音量','sound','%')
  range('#opacitySetting','opacity','不透明度','opacity','%')
  for(const [key,label] of Object.entries(Paw.labels)) {
    if(key==='busy'&&api.platform==='darwin')continue
    const div=document.createElement('div')
    div.className='mapping'
    div.innerHTML='<label for="map-'+key+'">'+label+'</label><select id="map-'+key+'"></select><button class="round" title="预览'+label+'" aria-label="预览'+label+'">'+icon('play',15)+'</button>'
    const select=div.querySelector('select')
    select.dataset.map=key
    for(const [v,n] of Object.entries(Paw.acts)) select.add(new Option(n,v))
    select.onchange=()=>set({bindings:{...settings.bindings,[key]:select.value}})
    div.querySelector('button').onclick=()=>stage.action(select.value)
    $('#bindings').append(div)
  }
  $('#reset').onclick=()=>{set({bindings:Paw.bindings,rest:Paw.defaults.rest});toast('已恢复默认动作')}
  $$('[data-tab]').forEach(b=>b.onclick=()=>{
    $$('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',el===b))
    $$('.page').forEach(page=>page.hidden=page.id!==b.dataset.tab)
    stage.live=b.dataset.tab!=='garden'
    GardenPanel.preview()
  })
  $$('[data-win]').forEach(b=>b.onclick=()=>api.window(b.dataset.win))
  $$('[data-toggle]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.toggle
    set({[k]:!settings[k]})
    if(k==='sound'&&settings.sound)stage.meow()
    if(k==='enabled')toast(settings.enabled?'已开启 · 鼠标移出窗口即可看到桌宠':'已暂停桌面跟随，仍可在这里互动')
  })
  $('#settings').onclick=()=>{
    if($('dialog[open]'))return
    $('#engine').textContent='PawPal '+version+' · '+(Model.active()?'WebGL 3D':'2D 兼容模式')
    $('#prefs').showModal()
  }
  api.on('preferences',()=>$('#settings').click())
  const shortcut=api.platform==='darwin'?'⌘':'Ctrl +'
  $('#settings').title='偏好设置 · '+shortcut+' ,'
  const tabs=$$('[data-tab]')
  tabs.forEach((tab,i)=>tab.title=tab.textContent.trim()+' · '+shortcut+' '+(i+1))
  document.addEventListener('keydown',e=>{
    if(!(api.platform==='darwin'?e.metaKey:e.ctrlKey)||e.shiftKey||e.altKey||e.repeat||$('dialog[open]'))return
    const control=e.code==='Comma'?$('#settings'):/^Digit[1-5]$/.test(e.code)?tabs[Number(e.key)-1]:null
    if(control){e.preventDefault();if(control.getAttribute('aria-pressed')!=='true')control.click()}
  })
  $('#rename').onclick=()=>{
    $('#edit input').value=settings.names[settings.pet]
    $('#edit').showModal();$('#edit input').select()
  }
  $('#edit form').onsubmit=e=>{
    e.preventDefault()
    const name=$('#edit input').value.trim()
    if(!name)return
    set({names:{...settings.names,[settings.pet]:name}})
    $('#edit').close()
  }
  $$('.cancel').forEach(b=>b.onclick=()=>b.closest('dialog').close())
  setupPostcards()
  const clip=$('#clip')
  for(const key of ['run','walk','sit','left','right','both','yarn','sleep','wake','jump','spin','roll','tumble','push','dizzy','busy','typing','wave','sip','pat','love','fish','meow']){
    clip.add(new Option(Paw.acts[key],key))
  }
  const playStatus=()=>{
    const playing=stage.director.playing
    const b=$('#clipPlay')
    b.innerHTML=icon(playing?'pause':'play',16)
    b.title=playing?'暂停':'继续'
    b.setAttribute('aria-label',b.title)
  }
  const toggleStudio=()=>{
    const open=!stage.director
    $('#studioToggle').setAttribute('aria-pressed',open)
    $('#studio').hidden=!open
    $('.hint').hidden=open
    stage.studio(open?clip.value:null)
    if(open){
      stage.director.rate=Number($('#clipRate').value)
      playStatus()
      toast('拖动旋转视角，点击胶片按钮返回互动')
    }
  }
  $('#studioToggle').onclick=toggleStudio
  $('#clipPlay').onclick=()=>{stage.director.playing=!stage.director.playing;playStatus()}
  $('#clipStep').onclick=()=>{stage.director.playing=false;stage.director.step+=1000/60;playStatus()}
  $('#clipRate').onchange=e=>stage.director.rate=Number(e.target.value)
  clip.onchange=()=>{stage.selectClip(clip.value);playStatus()}
  $('#rotateLeft').onclick=()=>stage.director.angle-=Math.PI/4
  $('#rotateRight').onclick=()=>stage.director.angle+=Math.PI/4
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.director&&!$('dialog[open]'))toggleStudio()})
  for(const el of $$('[data-toy]'))el.onclick=()=>{
    if(stage.director){clip.value=el.dataset.toy;clip.onchange()}
    else stage.action(el.dataset.toy)
  }
  setupBox()
  $('#audio').onclick=()=>{
    set({sound:!settings.sound})
    if(settings.sound)stage.action('meow')
    else stage.sound?.pause()
    toast(settings.sound?'已开启互动音效':'已静音')
  }
  $('#local').textContent='关闭窗口后可从'+(api.platform==='darwin'?'菜单栏':'系统托盘')+'找回。偏好仅保存在本机。'
  $$('[data-m]').forEach(b=>b.onclick=()=>{
    minutes=Number(b.dataset.m);$('#custom').value='';showTime({state:'idle'})
  })
  $('#custom').oninput=()=>{
    const value=Number($('#custom').value)
    if(Number.isInteger(value)&&value>=1&&value<=120)minutes=value
    else if(!$('#custom').value)minutes=25
    showTime({state:'idle'})
  }
  $('#timerButton').onclick=()=>{
    if(!$('#custom').disabled&&!$('#custom').reportValidity())return
    api.timer(({running:'pause',paused:'resume'})[status.state]||'start',minutes)
  }
  $('#timerReset').onclick=()=>api.timer('reset')
  $('#breakButton').onclick=()=>api.timer('break',5)
  $('#water').onchange=e=>{
    const water=Number(e.target.value)
    set({water})
    if(water&&!stage.director)stage.action('sip')
    toast(water?'每 '+water+' 分钟提醒喝水，专注时暂缓':'已关闭喝水提醒')
  }
}
function render(s){
  const changed=!$('#toys canvas')||settings.pet!==s.pet
  const redraw=changed||['hood','coat','charm'].some(key=>settings.outfits[s.pet][key]!==s.outfits[s.pet][key])
  settings=s
  GardenPanel.render()
  stage.configure(s)
  document.body.classList.toggle('moon',s.scene===2)
  $('#stage').classList.toggle('night',s.scene===2)
  $('#change').title='切换风景 · '+views[s.scene]
  $('#change span').textContent=views[s.scene]
  $$('[data-view]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.view)===s.scene))
  $('#passInfo').textContent=s.toyPass?'点击和滚动会穿过玩具。关闭后可在桌面抓取。':'玩具会接收点击，可在桌面拖动，右键收起。'
  $('#hintText').textContent=s.enabled?'把鼠标移出窗口，我会跟着你':'桌面跟随已暂停'
  $('#name').textContent=s.names[s.pet]
  $('#name').title=s.names[s.pet]
  $('#water').value=String(s.water)
  $('#audio').innerHTML=icon(s.sound?'sound':'mute')
  $('#audio').title=s.sound?'关闭音效':'开启音效'
  $('#audio').setAttribute('aria-pressed',s.sound)
  $$('[data-toggle]').forEach(b=>b.setAttribute('aria-checked',s[b.dataset.toggle]))
  renderPointer(s)
  renderWardrobe(s,changed)
  for(const key of ['trail','pet','pointer','color']) $$('[data-'+key+']').forEach(el=>{
    const id=el.dataset[key]
    el.setAttribute('aria-pressed',s[key]===id)
    if(key==='pet'){
      const portrait=el.querySelector('canvas')
      const worn=s.outfits[id].hood+'/'+s.outfits[id].coat
      if(portrait.dataset.worn!==worn){
        portrait.dataset.worn=worn
        const c=portrait.getContext('2d')
        const width=portrait.width/3
        c.clearRect(0,0,width,80)
        Art.draw(c,id,width/2,42,73,{outfit:s.outfits[id]},true)
      }
      el.querySelector('span').textContent=s.names[id]
      el.title=s.names[id]+' · '+Paw.species[id][1]
      el.setAttribute('aria-label',el.title)
    }
  })
  if(redraw) $$('[data-toy]').forEach(el=>{
    const key=el.dataset.toy
    el.replaceChildren()
    thumbnail(el,52,c=>toy(c,key,s.pet,s.outfits[s.pet]))
    el.append(Paw.acts[key])
  })
  for(let key of Object.keys(Paw.ranges))$('#'+key).sync(s[key])
  $$('[data-map]').forEach(el=>{
    el.value=s.bindings[el.dataset.map]
    el.nextElementSibling.disabled=el.value==='none'
  })
}
function showTime(t){
  const previous=status
  status=t
  const resting=t.kind==='break'
  const active=['running','paused'].includes(t.state)
  if(t.today)$('#today').textContent='今日 '+t.today.sessions+' 轮 · '+t.today.minutes+' 分钟'
  if(t.focusMinutes&&(!previous.focusMinutes||previous.state!=='idle'||active)){
    minutes=t.focusMinutes
    $('#custom').value=[15,25,45].includes(minutes)?'':String(minutes)
  }
  $('#breakButton').hidden=active
  $('#focus').classList.toggle('resting',resting&&active)
  $('#timerReset').disabled=t.state==='idle'
  const seconds=t.state==='idle'?minutes*60:Math.ceil(t.left/1000)
  $('#time').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('#clockState').textContent={idle:'准备专注',running:resting?'休息中':'专注中',paused:resting?'休息已暂停':'已暂停',done:resting?'休息结束':'专注完成'}[t.state]
  $('#dial').style.setProperty('--progress',(t.state==='idle'?1:Math.min(1,seconds/(t.total*60)))*100+'%')
  const timerButton=$('#timerButton')
  if(timerButton.dataset.state!==t.state||timerButton.dataset.kind!==t.kind){
    timerButton.dataset.state=t.state
    timerButton.dataset.kind=t.kind||''
    timerButton.innerHTML=icon(t.state==='running'?'pause':'play',17)+({idle:'开始专注',running:'暂停',paused:'继续',done:resting?'开始专注':'再来一次'})[t.state]
  }
  const custom=$('#custom')
  $$('#minutes button').forEach(b=>{
    b.disabled=active;b.setAttribute('aria-pressed',!custom.value&&Number(b.dataset.m)===minutes)
  })
  $('#custom').disabled=active
}
function health(info) {
  $('#status').textContent=info.enabled===false?'桌面互动已暂停':info.ready?'桌面互动已连接':info.retrying?'正在重新连接鼠标组件…':'鼠标按键组件未连接，仍可跟随移动'
  $('#keys').textContent=info.keys
}
function fitPanel(){
  const scale=Math.min(1,innerWidth/876,innerHeight/612)
  document.body.style.zoom=scale
  document.body.style.setProperty('--view-height',Math.floor(innerHeight/scale)+'px')
}
fitPanel()
window.addEventListener('resize',fitPanel)
setup()
stage=new Stage($('#preview'),settings,true,name=>$('#activity').textContent=names[name]||Paw.acts[name])
document.addEventListener('visibilitychange',()=>{stage.live=!document.hidden&&$('#garden').hidden})
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)')
stage.calm=motionPreference.matches
motionPreference.onchange=()=>{stage.calm=motionPreference.matches}
api.on('settings',render)
api.on('timer',showTime)
api.on('health',health)
api.on('action',act=>stage.action(act))
api.on('event',name=>{
  if(name==='typing'&&!stage.director&&!stage.frozen&&!$('dialog[open]'))stage.event(name)
})
api.on('message',toast)
api.init().then(data=>{version=data.version||'';render(data.settings);showTime(data.timer);health(data.health)})
