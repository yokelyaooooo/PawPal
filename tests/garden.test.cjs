'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const Paw=require('../src/core.js')
const {day,fresh,plantFor,scene,visit,Garden}=require('../electron/growth.cjs')
const g=Paw.gardenSettings({enabled:true})
const screen={id:0,bounds:{x:-960,y:20,width:960,height:720}}
const a={x:-920,y:230,width:350,height:310,id:'a',app:'Code'}
const b={...a,id:'b',x:-500,app:'Reader',pdf:true}
const windowPlant=w=>({...w,plant:plantFor(w,g)})
test('garden defaults are opt-in and application rules are normalized safely',()=>{
  assert.equal(Paw.clean().garden.enabled,false)
  const input=Paw.clean({garden:{density:50,flower:'toString',visits:false,idle:5,
    rules:[null,{app:' Chrome.exe ',plant:'sun'},{app:'chrome.app',plant:'none'},
      {app:'invalid/path',plant:'tulip'},{app:'Foo',plant:'bogus'}]}}).garden
  assert.deepEqual(input.rules,[{app:'chrome',plant:'none'}])
  assert.equal(input.visits,false);assert.equal(input.idle,30);assert.equal(input.density,2)
  assert.equal(input.flower,'sakura')
  assert.equal(plantFor({app:'Chrome',pdf:true},input),'none')
  for(const app of ['Code','Code - Insiders','Visual Studio Code'])assert.equal(plantFor({app},g),'ivy')
  assert.equal(plantFor({app:'Skim'},g),'daisy')
  assert.equal(plantFor({...a,pdf:true},g),'daisy')
  assert.equal(plantFor({app:'SumatraPDF'},g),'daisy')
  assert.equal(plantFor({app:'Notes'},g),'sakura')
})
test('work-area offsets, foreground occlusion and non-plant blockers',()=>{
  const front={...windowPlant(a),plant:'none'}
  const back=windowPlant(b)
  assert.equal(scene([front,{...back,x:a.x}],screen.bounds,null,g).plots.length,0)
  assert.equal(scene([back],screen.bounds,b,g).plots.length,0)
  const frame=scene([front,back],screen.bounds,null,g)
  assert.equal(frame.plots.length,1)
  assert.equal(frame.plots[0].root,211)
  const spot=visit(frame,screen.bounds,{x:-960,y:0},76)
  assert.ok(spot.x>460&&spot.x<810&&spot.y<230&&spot.y>175)
  assert.equal(scene([{...back,y:0}],screen.bounds,null,g).plots[0].down,true)
  assert.equal(scene([{...back,x:250}],screen.bounds,null,g).plots.length,0)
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
  assert.deepEqual(today.counts,{ivy:1,daisy:1})
  const next=fresh('2026-05-02')
  model.step({windows:[b],alive:['b'],idle:2},[screen],null,g,3000,next)
  assert.deepEqual(next.counts,{daisy:1})
  assert.equal(day(new Date(2026,0,1,0,0,0).getTime()),'2026-01-01')
})
