// Run the same classic scripts as the browser, with no dependencies.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const source = ['tracks.js', 'race.js'].map(f => fs.readFileSync(path.join(__dirname,f),'utf8')).join('\n')
const Race = vm.runInNewContext(source+'\nRace')
for (let track=0; track<4; track++) for(let car=0; car<2; car++){
 const r=new Race(track,car)
 assert.equal(r.rivals.length,4)
 assert.equal(r.rank,5)
 let dir=0
 for(let n=0; n<120*240 && !r.done; n++){
  if(n%12===0){
   const pad=r.pads.find(p=>p.s>r.s)
   const aim=pad && pad.s-r.s<46 ? pad.x : 0
   const error=aim-r.x-r.side*.21+r.route.point(r.s+7).bend*1.11
   dir=Math.abs(error)>.46?Math.sign(error):0
  }
  r.step(1/120,dir,false,r.fuel>70||n%575<135,true)
  assert.ok(Math.abs(r.x)<=7.54-r.car.halfWidth+1e-6 && r.v>=0 && r.v<=72.01)
  assert.ok(r.fuel>=0 && r.fuel<=100 && r.rank>=1 && r.rank<=5)
 }
 assert.ok(r.done && r.lap===2 && r.s===r.finish)
 assert.ok(r.pads.some(p=>p.used))
 // Also check the fuel and boost effect on a direct crossing.
 const crossing=new Race(track,car),pad=crossing.pads[0]
 Object.assign(crossing,{s:pad.s-.05,x:pad.x,v:25,rivals:[]})
 crossing.step(1/120,0,false,false,true)
 assert.ok(pad.used && crossing.kick>0 && crossing.fuel>95)
 assert.equal(r.rank,1+r.rivals.filter(a=>a.time<r.time).length)
 const time=r.time
 r.step(1/120,1,false,true)
 assert.equal(r.time,time)
 console.log('OK',track+1,car?'T74':'MF10',r.time.toFixed(3),'s',r.rank+'/5')
}
const last=new Race(0,0)
for(let i=0;i<60000&&!last.done;i++)last.step(1/120,0,false,false,true)
assert.ok(last.done && last.rank===5)
console.log('OK: no steering, last place')

for(const model of [0,1]){
 const advance=(r,seconds,gas,brake=false,dir=0,boost=false)=>{
  for(let i=0;i<seconds*120;i++)r.step(1/120,dir,brake,boost,gas)
 }
 const parked=new Race(0,model)
 advance(parked,1,false,false,1)
 assert.equal(parked.v,0)
 assert.equal(parked.s,0)
 assert.equal(parked.x,0)
 const [gas,coast,brake]=[0,1,2].map(()=>{
  const r=new Race(0,model)
  r.rivals=[]
  r.v=40
  return r
 })
 advance(gas,1,true)
 advance(coast,1,false)
 advance(brake,1,true,true)
 assert.ok(gas.v>40 && 40>coast.v && coast.v>brake.v && brake.v>0)
 assert.ok(gas.frontLoad<coast.frontLoad && coast.frontLoad<brake.frontLoad)
 console.log('144 km/h after 1s, gas / lift / brake:',[gas,coast,brake].map(r=>(r.v*3.6).toFixed(1)))
 advance(brake,5,true,true)
 assert.equal(brake.v,0)
 const held=new Race(0,model),lift=new Race(0,model)
 for(const r of [held,lift]){
  r.v=34
  r.rivals=[]
  const corner=r.route.path.find(p=>p.bend>.73)
  r.s=corner.s
  advance(r,.9,r===held,false,.34)
 }
 assert.ok(lift.x>held.x && lift.frontLoad>held.frontLoad)
 console.log('corner offset, gas / lift (m):',held.x.toFixed(2),lift.x.toFixed(2))
 lift.kick=1
 const before=lift.v
 advance(lift,.2,false,false,0,true)
 assert.ok(!lift.power && lift.v<before)
 advance(lift,20,false)
 assert.equal(lift.v,0)
}

