'use strict'
const Paw = (() => {
  const species = {
    coal: ['煤球', '黑猫'], marmalade: ['橘子', '橘猫'], border: ['布丁', '边牧'],
    panda: ['团团', '熊猫'], capy: ['卡皮', '水豚'],
    british:['蓝莓','英短蓝猫'], ragdoll:['雪糕','布偶猫'], siamese:['摩卡','暹罗猫'],
    calico:['糯米','三花猫'], silver:['芝麻','美短银虎斑'], lamb:['棉花糖','小绵羊'],
    latte:['奶盖','冷脸卷角羊'], peach:['桃桃','桃花绵羊'], tuxedo:['星夜','黑白奶牛猫']
  }
  // Picker layout is independent of the stable material IDs in species.
  const sheep=['lamb','latte','peach']
  const groups=[['coal','marmalade','border','panda','capy'],['british','ragdoll','siamese','calico','silver','tuxedo'],sheep]
  // The order is shared with the shader's numeric material IDs.
  const hoods={none:'无头套',bunny:'软糖兔',frog:'小青蛙',berry:'鲜草莓',bear:'奶茶熊',chick:'蛋黄鸡'}
  const coats={none:'无衣服',sailor:'水手衫',bee:'蜜蜂装',berry:'草莓衫',garden:'田园背带',star:'星星睡衣',lilac:'雾紫裙'}
  const outfits=()=>Object.fromEntries(Object.keys(species).map(id=>[id,{hood:'none',coat:'none'}]))
  const acts = {
    sit:'发呆', walk:'散步', run:'奔跑', left:'左爪拍', right:'右爪拍', both:'双爪拍',
    sleep:'打盹', wake:'伸懒腰', yarn:'毛线球', roll:'撒娇打滚', tumble:'翻跟头', push:'推着跑', spin:'转圈圈',
    dizzy:'晕乎乎', meow:'喵一声', pat:'摸摸头', fish:'小鱼干', love:'比心',
    busy:'陪你等', typing:'敲键盘', jump:'蹦一下', wave:'挥挥手', sip:'喝口水', none:'无反应'
  }
  const duration = {left:540,right:540,both:540,walk:1400,run:1100,sit:1500,
    yarn:3100,wake:1050,sleep:5000,roll:1960,tumble:1080,push:2400,spin:760,dizzy:1800,meow:1090,
    pat:1930,fish:2100,love:1850,busy:3200,typing:3200,jump:750,wave:2150,sip:3300}
  const bindings = {left:'left',right:'right',middle:'both',wheel:'roll',drag:'push',
    volume:'meow',shake:'dizzy',busy:'busy',typing:'typing'}
  const labels = {left:'左键单击',right:'右键单击',middle:'中键单击',wheel:'滚动滚轮',
    drag:'按住拖动',volume:'音量变化',shake:'快速摇晃',busy:'系统忙碌',typing:'键盘活动'}
  const trails = {none:'无',paw:'爪印',star:'星星',heart:'爱心',flower:'花瓣'}
  const pointers={dot:"金豆",paw:"肉垫",fish:"小鱼",yarn:"线球",butterfly:"蝴蝶",none:"系统"}
  const colors={honey:"#ffbc23",berry:"#ff647f",mint:"#33ceab",sky:"#54aaff",lilac:"#ad88fa"}
  const plants={sakura:'樱花',daisy:'雏菊',ivy:'常春藤',sun:'向日葵',lavender:'薰衣草',tulip:'郁金香'}
  function gardenSettings(value={}){
    const g=value||{}
    const out={enabled:false,flower:'sakura',mode:'random',flowers:['sakura','daisy','ivy','tulip'],
      density:2,idle:30,bridges:true,butterflies:true,visits:true,daily:true,eco:false}
    for(const key of ['enabled','bridges','butterflies','visits','daily','eco']){
      if(typeof g[key]==='boolean')out[key]=g[key]
    }
    if(typeof g.flower==='string'&&Object.hasOwn(plants,g.flower))out.flower=g.flower
    if([1,2,3].includes(g.density))out.density=g.density
    if([10,30,60,180].includes(g.idle))out.idle=g.idle
    // Keep the previous default flower when upgrading from application rules.
    if(g.mode==='same'||(!g.mode&&g.flower))out.mode='same'
    const list=Array.isArray(g.flowers)?g.flowers:Array.isArray(g.rules)?[out.flower,...g.rules.map(r=>r?.plant)]:null
    if(list){
      const valid=[...new Set(list.filter(k=>typeof k==='string'&&Object.hasOwn(plants,k)))]
      out.flowers=valid.length?valid:[out.flower]
    }
    return out
  }
  const ranges = {pointerSize:[8,32],size:[32,128], gap:[8,100], speed:[1,10], rest:[3,120], volume:[0,100],opacity:[20,100]}
  const defaults = {outfits:outfits(),pet:'coal',enabled:true,pointer:"dot",pointerSize:14,color:"honey",impact:true, size:72,gap:36,speed:6,trail:'none',rest:10,
    sound:false,volume:45,scene:4, names:Object.fromEntries(Object.entries(species).map(([k,[v]])=>[k,v])),
    bindings,toyPass:true,shortcut:false,quiet:true,ambient:true,autoFade:false,opacity:100,water:0,focusMinutes:25,today:null,garden:gardenSettings()}
  const clamp = (x,a,b)=>Math.max(a, Math.min(b,x))
  function clean(input) {
    const obj = input || {}
    const out = {...defaults,outfits:outfits(), names:{...defaults.names},bindings:{...bindings},garden:gardenSettings(obj.garden)}
    for(const [key,choices] of Object.entries({pet:species,trail:trails,pointer:pointers,color:colors})) {
      if(typeof obj[key] === 'string' && Object.hasOwn(choices,obj[key])) out[key]=obj[key]
    }
    for(const key of ['enabled','sound','shortcut','quiet','impact','ambient','autoFade','toyPass']) if(typeof obj[key]==='boolean') out[key]=obj[key]
    if([0,1,2,3,4,5].includes(obj.scene)) out.scene=obj.scene
    if([30,45,60,90].includes(obj.water))out.water=obj.water
    if(Number.isInteger(obj.focusMinutes)&&obj.focusMinutes>=1&&obj.focusMinutes<=120)out.focusMinutes=obj.focusMinutes
    const day=obj.today
    if(day&&typeof day.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(day.date)&&
        Number.isSafeInteger(day.sessions)&&day.sessions>0&&Number.isSafeInteger(day.minutes)&&day.minutes>=day.sessions){
      out.today={date:day.date,sessions:day.sessions,minutes:day.minutes}
    }
    for(const [key,[lo,hi]] of Object.entries(ranges)) {
      if(Number.isFinite(obj[key])) out[key]=clamp(Math.round(obj[key]),lo,hi)
    }
    for (const key of Object.keys(species)) {
      const clothes=obj.outfits?.[key]
      if(clothes?.charm===true)out.outfits[key].charm=true
      for(const [slot,items] of [['hood',hoods],['coat',coats]]){
        const id=clothes?.[slot]
        if(typeof id==='string'&&Object.hasOwn(items,id))out.outfits[key][slot]=id
      }
      const name=obj.names?.[key]
      if(typeof name==='string' && name.trim()) out.names[key]=Array.from(name.trim()).slice(0,10).join('')
    }
    for (const key of Object.keys(bindings)) {
      const act=obj.bindings?.[key]
      if(typeof act==='string' && Object.hasOwn(acts,act)) out.bindings[key]=act
    }
    // Before 1.6 yarn was the stock drag action. Keep other personal bindings.
    if(!Object.hasOwn(obj,'autoFade')&&out.bindings.drag==='yarn')out.bindings.drag='push'
    return out
  }

  // Keep the preview's recent poses only. No screen pixels or desktop events
  // are recorded. Real time is separate from the studio's adjustable clock.
  class Moments {
    constructor(){this.reset()}
    reset(){this.samples=[];this.key=null;this.latest=null;this.time=-Infinity}
    add(frame,now){
      const {id,scene,f}=frame
      const key=[id,scene,f.outfit.hood,f.outfit.coat,!!f.outfit.charm,frame.ambient].join('/')
      const a=this.samples
      if(this.key!==key||now<this.time)a.length=0
      this.key=key;this.time=now
      while(a.length&&now-a[0].at>3000)a.shift()
      if(!a.length||now-a.at(-1).at>=1000/30-.01)a.push({at:now,frame})
      this.latest={at:now,frame}
    }
    take(){
      if(!this.samples.length)return []
      const frames=this.samples.slice()
      if(this.latest.at>frames.at(-1).at)frames.push(this.latest)
      return frames
    }
  }
  function visibility(settings,still,drag,reacting){
    const level=settings.opacity/100
    if(!settings.autoFade)return level
    if(drag)return Math.min(level,.18)
    if(still>=2000&&!reacting)return Math.min(level,.28)
    return level
  }
  // Interpret input in logical screen points. No button state survives a pause.
  class Gestures {
    reset() { this.press=null; this.changes=[]; this.dir=0; this.lastShake=-Infinity }
    constructor(){this.reset()}
    button(name,p,now=0) {
      if(name==='up') this.press=null
      if(name==='left') this.press={...p,at:now,drag:false}
    }
    move(p,now){
      if(this.press && Math.hypot(p.x-this.press.x,p.y-this.press.y)>9) this.press.drag=true
      if(!this.dir) {this.anchor=p.x;this.dir=1}
      const distance=(p.x-this.anchor)*this.dir
      if(distance>0) this.anchor=p.x
      if(distance < -32) {
        this.anchor=p.x
        this.dir*=-1
        this.changes=this.changes.filter(t=>now-t<620)
        this.changes.push(now)
        if(this.changes.length>=4 && now-this.lastShake>1800) {
          this.lastShake=now;this.changes=[]
          return true
        }
      }
      return false
    }
  }
  class Motion {
    constructor(){this.reset(0)}
    reset(now){this.typingUntil=-Infinity;this.typeOrigin=null;this.act=null; this.moved=now;this.idle=now;this.speed=0;this.last=null;this.flip=false}
    type(now){
      if(this.act&&(['sleep','wake'].includes(this.act.name)||this.act.source==='wheel'))this.act=null
      // A click to focus an editor should finish its paw tap, then leave
      // enough time for even a single keystroke to show both paws typing.
      const afterTap=['left','right','both'].includes(this.act?.name)?
        this.act.at+this.act.approach+duration[this.act.name]+460:0
      this.typingUntil=Math.max(now+790,afterTap)
      this.typeOrigin=this.last
      this.idle=now
    }
    action(name,now){
      if(!Object.hasOwn(duration,name)) return
      this.typingUntil=-Infinity
      this.act={name,at:now,approach:0}
      this.idle=now
    }
    move(p,now) {
      const dist=this.last?Math.hypot(p.x-this.last.x,p.y-this.last.y):0
      if(dist>0) {
        const origin=this.typeOrigin
        if(now<this.typingUntil&&origin&&Math.hypot(p.x-origin.x,p.y-origin.y)<=5){
          this.last={...p}
          return
        }
        this.typingUntil=-Infinity
        if(now-this.idle>this.rest && !this.act) this.action('wake',now)
        if(this.act?.name==='sleep') this.act=null
        if(Math.abs(p.x-this.last.x)>1) this.flip=p.x<this.last.x
        this.speed=dist/Math.max(8,now-this.moved)
        this.moved=now;this.idle=now
      }
      this.last={...p}
    }
    frame(now,settings,flags={}){
      this.rest=settings.rest*1000
      let name='sit', phase=0
      if(this.act) {
        phase=Math.max(0,now-this.act.at-this.act.approach)/duration[this.act.name]
        if(phase>=1) this.act=null
      }
      const waiting=flags.busy&&settings.bindings.busy!=='none'
      const typing=now<this.typingUntil&&settings.bindings.typing!=='none'
      if(waiting||typing)this.idle=now
      if(flags.quiet) name='sleep'
      else if(flags.drag && settings.bindings.drag!=='none') name=settings.bindings.drag
      else if(this.act) name=this.act.name
      else if(waiting) name=settings.bindings.busy
      else if(typing) name=settings.bindings.typing
      else if(now-this.idle>=this.rest) name='sleep'
      else if(this.speed && now-this.moved<135) name=this.speed>.55?'run':'walk'
      const once=this.act?.name===name && !flags.drag
      return {name, phase:once?phase:(now%(duration[name]||1000))/(duration[name]||1000),
        flip:this.flip,drag:!!flags.drag, t:now/1000}
    }
  }
  // The toy moves in display points. Substeps keep edge collisions stable at low frame rates.
  class Yarn {
    constructor(x,y,size,width,height,now){
      this.size=size
      this.r=.127*size
      this.minX=Math.max(this.r,x-size*1.52)
      this.maxX=Math.min(width-this.r,x+size*1.52)
      this.floor=clamp(y+.35*size,this.r*4,height-this.r-6)
      this.x=clamp(x,this.minX,this.maxX)
      this.y=this.floor
      this.vx=(x>width/2?-1:1)*size*1.9
      this.vy=-size*.94
      this.turn=0
      this.start=this.last=this.hit=now
      this.taps=0
    }
    step(now,cat){
      let remaining=Math.min(.1,(now-this.last)/1000)
      this.last=now
      while(remaining>0){
        const dt=Math.min(1/90,remaining)
        remaining-=dt
        this.vy+=dt*this.size*5
        this.x+=dt*this.vx
        this.turn+=dt*this.vx/this.r
        this.vx*=Math.exp(-dt*1.38)
        this.y+=dt*this.vy
        if(this.y>this.floor){
          this.y=this.floor;this.vy=this.vy>this.size*.19?-.48*this.vy:0
        }
        if(this.x<this.minX||this.x>this.maxX){
          this.x=clamp(this.x,this.minX,this.maxX)
          this.vx*=-.78
        }
      }
      if(now-this.hit>610 && Math.abs(cat.x-this.x)<.46*this.size && this.taps<3){
        this.taps++
        this.hit=now
        this.vx=(this.x>(this.maxX+this.minX)/2?-1:1)*this.size*1.65
        this.vy=-this.size*(1.1-this.taps*.1)
      }
      return now-this.start<3100
    }
  }
  // Only the most recent day's totals are stored. Assign a completed round to
  // its local finish date, including when the computer slept across midnight.
  function focusToday(previous,now,minutes=0){
    const local=new Date(now)
    const date=[local.getFullYear(),local.getMonth()+1,local.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
    const current=previous?.date===date?previous:{date,sessions:0,minutes:0}
    return minutes?{date,sessions:current.sessions+1,minutes:current.minutes+minutes}:current
  }
  class WaterReminder {
    reset(now,interval){this.due=interval?now+interval*60000:0}
    check(now,interval,blocked){
      if(!interval||!this.due||now<this.due||blocked)return false
      this.reset(now,interval)
      return true
    }
  }
  // A fixed deadline keeps the timer accurate when the settings window is hidden.
  class Timer {
    constructor(){this.clear()}
    clear(){this.state='idle';this.kind='focus';this.total=0;this.left=0;this.deadline=0}
    get focusing(){return this.kind==='focus'&&this.state==='running'}
    update(cmd,now,minutes){
      if((cmd==='start'||cmd==='break') && (this.state==='idle'||this.state==='done') &&
        Number.isInteger(minutes) && minutes>=1 && minutes<=120) {
        this.kind=cmd==='break'?'break':'focus'
        this.total=minutes
        this.left=minutes*60000;this.state='running';this.deadline=now+this.left
      } else if(cmd==='reset') this.clear()
      else if(cmd==='resume' && this.state==='paused') {this.deadline=now+this.left;this.state='running'}
      else if(cmd==='pause' && this.state==='running' && this.deadline>now) {
        this.left=this.deadline-now;this.state='paused'
      }
      if(this.state==='running') {
        this.left=Math.max(0,this.deadline-now)
        if(this.left===0){this.state='done';return true}
      }
      return false
    }
  }
  return {groups,sheep,hoods,coats,pointers,colors,species,acts,duration,labels,bindings,trails,defaults,ranges,clean,clamp,Gestures,Motion,Timer,WaterReminder,focusToday,Yarn,Moments,visibility,plants,gardenSettings}
})()
if(typeof module!=='undefined') module.exports=Paw
