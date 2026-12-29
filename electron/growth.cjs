'use strict'
const Paw=require('../src/core.js')
const day=now=>Paw.focusToday(null,now).date
const fresh=date=>({date,counts:{},bridges:0,butterflies:0})
const hits=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y
const inside=(r,x,y)=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height
function link(a,b){
  const [l,r]=a.x<b.x?[a,b]:[b,a]
  const gap=r.x-l.x-l.width
  if(gap>=-6&&gap<=114&&Math.abs(l.root-r.root)<120)
    return [l.x+l.width-14,l.root,r.x+14,r.root]
  const [u,d]=a.y<b.y?[a,b]:[b,a]
  const dy=d.y-u.y-u.height,x=Math.max(u.x,d.x)+22
  if(dy>=-6&&dy<=100&&x<Math.min(u.x+u.width,d.x+d.width)-12)
    return [x,u.y+u.height-1,x+12,d.root]
}
function scene(windows,bounds,panel,g){
  const covers=[],plots=[],links=[]
  const local=({x,y,width,height})=>({x:x-bounds.x,y:y-bounds.y,width,height})
  if(panel)covers.push(local(panel))
  for(const w of windows){
    if(!hits(bounds,w))continue
    const rect=local(w)
    const {x,y,width,height}=rect
    const root=y,down=root<42
    const blockers=covers.filter(c=>hits(c,{x:x-18,y:root-46,width:width+36,height:height+46}))
    covers.push(rect)
    if(root<0||root>=bounds.height)continue
    const inset=down&&width>410
    // Place flowers in window-local coordinates before clipping. A monitor
    // edge or a window in front must never redistribute flowers or vines.
    const left=inset?118:14,right=width-(inset?175:14)
    const open=(px,py)=>!blockers.some(c=>inside(c,px,py))
    const seeds=[],slots=[]
    const count=Math.max(2,Math.ceil((right-left)/[0,175,124,88][g.density]))
    for(let i=0;i<count&&right-left>=10;i++){
      const px=x+Math.round(left+(right-left)*i/(count-1))
      if(px< -44||px>bounds.width+44)continue
      // On a maximized window keep the title and traffic lights clear.
      if(down&&i>0&&i<count-1&&(px<x+145||px>x+width-162||i%2===1))continue
      if(open(px,root)&&open(px,root+(down?5:-4))){seeds.push(px);slots.push(i)}
    }
    if(!seeds.length)continue
    plots.push({...rect,root,down,seeds,slots,count,blockers,id:w.id,plant:w.plant,born:w.born})
  }
  if(g.bridges)for(let i=0;i<plots.length;i++){
    for(const b of plots.slice(i+1)){
      const a=plots[i],line=link(a,b)
      if(!line)continue
      const [x,y,u,v]=line
      if(Math.min(x,u)<0||Math.max(x,u)>=bounds.width||Math.max(y,v)>bounds.height)continue
      const blocked=[...a.blockers,...b.blockers].filter(c=>![a,b].some(p=>p.x===c.x&&p.y===c.y&&p.width===c.width&&p.height===c.height))
      if(blocked.some(c=>[0,.25,.5,.75,1].some(t=>inside(c,x+(u-x)*t,y+(v-y)*t))))continue
      links.push({key:[a.id,b.id].sort().join('/'),line,plant:a.plant,blockers:blocked})
    }
  }
  return {plots,links}
}
class Garden {
  constructor(random=Math.random){
    this.random=random
    this.picks=new Map()
    this.birth=new Map()
    this.bonds=new Map()
    this.last=new Map()
    this.seen=new Set()
    this.wasIdle=false
  }
  plantFor(id,g){
    if(g.mode==='same')return g.flower
    // Random priorities stay attached to this window across moves and hides.
    // Adding a new flower gives it a fair chance without reshuffling the rest.
    if(!this.picks.has(id))this.picks.set(id,new Map())
    const scores=this.picks.get(id)
    let best=g.flowers[0]
    for(const k of g.flowers){
      if(!scores.has(k))scores.set(k,this.random())
      if(scores.get(k)>scores.get(best))best=k
    }
    return best
  }
  shuffle(g){
    if(g.mode!=='random'||g.flowers.length<2)return
    for(const id of this.birth.keys()){
      const old=this.plantFor(id,g)
      this.picks.delete(id)
      const next=this.plantFor(id,g)
      if(old!==next)continue
      // Keep the random ordering but give the current winner a different rank.
      const pool=g.flowers.filter(k=>k!==old)
      const other=pool[Math.floor(this.random()*pool.length)]
      const scores=this.picks.get(id),top=scores.get(old)
      scores.set(old,scores.get(other));scores.set(other,top)
    }
  }
  step(snapshot,displays,panel,g,now,today){
    const live=new Set(snapshot.alive)
    const windows=snapshot.windows.map(w=>{
      const plant=this.plantFor(w.id,g)
      live.add(w.id)
      if(this.birth.get(w.id)?.plant!==plant)this.birth.set(w.id,{plant,born:now})
      return {...w,...this.birth.get(w.id)}
    })
    for(const id of this.birth.keys())if(!live.has(id)){this.birth.delete(id);this.picks.delete(id)}
    if(this.date!==today.date){this.date=today.date;this.seen.clear();this.wasIdle=false}
    const idle=snapshot.idle>=g.idle,active=new Set()
    const frames=new Map(),next=new Map()
    for(const {id,bounds} of displays){
      const frame=scene(windows,bounds,panel,g)
      frame.density=g.density
      frame.eco=g.eco
      frame.butterflies=!!(idle&&g.butterflies&&frame.plots.length)
      frame.falls=[]
      for(const p of frame.plots){
        const key=p.id+':'+p.plant
        if(!this.seen.has(key)){
          today.counts[p.plant]=(today.counts[p.plant]||0)+1
          this.seen.add(key)
        }
      }
      for(const b of frame.links){
        active.add(b.key)
        if(!this.bonds.has(b.key)){this.bonds.set(b.key,now);today.bridges++}
        b.born=this.bonds.get(b.key)
      }
      for(const p of this.last.get(id)||[]){
        if(!live.has(p.id))frame.falls.push({seeds:p.seeds,y:p.root,plant:p.plant})
      }
      next.set(id,frame.plots)
      frames.set(id,frame)
    }
    this.last=next
    for(const key of this.bonds.keys())if(!active.has(key))this.bonds.delete(key)
    const flutter=[...frames.values()].some(f=>f.butterflies)
    if(flutter&&!this.wasIdle)today.butterflies++
    this.wasIdle=flutter
    return frames
  }
}
function visit(frame,bounds,overlay,size){
  for(const p of frame?.plots||[]){
    for(const x of [...p.seeds].sort((a,b)=>Math.abs(a-p.x-p.width*.35)-Math.abs(b-p.x-p.width*.35))){
      const y=Math.max(size*.68,p.root-size*.42)
      const room={x:x-size,y:y-size*.64,width:size*2,height:size*1.18}
      if(x<size*.6||x>bounds.width-size*.6||room.y+room.height>bounds.height||p.blockers.some(c=>hits(c,room)))continue
      return {x:x+bounds.x-overlay.x,y:y+bounds.y-overlay.y,flutter:frame.butterflies}
    }
  }
  return null
}
module.exports={Garden,visit,day,fresh,scene}
