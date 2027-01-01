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
   const error=aim-r.x+r.route.point(r.s+7).bend*1.11
   dir=Math.abs(error)>.46?Math.sign(error):0
  }
  r.step(1/120,dir,false,r.fuel>70||n%575<135)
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
for(let i=0;i<24000&&!last.done;i++)last.step(1/120,0,false,false)
assert.ok(last.done && last.rank===7)
console.log('OK: no steering, last place')
