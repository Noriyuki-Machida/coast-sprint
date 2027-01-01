// Run the same classic scripts as the browser, with no dependencies.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const source = ['tracks.js', 'race.js'].map(f => fs.readFileSync(path.join(__dirname,f),'utf8')).join('\n')
const Race = vm.runInNewContext(source+'\nRace')
for (let track=0; track<4; track++) for(let car=0; car<2; car++){
 const r=new Race(track,car)
 let dir=0
 for(let n=0; n<120*180 && !r.done; n++){
  if(n%12===0){
   const pad=r.pads.find(p=>p.s>r.s)
   const aim=pad && pad.s-r.s<46 ? pad.x : 0
   const error=aim-r.x-r.side*.21+r.route.point(r.s+7).bend*1.11
   dir=Math.abs(error)>.46?Math.sign(error):0
  }
  r.step(1/120,dir,false,r.fuel>70||n%575<135,true)
  assert.ok(Math.abs(r.x)<=6.16 && r.v>=0 && r.v<=72.01)
  assert.ok(r.fuel>=0 && r.fuel<=100 && r.rank>=1 && r.rank<=7)
 }
 assert.ok(r.done && r.lap===2 && r.s===r.finish)
 assert.ok(r.pads.some(p=>p.used))
 assert.equal(r.rank,1+r.rivals.filter(a=>a.time<r.time).length)
 const time=r.time
 r.step(1/120,1,false,true)
 assert.equal(r.time,time)
 console.log('OK',track+1,car?'T74':'MF10',r.time.toFixed(3),'s',r.rank+'/7')
}
const last=new Race(0,0)
for(let i=0;i<30000&&!last.done;i++)last.step(1/120,0,false,false,true)
assert.ok(last.done && last.rank===7)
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
 advance(brake,4,true,true)
 assert.equal(brake.v,0)
 const held=new Race(0,model),lift=new Race(0,model)
 for(const r of [held,lift]){
  r.v=50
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
