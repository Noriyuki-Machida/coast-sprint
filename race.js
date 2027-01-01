'use strict'
// Metres, seconds, positive lateral coordinates to the right.
const machines = ['MF10  GT','T74  SPECIAL']
const drivers = ['黒崎 隼人','一ノ瀬 葵','九条 沙耶','桜井 美咲','夏目 結衣','速水 翔']
const laps = 2
// Coast GT chassis data in SI units. Force limits and steering assist are
// tuned for short runs with digital controls on a road-relative course.
const chassis=[
 {mass:1120, wheelbase:2.330, cg:.390, front:.518, drag:.38, brake:16400,
  drive:11900,top:55,grip:27.8,rack:.094},
 {mass:710, wheelbase:2.337, cg:.355, front:.450, drag:.34, brake:10400,
  drive:8470,top:53.5,grip:29.4,rack:.077}
]
const formatTime = t => {
 const n = Math.round(t*1000)
 return Math.floor(n/60000)+':'+String(Math.floor(n/1000)%60).padStart(2,'0')+'.'+String(n%1000).padStart(3,'0')
}
class Race {
 constructor(course, model) {
  this.course=course
  this.model=model
  this.route=routes[course]
  this.length=this.route.length
  this.finish=this.length*laps
  this.lap=1
  this.s=0
  this.x=0
  this.v=0
  this.steer=0
  this.car=chassis[model]
  this.frontLoad=this.car.front
  this.side=0
  this.yaw=0
  this.ax=0
  this.roll=0
  this.throttle=false
  this.time=0
  this.rank=7
  this.fuel=68
  this.flash=this.kick=this.bump=this.glow=this.messageTime=0
  this.rivals=drivers.map((name,i)=>({
   name,id:i+1,s:10+(5-i)*10,x:[-2.7,2.6,-.6,3.6,-3.5,1][i],v:0,
   max:53.4+course*.47-i*1.76,side:0,passed:false
  }))
  this.pads=[]
  const count=Math.round(this.length/260)
  for(let k=0;k<laps;k++)
   for(let j=0;j<count;j++)this.pads.push({
    s:(k+(j+.63)/count)*this.length,x:[-2.8,2.8,0,3,-3,0,2.6,-2.6][j],used:false
   })
 }
 tell(message,seconds=1) {
  this.message=message
  this.messageTime=seconds
 }
 step(dt,dir,brake,boost,throttle=false) {
  if(this.done)return
  const q=this.route.point, bend=q(this.s).bend
  this.time+=dt
  for(const k of ['bump','kick','flash','messageTime'])this[k]=Math.max(0,this[k]-dt)
  const c=this.car, v=this.v
  this.steer=mix(this.steer,dir,1-Math.exp(-dt/c.rack))
  this.throttle=throttle&&!brake
  this.brake=brake
  this.off=Math.abs(this.x)>5.56
  const using=this.throttle && boost && this.fuel>0 && !this.off
  this.power=(using||this.kick>0)&&this.throttle&&!this.off
  this.fuel=clamp(this.fuel+(using?-27:boost?0:2.25)*dt,0,100)
  this.glow=mix(this.glow,Number(this.power),1-Math.exp(-dt*8))
  // Longitudinal forces. Lift-off always slows the car, including over a pad.
  const cap=c.top+(this.power?17:0)
  const slope=(q(this.s+5).y-q(this.s-5).y)/10
  const drag=.5*1.225*1.65*c.drag*v*v/c.mass
  const rolling=.24+9.81*slope
  const engineBrake=this.throttle?0:1.24+.049*v
  const drive=this.throttle && v<=cap ? c.drive/c.mass*(1-.39*v/c.top)+(this.power?10:0) : 0
  const resistance=drag+rolling+engineBrake+(this.off?.018*v*v:0)
  const braking=brake?c.brake/c.mass:0
  const ax=drive-braking-resistance-(v>cap?5.4:0)
  this.v=clamp(v+ax*dt,0,Math.max(v,cap))
  this.ax=(this.v-v)/dt
  // Positive acceleration unloads the front. Suspension settles over ~0.2 s.
  const transfer=clamp(this.ax*c.cg/(9.81*c.wheelbase),-.17,.14)
  this.frontLoad=mix(this.frontLoad,c.front-transfer,1-Math.exp(-dt*9))
  // Steering and braking share a grip budget. Route following cancels part
  // of the centripetal demand so short key presses can steer a tight bend.
  const budget=c.grip*(this.off?.67:1)*Math.sqrt(1-(braking/19)**2)
  const frontBite=1+1.12*(this.frontLoad-c.front)
  const requested=this.steer*34*frontBite*v*v/(v*v+115)
  const lateral=clamp(requested,-budget,budget)
  const outward=bend*v*v*.00445
  const damping=3.38+Math.max(0,20-v)*.52
  const maxSide=Math.min(v*.48,11.2)
  this.side=clamp(this.side+(lateral-outward-damping*this.side)*dt,-maxSide,maxSide)
  this.x+=this.side*dt
  const heading=Math.atan2(this.side,Math.max(v,9))*180/Math.PI
  const turnIn=this.steer*frontBite*8*Math.min(1,v/18)
  this.yaw=mix(this.yaw,heading+turnIn,1-Math.exp(-dt*11))
  this.roll=mix(this.roll,lateral/c.grip,1-Math.exp(-dt*7))
  if(Math.abs(this.x)>6.15){
   this.x=Math.sign(this.x)*6.15
   this.side=-this.side*.12
   if(!this.bump){this.v*=.84;this.bump=.6;this.flash=.2}
  }
  const old=this.s
  const forward=Math.sqrt(Math.max(0,this.v*this.v-this.side*this.side))
  this.s+=forward*dt
  for(const pad of this.pads)if(!pad.used && old<=pad.s && this.s>pad.s && Math.abs(this.x-pad.x)<1.63){
   pad.used=true
   this.fuel=Math.min(100,this.fuel+28)
   this.kick=1.05
   this.tell('BOOST +28')
  }
  for(const [i,r] of this.rivals.entries()){
   const curve=q(r.s+23).bend
   const goal=r.max-Math.abs(curve)*(this.course<2?5.3:6.6)
   r.v+=clamp(goal-r.v,-10*dt,(9.9-i*.4)*dt)
   let aim=[-2.7,2.6,-.6,3.6,-3.5,1][i]+Math.sin(this.time*.68+i*2)*1.22+curve*.64
   for(const other of this.rivals){
    if(other.s>r.s&&other.s-r.s<12&&Math.abs(other.x-r.x)<2.1)
     aim=other.x+(other.x>0?-2.55:2.55)
   }
   r.side=clamp((clamp(aim,-4.55,4.55)-r.x)*1.8,-3.1,3.1)
   r.x+=r.side*dt
   const gap=r.s-this.s
   r.s+=r.v*dt
   if(r.s>=this.finish){
    if(!r.time)r.time=this.time-(r.s-this.finish)/r.v
    continue
   }
   if(Math.abs(gap)<3.95 && Math.abs(r.x-this.x)<1.87){
    const side=this.x>r.x?1:-1
    if(!this.bump && gap>1 && this.v>r.v+1){
     this.v=Math.max(r.v*.9,this.v*(this.power?.92:.78))
     this.bump=.5
     this.flash=.15
    }
    const shift=(1.88-Math.abs(this.x-r.x))*.52
    if(this.side*side<0)this.side*=.32
    r.x=clamp(r.x-side*shift,-5.1,5.1)
    this.x=clamp(this.x+side*shift,-5.45,5.45)
   }
   if(!r.passed&&r.s<this.s){
    r.passed=true
    this.fuel=Math.min(100,this.fuel+12)
    if(!this.kick)this.tell('PASS +12',.72)
   }
  }
  this.rank=1+this.rivals.filter(r=>r.s>this.s).length
  if(this.s>=this.finish){
   this.time-=(this.s-this.finish)/Math.max(forward,1)
   this.s=this.finish
   this.rank=1+this.rivals.filter(r=>r.time && r.time<this.time).length
   this.done=true
  }else if(this.s>=this.lap*this.length){
   this.lap++
   this.tell('FINAL LAP',1.6)
  }
 }
}
