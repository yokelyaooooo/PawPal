'use strict'
// Rehearse a full cycle before rendering so spring velocities match across the seam.
const Expressions=(()=>{
  const list={love:'比心',both:'拍拍',fish:'开饭',pat:'摸摸头',run:'冲呀',sleep:'晚安',roll:'打滚',tumble:'翻跟头',push:'推文件'}
  const count=60,delay=40,size=384
  function cycle(action){
    const actor=new Rig.Animator(),frames=[]
    for(let n=-2*count;n<count;n++){
      const i=(n+2*count)%count,u=i/count,angle=u*Math.PI*2
      const duration=({both:17,pat:43,run:60,sleep:60,roll:49,tumble:32,push:60})[action]??44
      const step=action==='both'?(i+24)%30:i
      const name=step<duration?action:'sit'
      const phase=name==='sit'?0:step/duration
      const f={name,action,phase,t:i*delay/1000,lookX:.20+.09*Math.sin(angle),lookY:-.1,sticker:true}
      if(action==='push'){f.folder=true;f.pushYaw=1.28}
      if(name==='both')f.target={x:18,y:93,side:1}
      if(name==='sleep')f.t=u/.42
      const pose=actor.frame(f,delay/1000,0,0,0)
      // Keep breathing periodic while the action has its own clock.
      pose.t=.67+.46*Math.sin(angle)
      if(action==='run'){
        pose.stride=angle*6
        pose.yaw=1.07+.08*Math.cos(angle)
        pose.neck=-.26-.075*Math.cos(angle)
      }
      if(action==='push')pose.stride=angle*6
      if(action==='both')pose.neck=-.43
      if(action==='sleep')pose.closed=pose.asleep=1
      f.pose=pose
      if(n>=0)frames.push(f)
    }
    return frames
  }
  function draw(c,subject,frame,width){
    const s=width/size
    c.clearRect(0,0,width,width)
    c.save()
    c.scale(s,s)
    const scale=frame.action==='sleep'?304:frame.action==='push'?227:frame.action==='tumble'?212:frame.action==='roll'?222:subject.f.outfit.hood==='bunny'?246:266
    const y=frame.action==='sleep'?130:frame.action==='both'?186:frame.action==='tumble'?221:frame.action==='roll'?196:211
    const f={...frame,outfit:subject.f.outfit,renderSize:Math.ceil(scale*s)}
    if(frame.name==='both'){
      const spot={x:192+frame.target.x*scale/220,y:y+frame.target.y*scale/220}
      PointerArt.draw(c,'paw',spot.x,spot.y,32,'#ff828c',frame.t,frame.pose.tap.pin)
      Art.draw(c,subject.id,192,y,scale,f)
      PointerArt.feedback(c,spot,frame.phase,scale,'#ff828c')
    }else Art.draw(c,subject.id,frame.action==='push'?159:192,y,scale,f)
    c.restore()
  }
  // Read back a single frame at a time. Transfer it to a dedicated encoder
  // so the controls stay responsive and switching camera modes stays cheap.
  function encode(subject,frames,progress){
    const worker=new Worker('gif-worker.js')
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const c=canvas.getContext('2d',{willReadFrequently:true})
    return new Promise((resolve,reject)=>{
      let index=0
      const limit=setTimeout(()=>fail(Error('Animation encoding timed out')),60000)
      function stop(){clearTimeout(limit);worker.terminate()}
      function fail(err){stop();reject(err)}
      function next(){
        try{
          if(index===count){worker.postMessage({done:true});return}
          draw(c,subject,frames[index++],size)
          const rgba=c.getImageData(0,0,size,size).data
          worker.postMessage({rgba,size,delay},[rgba.buffer])
          progress(Math.floor(index/count*65))
        }catch(e){fail(e)}
      }
      worker.onerror=fail
      worker.onmessage=({data})=>{
        if(data.error)fail(Error(data.error))
        else if(data.bytes){stop();resolve(data.bytes)}
        else if(data.percent!=null)progress(data.percent)
        else next()
      }
      next()
    })
  }
  return {cycle,draw,encode,list,count,size,delay}
})()
