const assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const Race=Function(['tracks','trial'].map(f=>fs.readFileSync(path.join(__dirname,f+'.js'),'utf8')).join('\n')+';return Race')()
for(let course=0;course<4;course++)for(let model=0;model<2;model++){
 const a=new Race(course,model),b=a.rivals.find(r=>r.model===model)
 b.s=b.x=0
 for(let n=0;n<2400;n++){
  const inputs=[1/120,Math.sin(n/97),n%400>340,n%300<75,n%400<300]
  a.drive(...inputs);b.drive(...inputs)
  for(const k of ['s','x','side','v','yaw','fuel','kick','crashes','steer','ax','pressure','slip'])assert.equal(a[k],b[k])
 }
 const race=new Race(course,model)
 let dir=0
 for(let n=0;n<36000&&!race.done;n++){
  const p=race.route.point(race.s+race.v*.25)
  if(n%12===0){
   const error=-race.x-race.side*.55+p.curvature*race.v*race.v*.18
   dir=Math.abs(error)>.28?Math.sign(error):0
  }
  race.step(1/120,dir,race.v>p.pace+.35,p.pace>46,race.v<p.pace)
  for(const r of race.field)assert.ok(r.v>=0&&r.v<=150/3.6&&r.fuel>=0&&r.fuel<=100&&Number.isFinite(r.x))
 }
 assert.ok(race.done&&race.rivals.every(r=>r.s>race.length*1.7))
 console.log(course,model,race.rank,race.time.toFixed(2))
}

const wall=new Race(0,0)
for(const car of wall.field){
 Object.assign(car,{x:6.8,v:40,side:10})
 car.barrier(1/120)
 assert.ok(car.railSide===1 && car.crashes===1 && car.v<40 && car.side<0)
}
