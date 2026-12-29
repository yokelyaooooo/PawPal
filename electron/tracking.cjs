'use strict'

// Deadlines are measured from the start of the last scan. The native reader
// may take a full frame on a busy desktop. Never queue snapshots behind it.
class Tracking {
  constructor(){
    this.down=false
    this.burst=this.drag=this.motion=this.settle=0
    this.last=-Infinity
  }
  input(name,now){
    if(name==='left'){
      this.down=true
      this.burst=now+76
    }else if(name==='drag'||name==='moving'){
      if(now>=this.drag)this.burst=now+(name==='moving'?240:100)
      this.drag=now+130
    }else if(name==='up'||name==='settle'){
      this.down=false
      this.drag=this.burst=0
      this.settle=now+85
      this.motion=0
      return true
    }
    return false
  }
  changed(now){this.motion=now+150}
  fast(now){return now<Math.max(this.motion,this.burst,this.settle)}
  delay(now,eco,idle){
    // A file drag that leaves all window bounds untouched quickly backs off.
    const period=this.fast(now)?(eco?24:12):now<this.drag?(eco?76:42):
      idle?(eco?1200:650):(eco?380:195)
    return Math.max(0,Math.ceil(this.last+period-now))
  }
}

function surfaceArea(bounds,content){
  return {x:bounds.x-content.x,y:bounds.y-content.y,width:bounds.width,height:bounds.height}
}

module.exports={Tracking,surfaceArea}
