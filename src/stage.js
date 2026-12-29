'use strict'
function canvasSpace(node,w,h) {
  const dpr=window.devicePixelRatio||1
  node.width=Math.round(w*dpr);node.height=Math.round(h*dpr)
  const c=node.getContext('2d')
  c.scale(dpr,dpr)
  return c
}

// Both views run the identical motion controller. Only the coordinate mapping differs.
class Stage {
  constructor(canvas,settings,preview,changed) {
    this.canvas=canvas
    this.preview=preview
    if(preview)this.moments=new Paw.Moments()
    this.changed=changed
    this.marker=preview?null:document.querySelector('#marker')
    this.settings=settings
    this.motion=new Paw.Motion()
    this.motion.reset(performance.now())
    this.gestures=new Paw.Gestures()
    this.flags={}
    this.trail=[]
    this.anim=new Rig.Animator()
    this.radius=null
    this.followSide=1
    this.anchorX=null
    this.distanceX=0
    this.lineSide=new Rig.Spring()
    this.held=null
    this.last=0
    this.lastWheel=-Infinity
    this._live=preview
    this.size()
    this.observe=new ResizeObserver(()=>this.size())
    this.observe.observe(this.preview?canvas:document.documentElement)
    if(preview) this.bind()
    this.loop=this.loop.bind(this)
    if(this.live)this.loop(performance.now())
  }
  size(){
    this.w=this.preview?this.canvas.clientWidth:innerWidth
    this.h=this.preview?this.canvas.clientHeight:innerHeight
    this.c=canvasSpace(this.canvas,this.canvas.clientWidth,this.canvas.clientHeight)
    if(this.marker)this.markerContext=canvasSpace(this.marker,128,128)
    this.pos=null
    this.anchorX=null
    if(this.preview)this.paintScene()
  }
  paintScene(){
    const c=canvasSpace(document.querySelector('#scene'),this.w,this.h)
    c.scale(this.w/640,this.h/470)
    landscape(c,this.settings.scene)
  }
  configure(settings) {
    const old=this.settings
    this.settings=settings
    if(this.preview)this.canvas.classList.toggle('has-target',settings.pointer!=='none')
    if(old.bindings.typing!==settings.bindings.typing)this.motion.typingUntil=-Infinity
    if(old.scene!==settings.scene && this.preview)this.paintScene()
    if(old.pet!==settings.pet && !this.director) this.action('jump')
    if(old.trail!==settings.trail)this.trail=[]
  }
  studio(name){
    this.reset()
    this.director=null
    if(!name)return
    this.director={angle:0,orbit:new Rig.Spring(),rate:1,step:0}
    this.selectClip(name)
  }
  selectClip(name){
    Object.assign(this.director,{name,time:0,step:0,playing:true,grab:null})
    this.ball=null
  }
  action(name,point=this.pointer) {
    if((name==='roll'||name==='spin'||name==='tumble')&&this.motion.act?.name===name)return
    this.ball=null
    if(name==='none')return
    const now=performance.now()
    const previous=this.motion.act
    if(previous?.target&&previous.name===name&&point&&
       now<previous.at+previous.approach+295&&
       Math.hypot(previous.target.x-point.x,previous.target.y-point.y)<10){
      // A fast double click should finish the first downswing. Keep only one
      // follow-up so that a burst of clicks can't leave a long backlog.
      previous.next={...point}
      return
    }
    this.motion.action(name,now)
    if(Rig.isTap(name)&&point&&!this.flags.quiet){
      const p=point,size=this.radius?.value||this.settings.size
      const dx=this.pos?p.x-this.pos.x:-this.followSide*size
      let side=Math.abs(dx)>size*.13?Math.sign(dx):-this.followSide
      if(p.x<size*.88)side=-1
      else if(p.x>this.w-size*.88)side=1
      const act=this.motion.act
      act.target={x:p.x,y:p.y,side}
      const distance=this.pos?Math.hypot(dx,p.y-this.pos.y):0
      // A tiny companion with a large configured gap can still be right
      // next to the click. Reserve extra travel time for long jumps only.
      act.approach=Paw.clamp((distance-Math.max(125,size*1.25))*.32,0,180)
    }
    if(name==='meow'&&!this.flags.quiet && this.settings.sound) this.meow()
  }
  meow(){
    if(!this.sound)this.sound=new Audio('../assets/meow.mp3')
    if(!this.sound.paused)return
    this.sound.volume=this.settings.volume/100
    this.sound.currentTime=0
    this.sound.play().catch(()=>{})
  }
  event(name){
    if(name!=='clear')this.gardenVisit=null
    const now=performance.now()
    if(name==='typing'){
      if(!this.flags.quiet&&!this.gestures.press&&!this.pointer?.play&&this.settings.bindings.typing!=='none')this.motion.type(now)
      return
    }
    if(name==='busy'||name==='clear'){
      this.flags.busy=name==='busy'
      if(this.flags.busy&&this.settings.bindings.busy!=='none'&&['sleep','wake'].includes(this.motion.act?.name))this.motion.act=null
      return
    }
    if(name==='wheel'){
      if(now-this.lastWheel<650)return
      this.lastWheel=now
    }
    this.gestures.button(name,this.pointer||{x:0,y:0},now)
    if(name==='left')this.pushDirection=null
    if(name==='up') {
      if(this.flags.drag)this.motion.idle=now
      if(this.flags.drag && this.settings.bindings.drag==='yarn')this.action('yarn')
      this.flags.drag=false
      return
    }
    const act=this.settings.bindings[name]
    if(act&&act!=='none'){
      const previous=this.motion.act
      this.action(act)
      if(this.motion.act&&this.motion.act!==previous)this.motion.act.source=name
    }
  }
  point(p) {
    this.gardenVisit=null
    const now=performance.now()
    if(!!p.play!==!!this.pointer?.play){
      this.gestures.reset();this.flags.drag=false;this.trail=[];this.motion.act=null
      this.motion.idle=now;this.ball=null
    }
    if(this.pointer){
      const dx=p.x-this.pointer.x,dy=p.y-this.pointer.y
      if(this.gestures.press&&Math.hypot(dx,dy)>1){
        const yaw=Math.atan2(dx,dy)
        if(!this.pushDirection)this.pushDirection=new Rig.Spring(yaw)
        this.pushDirection.aim(yaw,39,Math.min(.08,(now-this.motion.moved)/1000))
      }
      if(this.distanceX*dx<0||now-this.motion.moved>120)this.distanceX=0
      this.distanceX+=dx
      if(Math.abs(this.distanceX)>(this.radius?.value||this.settings.size)*.68)this.followSide=-Math.sign(this.distanceX)
    }
    if(!this.preview&&this.ball&&this.pointer&&Math.hypot(p.x-this.origin.x,p.y-this.origin.y)>this.settings.size*1.5){
      this.ball=null;this.motion.act=null
    }
    if(!p.play&&this.gestures.move(p,now)&&!this.gestures.press)this.event('shake')
    this.flags.drag=this.gestures.press?.drag||false
    if(this.flags.drag&&(this.motion.act?.target||this.settings.bindings.drag==='push'))this.motion.act=null
    this.motion.move(p,now)
    if(!p.play&&this.settings.trail!=='none' && !this.flags.quiet && this.pointer) {
      const last=this.trail.at(-1)||this.pointer
      const length=Math.hypot(last.x-p.x,last.y-p.y)
      for(let k=24;k<=length&&length<800;k+=24){
        const a=k/length
        this.trail.push({x:last.x+(p.x-last.x)*a,y:last.y+(p.y-last.y)*a,time:now-(1-a)*10})
      }
      if(!this.trail.length)this.trail.push({...p,time:now})
      if(this.trail.length>24)this.trail.splice(0,this.trail.length-24)
    }
    if(p.token&&p.token!==this.pointer?.token){
      this.action(this.pos?.x>p.x?'left':'right',p)
      this.motion.act.toyToken=p.token
    }
    this.pointer=p
    this.live=true
  }
  reset() {
    this.gardenVisit=null
    this.moments?.reset()
    this.gestures.reset();this.flags.drag=false;this.flags.busy=false;this.pointer=null
    this.trail=[];this.pos=null;this.ball=null
    this.anim=new Rig.Animator();this.radius=null;this.followSide=1;this.held=null
    this.anchorX=null;this.distanceX=0
    this.motion.reset(performance.now())
    this.c.clearRect(0,0,this.canvas.clientWidth,this.canvas.clientHeight)
    this.markerContext?.clearRect(0,0,128,128)
    this.live=this.preview
  }
  bind() {
    const el=this.canvas
    const move=e=>{
      if(this.director){
        const d=this.director
        if(d.grab)d.angle=d.grab.angle+(e.clientX-d.grab.x)*.015
        return
      }
      const box=el.getBoundingClientRect()
      this.point({x:(e.clientX-box.left)*this.w/box.width,y:(e.clientY-box.top)*this.h/box.height})
    }
    el.addEventListener('pointermove',move)
    el.addEventListener('pointerdown',e=>{
      if(this.director){
        this.director.grab={x:e.clientX,angle:this.director.angle}
        el.setPointerCapture(e.pointerId)
        return
      }
      move(e)
      this.event(['left','middle','right'][e.button])
    })
    el.addEventListener('pointerup',e=>{
      if(this.director)this.director.grab=null
      else if(!e.button)this.event('up')
    })
    el.addEventListener('pointerleave',()=>{
      this.pointer=null;this.gestures.reset();this.flags.drag=false
      this.motion.last=null
    })
    el.addEventListener('contextmenu',e=>e.preventDefault())
    el.addEventListener('wheel',e=>{e.preventDefault();if(!this.director)this.event('wheel')},{passive:false})
    el.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();this.action('pat')}})
  }
  get live(){return this._live}
  set live(value){
    if(this._live===value)return
    this._live=value
    if(value)this.raf=requestAnimationFrame(this.loop)
    else cancelAnimationFrame(this.raf)
  }
  loop(now) {
    this.raf=requestAnimationFrame(this.loop)
    this.paint(now)
  }
  paint(now){
    if(!this.live||this.frozen||(!this.preview&&!this.pointer))return
    const dt=now-this.last
    // Follow the display clock during motion, including high-refresh screens.
    // Preserve the full animation rate while folding down or waking.
    const moving=now-this.motion.moved<600||this.motion.act||this.trail.length||this.easing||
      this.flags.drag||this.flags.busy&&this.settings.bindings.busy!=='none'&&!this.flags.quiet||now<this.motion.typingUntil||this.anim.channels.typing>.01||this.anim.channels.waiting>.01||
      this.anim.rest<1.15||this.anim.nap>0&&this.anim.nap<1
    if(dt<=0||(!moving&&!this.director&&dt<(this.anim.nap===1?41:24)))return
    const eco=!this.preview&&this.settings.garden.enabled&&this.settings.garden.eco
    if(eco&&now-this.motion.moved>700&&!this.flags.drag&&!this.flags.busy&&!this.motion.act&&
      now>this.motion.typingUntil&&dt<(this.gardenVisit||moving?31:this.anim.nap===1?90:62))return
    this.last=now
    const wallTime=now
    const {settings:s,preview,w,h,c,pointer:p}=this
    const active=this.motion.act
    if(active?.next&&now>=active.at+active.approach+295&&!this.flags.quiet){
      this.motion.act=null
      this.action(active.name,active.next)
    }
    const warming=this.flags.drag&&s.bindings.drag==='push'&&now-this.gestures.press?.at<125
    const flags=warming||p?.play?{...this.flags,drag:false,busy:!p?.play&&this.flags.busy}:this.flags
    let f=this.motion.frame(now,s,flags)
    let seconds=Math.min(dt/1000,.065)
    const d=this.director
    if(d){
      const previous=d.time
      const change=d.playing?Math.min(dt,65)*d.rate:d.step
      d.time+=change
      d.step=0
      seconds=change/1000
      const duration=Paw.duration[d.name]
      const loop=duration+(['run','walk','sit','sleep','busy','typing'].includes(d.name)?0:410)
      const u=d.time%loop
      if(u<previous%loop)this.ball=null
      f={name:u<duration?d.name:'sit',phase:u/duration,t:d.time/1000,drag:false,flip:false}
      now=d.time
    }
    const visit=!preview&&p&&!p.play&&!this.gestures.press&&!flags.quiet&&!flags.busy&&
      !this.motion.act&&now>=this.motion.typingUntil&&s.garden.enabled&&s.garden.visits&&this.gardenVisit
    const play=f.name==='yarn'&&!f.drag
    f.renderSize=preview?Math.min(w*.50,h*.576):s.size
    const pushing=f.name==='push'
    const attack=Rig.isTap(f.name)
    const locked=attack&&!d&&this.motion.act?.name===f.name?this.motion.act.target:null
    const goal=f.renderSize*(preview?(play ? .68 : (p||locked) ? .74 : 1):1)
    if(!this.radius)this.radius=new Rig.Spring(goal)
    const size=this.radius.step(goal,16,seconds)
    let x=w*.49, y=h*.535
    const clampX=value=>Paw.clamp(value,size*.56,w-size*.56)
    f.outfit=s.outfits[s.pet]
    const clampY=value=>Paw.clamp(value,size*(f.outfit.hood==='bunny'?.76:.57),h-size*.55)
    if(p){
      // Hysteresis keeps tiny reversals from repeatedly swapping shoulders.
      const offset=preview?size*.52:s.gap+size*.42
      const edge=Math.min(offset+size*.49,w*.38)
      if(p.x>w-edge)this.followSide=-1
      else if(p.x<edge)this.followSide=1
      // When the pointer doubles back it must first pass the companion.
      // Keep the last footfall inside a moving interval. This avoids moving
      // away from the target just because the preferred shoulder changed.
      const desired=clampX(p.x+this.followSide*offset)
      const planted=clampX(Paw.clamp(this.anchorX??this.pos?.x??desired,p.x-offset,p.x+offset))
      const settle=Rig.smooth(now-this.motion.moved,85,265)
      x=planted+(desired-planted)*settle
      this.anchorX=x
      const pass=1-Math.min(1,Math.abs(x-p.x)/offset)
      y=clampY(p.y-size*(.385+.078*pass))
      f.tracking=true
    }else this.anchorX=null
    if(p?.play){
      f.play=true
      x=clampX(p.x+this.followSide*size*.49)
      y=clampY(p.y-size*.32)
    }
    if(visit){
      const elapsed=now-visit.at,cycle=elapsed%8800
      // Ease into two short steps, then plant both paws while waving.
      const stroll=Rig.smooth(cycle,700,2250)-Rig.smooth(cycle,4650,6350)
      x=clampX(visit.x+size*(stroll-.5)*.88)
      y=clampY(visit.y)
      const dx=x-(this.pos?.x??x),far=Math.hypot(dx,y-(this.pos?.y??y))>size*.36
      const act=visit.flutter?'wave':'pat'
      f.name=far?'run':cycle>=2400&&cycle<2400+Paw.duration[act]?act:'walk'
      if(f.name==='walk'&&Math.abs(dx)<size*.027)f.name='sit'
      f.phase=f.name===act?(cycle-2400)/Paw.duration[act]:elapsed/900%1
      f.flip=dx<0
    }
    if(pushing){
      f.pushYaw=f.drag?this.pushDirection?.value??1.26:1.26
      f.flip=Math.sin(f.pushYaw)<0
      if(f.drag&&p){
        f.folder=preview
        x=clampX(p.x-size*.46*Math.sin(f.pushYaw))
        y=clampY(p.y-size*(.29+.11*Math.cos(f.pushYaw)))
        this.anchorX=x
      }else{
        f.folder=true
        x=w*(.35+.21*Rig.smooth(f.phase))
        if(!preview&&p)x=clampX(p.x-size*.55)
      }
    }
    // Pin an actual click even if the user moves on during the downswing.
    const pin=locked?1-Rig.smooth(f.phase,.475,.92):0
    if(pin){
      x+=(clampX(locked.x-locked.side*size*.405)-x)*pin
      // A tap lowers the head. Relax the upright rabbit-ear clearance so
      // the paw can still reach the very first row of screen pixels.
      const tapY=Paw.clamp(locked.y-size*.433,size*.565,h-size*.55)
      y+=(tapY-y)*pin
    }
    if(!this.pos){
      this.pos={x,y}
      this.x=new Rig.Spring(x)
      this.y=new Rig.Spring(y)
    }
    if(play){
      if(!this.ball){
        this.origin=p||this.pos
        const start=this.held||{x:this.pos.x,y:preview?h*.61:this.pos.y}
        this.ball=new Paw.Yarn(start.x,start.y,goal,w,h,now)
        if(this.held){
          this.ball.y=this.held.by
          this.ball.turn=this.held.angle
          this.ball.vx=Math.sign(this.lineSide.value||1)*goal*1.85
          this.ball.inHand=true
        }
      }
      const ball=this.ball
      ball.step(now,this.pos)
      const side=ball.x>this.pos.x?1:-1
      const delta=ball.x-this.pos.x
      if(Math.abs(delta)>.1*size)f.flip=side<0
      x=Paw.clamp(ball.x-side*Math.min(.34*size,Math.abs(delta)),size*.58,w-size*.58)
      y=ball.floor-.35*size
      f.chasing=Math.abs(delta)>.5*size
      const since=now-ball.hit
      f.swat=ball.taps?Math.max(0,1-since/380):0
      if(!ball.taps||since>380){
        // Prepare the paw once the toy is within reach. The impulse and
        // the deepest part of the lunge share the very same physics tick.
        if(ball.taps<3&&since>445&&Math.abs(delta)<size*.61){
          ball.pawSide=side
          f.catchPhase=Math.min(.27,(since-445)/165*.304)
        }
      }else f.catchPhase=.304+since/540
      f.lookX=f.flip?-.76:.76;f.lookY=.65
    }else this.ball=null
    const rate=visit?5:pushing&&f.drag?74:play?11:pin?Math.max(23+s.speed*2,44*pin):preview?12+s.speed*2:14+s.speed*3.35
    const pos=this.pos
    pos.x=this.x.step(x,rate,seconds)
    pos.y=this.y.step(y,rate,seconds)
    // At sustained high drag speeds a spring's lag can exceed a small
    // companion's entire reach. Catch up without stretching its limbs.
    if(pushing&&f.drag&&now-this.gestures.press.at>225){
      const distance=Math.hypot(x-pos.x,y-pos.y)
      const scale=Math.min(1,size*.15/Math.max(distance,.01))
      pos.x=this.x.value=x+(pos.x-x)*scale
      pos.y=this.y.value=y+(pos.y-y)*scale
    }
    const chosen=locked||(attack?{x:pos.x+size*(f.name==='right'?.40:-.40),y:pos.y+size*.445,side:f.name==='right'?1:-1}:null)
    if(play&&f.catchPhase!=null){
      const ball=this.ball
      const side=ball.pawSide||Math.sign(ball.x-pos.x)||1
      f.target={x:(ball.x-pos.x)*220/size-side*11,y:(ball.y-pos.y)*220/size-7,side}
    }
    if(chosen){
      f.target={x:(chosen.x-pos.x)*220/size,y:(chosen.y-pos.y)*220/size,side:chosen.side}
    }
    this.easing=Math.hypot(pos.x-x,pos.y-y)>.35||Math.abs(size-goal)>.3
    if(!p&&!play)f.flip=false
    if(p&&!play) {
      f.lookX=Paw.clamp((p.x-pos.x)/size*2,-1,1)
      f.lookY=Paw.clamp((p.y-pos.y)/size*2,-1,1)
    }
    if(pushing){f.lookX=0;f.lookY=.31}
    if(visit){f.lookX=.64*Math.sin(f.t*1.5);f.lookY=visit.flutter?-.58:.52}
    if(attack){f.lookX=chosen.side*.8;f.lookY=Paw.clamp(f.target.y/110,-1,1)}
    if(this.changed && this.previous!==f.name)this.changed(f.name)
    this.previous=f.name
    c.save()
    c.clearRect(0,0,this.canvas.clientWidth,this.canvas.clientHeight)
    if(preview&&s.ambient&&!this.calm){
      c.save();c.scale(w/640,h/470)
      atmosphere(c,s.scene,now/1000)
      c.restore()
    }
    if(!preview){
      const opacity=Paw.visibility(s,now-this.motion.moved,this.flags.drag,!!visit||!!p.play||!!this.motion.act||this.flags.busy&&s.bindings.busy!=='none'||now<this.motion.typingUntil)
      if(this.opacity!==opacity){
        this.canvas.style.opacity=this.marker.style.opacity=opacity
        this.opacity=opacity
      }
      const left=Math.round(pos.x-this.canvas.clientWidth/2)
      const top=Math.round(pos.y-this.canvas.clientHeight/2)
      this.canvas.style.transform='translate('+left+'px,'+top+'px)'
      c.translate(-left,-top)
    }
    this.trail=this.trail.filter(q=>now-q.time<540)
    for(const [i,q] of this.trail.entries()){
      const age=(now-q.time)/540
      c.globalAlpha=(1-age)*.92
      Art.symbol(c,s.trail,q.x,q.y+age*9,(1-age*.48)*(preview?.86:.61),sinAngle(q.time))
    }
    c.globalAlpha=1
    if(preview && s.scene!==3 && !p && !d && ['sit','walk','wake'].includes(f.name)) {
      // The companion glances at a floating detail in each landscape.
      const dx=Math.sin(now/1300),dy=Math.cos(now/820)
      const bx=w*([4,5].includes(s.scene)?.686:.728)+dx*w*.023,by=h*(s.scene===4?.274:s.scene===5?.221:.338)+dy*10
      const {oval:o,group:g,path:line}=Art.pen(c)
      if(s.scene===5)g(bx,by,now*.0006,()=>{
        for(let i=0;i<6;i++)g(0,0,i*Math.PI/3,()=>{
          line('M0 0V-12M-4 -9L0 -6L4 -9',null,'#fff',2.1)
        })
      })
      else if(s.scene===2){
        const glow=c.createRadialGradient(bx,by,0,bx,by,24)
        glow.addColorStop(0,'#ffdd8599');glow.addColorStop(1,'#ffdb7900')
        o(bx,by,24,24,glow)
        Art.symbol(c,'star',bx,by,.72+dy*.08,dx*.19)
      }else g(bx,by,.5,()=>{
        for(const d of [-1,1])g(0,0,0,()=>{
          o(7,-5,6,9,'#ffad2b','#db791b',1.7,.43)
          o(5,5,5,5,'#ffce56','#db791b',1.5)
          o(8,-8,2,3,'#fff2b6')
          line('M0 -4 Q0 -10 3 -11',null,'#7b4a25',1)
        },d*(.79+Math.sin(now*.017)*.21),1)
        o(0,0,1.8,6,'#754529')
      })
      f.lookX=.38+dx*.16;f.lookY=-.23+dy*.14
    }
    const {velocity:vx}=this.x,{velocity:vy}=this.y
    let speed=Math.hypot(vx,vy)/size
    if(!p&&!play)speed*=.48
    if(f.name==='typing'){f.lookX=.09*Math.sin(f.t*5);f.lookY=.78}
    if(f.name==='busy'){f.lookX=.68+.22*Math.cos(f.t*4);f.lookY=-.29+.2*Math.sin(f.t*4)}
    f.pose=this.anim.frame(f,seconds,vx,vy,speed)
    if(d)f.pose.yaw+=d.orbit.step(d.angle,23,Math.min(dt/1000,.06))
    f.stringX=this.lineSide.step(f.flip?-81:81,17,seconds)
    f.stringY=76-Math.abs(Math.cos(f.t*6))*12
    this.held=f.drag&&f.name==='yarn'?{
      x:pos.x+f.stringX*size/220,y:pos.y,by:pos.y+f.stringY*size/220,
      angle:Math.sin(f.t*6)*1.5
    }:null
    const color=Paw.colors[s.color]
    const propSize=s.pointerSize*(preview?1.52:1)
    const pressed=f.pose.tap
    if(p?.token&&this.motion.act?.toyToken===p.token&&pressed?.pin>.95){
      this.motion.act.toyToken=null
      window.paw.toy('strike',p.token)
    }
    const marker=(ctx,q,weight=0)=>{
      if(!q||this.flags.quiet||p?.play)return
      PointerArt.draw(ctx,s.pointer,q.x,q.y,propSize,color,f.t,weight,.13*Math.sin(f.t*4))
    }
    const onSpot=chosen&&(!p||Math.hypot(p.x-chosen.x,p.y-chosen.y)<propSize*.52)
    if(chosen&&f.phase<.68){
      c.save()
      c.globalAlpha=1-Rig.smooth(f.phase,.51,.68)
      marker(c,chosen,pressed.pin)
      c.restore()
    }
    if(preview){
      this.frame={id:s.pet,f,scene:s.scene,time:now/1000,ambient:s.ambient&&!this.calm}
      if(chosen&&f.phase<.79){
        this.frame.tap={type:s.pointer,color,diameter:propSize*220/size,impact:s.impact}
      }
      if(this.ball){
        const {x,y,r,turn}=this.ball
        const scale=220/size
        this.frame.ball={x:(x-pos.x)*scale,y:(y-pos.y)*scale,r:r*scale,turn}
      }
      this.moments.add(this.frame,wallTime)
    }
    Art.draw(c,s.pet,pos.x,pos.y,size,f)
    if(chosen&&s.impact&&!this.flags.quiet)PointerArt.feedback(c,chosen,f.phase,size,color)
    const showTarget=p&&(preview||!this.flags.busy&&f.name!=='typing')&&!pushing&&!p.play&&(!onSpot||f.phase>.51)
    if(this.marker){
      // Separate tile follows the hotspot even on jumps far beyond the cat's bounds.
      this.markerContext.clearRect(0,0,128,128)
      if(showTarget){
        const left=Math.round(p.x)-64,top=Math.round(p.y)-64
        this.marker.style.transform='translate('+left+'px,'+top+'px)'
        marker(this.markerContext,{x:p.x-left,y:p.y-top})
      }
    }else if(showTarget)marker(c,p)
    if(this.ball){
      const {x:bx,y:by,r,turn,floor}=this.ball
      const {oval,path}=Art.pen(c)
      const growth=this.ball.inHand?1:Rig.smooth(now-this.ball.start,0,140)
      if(s.impact&&f.catchPhase!=null&&f.catchPhase>=.304)PointerArt.feedback(c,{x:bx,y:by+r*.4},f.catchPhase,size,color)
      const zoom=growth*(1-Rig.smooth(now-this.ball.start,2880,3100))
      c.save()
      c.globalAlpha=zoom
      oval(bx,floor+r,r,.2*r,'#70472b24')
      c.translate(bx,by)
      c.scale(r/22*zoom,r/22*zoom)
      path('M0 18 q-14 9 -31 1 t-26 0',null,'#d5981f',3)
      Art.symbol(c,'yarn',0,0,1,turn)
      c.restore()
    }
    if(f.drag && s.bindings.drag==='yarn' && p) {
      const yarnX=pos.x+f.stringX*size/220
      const yarnY=pos.y+f.stringY*size/220
      c.beginPath();c.moveTo(yarnX,yarnY)
      c.quadraticCurveTo((p.x+yarnX)/2,Math.max(p.y,yarnY)+size*.23,p.x,p.y)
      c.strokeStyle='#dc9e31';c.lineWidth=Math.max(1.4,size*.014);c.stroke()
    }
    c.restore()
  }
}
function sinAngle(n){return Math.sin(n*.012)*.5}
