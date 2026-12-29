const {test}=require('node:test')
const assert=require('node:assert/strict')
const {clean,Motion,Gestures,Timer,defaults,bindings,duration}=require('../src/core.js')
const {Animator,Spring,anatomy,footfall}=require('../src/rig.js')
test('recent preview samples stay within three seconds and never mix different outfits',()=>{
  const {Moments}=require('../src/core.js')
  const reel=new Moments()
  const shot=(id='coal',hood='none',coat='none',scene=4)=>({id,scene,f:{outfit:{hood,coat}}})
  assert.deepEqual(reel.take(),[])
  for(const hz of [30,60,120,165]){
    reel.reset()
    for(let i=0;i<hz*5;i++)reel.add(shot(),i*1000/hz)
    const still=shot()
    reel.add(still,5000)
    const history=reel.take()
    assert.ok(history[0].at>=2000&&history.length>60&&history.length<=92)
    assert.equal(history.at(-1).frame,still)
    for(const frame of [shot('panda'),shot('panda','frog'),shot('panda','frog','bee'),shot('panda','frog','bee',1)]){
      reel.add(frame,reel.time+100)
      assert.equal(reel.take().length,1)
      assert.equal(reel.take()[0].frame,frame)
    }
    assert.equal(history.at(-1).at,5000)
    reel.add(shot(),9001)
    assert.equal(reel.take().length,1)
  }
})
test('desktop dimming respects previous settings, drag priority and reactions',()=>{
  const {visibility}=require('../src/core.js')
  assert.equal(visibility(clean({}),60000,true,false),1)
  const dim=clean({opacity:73,autoFade:true})
  assert.equal(visibility(dim,1999,false,false),.73)
  assert.equal(visibility(dim,2000,false,false),.28)
  assert.equal(visibility(dim,5000,false,true),.73)
  assert.equal(visibility(dim,0,true,true),.18)
  assert.equal(visibility(clean({opacity:1,autoFade:true}),5000,false,false),.2)
  assert.equal(clean({opacity:150}).opacity,100)
})
test('scene preferences survive upgrades and a malformed primary can be recovered',t=>{
  const {loadPreferences,savePreferences}=require('../electron/preferences.cjs')
  const fs=require('node:fs'),path=require('node:path')
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pawpal-test-'))
  const file=path.join(dir,'preferences.json')
  t.after(()=>{
    for(const suffix of ['','.bak','.tmp','.bak.tmp']){
      if(fs.existsSync(file+suffix))fs.unlinkSync(file+suffix)
    }
    fs.rmdirSync(dir)
  })
  for(const scene of [0,1,2,3,4,5])assert.equal(clean({scene}).scene,scene)
  assert.equal(clean({scene:9}).scene,4)
  assert.deepEqual(loadPreferences(file),{settings:defaults,recovered:false})
  const first=clean({pet:'panda',scene:0,ambient:false,outfits:{panda:{hood:'frog'}}})
  savePreferences(file,first)
  savePreferences(file,clean({pet:'capy',scene:5}))
  assert.equal(loadPreferences(file).settings.pet,'capy')
  for(const damage of ['{','null','[]','{}']){
    fs.writeFileSync(file,damage)
    assert.deepEqual(loadPreferences(file),{settings:first,recovered:true})
  }
  savePreferences(file,first)
  assert.deepEqual(loadPreferences(file),{settings:first,recovered:false})
})
test('follow spring matches across 30, 60, 120 and 165 Hz and does not overshoot',()=>{
  const values=[30,60,120,165].map(hz=>{
    const s=new Spring(-12)
    for(let i=0;i<hz;i++){
      const before=s.value
      s.step(210,6,1/hz)
      assert.ok(s.value>=before&&s.value<=210)
    }
    return s.value
  })
  assert.ok(Math.max(...values)-Math.min(...values)<1e-8)
  const turn=new Spring(Math.PI-.01)
  turn.aim(-Math.PI+.02,25,1/60)
  assert.ok(turn.velocity>0&&turn.velocity<1,'take the short path across the back')
})
test('all rigs stay finite through turns, sleep and taps, including low frame rates',()=>{
  const anim=new Animator()
  for(const name of Object.keys(duration)){
    for(let i=0;i<=30;i++){
      const m=anim.frame({name,t:i/30,phase:i/30},1/30,Math.cos(i/5),Math.sin(i/5),name==='run'?4:0)
      for(const id of Object.keys(defaults.names)){
        const pose=anatomy(id,m)
        assert.ok([...pose.head,...pose.pivot,...pose.view,...pose.face].every(Number.isFinite))
        assert.ok(pose.parts.every(p=>p.knots.every(Number.isFinite)))
      }
    }
  }
})
test('paws fold down before the eyes close, waking gradually unfolds them',()=>{
  const anim=new Animator()
  const sample=(name,n)=>{let p;for(let i=0;i<n;i++)p=anim.frame({name,phase:.25,t:1},1/60,0,0,0);return p}
  const mid=sample('sleep',22)
  assert.ok(mid.down>.2&&mid.down<.55&&mid.closed===0)
  const end=sample('sleep',40)
  assert.equal(end.closed,1);assert.equal(end.down,1)
  assert.ok(sample('wake',3).down>.8)
  assert.equal(sample('wake',30).down,0)
})
test('yarn bounces in the viewport and the companion can catch it',()=>{
  const {Yarn}=require('../src/core.js')
  const ball=new Yarn(850,589,90,880,610,0)
  let bounce=false
  for(let ms=16;ms<3100;ms+=16){
    const before=ball.vx
    assert.equal(ball.step(ms,{x:ball.x}),true)
    if(before*ball.vx<0)bounce=true
    assert.ok(ball.x>=ball.r && ball.x<=880-ball.r)
    assert.ok(ball.y<=ball.floor && ball.y>=ball.r)
  }
  assert.equal(ball.taps,3);assert.ok(bounce)
  assert.equal(ball.step(3110,{x:820}),false)
})
test('invalid or outdated preferences use safe values',()=>{
  const s=clean({pet:'constructor',size:-100,trail:'spark',gap:10000,enabled:3,rest:Infinity,names:{coal:'   嗨   '},bindings:{middle:'constructor',left:'fish'}})
  assert.equal(s.size,32);assert.equal(s.gap,100);assert.equal(s.pet,'coal')
  assert.equal(s.enabled,true);assert.equal(s.rest,10);assert.equal(s.names.coal,'嗨')
  assert.equal(s.bindings.left,'fish');assert.equal(s.bindings.middle,'both')
  assert.deepEqual(clean(s),s);assert.deepEqual(clean(),defaults)
})
test('button to drag transition, release, shake threshold, cooldown',()=>{
  const g=new Gestures()
  g.button('left',{x:0,y:0})
  g.move({x:7,y:0},0);assert.equal(g.press.drag,false)
  g.move({x:16,y:0},1);assert.equal(g.press.drag,true)
  g.button('up');assert.equal(g.press,null)
  const move=(x,t)=>g.move({x,y:0},t)
  assert.deepEqual([100,30,80,20,110,30,80,20,110].map((x,i)=>move(x,60*i)),[false,false,false,false,true,false,false,false,false])
  g.reset()
  assert.ok([90,10,90,10,90].every((x,i)=>!move(x,400*i)))
})
test('motion sleeps, stretches and responds to clicks, drag and focus',()=>{
  const m=new Motion()
  const at=(t,flags)=>m.frame(t,defaults,flags).name
  m.move({x:0,y:0},0);assert.equal(at(500),'sit')
  assert.equal(at(10001),'sleep')
  m.move({x:3,y:0},10030);assert.equal(at(10030),'wake')
  m.action('left',10040);assert.equal(at(10100),'left')
  assert.equal(at(10110,{drag:true}),'push')
  assert.equal(at(10120,{drag:true,quiet:true}),'sleep')
  assert.equal(at(11000,{busy:true}),'busy')
  m.move({x:80,y:0},11010);m.move({x:120,y:0},11020)
  assert.equal(at(11025),'run')
  assert.equal(at(12000),'sit')
  assert.ok(Object.values(bindings).every(x=>duration[x]>0))
})
test('timer finishes just once even after suspend and excludes paused time',()=>{
  const t=new Timer()
  t.update('start',100,1)
  t.update('pause',40100);assert.equal(t.left,20000)
  t.update('resume',80000)
  assert.equal(t.update(null,99999),false);assert.equal(t.left,1)
  assert.equal(t.update(null,300000),true);assert.equal(t.state,'done')
  assert.equal(t.update(null,301000),false)
  t.update('reset',302000);assert.equal(t.state,'idle')
  t.update('start',302001,-1);assert.equal(t.state,'idle')
})
test('breaks stay interactive, preserve the selected focus time and never replace a live round',()=>{
  const t=new Timer()
  t.update('start',100,45)
  t.update('break',200,5)
  assert.equal(t.focusing,true)
  assert.equal(t.total,45)
  assert.equal(t.update(null,2700100),true)
  t.update('break',2700101,5)
  assert.equal(t.focusing,false)
  t.update('pause',2701101)
  t.update('start',2711101,25)
  assert.equal(t.kind,'break')
  assert.equal(t.left,299000)
  t.update('resume',2800000)
  assert.equal(t.update(null,3099000),true)
  assert.equal(t.update(null,3099001),false)
})
test('focus totals use local midnight and reminders never replay missed intervals',()=>{
  const {focusToday,WaterReminder}=require('../src/core.js')
  const end=new Date(2026,0,13,23,59).getTime()
  const today=focusToday(focusToday(null,end,25),end,15)
  assert.deepEqual(clean({today}).today,{date:'2026-01-13',sessions:2,minutes:40})
  assert.equal(focusToday(today,end+60000).sessions,0)
  assert.equal(clean({water:2,focusMinutes:999}).water,0)
  assert.equal(clean({water:2,focusMinutes:999}).focusMinutes,25)
  const w=new WaterReminder()
  w.reset(0,30)
  assert.equal(w.check(1799999,30,false),false)
  assert.equal(w.check(1800000,30,true),false)
  assert.equal(w.check(6400000,30,false),true)
  assert.equal(w.check(6400001,30,false),false)
  w.reset(6400001,0)
  assert.equal(w.check(9999999,0,false),false)
})
test('all sheep conceal head ornaments under hats and put the mug down at the end',()=>{
  const {sheep}=require('../src/core.js')
  for(const id of sheep){
    const anim=new Animator()
    const sample=(name,phase,hood)=>anatomy(id,anim.frame({name,phase,t:phase*3},1/60,0,0,0),{hood}).parts
    assert.equal(sample('sit',0,'bear').some(p=>[34,35,41,42].includes(p.kind)),false)
    assert.equal(sample('sip',.52).filter(p=>p.kind===43).length,1)
    assert.equal(sample('sip',1).some(p=>p.kind===43),false)
    const paw=u=>sample('wave',u).filter(p=>p.kind===3).at(-2).knots.slice(-4)
    assert.ok(paw(.45)[1]>100)
    assert.ok(Math.abs(paw(.3)[0]-paw(.46)[0])>18)
  }
})
test('pointer settings migrate, unknown toys and colors are rejected',()=>{
  assert.equal(clean({pet:'coal'}).pointer,'dot')
  const a=clean({pointer:'fish',color:'sky',pointerSize:42,impact:false})
  assert.equal(a.pointer,'fish');assert.equal(a.color,'sky')
  assert.equal(a.pointerSize,32);assert.equal(a.impact,false)
  assert.equal(clean({pointer:'none'}).pointer,'none')
  assert.deepEqual(clean({pointer:'constructor',color:'test',impact:1}),defaults)
})
test('one descent, contact and recovery cycle for each paw at 30 to 165 Hz',()=>{
  const {strike}=require('../src/rig.js')
  for(const name of ['left','right','both']){
    for(const hz of [30,60,120,165]){
      const samples=Array.from({length:Math.ceil(hz*duration[name]/1000)},(_,k)=>strike(k*1000/(duration[name]*hz)))
      const apex=samples.findIndex(f=>f.raise>.9)
      const pin=samples.findIndex(f=>f.pin===1)
      assert.ok(apex>=0&&apex<pin)
      assert.ok(samples[pin].reach===1&&samples[pin].raise===0)
      assert.ok(samples[pin].dip>.88)
      assert.ok(samples.at(-1).reach===0)
    }
  }
})
test('chest settles before chin, tail wraps before sleep and eyes reopen first',()=>{
  const actor=new Animator()
  let frame
  const hold=(name,n)=>{for(let k=0;k<n;k++)frame=actor.frame({name,t:.5,phase:.3},1/60,0,0,0)}
  hold('sleep',18)
  assert.equal(frame.fold,1);assert.ok(frame.chin<.5&&frame.wrap<.25)
  hold('sleep',24)
  assert.equal(frame.wrap,1);assert.equal(frame.asleep,0)
  hold('sleep',20)
  assert.equal(frame.chin,1);assert.equal(frame.closed,1);assert.equal(frame.asleep,1)
  hold('wake',10)
  assert.equal(frame.closed,0);assert.equal(frame.fold,1)
})
test('wardrobes are empty by default, independent, backward compatible and validated per slot',()=>{
  const old=clean({pet:'coal',names:{coal:'豆豆'},speed:3,bindings:{right:'love'}})
  assert.equal(old.names.coal,'豆豆');assert.equal(old.speed,3);assert.equal(old.bindings.right,'love')
  assert.equal(Object.keys(old.outfits).length,14)
  for(const outfit of Object.values(old.outfits))assert.deepEqual(outfit,{hood:'none',coat:'none'})
  old.outfits.coal.hood='bunny'
  old.outfits.silver.coat='garden'
  old.outfits.tuxedo.charm=true
  assert.equal(clean({outfits:{latte:{charm:'true'}}}).outfits.latte.charm,undefined)
  old.outfits.ragdoll={hood:'bear',coat:'star'}
  assert.deepEqual(clean(old),old)
  assert.equal(clean().outfits.coal.hood,'none')
  const safe=clean({outfits:{calico:{hood:'constructor',coat:'bee'},panda:{hood:'frog',coat:'bad'},unknown:{hood:'frog'}}})
  assert.deepEqual(safe.outfits.calico,{hood:'none',coat:'bee'})
  assert.deepEqual(safe.outfits.panda,{hood:'frog',coat:'none'})
  assert.equal(safe.outfits.unknown,undefined)
})
test('all companions have one picker slot and lamb ears fold under hats',()=>{
  const {species,groups}=require('../src/core.js')
  assert.deepEqual(groups.flat().sort(),Object.keys(species).sort())
  const state=new Animator().frame({name:'sit',phase:0,t:0},1/60,0,0,0)
  const ears=hood=>anatomy('lamb',state,{hood}).parts.filter(p=>p.kind===34)
  assert.equal(ears('none').length,2)
  assert.equal(ears('bunny').length,0)
  assert.equal(clean({pet:'lamb'}).names.lamb,'棉花糖')
})
test('the tuxedo cat has its own material, ears and pads and uses a hood without clipping through',()=>{
  const a=new Animator()
  let state
  for(let i=0;i<90;i++)state=a.frame({name:'sit',phase:.5,t:i/60},1/60,0,0,0)
  const bare=anatomy('tuxedo',state)
  assert.equal(bare.animal,13)
  assert.equal(bare.parts.filter(p=>p.kind===45).length,2)
  assert.equal(bare.parts.filter(p=>p.kind===46).length,8)
  assert.equal(bare.parts.filter(p=>p.kind===34||p.kind===47).length,0)
  assert.equal(anatomy('tuxedo',state,{hood:'bear'}).parts.some(p=>p.kind===45),false)
})
test('all 1176 outfit and charm combinations preserve the head and paw anchors across actions',()=>{
  const {species,hoods,coats}=require('../src/core.js')
  let count=0
  for(const id of Object.keys(species)){
    const anim=new Animator()
    const scenes=Object.keys(require('../src/core.js').duration)
    const sample=scenes.map(name=>{
      let state
      for(let i=0;i<60;i++)state=anim.frame({name,phase:.36,t:i/60,target:{x:-89,y:96,side:-1}},1/60,0,0,0)
      const base=anatomy(id,state)
      return {state,base}
    })
    const feet=p=>p.parts.filter(q=>q.kind===3).map(q=>q.knots.slice(-4))
    for(const hood of Object.keys(hoods))for(const coat of Object.keys(coats))for(const charm of [true,false]){
      count++
      for(const {state,base} of sample){
        const pose=anatomy(id,state,{hood,coat,charm})
        assert.equal(pose.parts.some(p=>p.kind===47),charm)
        assert.equal(pose.hood,Object.keys(hoods).indexOf(hood))
        assert.equal(pose.coat,Object.keys(coats).indexOf(coat))
        assert.deepEqual(pose.head,base.head)
        assert.deepEqual(feet(pose),feet(base))
        assert.ok(pose.parts.every(q=>q.knots.every(Number.isFinite)&&(!q.basis||q.basis.every(Number.isFinite))))
        assert.equal(pose.parts.some(q=>q.kind===10||q.kind===14),hood!=='none')
        assert.equal(pose.parts.filter(q=>q.sleeve).length,coat==='none'?0:2)
        if(hood!=='none')assert.ok(!pose.parts.some(q=>[5,6,7].includes(q.kind)))
      }
    }
  }
  assert.equal(count,1176)
})
test('hind paws alternate support and travel continuously through every gait',()=>{
  for(const short of [-.17,0,.3,.86,1])for(const fast of [0,.25,.5,.75,1]){
    const legs=[-1,1].map(side=>Array.from({length:240},(_,i)=>
      footfall(2*Math.PI*i/240,false,side,fast,short)))
    const separate=legs[0].filter((step,i)=>step.ground!==legs[1][i].ground)
    assert.ok(separate.length>65)
    for(const stride of legs){
      const reaches=stride.map(s=>s.reach)
      assert.ok(Math.max(...reaches)-Math.min(...reaches)>38)
      assert.ok(Math.max(...stride.map(s=>s.lift))>12)
      for(const [i,s] of stride.entries()){
        const next=stride[(i+1)%stride.length]
        assert.ok(Math.hypot(s.reach-next.reach,s.lift-next.lift)<2.5)
        if(s.ground){
          assert.equal(s.lift,0)
          if(next.ground)assert.ok(next.reach<s.reach)
        }else assert.equal(s.push,0)
      }
    }
  }
})
test('every moving companion has two jointed hind legs and grounded paws under clothing',()=>{
  const {species}=require('../src/core.js')
  for(const id of Object.keys(species)){
    const actor=new Animator()
    const idle=anatomy(id,actor.frame({name:'sit',t:0,phase:0},1/60,0,0,0))
    assert.ok(!idle.parts.some(p=>p.kind===24||p.kind===25))
    for(const name of ['walk','run']){
      let state
      for(let k=0;k<80;k++)state=actor.frame({name,t:k/60,phase:.2},1/60,0,0,0)
      const contacts=[[],[]]
      for(let k=0;k<32;k++){
        const pose=anatomy(id,{...state,stride:k*Math.PI/16},{hood:'frog',coat:'sailor'})
        const paws=pose.parts.filter(p=>p.kind===3)
        const thighs=pose.parts.filter(p=>p.kind===24)
        const back=paws.filter(p=>p.rear)
        assert.equal(paws.length,4)
        assert.equal(back.length,2)
        assert.equal(thighs.length,2)
        assert.equal(pose.parts.filter(p=>p.kind===25).length,2)
        for(const [j,leg] of back.entries()){
          // The joint shares XYZ. The fourth component is a radius that blends independently.
          assert.deepEqual(thighs[j].knots.slice(-4,-1),leg.knots.slice(0,3))
          contacts[j].push(leg.contact)
          if(leg.contact)assert.ok(Math.abs(leg.knots.at(-3)-12.4)<.001)
        }
      }
      for(const leg of contacts)assert.ok(leg.includes(true)&&leg.includes(false))
      assert.notDeepEqual(...contacts)
    }
  }
})
test('paws stay round and legs stay compact through extension without losing the stride',()=>{
  const {species}=require('../src/core.js')
  for(const id of Object.keys(species)){
    const actor=new Animator()
    let state
    for(let k=0;k<90;k++)state=actor.frame({name:'run',t:k/60,phase:.2},1/60,0,0,0)
    for(const fast of [0,.5,1]){
      const paths=[[],[],[],[]]
      for(let k=0;k<96;k++){
        const pose=anatomy(id,{...state,fast,stride:k*Math.PI/48})
        const thighs=pose.parts.filter(p=>p.kind===24)
        const legs=pose.parts.filter(p=>p.kind===3)
        for(const [i,leg] of legs.entries()){
          const root=(leg.rear?thighs[i]:leg).knots
          const foot=leg.knots.slice(-4)
          // Side view distance from hip or shoulder to the paw centre, in model units.
          assert.ok(Math.hypot(root[1]-foot[1],root[2]-foot[2])<60+8*fast,id+' overextended')
          paths[i].push(foot[2])
        }
        for(const toe of pose.parts.filter(p=>p.kind===25)){
          const width=Math.hypot(...toe.basis.slice(0,3))
          const depth=Math.hypot(...toe.basis.slice(6,9))
          assert.ok(depth/width<1.1,id+' elongated toes')
        }
      }
      for(const path of paths)assert.ok(Math.max(...path)-Math.min(...path)>35+18*fast,id+' short stride')
    }
  }
})
test('free toys stay on negative-coordinate monitors, slow down and can be batted back',()=>{
  const {Toy,types,radius}=require('../src/play.js')
  const area={x:-1440,y:-300,width:1440,height:900}
  for(const kind of Object.keys(types))for(const hz of [25,60,144]){
    const ball=new Toy(kind,{x:-170,y:320},0)
    ball.follow({x:-100,y:400},40)
    ball.release(42)
    assert.ok(Math.hypot(ball.vx,ball.vy)<=930.01)
    let rebound=false
    for(let i=1;i<=hz*3;i++){
      ball.step(area,42+i*1000/hz)
      assert.ok(ball.x>=area.x+radius&&ball.x<=-radius)
      assert.ok(ball.y>=area.y+radius&&ball.y<=600-radius)
      if(ball.vx<0)rebound=true
    }
    assert.ok(rebound&&ball.rest!==null)
    ball.strike(area,3100)
    assert.equal(ball.taps,1)
    assert.ok(ball.vx<0)
    ball.grab(3300);ball.follow({x:-810,y:51},3316);ball.release(3500)
    assert.equal(Math.hypot(ball.vx,ball.vy),0)
    assert.equal(ball.taps,0)
  }
})
test('drag migration keeps custom actions and a deliberately reselected yarn binding',()=>{
  assert.equal(clean({bindings:{drag:'yarn'}}).bindings.drag,'push')
  for(const action of ['none','love','roll','push'])assert.equal(clean({bindings:{drag:action}}).bindings.drag,action)
  assert.equal(clean({...defaults,bindings:{drag:'yarn'}}).bindings.drag,'yarn')
})
test('rolling and tumbling use separate axes, land upright and survive interruption',()=>{
  for(const action of ['roll','tumble'])for(const hz of [30,60,144]){
    const a=new Animator()
    let pose,peak=0
    for(let i=0;i<=2.5*hz;i++){
      const t=i/hz,phase=t*1000/duration[action]
      pose=a.frame({name:phase>=1?'sit':action,t,phase},1/hz,0,0,0)
      const angle=pose[action]
      peak=Math.max(peak,Math.abs(Math.sin(angle/2)))
      assert.equal(pose[action==='roll'?'tumble':'roll'],0)
      assert.ok(Math.abs(a[action].velocity)<30)
    }
    assert.ok(peak>.98)
    assert.ok(Math.abs(Math.cos(pose[action])-1)<.0001)
  }
})
test('pushing extends both front paws, alternating support stays on two compact hind paws',()=>{
  const a=new Animator()
  let swaps=0,last
  for(let step=0;step<180;step++){
    const t=step/60
    const m=a.frame({t,name:'push',tracking:true,pushYaw:1.56,phase:t%1},1/60,300,0,3)
    if(step<40)continue
    const pose=anatomy('calico',m,{hood:'frog',coat:'garden'})
    const arms=pose.parts.filter(p=>p.kind===3&&!p.rear)
    assert.equal(arms.length,2)
    for(const p of arms){
      assert.ok(p.knots[14]>87&&p.knots[14]<98)
      assert.ok(p.knots[13]>25&&p.knots[13]<41)
    }
    assert.equal(pose.contacts.length,2)
    const near=pose.contacts[0].strength>pose.contacts[1].strength
    if(near!==last)swaps++
    last=near
  }
  assert.ok(swaps>6)
})
test('existing profiles get click-through toys and keyboard activity with independent opt-outs',()=>{
  const migrated=clean({bindings:{wheel:'jump',busy:'none'}})
  assert.equal(migrated.toyPass,true)
  assert.equal(migrated.bindings.typing,'typing')
  assert.equal(migrated.bindings.busy,'none')
  assert.equal(migrated.bindings.wheel,'jump')
  assert.equal(clean({...migrated,toyPass:false}).toyPass,false)
  assert.equal(clean({...migrated,toyPass:0}).toyPass,true)
})
test('trackpad jitter, editor focus taps and scroll inertia do not swallow short typing bursts',()=>{
  const m=new Motion()
  const at=t=>m.frame(t,defaults).name
  m.move({x:0,y:0},10)
  m.type(20)
  for(let i=1;i<=5;i++){
    m.move({x:i,y:0},20+i*35)
    assert.equal(at(22+i*35),'typing')
  }
  m.move({x:6,y:0},200)
  assert.equal(at(210),'walk')
  m.action('left',300)
  m.type(321)
  assert.equal(at(453),'left')
  assert.equal(at(1240),'typing')
  assert.equal(at(1400),'sit')
  m.action('roll',1550)
  m.act.source='wheel'
  m.type(1680)
  assert.equal(at(1700),'typing')
  m.action('roll',1800)
  m.type(1900)
  assert.equal(at(1950),'roll')
})
test('keyboard activity extends typing, yields to the mouse, respects focus and expires',()=>{
  const m=new Motion()
  const at=(t,flags={},s=defaults)=>m.frame(t,s,flags).name
  m.move({x:10,y:20},10)
  m.action('sleep',100)
  m.type(220)
  assert.equal(at(260),'typing')
  m.type(700)
  assert.equal(at(1150),'typing')
  assert.equal(at(1250,{busy:true}),'busy')
  assert.equal(at(1280,{quiet:true}),'sleep')
  assert.equal(at(1290,{busy:true,drag:true}),'push')
  assert.equal(at(1600),'sit')
  m.type(1770)
  m.move({x:30,y:50},1790)
  assert.equal(at(1800),'walk')
  assert.equal(at(2000),'sit')
  m.action('left',2100);m.type(2105)
  assert.equal(at(2180),'left')
  assert.equal(at(2700,{},clean({bindings:{typing:'none'}})),'sit')
  assert.equal(at(2750,{},clean({bindings:{typing:'love'}})),'love')
  m.reset(2780)
  assert.equal(at(2800),'sit')
  assert.equal(at(2800,{busy:true}),'busy')
  assert.equal(at(20000,{busy:true}),'busy')
  assert.equal(at(20001),'sit')
})
test('the two paw strikes compress opposite keycaps and the waiting paw reaches the cheek',()=>{
  const a=new Animator(),hits=[0,0]
  for(let i=0;i<180;i++){
    const m=a.frame({name:'typing',phase:i/180,t:i/60},1/60,0,0,0)
    if(i<25)continue
    const p=anatomy('coal',m,{hood:'bunny',coat:'bee'})
    const paws=p.parts.filter(piece=>piece.kind===3).slice(-2)
    for(let k=0;k<2;k++)if(m.presses[k]>.97){
      hits[k]++
      const key=p.parts.find(piece=>piece.kind===31&&Math.abs(piece.knots[0]-(k?16.25:-16.25))<.1)
      assert.ok(key)
      assert.ok(paws[k].knots[13]<paws[1-k].knots[13]-15)
      const gap=paws[k].knots[13]-12.5-(key.knots[1]+4.8)
      assert.ok(Math.abs(gap)<4)
    }
  }
  assert.ok(hits.every(n=>n>5))
  let state
  for(let i=0;i<60;i++)state=a.frame({name:'busy',t:i/60,phase:i/180},1/60,0,0,0)
  const p=anatomy('calico',state)
  assert.ok(p.parts.every(piece=>piece.kind<27))
  assert.ok(p.parts.filter(piece=>piece.kind===3).slice(-2)[0].knots[13]>64)
})
