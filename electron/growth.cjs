'use strict'
const Paw=require('../src/core.js')
const day=now=>Paw.focusToday(null,now).date
const fresh=date=>({date,counts:{},bridges:0,butterflies:0})
function plantFor(win,g){
  const app=win.app.toLowerCase()
  const exact=key=>g.rules.find(r=>r.app.toLowerCase()===key)?.plant
  const pdf=win.pdf||/^(acrobat|acrord32|adobe acrobat.*|sumatrapdf|skim|pdf expert|foxitpdfreader)$/.test(app)
  const code=/^(code|visual studio code)( - insiders)?$/.test(app)
  const rule=exact(app)
  if(rule==='none')return rule
  return (pdf&&exact('pdf'))||rule||(code&&exact('vs code'))||g.flower
}
const hits=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y
const inside=(r,x,y)=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height
function link(a,b){
  const [l,r]=a.x<b.x?[a,b]:[b,a]
  const gap=r.x-l.x-l.width
  if(gap>=-6&&gap<=114&&Math.abs(l.root-r.root)<120)
    return [l.x+l.width-16,l.root,r.x+16,r.root]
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
    const root=Math.max(2,y+1),down=root<42
    const blockers=covers.filter(c=>hits(c,{x,y:root-46,width,height:height+46}))
    covers.push(rect)
    if(w.plant==='none'||root>=bounds.height-4||root>y+height-12)continue
    const inset=down&&width>410
    const left=Math.max(12,x+(inset?118:14)),right=Math.min(x+width-(inset?175:14),bounds.width-12)
    const open=(px,py)=>!blockers.some(c=>inside(c,px,py))
    const seeds=[]
    const count=Math.max(2,Math.ceil((right-left)/[0,175,124,88][g.density]))
    for(let i=0;i<count&&right-left>=10;i++){
      const px=Math.round(left+(right-left)*i/(count-1))
      // On a maximized window keep the title and traffic lights clear.
      if(down&&i>0&&i<count-1&&(px<x+145||px>x+width-162||i%2===1))continue
      if(open(px,root)&&open(px,root+(down?5:-4)))seeds.push(px)
    }
    if(!seeds.length)continue
    plots.push({...rect,root,down,seeds,blockers,id:w.id,plant:w.plant,born:w.born})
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
  constructor(){
    this.birth=new Map()
    this.bonds=new Map()
    this.last=new Map()
    this.seen=new Set()
    this.wasIdle=false
  }
  step(snapshot,displays,panel,g,now,today){
    const live=new Set(snapshot.alive)
    const windows=snapshot.windows.map(w=>{
      const plant=plantFor(w,g)
      live.add(w.id)
      if(this.birth.get(w.id)?.plant!==plant)this.birth.set(w.id,{plant,born:now})
      return {...w,...this.birth.get(w.id)}
    })
    for(const id of this.birth.keys())if(!live.has(id))this.birth.delete(id)
    if(this.date!==today.date){this.date=today.date;this.seen.clear();this.wasIdle=false}
    const idle=snapshot.idle>=g.idle,active=new Set()
    const frames=new Map(),next=new Map()
    for(const {id,bounds} of displays){
      const frame=scene(windows,bounds,panel,g)
      frame.density=g.density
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
module.exports={Garden,visit,day,fresh,plantFor,scene}
