'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const Paw=require('../src/core.js')
const {day,fresh,scene,visit,Garden}=require('../electron/growth.cjs')
const g=Paw.gardenSettings({enabled:true,mode:'same',flower:'ivy'})
const screen={id:0,bounds:{x:-960,y:20,width:960,height:720}}
const a={x:-920,y:230,width:350,height:310,id:'a'}
const b={...a,id:'b',x:-500}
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
  assert.equal(frame.plots[0].root,211)
  const spot=visit(frame,screen.bounds,{x:-960,y:0},76)
  assert.ok(spot.x>460&&spot.x<810&&spot.y<230&&spot.y>175)
  assert.equal(scene([{...back,y:0}],screen.bounds,null,g).plots[0].down,true)
  assert.equal(scene([{...back,x:250}],screen.bounds,null,g).plots.length,0)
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
