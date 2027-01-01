'use strict'
// Metres, seconds, positive lateral coordinates to the right.
const machines = ['MF10  GT','T74  SPECIAL']
const drivers = ['黒崎 隼人','一ノ瀬 葵','九条 沙耶','桜井 美咲']
const lanes=[-2.7,2.6,-.6,3.6]
const speedLimit=150/3.6
const debrisDuration=.55
const laps = 2
const railX=7.54
// Coast GT chassis data in SI units. Force limits and steering assist are
// tuned for short runs with digital controls on a road-relative course.
const chassis=[
 {halfLength:2.065,halfWidth:.806,mass:1120, wheelbase:2.330, cg:.390, front:.518, drag:.38, brake:16400,
  top:speedLimit,grip:10.3,rack:.094},
 {halfLength:2,halfWidth:.819,mass:710, wheelbase:2.337, cg:.355, front:.450, drag:.34, brake:10400,
  top:148/3.6,grip:10.8,rack:.077}
]
// Approximate full-throttle acceleration on level ground (km/h, m/s²).
// The first shift separates the launch from the slower back-straight pull.
const pullCurve=[[0,1.55],[14,3.45],[36,4.15],[55,3.8],[61,1.72],
 [84,1.93],[99,1.73],[110,1.32],[126,1.05],[140,.84],[150,.77]]