const tick=1/120
for(const car of [0,1]){
 const r=new Race(0,car)
 r.rivals=[]
 r.route={point:()=>({bend:0,curvature:0,y:0})}
 r.v=44
 let previous=0,largest=0
 for(let i=0;i<54;i++){
  r.step(tick,1,false,false,true)
  largest=Math.max(largest,Math.abs(r.yaw-previous))
  previous=r.yaw
 }
 assert.ok(largest<1 && r.yaw>8 && r.roll>.025)
 const roll=r.roll
 for(let i=0;i<170;i++)r.step(tick,0,true,false,false)
 assert.ok(r.pitch>.028 && Math.abs(r.roll)<roll*.2)
 console.log('steering step, roll, dive (degrees)',[largest,roll*180/Math.PI,r.pitch*180/Math.PI].map(n=>n.toFixed(2)))
}
for(const model of [0,1])for(const sign of [-1,1]){
 const atWall=(v,normal,yaw=0)=>{
  const r=new Race(0,model)
  r.rivals=[]
  r.route={point:()=>({bend:0,curvature:0,y:0})}
  Object.assign(r,{x:sign*(7.54-r.car.halfWidth),v,side:sign*normal,yaw:sign*yaw})
  r.step(tick,0,false,false,true)
  return r
 }
 const graze=atWall(49,1.2),bump=atWall(49,5),hard=atWall(49,11)
 assert.ok(graze.v>48 && graze.v>bump.v && bump.v>hard.v)
 assert.ok(graze.side*sign<0 && Math.abs(graze.side)<.11)
 assert.ok(!graze.crashes && !bump.crashes && hard.crashes===1)
 assert.ok(!hard.crash && hard.throttle && !hard.shield)
 assert.ok(atWall(40,6,12).wallTurn*sign<0 && atWall(40,6,-12).wallTurn*sign>0)
 assert.ok(!atWall(14,6).crashes)
 for(let i=0;i<90;i++)hard.step(tick,-sign,true,false)
 assert.ok(hard.brake && Math.abs(hard.x)<5.6 && hard.v<33 && hard.crashes===1)
 for(let i=0;i<240;i++)graze.step(tick,sign,false,false,true)
 assert.ok(!graze.crashes && graze.v<43 && graze.v>20)
}
console.log('OK: both rails, glancing blow, sustained rub, front/rear, hard hit and immediate controls')
const hit=new Race(0,0)
hit.v=48
hit.rivals=[{...hit.rivals[0],s:4,v:30,x:0}]
hit.step(tick,0,false,false,true)
assert.ok(hit.crashes===1 && hit.crash>1 && hit.v<20 && !hit.power)
for(let n=0;n<56;n++)hit.step(tick,1,false,true,true)
assert.ok(Math.abs(hit.yaw)>120 && !hit.throttle && !hit.power)
for(let n=0;n<100;n++)hit.step(tick,0,false,false,true)
assert.ok(hit.crashes===1 && hit.shield>0 && !hit.crash && hit.throttle && Math.abs(hit.x)<5.55)
const recoverySpeed=hit.v
for(let n=0;n<135;n++)hit.step(tick,0,false,false,true)
assert.ok(hit.shield===0 && hit.v>recoverySpeed)
function contact(gap,speed,side=0,lane=0,otherSide=0){
 const r=new Race(0,1)
 r.v=50;r.side=side
 r.rivals=[{...r.rivals[0],s:gap,v:speed,x:lane,side:otherSide}]
 r.step(tick,0,false,false,true)
 return r.crashes
}
assert.equal(contact(4,32),1)
assert.equal(contact(3.9,47),0)
assert.equal(contact(-3.85,66),0)
assert.equal(contact(1,48,8,1.7,-1),1)
const chase=new Race(0,0)
chase.s=200;chase.v=49
const leader=chase.rivals[0]
leader.s=160;leader.v=52
for(let n=0;n<160;n++)chase.step(tick,0,false,false,true)
assert.ok(leader.v>0 && leader.s>160)
console.log('OK: hard impact, sideswipe, minor contact, spin, recovery and pursuit')

for(const model of [0,1]){
 const trial=kmh=>{
  const r=new Race(0,model)
  r.rivals=[]
  r.route={point:()=>({bend:.86,curvature:.01,y:0})}
  r.v=kmh/3.6
  for(let n=0;n<150;n++)r.step(tick,1,false,false,true)
  return r
 }
 const fast=trial(190),slow=trial(100)
 assert.equal(fast.crashes,1)
 assert.equal(slow.crashes,0)
 console.log('100 m radius, 190 / 100 km/h crashes:',fast.crashes,slow.crashes)
}

for(const model of [0,1]){
 const recover=brake=>{
  const r=new Race(0,model)
  r.rivals=[]
  r.route={point:()=>({bend:.86,curvature:.01,y:0})}
  r.v=39;r.side=-3;r.x=-2
  for(let n=0;n<120;n++)r.step(tick,1,brake,false,!brake)
  return r
 }
 const saved=recover(true)
 assert.equal(saved.crashes,0)
 assert.ok(Math.abs(saved.x)<4 && saved.v<28)
 assert.equal(recover(false).crashes,1)
 console.log('Recovered from 140 km/h slide, offset (m)',saved.x.toFixed(2))
}
const paceAt=gap=>{
 const r=new Race(0,0),leader=r.rivals[0]
 r.rivals=[leader]
 leader.s=200;r.s=200-gap
 leader.v=30
 r.opponent(leader,0,1,()=>({bend:0,pace:34}))
 return leader.v
}
assert.ok(paceAt(100)<paceAt(15)&&paceAt(15)<paceAt(-40))
