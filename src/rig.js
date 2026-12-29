'use strict'
// Orthonormal transforms, column major. All distances are in model space.
const Rig = (() => {
  const {sin,cos,exp,PI,abs,hypot,atan2,max,min}=Math
  const tau=2*PI
  const clamp=(x,a=0,b=1)=>max(a,min(b,x))
  const mix=(a,b,k)=>a+(b-a)*k
  const smooth=(x,a=0,b=1)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
  const pulse=(x,a,b,c)=>smooth(x,a,b)*(1-smooth(x,b,c))
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
  const blend=(a,b,v)=>a.map((x,i)=>mix(x,b[i],v))
  const rx=a=>[1,0,0,0,cos(a),sin(a),0,-sin(a),cos(a)]
  const ry=a=>[cos(a),0,-sin(a),0,1,0,sin(a),0,cos(a)]
  const rz=a=>[cos(a),sin(a),0,-sin(a),cos(a),0,0,0,1]
  const mv=(a,[x,y,z])=>[a[0]*x+a[3]*y+a[6]*z,a[1]*x+a[4]*y+a[7]*z,a[2]*x+a[5]*y+a[8]*z]
  const mul=(a,b)=>[...mv(a,b.slice(0,3)),...mv(a,b.slice(3,6)),...mv(a,b.slice(6,9))]
  const id=rx(0)
  // Exact solution for a critically damped spring with a constant target in each frame.
  class Spring {
    constructor(value=0){this.value=value;this.velocity=0}
    step(to,rate,dt){
      const error=this.value-to
      const v=this.velocity+rate*error, decay=exp(-rate*dt)
      this.value=to+(error+v*dt)*decay
      this.velocity=(this.velocity-rate*v*dt)*decay
      return this.value
    }
    aim(angle,rate,dt){
      const delta=angle-this.value
      return this.step(this.value+atan2(sin(delta),cos(delta)),rate,dt)
    }
  }

  const isTap=name=>name==='left'||name==='right'||name==='both'
  // Arm reaches its apex after two video frames. Contact lasts three frames.
  const strike=u=>({
    raise:smooth(u,0,.148)*(1-smooth(u,.177,.304)),
    reach:smooth(u,.025,.145)*(1-smooth(u,.427,.682)),
    pin:smooth(u,.181,.304)*(1-smooth(u,.427,.61)),
    dip:pulse(u,.175,.334,.635),
    recoil:pulse(u,.42,.63,.89)
  })
  // Phase zero is touchdown. The stance travels backwards at a constant
  // speed. During swing, the cycloid matches that speed at both joins.
  // Interpolate timing before sampling the path so a walk/run transition
  // never averages two opposite paw trajectories into a motionless foot.
  function footfall(angle,front,side,fast,short=0){
    const delay=side>0?mix(.5,front?.151:.18,fast):0
    const touchdown=(front?.125:.511)*fast+(front?0:.5*(1-fast))+delay
    const cycle=angle/tau-touchdown
    const u=cycle-Math.floor(cycle)
    const duty=mix(.565,front?.316:.289,fast)+short*.035
    const t=clamp((u-duty)/(1-duty))
    const swing=sin(PI*t)**2
    const ground=u<duty
    const travel=ground?1-2*u/duty:-cos(PI*t)-(1-duty)/(PI*duty)*sin(tau*t)
    // Keep the growing swing arc inside a kitten's reach as stance shortens.
    // Separate paws by touchdown time, even when both are near the belly.
    const span=(front?20.5+fast*5.5:22.5+fast*5.5)*(1-.13*short)
    const lift=swing*(front?13.5+fast*6:14.5+fast*4)*(1-.115*short)
    const push=ground?sin(PI*u/duty)**2:0
    // Ease the free foot into the turn without shortening its planted pass.
    const over=max(0,abs(travel)-1)
    const arc=over?Math.sign(travel)*(1+Math.tanh(over*2.1)/2.1):travel
    const reach=arc*span+side*fast*(front?2.5:4)
    const pitch=(.66*fast+.38)*pulse(t,0,.31,.69)-.21*pulse(t,.56,.82,1)
    return {u,ground,reach,lift,push,pitch,swing}
  }
  class Animator {
    constructor(){
      this.yaw=new Spring(-.72)
      this.neck=new Spring(.42)
      this.tilt=new Spring()
      this.roll=new Spring()
      this.tumble=new Spring()
      this.spin=new Spring()
      this.keys=0
      this.stride=0;this.rest=1;this.nap=0
      this.channels={}
      this.trailing=new Spring()
      this.bearing=-.72
      this.sleepSide=-1
    }
    frame(f,dt,vx,vy,velocity){
      const {name,t,phase:u}=f
      const step=(key,target,rate=15)=>{
        const from=this.channels[key]??0
        return this.channels[key]=mix(from,target,1-exp(-rate*dt))
      }
      const sleep=name==='sleep'
      const look=f.lookX??0, high=f.lookY??0
      const act=key=>name===key
      const attack=isTap(name)
      const catchBall=act('yarn')&&f.catchPhase!=null
      const tap=attack?strike(u):catchBall?strike(f.catchPhase):null
      const target=f.target
      const side=target?.side??(act('right')?1:-1)
      const forToy=act('yarn')
      const rolling=act('roll')||act('tumble')
      const pushing=act('push')
      const push=step('push',Number(pushing),19)
      const desk=act('typing'),wait=act('busy')
      const typing=step('typing',Number(desk),desk?13:23)
      const waiting=step('waiting',Number(wait),wait?10:21)
      // A continuous beat keeps both paws in phase when a typing pulse
      // extends the current take. The key travel comes from the same beat.
      this.keys+=dt*(15.6+2.1*sin(3.3*t)+1.3*cos(6.1*t))
      const beat=sin(this.keys)
      const presses=[-1,1].map(side=>smooth(side*beat,.48,.91))
      const wave=act('wave')?smooth(u,0,.2)*(1-smooth(u,.78,1)):0
      const hello=wave*sin((u-.22)*tau*3.15)
      const cup=act('sip')?smooth(u,0,.18)*(1-smooth(u,.83,1)):0
      const sip=cup*smooth(u,.13,.39)*(1-smooth(u,.68,.91))
      const gulp=sip*(.5+.5*cos(tau*(u-.47)*5.6))
      const posed=desk||wait||act('wave')||act('sip')||rolling||pushing||act('pat')||act('fish')||act('love')||act('meow')||attack||sleep
      const moving=!desk&&!rolling&&velocity>.17&&!sleep&&!attack&&!catchBall
      const intended=!f.tracking&&(act('run')||act('walk')||pushing)
      const speed=pushing&&intended?2.55:moving?velocity:intended?(act('run')?4.2:.84):0
      if(sleep&&this.nap===0)this.sleepSide=look>.23?1:look<-.23?-1:(this.sitSide||-1)
      this.rest=moving||intended||attack?0:this.rest+dt
      this.nap=clamp(this.nap+dt*(sleep?1:attack?-9:-2.35))
      const down=smooth(this.nap,.04,.94)
      const fold=smooth(this.nap,.015,.29)
      const wrap=smooth(this.nap,.19,.695)
      const chin=.45*smooth(this.nap,.085,.41)+.55*smooth(this.nap,.51,.948)
      const stand=step('stand',Number(!sleep&&(this.rest<.25||pushing||rolling||forToy||attack||act('wake'))),attack?36:sleep?7:13)
      const gait=step('gait',smooth(speed,.065,.57),attack?38:moving?18:13)
      const fast=step('fast',smooth(speed,1.05,3.55),12)
      const cadence=1.11+.65*smooth(speed,.17,1.14)+1.37*fast+.49*smooth(speed,3,9)
      this.stride+=dt*tau*cadence*(.40+.60*gait)
      if(look>.26)this.sitSide=1
      if(look<-.26||!this.sitSide)this.sitSide=-1
      const sitYaw=this.sitSide*.78+.29*look
      let targetYaw=sitYaw
      // Keep the last heading during deceleration. Ignore sub-pixel spring
      // corrections, so a resting cat doesn't spin to chase its own offset.
      if(moving&&velocity>.33)this.bearing=atan2(vx,vy)
      if(!moving)this.bearing=this.yaw.value
      if(desk)targetYaw=-.21+.026*cos(t*2.5)
      else if(act('wave')||act('sip'))targetYaw=act('wave')?.19:-.18
      else if(wait&&!moving)targetYaw=.33+.12*sin(t*2.7)
      else if(pushing)targetYaw=f.pushYaw??1.26
      else if(rolling)targetYaw=act('tumble')?1.07:1.23
      else if(f.play&&!attack)targetYaw=this.sitSide*(1.01+.25*gait)
      else if(moving&&!posed)targetYaw=this.bearing
      else if(catchBall)targetYaw=side*1.04
      else if(forToy)targetYaw=f.flip?-1.07:1.07
      else if(attack)targetYaw=side*(act('both')?.59:.83)
      else if(sleep)targetYaw=this.sleepSide*1.17
      else if(intended)targetYaw=f.flip?-1.08:.97
      else if(this.rest<.22&&!posed)targetYaw=this.yaw.value
      const yaw=this.yaw.aim(targetYaw,attack?38:moving?22:13,dt)
      const aimDelta=atan2(sin(targetYaw-yaw),cos(targetYaw-yaw))
      const facing=desk?.17+.048*beat:wait?.14+.16*sin(t*2.7):rolling?-.52:pushing?-.13*sin(yaw):moving&&!posed?clamp(aimDelta*1.32-.13*sin(yaw),-.66,.66):forToy||intended?0:
        sleep?-this.sleepSide*.665:attack?-.11*side:clamp(atan2(sin(-yaw),cos(yaw))+.51*look,-.86,.86)
      const neck=this.neck.step(facing,attack?34:moving?32:20,dt)
      const turn=clamp(this.yaw.velocity*.019,-.29,.29)
      const lag=this.trailing.step(turn,16,dt)
      const drape=step('drape',-this.sitSide,7.5)
      const tilt=this.tilt.step(waiting*.18*sin(t*3)+typing*.045*beat+.045+.12*look-turn+.047*sin(1.65*t),14,dt)
      const left=act('left')||act('both')||(catchBall&&side<0)
      const right=act('right')||act('both')||(catchBall&&side>0)
      const swat=forToy&&f.drag?.38+.31*sin(t*10):0
      const wink=max(pulse(t%4.7,2.05,2.14,2.29),pulse(t%7.4,5.51,5.60,5.74))
      const happy=step('happy',Number((act('roll')&&u>.25&&u<.69)||act('pat')||act('fish')||act('love')),11)
      const closed=min(1,max(wink*(1-fold)*(1-Number(attack)),smooth(this.nap,.625,.871),happy))
      const jump=act('jump')||act('love')
      const leap=jump?max(0,sin(PI*clamp((u-.15)/.66))):0
      const wind=jump?pulse(u,0,.13,.26)+pulse(u,.72,.86,1):0
      // Continue easing if a new mouse event interrupts a turn midway.
      // Settle on a flank, show the belly, kick twice and use the last kick
      // to roll back onto all four feet. A somersault uses a separate axis.
      const wiggle=sin(10*PI*u)*pulse(u,.30,.51,.73)
      const lateral=.24*smooth(u,.02,.24)+.26*smooth(u,.22,.43)+.5*smooth(u,.64,.92)
      const roll=this.roll.aim(act('roll')?lateral*tau+.25*wiggle:0,39,dt)
      const tumble=this.tumble.aim(act('tumble')?smooth(u,.12,.80)*tau:0,46,dt)
      const tuck=abs(sin(tumble*.5))
      const kick=act('roll')?sin(11*PI*u):0
      const spin=this.spin.aim(act('spin')?smooth(u,0,.86)*tau:0,36,dt)
      const wake=act('wake')?pulse(u,.04,.42,.97):0
      const love=act('love')?sin(PI*u):0
      const pat=act('pat')?sin(PI*u):0
      const fish=act('fish')?sin(PI*u):0
      const mouth=act('meow')?pulse(u,.12,.38,.81):fish*abs(sin(14*t))+love*.56
      return {t,yaw,neck,tilt,look:step('look',look),high:step('high',high),down,gait,fast,
        stride:this.stride,stand,leap,wind,roll,tumble,tuck,kick,push,typing,waiting,presses,beat,spin,wake,pat,fish,love,mouth,closed,happy,
        wave,hello,cup,sip,gulp,
        turn,lag,drape,fold,wrap,chin,asleep:smooth(this.nap,.91,1),sleepSide:this.sleepSide,
        tap,target,catchBall,both:act('both'),attack:step('attack',Number(attack),27),dizzy:step('dizzy',Number(act('dizzy'))),
        pawL:left?tap.raise:step('pawL',f.flip?swat:0,37),
        pawR:right?tap.raise:step('pawR',!f.flip?swat:0,37),left,right,
        toy:step('toy',Number(forToy),14),portrait:false}
    }
  }

  const catalog=typeof module!=='undefined'?require('./core.js'):Paw
  const species=Object.keys(catalog.species),hoods=Object.keys(catalog.hoods),coats=Object.keys(catalog.coats)
  function anatomy(animalId,m,outfit={}) {
    const animal=species.indexOf(animalId)
    const hood=max(0,hoods.indexOf(outfit.hood)),coat=max(0,coats.indexOf(outfit.coat))
    const british=animal===5,ragdoll=animal===6,siamese=animal===7
    const dog=animal===2,panda=animal===3,capy=animal===4,lamb=catalog.sheep.includes(animalId)
    const tux=animalId==='tuxedo',latte=animalId==='latte'
    const {t,yaw,neck,tilt,down:d,gait:g,fast:r,stride:s,stand,wind,leap,roll,spin,
      wake,pat,fish,turn,attack,toy,happy,mouth,closed,portrait,look,high}=m
    const parts=[]
    const blob=(kind,center,scale,basis=id)=>{
      parts.push({kind,basis:basis.map((x,i)=>x*scale[Math.floor(i/3)]),knots:[...center,0]})
    }
    const tube=(kind,a,b,c,end)=>{
      parts.push({kind,tube:true,knots:[...a,...b,...c,...end]})
    }
    // Let the two plush sitters turn their chest partway towards their gaze.
    const swivel=(tux||latte)?.64*neck*(1-stand)*(1-m.fold)*(1-attack)*(1-m.toy):0
    const camera=mul(rx(.226),ry(yaw+spin+swivel))
    const rotation=mul(rx(m.tumble),rz(-roll))
    const view=mul(camera,rotation)
    const {push,tuck,kick,typing,waiting,beat,presses}=m
    const topple=abs(sin(roll*.5))
    const belly=topple*topple
    const curled=max(topple,tuck)
    const {fold,chin,wrap,tap}=m
    const hug=lamb?smooth(m.love||0,0,.58):0
    const {wave=0,hello=0,cup=0,sip=0,gulp=0}=m
    const hit=tap?.dip||0,raised=tap?.raise||0, recoil=tap?.recoil||0
    const breathe=mix(sin(t*2.63),sin(t*2.02),fold)
    const running=g*(1-d)*(1-curled)
    const bound=running*r
    const short=lamb?.69:tux?.58:capy?1:panda?.86:british?.30:dog?-.17:0
    const back=[-1,1].map(side=>footfall(s,false,side,r,short))
    const lead=[-1,1].map(side=>footfall(s,true,side,r,short))
    const load=(back[0].push+back[1].push)*running
    const sway=(back[0].push-back[1].push)*running
    const rise=running*((1-r)*(-3.2*cos(2*s))+r*6.5*cos(s+.18))
    const crouch=running*(6+1.5*r-.8*short)
    const squish=wind*12+hit*(m.catchBall?25:17)-raised*4-recoil*4
    const bob=(1.4+.43*d)*breathe
    const air=min(back[0].swing,back[1].swing,lead[0].swing,lead[1].swing)
    const lift=leap*32+tuck*47+topple*4+bound*smooth(air,0,.155)*5
    const torso=stand*(1-fold)
    const fore=29+torso*6-14*tuck+fold*12+wake*9
    const hind=-15-torso*25+21*tuck-fold*21-wake*9
    const hipsY=mix(39+torso*19,27,fold)+rise+bound*4*sin(s)+running*(11-3*short)-crouch-load*2.8-squish*.22+wake*12+tuck*6+17*belly
    const chestY=mix(73-torso*11,24,fold)+rise+running*5-crouch-bound*5.5*sin(s)-squish-wake*17+bob-push*7+8*belly
    const shoulder=fore+running*3+bound*4*cos(s)+hit*9
    const hips=hind-running*5-bound*4*cos(s)
    const pitch=typing*(.24+.048*abs(beat))-waiting*.07+tuck*.77+belly*.24+push*.08+mix(-.19,-.063,chin)+high*.139+toy*.35+fish*.15+running*.085*sin(s-.36)+wake*.22+hit*.14-raised*.1
    const face=mul(ry(mix(neck-swivel,1.06,belly)*(1-cup)),mul(rx(pitch+.24*cup-.24*sip-.09*gulp),rz(tilt*(1-d)+hug*.16+m.sleepSide*.10*d+pat*.17*sin(t*6.4)+m.dizzy*.29*sin(t*9)-.15*wave+.07*hello)))
    const headCenter=[
      (m.pawL-m.pawR)*6+typing*beat*2+waiting*sin(t*2.76)*4+turn*20+running*sin(s)*2.6,
      mix(123-torso*10,40,chin)+bob*(1.63-.86*chin)+rise*.70-crouch*.83-squish-hit*5-wake*28-pat*(2+4*sin(t*7))-fish*(5+4*sin(t*13))-toy*11-belly*60-tuck*14-push*11-typing*(3+4*beat*beat)+waiting*(3+2*sin(t*3)),
      fore+5+torso*7+typing*6+belly*33+tuck*17+chin*10+wake*6+fish*4+hit*9+bound*5
    ]
    headCenter[1]+=gulp*2.4-4*cup+wave*2
    const headScale=capy?[50,44,46]:animal===0?[48+chin*2,44-chin*4-hit*2,43]:[54+chin*2,45-chin*3,46]
    if(lamb){headScale[0]-=1;headScale[1]+=1}
    if(tux){headScale[0]+=3;headScale[1]+=3;headScale[2]+=2}
    if(british){headScale[0]+=4;headScale[1]+=2}
    if(ragdoll){headScale[0]+=2;headScale[2]+=2}
    if(siamese){headScale[0]-=5;headScale[1]-=2}
    const ear1=pulse(t%5.3,1.5,1.62,1.85)-.55*pulse(t%5.3,1.82,1.94,2.14)
    const ear2=pulse(t%6.8,4.2,4.33,4.57)
    const ears=[ear1,ear2].map((e,i)=>e*.64*(1-d)-.38*d-.38*bound-.19*happy+waiting*.19*sin(t*5+i*2)-typing*.13*abs(beat)-1.55*belly-.36*hit-turn*(i?1:-1))
    blob(1,headCenter,headScale,face)
    const onHead=(kind,pos,size,rotation=id)=>blob(kind,plus(headCenter,mv(face,pos)),size,mul(face,rotation))
    // The hood is part of the head surface. Normal ears fold inside it and
    // decorations share the skull's pitch, roll, neck yaw and breathing.
    if(hood){
      const [width,height,depth]=headScale
      const cap=height*1.19
      const flop=bound*sin(s-.5)*.21+turn*.82+.04*sin(t*3)
      for(const side of [-1,1]){
        const earX=width*.49*side
        if(hood===1){
          const angle=-side*(.26+chin*.54+curled*1.12)+flop
          const rot=mul(rz(angle),rx(-.17-.21*bound-.24*chin))
          const root=[earX,cap-10,0]
          onHead(10,plus(root,mv(rot,[0,25,0])),[13.5,30,10.5],rot)
          onHead(11,plus(root,mv(rot,[0,28,7])),[7.8,21,4.8],rot)
        }else if(hood===2){
          const spot=[earX,cap-2,5]
          onHead(10,spot,[18,18,17])
          onHead(12,plus(spot,[0,2,8]),[14,14,12])
          onHead(13,plus(spot,[0,3,17]),[7.7,8.7,5])
          onHead(12,plus(spot,[-2,6,21.3]),[2,2,1.35])
        }else if(hood===3){
          onHead(14,[side*15,cap-3,9],[21,5.5,10],rz(-side*.38+flop*.35))
          onHead(14,[side*8,cap,side*11],[8,5.5,19],rx(.45*side))
        }else if(hood===4){
          onHead(10,[earX*1.46,cap-10,-4],[21,21,15])
          onHead(17,[earX*1.46,cap-9,5],[13.5,13.5,8])
        }else if(hood===5){
          onHead(10,[side*(width*1.11),3,-1],[12,19,15],rz(side*(.47+flop)))
          onHead(16,[side*10,cap,0],[8,12,9],rz(-side*.58))
        }
        if(hood===4||hood===5){
          onHead(13,[side*17,cap*.748,depth*.84],[3.2,4.1,3.6])
        }
      }
      if(hood===3)onHead(14,[0,cap+5,0],[4.5,12,4.5],rz(-.32+flop))
      if(hood===4){
        onHead(17,[0,cap*.73,depth*.89],[12,8,7],rx(-.52))
        onHead(13,[0,cap*.79,depth*.993],[5,3.5,3.6])
      }
      if(hood===5){
        onHead(16,[0,cap+4,0],[8,14,9])
        onHead(15,[0,cap*.73,depth*.92],[10,5,8],rx(-.4))
      }
    }else if(tux){
      for(const side of [-1,1]){
        const flutter=ears[side>0?1:0]
        const joint=mul(rz(-side*(.59-.19*flutter)),rx(-.15+.12*bound*sin(s)))
        onHead(45,[side*40,33+3*flutter,1],[19,23,16],joint)
      }
    }else if(lamb){
      // Soft pendant ears pivot at their roots. Inner velvet follows the same joint.
      for(const side of [-1,1]){
        const swing=(latte||animalId==='peach'?.89:.66)+.22*running*sin(s-.64)+.23*ears[side>0?1:0]+.2*leap+.58*curled+.12*hello*side
        const rot=mul(rz(side*swing),rx(-.07+.14*running*cos(s)))
        const ear=plus([side*42,9,2],mv(rot,[0,-23,0]))
        onHead(34,ear,latte?[18,32,16]:[15,36,14],rot)
        onHead(35,plus(ear,mv(rot,[0,-8,latte?12:10])),latte?[11,18,5]:[10,22,5],rot)
      }
      const bobble=bound*sin(s-.7)*1.6+leap*1.7
      if(animalId==='latte'){
        for(const side of [-1,1]){
          const horn=[side*47,32,13]
          onHead(41,horn,[17,17,16],ry(.46*side))
          onHead(42,plus(horn,[side*4,0,13]),[10,10,6])
          onHead(41,plus(horn,[side*5,-2,18]),[6,6,4])
        }
      }else if(animalId==='peach'){
        const flower=[40,28+bobble,33]
        for(let i=0;i<5;i++){
          const rot=rz(tau*i/5+.16)
          onHead(40,plus(flower,mv(rot,[0,9,0])),[6.5,8,5],rot)
        }
        onHead(31,plus(flower,[0,0,4]),[6,6,5])
      }
      for(let i=-3;i<=3;i++){
        const x=i*12,y=22-i*i*1.96+bobble
        onHead(33,[x,y,40-i*i*1.32],[10,8+2*cos(i*3),8])
      }
    }else if(dog||panda||capy){
      for(const side of [-1,1]){
        if(dog)onHead(5,[side*48,14,0],[16,32,19],rz(side*(.48+running*.25*sin(s-.3)+leap*.31)))
        if(panda)onHead(5,[side*37,30,-4],[20,21,14])
        if(capy)onHead(5,[side*36,30,1],[11,14,11])
      }
      if(capy){
        const bounce=running*4*max(0,-cos(s-.6))
        onHead(6,[0,49+bounce,1],[17,14,16])
        onHead(7,[6,63+bounce,0],[10,3.4,6],rz(.47))
      }
    }
    if(coat===6&&!hood){
      const base=lamb?[-43,24,34]:[-42,18,34]
      const slant=rz(.86+.08*running*sin(s))
      for(const side of [-1,1]){
        onHead(36,plus(base,mv(slant,[side*10,0,0])),[11,9,6],mul(slant,rz(-side*.15)))
        onHead(36,plus(base,mv(slant,[side*6,-9,-2])),[4.5,12,3],mul(slant,rz(.42*side)))
      }
      onHead(37,plus(base,[0,0,5]),[5,5,5])
    }
    const center=[0,91-34*topple-11*tuck,0]
    const offset=mv(camera,mv(rotation,center).map((n,i)=>center[i]-n))
    const pivot=portrait?mv(view,headCenter).map(a=>-a):plus([0,-94+lift,0],offset)
    if(portrait)pivot[1]-=hood===1?24:hood?9:(lamb||tux?7:!dog&&!panda&&!capy?17:0)
    const pose={animal,hood,coat,view,pivot,parts,face:[max(closed*(1-.97*hug),smooth(gulp,.52,.85)),max(happy,wave*.7),mouth*(1-hug),0],ears,gaze:[look*.64,-high*.64-.38*cup],
      head:plus(mv(view,headCenter),pivot),lift,contacts:[]}
    if(portrait)return pose

    // A loaf-shaped trunk bridging the hindquarters and the shoulder blades.
    const spine=atan2(shoulder-hips,chestY-hipsY)
    const length=hypot(shoulder-hips,chestY-hipsY)
    const girth=(lamb||tux?45:panda||capy?46:british?45:siamese?38:animal===0?39:42)-torso*6+(coat?2:0)
    const mid=[sway*1.65,(chestY+hipsY)/2,(shoulder+hips)/2]
    const trunk=rx(spine)
    blob(2,mid,[girth+3*d,length*.5+34-running*5,41-torso*7-fold*16-running*3],trunk)
    blob(21,[sway*3,hipsY,hips],[girth+2-4*running,41-15*fold-running*10,46-8*torso-6*running])
    const collar=blend([0,chestY,shoulder],headCenter,.46)
    blob(22,collar,[34,32+abs(headCenter[1]-chestY)*.38,34],rx(.22))
    if(!coat&&(animal===1||dog||ragdoll||animal===8||animal===9))blob(8,[0,mid[1]-2,mid[2]+19],[25,40-24*d,22],rx(spine*.46))
    if(tux&&!coat){
      blob(8,[0,chestY-11,shoulder+21],[24,27-fold*12,18],rx(.26))
      for(const side of [-1,1])blob(8,[side*13,chestY-6,shoulder+21],[14,16,14])
    }
    if(outfit.charm){
      // Hang from the chest, so the cord follows posture without copying head turns.
      const rock=.07*sin(t*2)+.21*running*sin(s-.55)+.15*turn
      const length=coat?20:13
      const root=[0,chestY-3,shoulder+39-16*fold]
      const size=1-fold*.42
      const pendant=plus(root,[length*sin(rock),-size*length*cos(rock),3])
      for(const side of [-1,1]){
        tube(48,[side*25,chestY+9,shoulder+16,1.4],[side*19,chestY+5,root[2],1.25],
          [side*11,root[1]-3,root[2]+1,1.25],[pendant[0],pendant[1]+8*size,pendant[2],1.4])
      }
      blob(48,plus(pendant,[0,10*size,0]),[2.4,3,2])
      blob(47,pendant,[13*size,3.8*size,13*size],mul(rz(rock),rx(-PI*.5)))
    }
    if(coat){
      // Anchor the bow to the sternum, while the two wings use the moving
      // shoulder line. Keep both clear of the head when the cat lies down.
      const seam=[0,chestY-9-fold*3,shoulder+31-fold*15]
      if(coat===1||coat===3||coat===4){
        const knot=coat===1?16:coat===3?12:15
        const shape=1-fold*.50
        for(const side of [-1,1]){
          blob(knot,plus(seam,[side*10*shape,0,0]),[10*shape,8*shape,5],rz(side*.28))
        }
        blob(coat===3?15:knot,plus(seam,[0,0,4]),[6*shape,6*shape,5])
      }
      if(coat===6){
        // The pleated hem is in the chest's frame, above the hocks at full stride.
        blob(39,plus(mid,mv(trunk,[0,-length*.26,0])),[girth+5,24-7*running,44-9*torso-17*fold],trunk)
        for(let i=-3;i<=3;i++)blob(40,[i*6,chestY+3+.42*i*i,shoulder+33-12*fold-i*i*.7],[5,6,4])
      }
      if(coat===2){
        for(const side of [-1,1]){
          const wing=[side*girth*.62,mid[1]+32-8*fold,mid[2]-15]
          blob(18,wing,[13,9,25],mul(ry(-side*.51),rx(.55+bound*.28*sin(2*s)+.08*sin(5*t))))
        }
      }
    }
    if(lamb){
      // A compact pom-pom tail and soft fleece above the moving hocks.
      blob(33,[sway*3,hipsY+12+3*sin(t*5)+running*4*cos(s),hips-39+torso*4],[14,14,15])
      if(!coat){
        blob(33,[0,chestY,shoulder+23],[20,19,15])
        for(const side of [-1,1]){
          blob(33,[side*32,hipsY+7,hips],[16,21,21])
          blob(33,[side*23,hipsY+19,hips-23],[20,18,18])
          blob(33,[side*34,chestY-3,shoulder-3],[13,18,18])
          blob(33,[side*21,chestY+6,shoulder+18],[15,15,13])
        }
      }
    }else if(!panda&&!capy){
      const up=clamp(stand+.36*g+attack*.4+leap)*(1-fold)
      const swish=sin(t*2.36)+.3*sin(t*3.26)
      const curl=sin(t*3.05-1.1)
      const later=(1-up)*(1-wrap)
      const a=[0,hipsY-16+10*up,hips-22,dog?19:10]
      const b=[12*later*m.drape,mix(2,hipsY+8,up),hips-55,dog?20:8]
      const c=[m.drape*later*(34+swish*10)+up*(turn*60+swish*11),mix(1,124+rise,up),mix(hips-77,-116,up),dog?15:6.2]
      const end=[m.drape*later*(43+swish*10)+up*(swish*14+m.lag*172),mix(7+2*(1+curl),167+rise+8*curl+bound*8*sin(s-.4),up),
        mix(-116+swish*6,-83+10*swish+bound*14*cos(s-.64),up),dog?9:4.7]
      // Split the cubic at its midpoint before curling it around the visible flank.
      // The middle join shares a tangent and radius throughout the transition.
      if(curled>.001){
        const foldTail=(joint,goal)=>{for(let i=0;i<3;i++)joint[i]=mix(joint[i],goal[i],curled)}
        foldTail(b,[-29,hipsY-5,hips-38])
        foldTail(c,[-61,hipsY+3,hips-36])
        foldTail(end,[-52,hipsY+12*swish,hips+24])
      }
      const ab=blend(a,b,.5),bc=blend(b,c,.5),ce=blend(c,end,.5)
      const left=blend(ab,bc,.5),right=blend(bc,ce,.5),mid=blend(left,right,.5)
      if(ragdoll||british||tux){
        const extra=ragdoll||tux?5:3
        for(const joint of [a,ab,left,mid,right,ce,end])joint[3]+=extra
      }
      const near=-m.sleepSide
      const curlTo=(p,x,y,z,r)=>blend(p,[near*x,y,z,dog?r*1.5:r],wrap)
      const joint=curlTo(mid,51,17,-18,7.1)
      tube(4,a,curlTo(ab,19,10,-84,9),curlTo(left,48,20,-55,8),joint)
      tube(4,joint,curlTo(right,54,14,19,6.2),curlTo(ce,52,13,55,5.9),curlTo(end,39,16+1.6*curl,65+3*swish,5.2))
    }
    if(hug>.003){
      for(const side of [-1,1])blob(38,[side*9*hug,65+leap*2,76],[14*hug,23*hug,12*hug],rz(-side*.63))
    }
    for(const front of [false,true])for(const side of [-1,1]){
      const step=(front?lead:back)[side>0?1:0]
      const spread=front?3:5+short*2
      const gather=bound*smooth(front?-step.reach:step.reach,6,27)
      const footX=side*((front?12+torso*4:18+torso*5)+running*(spread+step.swing*3)+(front?-3:7)*gather)
      const paw=front?(side===-1?m.pawL:m.pawR):0
      const anchor=[side*(front?17:20)+running*side*(front?2:7+short*2),front?chestY:hipsY,front?shoulder:hips]
      if(!front)anchor[0]+=sway*3
      // Feet use the ground frame during support instead of inheriting
      // the longitudinal bob of the pelvis.
      const planted=front?fore+7:hind-8
      const landing=mix((front?shoulder+10:hips+9),planted+step.reach,running)+(front?3:-6)*gather
      const reach=front?paw*62+wake*27:0
      let foot=[
        footX+side*(paw*26+leap*8),
        12.4+running*step.lift+paw*71+leap*16+topple*19,
        mix(landing+reach,front?77-11*chin:8,fold)
      ]
      if(front&&typing>.001){
        const index=side>0?1:0
        const reach=(1-side*beat)*.5
        const travel=22*smooth(reach,.10,.99)
        foot=blend(foot,[side*(24+reach*5),38+travel-presses[index]*3,85-reach*8],typing)
      }
      if(front&&waiting>.001){
        const bob=sin(t*4.3+side*.4)
        const near=side<0
        foot=blend(foot,[side*(near?30:20),near?78+7*bob:15+4*max(0,bob),near?69+5*bob:49],waiting*(1-running))
      }
      if(front&&push>.001)foot=blend(foot,[side*21,33+side*4+sin(s)*2,92+side*2+2*cos(s)],push)
      if(curled>.001){
        const beat=kick*side*(front?-1:1)
        const curledZ=front?shoulder+16-31*belly:hips-7
        foot=blend(foot,[side*(front?24:28),22+11*beat+12*tuck-(front?13:0)*belly,curledZ+beat*9],curled)
      }
      if(front&&tap&&(side===-1?m.left:m.right)){
        const target=m.target||{x:(m.right&&!m.left?86:-86),y:98}
        const x=clamp(target.x,-142,142)+(m.both?side*9.5:0)
        const y=clamp(target.y,-131,130)
        // Use the same orthographic camera as the mesh. Undo rotation via
        // its transpose to place the paw centre on the precise click point.
        const projected=[x-pivot[0]+side*(m.both?13:7)*tap.raise,-y-pivot[1]+(y<-33?-1:1)*tap.raise*(m.both?82-9*side:m.catchBall?47:92),89]
        const goal=[0,3,6].map(i=>view[i]*projected[0]+view[i+1]*projected[1]+view[i+2]*projected[2])
        foot=blend(foot,goal,tap.reach)
      }
      const seated=(1-torso)*(1-fold)*(1-attack)*(1-curled)*(1-push)*(1-typing)*(1-waiting)*(1-paw)
      if(lamb||tux){
        if(!front)foot=blend(foot,[side*33,tux||latte?19:15,tux||latte?45:39],seated)
        else{
          foot=blend(foot,[side*(latte||tux?28:18),49,62],seated)
          foot=blend(foot,[side*26,57,80],hug)
        }
      }
      if(front&&side===-1&&wave>0)foot=blend(foot,[-64+hello*14,115+5*cos(hello*2.6),76],wave)
      if(front&&cup>0)foot=blend(foot,[side*22,50+34*sip+2*gulp,85+9*sip],cup)
      const radius=dog||panda?14:12.5
      const shade=-side*view[2]*running+(front?.82*typing+.65*waiting:0)
      if(!(front&&push>.2)&&running>.01&&!tap&&leap<.01&&topple<.01){
        const q=plus(mv(view,[foot[0],0,foot[2]]),pivot)
        pose.contacts.push({x:q[0],y:-q[1]+lift,strength:running*(1-smooth(foot[1]+lift,12.5,28))})
      }
      if(!front&&running>.001){
        // The knee folds forward and the hock folds back. A separate,
        // rounded metatarsus keeps the foot visible under a thick coat.
        const flex=step.swing
        const extension=smooth(-step.reach,5,34)
        const knee=blend(anchor,foot,.39)
        knee[0]+=side*(5+flex*2)
        knee[2]+=15+flex*6-9*extension
        const heel=blend(anchor,foot,.69)
        heel[0]+=side*2
        heel[1]+=4-2*extension
        heel[2]-=9+flex*4-extension*7
        const hock=blend(anchor,heel,running)
        const a=blend(anchor,knee,.81),b=blend(knee,heel,.48)
        a[2]+=5;b[2]-=6-4*extension
        const upper=18+short
        tube(24,[...anchor,upper*running],[...blend(anchor,a,running),upper*running],
          [...blend(anchor,b,running),14*running],[...hock,11.3*running])
        parts.at(-1).shade=shade
        const oldA=blend(anchor,foot,.39),oldB=blend(anchor,foot,.76)
        oldA[2]+=14;oldB[2]-=4
        const ankle=blend(hock,foot,.48)
        ankle[2]-=4*(1-extension);ankle[1]-=3
        const tip=blend(hock,foot,.84)
        tip[1]-=4
        const pawRadius=radius-.9
        tube(3,[...hock,mix(20,11.3,running)],[...blend(oldA,ankle,running),mix(17,10.6,running)],
          [...blend(oldB,tip,running),mix(radius-.7,9.9,running)],[...foot,mix(radius,pawRadius,running)])
        Object.assign(parts.at(-1),{shade,rear:true,contact:step.ground})
        const pawSize=running*(1+.05*step.push)
        blob(25,[foot[0],foot[1]-.5,foot[2]+2-2*extension],[(radius+.8)*pawSize,11.8*running,(radius+1.1)*pawSize],rx(step.pitch))
        parts.at(-1).shade=shade
      }else{
        const elbow=blend(anchor,foot,.39),wrist=blend(anchor,foot,.76)
        elbow[2]+=(front?-9:14)*(1-d)-paw*7
        elbow[1]-=paw*12+(front?push*12+typing*16+waiting*13:0)
        wrist[2]+=front?-6-4*running*step.swing:-(4+14*step.swing*running)
        wrist[1]-=paw*3
        wrist[0]+=side*2*fold
        tube(3,[...anchor,front?17:20],[...elbow,17],[...wrist,radius-.7],[...foot,radius])
        parts.at(-1).shade=shade
        if(coat&&front){
          parts.at(-1).sleeve=true
          if(coat===6)blob(40,blend(anchor,foot,.52),[16.8,15,16.8])
        }
      }
      if(!front&&(tux||latte)&&seated>.02){
        // Seated paws face forward. Tuck the pads into the sole before a stride.
        const sole=mul(ry(side*.18),rx(-.36))
        const pad=(kind,pos,scale)=>blob(kind,plus(foot,mv(sole,pos.map(n=>n*seated))),scale.map(n=>n*seated),sole)
        pad(tux?49:33,[0,0,0],[16,17,15])
        pad(46,[0,-2,14],[9,8,2.6])
        for(const i of [-1,0,1])pad(46,[6*i,8-2*abs(i),13],[3,3.5,2])
      }
      const socks=dog||tux||animal===1||ragdoll||animal===8||animal===9
      if(front&&(socks||running>.001)){
        // Round the toes outwards across the foot without lengthening the leg.
        const size=socks?1:running
        blob(socks?8:26,foot,[(radius+.5+running*1.8)*size,(radius+.5-running*.4)*size,(radius+1.3)*size])
        parts.at(-1).shade=shade
      }
      if(belly>.14&&!capy&&!lamb){
        const pad=smooth(belly,.14,.88)
        blob(9,[foot[0]-radius*.62,foot[1]-radius*.59,foot[2]+radius*.53],[5.8*pad,4.8*pad,4*pad])
      }
      if(paw>.16 && !capy&&!lamb){
        const weight=smooth(paw,.16,.66)
        blob(9,[foot[0],foot[1]-2,foot[2]+radius],[5*weight,4.6*weight,2.2*weight])
        for(const i of [-1,0,1])blob(9,[foot[0]+i*5.5,foot[1]+5-abs(i),foot[2]+radius-1],[1.95*weight,2.35*weight,1.9*weight])
      }
    }
    if(cup>.012){
      // Rotate the mug about its rim as the paws lift it towards the muzzle.
      const rot=rx(.13-.47*sip-.09*gulp)
      const rim=[0,64+40*sip+2*gulp,83]
      const mug=(kind,xyz,size)=>blob(kind,plus(rim,mv(rot,xyz.map(v=>v*cup))),size.map(v=>v*cup),rot)
      mug(43,[0,-14,0],[19,17,17])
      mug(40,[0,0,0],[20,3,18])
      mug(44,[0,1.2,0],[17,2.1,15])
      mug(40,[0,-15,16],[5.5,5.5,2])
      for(const side of [-1,1])mug(40,[side*5,-10,15],[2.5,2.5,2])
    }
    if(typing>.01){
      // Rounded keycaps and a sloped case rotate with the character in the
      // studio. The entire keyboard springs up out of the ground on entry.
      const k=smooth(typing,.018,.89),rot=rx(.205)
      const center=[0,12*k,86]
      const key=(kind,x,y,z,w,h,depth)=>blob(kind,plus(center,mv(rot,[x*k,y*k,z*k])),[w*k,h*k,depth*k],rot)
      key(27,0,0,0,62,7,25)
      key(28,0,6,0,60,3.3,23)
      for(let row=0;row<3;row++)for(let i=-3;i<=3;i++){
        const space=row===2&&Math.abs(i)<=1
        if(space&&i!==0)continue
        const pressed=row===1&&Math.abs(i)===1?presses[i<0?0:1]:0
        const kind=pressed>.35?31:space?30:i===-3?(row===0?31:32):i===3?30:29
        key(kind,i*16.25,11.6-3.9*pressed,(row-1)*14,space?23.5:7.28,4.8,6.18)
      }
    }
    return pose
  }
  return {Animator,Spring,anatomy,clamp,smooth,strike,isTap,footfall}
})()
if(typeof module!=='undefined')module.exports=Rig