function pullAt(kmh){
 for(let i=1;i<pullCurve.length;i++){
  const [b,y]=pullCurve[i]
  if(kmh<=b){
   const [a,x]=pullCurve[i-1]
   return mix(x,y,(kmh-a)/(b-a))
  }
 }
 return pullCurve.at(-1)[1]
}
const formatTime = t => {
 const n = Math.round(t*1000)
 return Math.floor(n/60000)+':'+String(Math.floor(n/1000)%60).padStart(2,'0')+'.'+String(n%1000).padStart(3,'0')
}
const forwardSpeed=r=>Math.sqrt(Math.max(0,r.v*r.v-r.side*r.side))
function deflect(r,forward,weight,js,jx,turn,closing){
 const along=Math.max(0,forward+weight*js)
 r.side=clamp(r.side+weight*jx,-11.2,11.2)
 r.v=Math.min(speedLimit,Math.hypot(along,r.side))
 r.yawRate=clamp(r.yawRate+turn*Math.abs(weight)*22,-220,220)

}
class Race {
 constructor(course, model, id=0, level=5) {
  this.level=level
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
  this.side=this.slip=this.turnCarry=0
  this.scrape=this.yawRate=this.wallDelay=0
  this.yaw=0
  this.ax=0
  this.roll=this.pitch=this.rollRate=this.pitchRate=0
  this.debris=this.crashes=this.hitSide=0
  this.throttle=false
  this.pressure=0
  this.time=0
  this.rank=drivers.length+1
  this.fuel=68
  this.flash=this.kick=this.bump=this.glow=this.messageTime=0
  this.id=id
  this.passes=new Set()
  this.rivals=id?[]:drivers.map((name,i)=>{
   const r=new Race(course,(i+1)%2,i+1,level)
   r.name=name
   r.s=6+(3-i)*6
   r.x=lanes[i]
   r.time=0
   return r
  })
  this.field=id?null:[this,...this.rivals]
  this.behind=new Set()
  if(!id)for(const a of this.field)for(const b of this.field)if(b.s>a.s)a.behind.add(b.id)
  this.tick=0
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
 // Coast GT contact simplified to the road axes. Resolve each nearby pair once.
 contact(a,b){
  const ds=b.s-a.s
  if(Math.abs(ds)>4.14)return
  const dx=b.x-a.x
  const width=a.car.halfWidth+b.car.halfWidth-Math.abs(dx)
  const length=a.car.halfLength+b.car.halfLength-Math.abs(ds)
  if(width<=0||length<=0)return
  const front=length<width
  const ns=front?(ds<0?-1:1):0,nx=front?0:(dx<0?-1:1)
  const wa=b.car.mass/(a.car.mass+b.car.mass),wb=1-wa
  const push=Math.min(.45,Math.min(width,length)+.002)
  if(front){
   a.s=Math.max(0,a.s-ns*push*wa)
   b.s=Math.max(0,b.s+ns*push*wb)
  }else{
   const la=railX-a.car.halfWidth,lb=railX-b.car.halfWidth
   a.x=clamp(a.x-nx*push*wa,-la,la)
   b.x=clamp(b.x+nx*push*wb,-lb,lb)
  }
  const av=forwardSpeed(a),bv=forwardSpeed(b)
  const closing=(av-bv)*ns+(a.side-b.side)*nx
  if(closing<=0)return
  const impulse=1.13*closing
  const friction=clamp((a.side-b.side)*ns-(av-bv)*nx,-.25*impulse,.25*impulse)
  const js=ns*impulse-nx*friction,jx=nx*impulse+ns*friction
  // Off-centre hits also apply a yaw moment at the shared contact point.
  const turn=(ds*jx-dx*js)*.5
  deflect(a,av,-wa,js,jx,-turn,closing)
  deflect(b,bv,wb,js,jx,-turn,closing)
  a.react(closing,dx,ds,jx*wa,js*wa)
  b.react(closing,-dx,-ds,-jx*wb,-js*wb)
 }
 react(closing,dx,ds,lateral,longitudinal){
  if(closing<.7||this.bump>0)return
  this.bump=.22
  this.flash=Math.min(.22,closing*.016)
  this.rollRate+=lateral*.065
  this.pitchRate+=longitudinal*.05
  if(closing>8){
   this.crashes++
   this.hitSide=clamp(dx*.5,-.82,.82)
   this.hitDepth=clamp(ds*.5,-2,2)
   this.debris=debrisDuration
   this.kick=this.glow=0
   this.tell('接触',.55)
  }
 }
 // Road-relative projection of the Coast GT hull onto the rail normal.
 // Only the normal component rebounds. Friction acts along the rail.
 barrier(dt){
  if(Math.abs(this.x)<railX-2.3)return
  const sign=Math.sign(this.x),angle=this.yaw*Math.PI/180
  const extent=this.car.halfWidth*Math.abs(Math.cos(angle))+this.car.halfLength*Math.abs(Math.sin(angle))
  const limit=railX-extent
  if(Math.abs(this.x)<=limit)return
  this.x=sign*limit
  const normal=this.side*sign
  if(normal<=0)return
  this.railSide=sign
  const along=Math.sqrt(Math.max(0,this.v*this.v-normal*normal))
  const hard=normal>8.5 && this.v>25
  // The lateral speed cap is 11.2 m/s. Reserve large losses for a full slide.
  const slide=Math.max(0,(normal-5)/6.2)
  const loss=normal*(.18+.055*normal)+along*(.17*dt+.54*slide*slide)
  this.side=-sign*normal*.08
  this.v=Math.hypot(Math.max(0,along-loss),this.side)
  this.scrape=Math.max(this.scrape,Math.min(1,.24+normal*.09))
  if(normal<.5||this.wallDelay>0)return
  this.wallDelay=.32
  this.flash=Math.max(this.flash,Math.min(.23,normal*.02))
  this.rollRate+=sign*normal*.05
  // Front and rear corner strikes rotate the chassis in opposite directions.
  const end=sign*angle<-.04?-1:1
  this.yawRate=-sign*end*normal*normal*1.95
  if(hard){
   this.crashes++
   this.kick=this.glow=0
   this.tell('壁に激突',.65)
  }
 }
 suspension(dt,lateral){
  const rollTarget=clamp(lateral/this.car.grip,-1,1)*(this.model?.058:.071)
  const pitchTarget=clamp((this.frontLoad-this.car.front)*.30,-.023,.046)
  this.rollRate+=((rollTarget-this.roll)*127-this.rollRate*15)*dt
  this.pitchRate+=((pitchTarget-this.pitch)*173-this.pitchRate*17)*dt
  this.roll+=this.rollRate*dt
  this.pitch+=this.pitchRate*dt
 }
 // Each driver samples the road and traffic at 20 Hz. Only controls are written.
 decide(field){
  const i=this.id-1,q=this.route.point
  // Estimate braking distance with a repeatable, driver-specific variation.
  const phase=this.s/63+i*2.3
  const look=[.23,.32,.36,.19][i]+Math.sin(phase)*[.08,.10,.06,.12][i]
  const road=q(this.s+this.v*look)
  // Same reference lap for all four. Different sectors suit different drivers.
  const rhythm=Math.sin(this.s/103+i*Math.PI/2)
  const factor=[.735,.79,.835,.89,.93,.97,1,1.03,1.06,1.09][this.level-1]
  const intent=factor+[0,.007,.009,-.005][i]+rhythm*.021
  let target=Math.min(road.pace*intent,speedLimit*Math.min(1,intent+.08))
  let line=lanes[i]*.35+clamp(road.curvature*115,-2,2)
  const pad=this.pads.find(p=>!p.used && p.s>this.s)
  let front=null,nearest=36,beside=false
  for(const other of field){
   if(other===this||other.s>=this.finish)continue
   const gap=other.s-this.s
   if(Math.abs(gap)<6)beside=true
   if(gap>0 && gap<nearest && Math.abs(this.x-other.x)<2.3){front=other;nearest=gap}
  }
  if(!beside && nearest>25 && pad && pad.s-this.s<48 && road.pace>34 && this.fuel<62)line=pad.x
  if(front){
   const dx=this.x-front.x
   const closing=this.v-front.v
   const room=6+this.v*.18
   const blocked=nearest>5 && field.some(car=>car!==this && car!==front &&
    Math.abs(car.s-front.s)<8 && car.s>this.s && car.s<this.finish)
   const pass=!blocked && (closing>.7 || target>front.v+1.4)
   if(blocked && nearest<room+10)target=Math.min(target,front.v+(nearest-room)*.55)
   if(!beside && nearest<room+6 && !pass)
    target=Math.min(target,front.v+(nearest-room)*.6)
   if(pass && nearest<26 && Math.abs(dx)<2.6){
    const side=Math.abs(front.x)>2?-Math.sign(front.x):dx>=0?1:-1
    line=front.x+side*2.8
    if(nearest<8 && Math.abs(dx)<1.9)target=Math.min(target,front.v+nearest-7)
   }
  }
  for(const other of field){
   if(other===this || Math.abs(other.s-this.s)>6)continue
   const dx=this.x-other.x
   if(dx>=0)line=Math.max(line,other.x+2.3)
   else line=Math.min(line,other.x-2.3)
  }
  const turn=road.curvature*this.v*this.v
  const err=clamp(line,-4.3,4.3)-this.x
  this.wheel=clamp((err*3.6-this.side*2.1+turn*.39)/14,-1,1)
  this.stop=this.v>target+.6
  this.gas=this.v<target
  // Lower levels save boost for longer straights. No position-based assistance.
  const reserve=[101,101,101,90,75,60,45,30,15,0][this.level-1]
  this.turbo=this.fuel>reserve && this.s>330 && this.gas && target>this.v+3 && this.v<37 && Math.abs(turn)<5 && Math.abs(err)<2.8
 }
 drive(dt,dir,brake,boost,throttle){
  const q=this.route.point

  for(const k of ['bump','kick','flash','messageTime','debris','wallDelay'])this[k]=Math.max(0,this[k]-dt)
  this.scrape=Math.max(0,this.scrape-3*dt)
  const c=this.car, v=this.v
  this.steer=mix(this.steer,dir,1-Math.exp(-dt/(dir===0?.056:c.rack)))
  const gas=brake?0:Number(throttle)
  this.throttle=gas>0
  this.brake=brake>0
  // Give taps immediate bite, then build pressure over a sustained press.
  const pedal=Number(brake)
  this.pressure=brake?mix(Math.max(this.pressure,.28*pedal),pedal,1-Math.exp(-dt*5)):0
  this.off=Math.abs(this.x)>5.56
  const requestedBoost=boost && this.fuel>0
  const boosted=this.throttle && !this.off && (requestedBoost||this.kick>0)
  this.power=boosted && v<speedLimit-.04
  const using=this.power && requestedBoost
  this.fuel=clamp(this.fuel+(using?-27:boost?0:2.25)*dt,0,100)
  this.glow=mix(this.glow,Number(this.power),1-Math.exp(-dt*8))
  // Ease into the limiter. Boost shortens the run-up, never raises the ceiling.
  const cap=boosted?speedLimit:c.top
  const slope=(q(this.s+5).y-q(this.s-5).y)/10
  const drag=.5*1.225*1.65*c.drag*v*v/c.mass
  const rolling=.24+9.81*slope
  // Lift acts as light braking. Fade the extra drag near walking speed.
  const liftBrake=(1-gas)**2*(1.35+.051*v+2.15*Math.min(1,v/12))*(gas?Math.min(1,v/9):1)
  const pull=pullAt(v*3.6)*(this.model?1.035:1)
  const drive=gas*(pull+drag+.24+(this.power?(requestedBoost?2.4:1.2):0))
  const resistance=drag+rolling+liftBrake+(this.off?.005*v*v:0)
  const braking=this.pressure*Math.max(0,13.5-resistance)
  const scrub=Math.max(0,Math.abs(this.side)-5)*2.1
  const ax=Math.min(drive-scrub-braking-resistance,(cap-v)*2)
  this.v=clamp(v+ax*dt,0,speedLimit)
  this.ax=(this.v-v)/dt
  // Positive acceleration unloads the front. Suspension settles over ~0.2 s.
  const transfer=clamp(this.ax*c.cg/(9.81*c.wheelbase),-.17,.14)
  this.frontLoad=mix(this.frontLoad,c.front-transfer,1-Math.exp(-dt*9))
  // Steering and braking share a grip budget. Route following cancels part
  // of the centripetal demand so short key presses can steer a tight bend.
  // Arcade ABS assist retains steering authority under heavy braking.
  this.lift=mix(this.lift??(1-gas),1-gas,1-Math.exp(-dt*10))
  const lift=this.lift
  const reserve=mix(Math.sqrt(1-Math.min(.95,Math.abs(this.ax)/c.grip)**2),1.1,lift)
  const budget=c.grip*(this.off?.76:1)*reserve
  const frontBite=1+1.12*(this.frontLoad-c.front)
  const outward=q(this.s).curvature*v*v
  // Assistance and lateral damping must also fit inside the tyre budget.
  const requested=this.steer*14*frontBite*v*v/(v*v+65)
  // Recover on straights without automatically following a hairpin.
  const curve=clamp((Math.abs(q(this.s).curvature)-.002)/.016,0,1)
  const neutral=1-clamp(Math.abs(this.steer)*4,0,1)
  const damping=1.85+Math.max(0,18-v)*.32
  const assist=outward*mix(.64+.29*lift,.31+.31*(1-neutral),curve)
  // Limit excess inward acceleration on a held key, keeping the grip limit intact.
  const inside=requested*outward>0
  const limit=Math.abs(outward-assist)+.95
  const ease=inside?clamp(curve*3,0,1)*clamp((21-v)/5,0,1):0
  // Let a committed turn unwind briefly after release, never across an S bend.
  const bendSign=Math.sign(outward)
  if(!curve || this.turnCarry*bendSign<0 || dir*bendSign<0)this.turnCarry=0
  if(curve && dir*bendSign>0)
   this.turnCarry=mix(this.turnCarry,dir,1-Math.exp(-dt*4))
  else this.turnCarry*=Math.exp(-dt*1.35)
  const carry=dir===0?neutral*Math.abs(this.turnCarry)*curve:0
  const wheel=mix(mix(requested,clamp(requested,-limit,limit),ease),outward-assist,carry)
  const demand=wheel+assist-damping*this.side
  const lateral=clamp(demand,-budget,budget)
  const drift=clamp((Math.abs(this.side)-1)/4,0,1)
  this.slip=drift*clamp((Math.max(Math.abs(outward),Math.abs(demand))-budget*.78)/4,0,1)
  if(lift)this.side*=Math.exp(-dt*lift*(this.side*outward<0?5.8-4.8*curve:1.9))
  const gripLeft=clamp((budget*1.2-Math.abs(outward))/(budget*.2),0,1)
  const settle=neutral*gripLeft*(1-curve)
  this.side*=Math.exp(-dt*settle*7)
  const maxSide=Math.min(this.v*.48,11.2)
  this.side=clamp(this.side+(lateral-outward)*dt,-maxSide,maxSide)
  this.x+=this.side*dt
  const heading=Math.atan2(this.side,Math.max(v,9))*180/Math.PI
  const turnIn=this.steer*frontBite*10*Math.min(1,v/18)
  this.yawRate*=Math.exp(-dt*5)
  const aiming=clamp(heading+turnIn,-28,28)
  this.yaw=mix(this.yaw,aiming,1-Math.exp(-dt*9))+this.yawRate*dt
  this.suspension(dt,lateral*(1-settle))
  this.barrier(dt)
  const old=this.s
  const forward=forwardSpeed(this)
  this.s+=forward*dt
  for(const pad of this.pads)if(!pad.used && old<=pad.s && this.s>pad.s && Math.abs(this.x-pad.x)<1.63){
   pad.used=true
   this.fuel=Math.min(100,this.fuel+28)
   this.kick=1.05
   this.tell('BOOST +28')
  }
  return forward
 }
 step(dt,dir,brake,boost,throttle=false){
  if(this.done)return
  this.time+=dt
  if(this.tick++%6===0)for(const r of this.rivals)if(!r.time)r.decide(this.field)
  const forward=this.drive(dt,dir,brake,boost,throttle)
  for(const r of this.rivals){
   if(r.time)continue
   const speed=r.drive(dt,r.wheel,r.stop,r.turbo,r.gas)
   if(r.s>=this.finish)r.time=this.time-(r.s-this.finish)/Math.max(1,speed)
  }
  for(let i=0;i<this.field.length;i++){
   const a=this.field[i]
   if(a.s>=this.finish)continue
   for(let j=i+1;j<this.field.length;j++){
    const b=this.field[j]
    if(b.s<this.finish)this.contact(a,b)
   }
  }
  for(const a of this.field)for(const b of this.field){
   if(a.s<b.s)a.behind.add(b.id)
   if(a===b||a.s<=b.s||a.passes.has(b.id)||!a.behind.has(b.id))continue
   a.passes.add(b.id)
   a.fuel=Math.min(100,a.fuel+12)
   if(!a.kick)a.tell('PASS +12',.72)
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
