const usable=p=>p&&p.visibility>=.30&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1

export class Counter {
  points=0
  recent=[]
  start=null
  last=-1
  seen=[-Infinity,-Infinity]
  armed=[false,false]
  constructor(seconds){
    this.seconds=seconds
  }
  left(now){return this.start===null?this.seconds:Math.max(0,this.seconds-(now-this.start)/1000)}
  hit(side,now){
    if(!this.left(now)||this.last===side)return false
    if(this.start===null||now<this.start)return false
    // Count actual crossings. At 60 fps, 24 raises/s can alternate
    // between two and three frames apart, so a fixed 42 ms gate loses raises.
    while(this.recent.length && now-this.recent[0]>=1000-1e-6)this.recent.shift()
    if(this.recent.length>=24)return false
    this.recent.push(now)
    this.last=side
    this.points++
    return true
  }
  // Updates arming/visibility for one side and reports whether it was raised this frame.
  track(points,side,body,now){
    const s=points?.[11+side],w=points?.[15+side]
    if(now-this.seen[side]>320)this.armed[side]=false
    if(!usable(s)||!w||w.visibility<.30)return false
    const wrongSide=body.width>.07&&(w.x-body.center)*Math.sign(s.x-body.center)<-body.width*.12
    if(wrongSide)return false
    if(w.y>1&&w.x>=0&&w.x<=1){
      this.armed[side]=true
      this.seen[side]=now
      return false
    }
    if(!usable(w))return false
    this.visible[side]=true
    this.seen[side]=now
    const height=s.y-w.y+palmLift(points,side,w,body.width)
    const margin=Math.max(.012,Math.min(.024,body.width*.065))
    if(s.y-w.y < -margin*1.6 && height < margin)this.armed[side]=true
    this.high[side]=height>margin
    return this.high[side]&&this.armed[side]
  }
  frame(points,now){
    const shoulders=[points?.[11],points?.[12]]
    const both=shoulders.every(usable)
    const body={
      width:both?Math.abs(shoulders[0].x-shoulders[1].x):0,
      center:both?(shoulders[0].x+shoulders[1].x)/2:.5,
    }
    this.visible=[false,false]
    this.high=[false,false]
    const raised=[0,1].filter(side=>this.track(points,side,body,now))
    for(const side of raised)this.armed[side]=false
    if(raised.length===1)this.hit(raised[0],now)
    if(!this.visible.some(Boolean))return 'lost'
    return raised.length===2?'both':'tracking'
  }
}

// During fast raises the wrist can lag behind the rest of the hand.
// Use a bounded estimate of the palm from the index and little finger.
function palmLift(points,side,w,width){
  const fingers=[points[17+side],points[19+side]]
  if(!fingers.every(usable))return 0
  return Math.max(0,Math.min(.05,width*.2,.32*(w.y-(fingers[0].y+fingers[1].y)/2)))
}
