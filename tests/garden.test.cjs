'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const Paw=require('../src/core.js')
const {day,fresh,scene,visit,Garden}=require('../electron/growth.cjs')
const {Tracking,surfaceArea}=require('../electron/tracking.cjs')
const g=Paw.gardenSettings({enabled:true,mode:'same',flower:'ivy'})
const screen={id:0,bounds:{x:-960,y:20,width:960,height:720}}
const a={x:-920,y:230,width:350,height:310,id:'a'}
const b={...a,id:'b',x:-500}
test('gallery lists only daily PNG files and rejects paths, directories and bad data',async t=>{
  const album=require('../electron/album.cjs')
  const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pawpal-album-'))
  t.after(()=>fs.rm(dir,{recursive:true,force:true}))
  await fs.mkdir(path.join(dir,'2026-04-03.png'))
  await Promise.all(['2026-04-02.png','2026-04-01.png','notes.png','2026-04-05.png.tmp'].map(name=>fs.writeFile(path.join(dir,name),'invalid')))
  assert.deepEqual(await album.dates(dir),['2026-04-02','2026-04-01'])
  assert.deepEqual(await album.dates(path.join(dir,'no-album')),[])
  for(const key of [null,{},'../2026-04-01','2026-04-01','2026-04-03'])assert.equal(await album.read(dir,key),null)
})
const windowPlant=w=>({...w,plant:g.flower})
test('garden validates the selection and migrates old rules without storing names',()=>{
  assert.equal(Paw.clean().garden.enabled,false)
  const old=Paw.clean({garden:{density:50,flower:'sun',visits:false,idle:5,
    rules:[null,{app:'Code',plant:'ivy'},{app:'PDF',plant:'daisy'},{app:'No',plant:'none'}]}}).garden
  assert.deepEqual(old.flowers,['sun','ivy','daisy'])
  assert.equal(old.mode,'same');assert.equal(old.rules,undefined)
  assert.equal(old.visits,false);assert.equal(old.idle,30);assert.equal(old.density,2)
  assert.deepEqual(Paw.gardenSettings({flowers:[],flower:'toString'}).flowers,['sakura'])
  assert.deepEqual(Paw.gardenSettings({flowers:[false,'daisy','daisy','bogus']}).flowers,['daisy'])
  assert.equal(Paw.gardenSettings({eco:true}).eco,true)
})
test('the native readers do not query titles or application names',()=>{
  const fs=require('node:fs'),path=require('node:path')
  for(const file of ['Garden.cs','Mouse.swift']){
    const src=fs.readFileSync(path.join(__dirname,'../native',file),'utf8')
    assert.doesNotMatch(src,/GetWindowText|ProcessName|kCGWindowName|kCGWindowOwnerName|\.pdf/i)
  }
})
test('per-window picks survive reordering, minimization, mode changes and pool edits',()=>{
  const samples=[.81,.21,.12,.76,.97,.01,.13,.81]
  const model=new Garden(()=>samples.shift()),today=fresh('2026-12-01')
  const pool=Paw.gardenSettings({mode:'random',flowers:['sun','tulip']})
  const step=(windows,config=pool,alive=['a','b'])=>model.step({windows,alive,idle:0},[screen],null,config,50,today).get(0).plots.map(p=>p.plant)
  assert.deepEqual(step([a,b]),['sun','tulip'])
  assert.deepEqual(step([b]),['tulip'])
  assert.deepEqual(step([b,a]),['tulip','sun'])
  assert.deepEqual(step([a,b],g),['ivy','ivy'])
  assert.deepEqual(step([b,a]),['tulip','sun'])
  assert.deepEqual(step([a,b],{...pool,flowers:['tulip']}),['tulip','tulip'])
  step([],pool,[])
  assert.equal(model.picks.size,0)
  assert.deepEqual(step([a]),['sun'])
})
test('work-area offsets, foreground occlusion and panel blockers',()=>{
  const front=windowPlant(a)
  const back=windowPlant(b)
  assert.equal(scene([front,{...back,x:a.x}],screen.bounds,null,g).plots.length,1)
  assert.equal(scene([back],screen.bounds,b,g).plots.length,0)
  const frame=scene([back],screen.bounds,null,g)
  assert.equal(frame.plots.length,1)
  assert.equal(frame.plots[0].root,210)
  const spot=visit(frame,screen.bounds,{x:-960,y:0},76)
  assert.ok(spot.x>460&&spot.x<810&&spot.y<230&&spot.y>175)
  assert.equal(scene([{...back,y:0}],screen.bounds,null,g).plots.length,0)
  assert.equal(scene([{...back,y:20}],screen.bounds,null,g).plots[0].down,true)
  assert.equal(scene([{...back,x:250}],screen.bounds,null,g).plots.length,0)
})
test('garden uses actual content origin and tracks window corners in logical points',()=>{
  const work={x:-1512,y:-830,width:1512,height:808}
  for(const y of [-864,-830,-822]){
    const content={x:-1512,y}
    const area=surfaceArea(work,content)
    for(const top of [-830,-826,-742.5,-260]){
      const win={...a,x:-1490.5,y:top,width:720}
      const p=scene([win],work,null,g).plots[0]
      assert.equal(p.root+area.y+content.y,win.y)
      assert.equal(p.x+area.x+content.x,win.x)
      assert.equal(p.x+p.width+area.x+content.x,win.x+win.width)
    }
  }
})
test('crossing a screen or hiding an end never grows a new edge vine or respaces seeds',()=>{
  const bounds={x:0,y:0,width:990,height:720}
  const plot=(x,block)=>scene([{...a,width:870,x}],bounds,block,g).plots[0]
  const initial=plot(60)
  for(const p of [plot(-281.5),plot(336.5),plot(60,{x:0,y:0,width:215,height:480})]){
    assert.ok(p.seeds.length<initial.seeds.length)
    assert.equal(p.count,initial.count)
    for(const [i,seed] of p.seeds.entries())assert.equal(seed-p.x,initial.seeds[p.slots[i]]-initial.x)
  }
  assert.notEqual(plot(-281.5).slots[0],0)
})
test('moving windows accelerate before the first change, account for scan time and settle',()=>{
  const pace=new Tracking()
  pace.last=1000
  assert.equal(pace.delay(1001,false,true),649)
  pace.input('left',1015)
  assert.equal(pace.delay(1015,false,true),0)
  pace.last=1015
  assert.equal(pace.delay(1023,false,false),4)
  assert.equal(pace.delay(1023,true,false),16)
  pace.input('drag',2200)
  assert.equal(pace.delay(2200,false,false),0)
  for(const t of [2260,2320,2380])pace.input('drag',t)
  pace.last=2380
  assert.equal(pace.delay(2380,false,false),42)
  pace.changed(2382)
  assert.equal(pace.delay(2382,false,false),10)
  assert.equal(pace.delay(2398,false,false),0)
  assert.equal(pace.input('up',2400),true)
  assert.equal(pace.down,false)
  assert.equal(pace.fast(2460),true)
  assert.equal(pace.fast(2500),false)
  pace.last=2500
  assert.equal(pace.delay(2500,true,true),1200)
  pace.input('moving',2501)
  assert.equal(pace.fast(2650),true)
  assert.equal(pace.input('settle',2660),true)
})
test('shuffle changes each current pick and keeps the new choice when moving',()=>{
  const random=[.9,.1,.8,.4,.2]
  const model=new Garden(()=>random.shift()),today=fresh('2026-06-02')
  const pool=Paw.gardenSettings({mode:'random',flowers:['sun','ivy']})
  const pick=x=>model.step({windows:[{...a,x}],alive:['a'],idle:0},[screen],null,pool,30,today).get(0).plots[0].plant
  assert.equal(pick(a.x),'sun')
  model.shuffle(pool)
  assert.equal(pick(a.x),'ivy')
  assert.equal(pick(a.x+32),'ivy')
})
test('a link grows once, breaks when separated and can cross a vertical gap',()=>{
  const [l,r]=[a,b].map(windowPlant)
  const links=(w,cfg=g)=>scene([l,w],screen.bounds,null,cfg).links
  assert.equal(links(r).length,1)
  assert.equal(links({...r,x:-380}).length,0)
  assert.equal(links({...r,x:l.x,y:590}).length,1)
  assert.equal(links(r,{...g,bridges:false}).length,0)
})
test('minimize, move and monitor changes keep the plant, only close scatters petals',()=>{
  const model=new Garden(),today=fresh('2026-05-01')
  const step=(windows,now,alive=['a','b'],idle=0)=>model.step({windows,alive,idle},[screen],null,g,now,today).get(0)
  const start=step([a,b],100)
  assert.equal(start.links.length,1)
  const moved=step([b,{...a,x:-913}],900)
  assert.equal(moved.plots[1].born,100)
  assert.equal(moved.links[0].born,100)
  assert.equal(today.bridges,1)
  assert.equal(step([b],1000).falls.length,0)
  assert.equal(step([a,b],1200).plots[0].born,100)
  assert.equal(step([a,b],1400,undefined,30).butterflies,true)
  assert.equal(step([a,b],1600,undefined,45).butterflies,true)
  assert.equal(today.butterflies,1)
  assert.equal(step([b],1800,['b']).falls[0].plant,'ivy')
  assert.equal(step([b],2100,['b']).falls.length,0)
  assert.deepEqual(today.counts,{ivy:2})
  const next=fresh('2026-05-02')
  model.step({windows:[b],alive:['b'],idle:2},[screen],null,g,3000,next)
  assert.deepEqual(next.counts,{ivy:1})
  assert.equal(day(new Date(2026,0,1,0,0,0).getTime()),'2026-01-01')
})
