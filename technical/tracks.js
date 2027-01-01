// Coast GT のコース定義・等距離補間をブラウザ版に移植
// Hand-built courses in plan view. The start line is the first point.
// Distances and elevation profiles are game design values, not survey data.
const tracks=[
 {id:'fuji',name:'富士テクニカル',short:'富士',sign:'FUJI TECH',color:'#18262e',description:'防波堤ヘアピンから橋を渡り、左右の連続カーブへ',meters:2000,smooth:5,
 points:[[0,0],[0,-200],[0,-235],[10,-257],[34,-266],[55,-257],[67,-235],[67,-205],[65,-131],[72,-101],[100,-84],[147,-85],[180,-100],[205,-158],[248,-190],[315,-186],[365,-150],[374,-73],[354,-18],[295,32],[274,63],[277,95],[321,142],[335,175],[328,204],[302,221],[271,217],[240,184],[213,132],[189,118],[159,124],[139,145],[120,214],[92,247],[44,244],[10,214],[0,168]]},
 {id:'tsukuba',name:'筑波スタイル',short:'筑波',sign:'TSUKUBA  2000',color:'#174fa4',meters:2050,smooth:11,description:'2つのヘアピンから高速の最終コーナーへ',
 points:[[0,0],[-109,0],[-137,-5],[-152,-24],[-149,-50],[-130,-65],[-94,-65],[-38,-61],[-7,-62],[34,-75],[123,-74],[144,-82],[151,-100],[142,-119],[122,-124],[15,-119],[-9,-126],[-20,-153],[-27,-197],[-49,-225],[-96,-246],[-147,-252],[-221,-255],[-249,-266],[-253,-289],[-243,-309],[-216,-313],[-166,-296],[140,-165],[171,-143],[182,-110],[181,-69],[165,-32],[136,-9],[101,0]]},
 {id:'nikko',name:'日光スタイル',short:'日光',sign:'NIKKO  SPRINT',color:'#97311e',meters:1030,smooth:10,description:'低速の切り返しと奥の高速セクション',
 points:[[0,0],[-67,36],[-80,48],[-81,99],[-77,118],[-59,126],[-31,124],[-19,116],[-14,87],[-1,75],[55,72],[77,82],[125,124],[128,142],[87,170],[64,174],[-76,180],[-110,175],[-132,153],[-139,122],[-142,55],[-136,29],[-116,9],[136,-128],[157,-133],[172,-121],[178,-63],[170,-46],[152,-43],[129,-65],[113,-65]]},
 {id:'mobara',name:'茂原ツイン・東',short:'茂原',sign:'MOBARA  EAST',color:'#086458',meters:1170,smooth:8,description:'反時計回りの東コース。ヘアピンと連続する切り返し',
 points:[[0,0],[70,0],[91,7],[114,24],[138,24],[156,9],[158,-14],[145,-56],[128,-69],[109,-68],[82,-44],[63,-41],[36,-62],[15,-56],[-17,-31],[-41,-32],[-52,-50],[-46,-88],[-25,-107],[-4,-105],[23,-83],[44,-80],[98,-108],[119,-125],[114,-147],[94,-154],[31,-145],[0,-158],[-30,-155],[-92,-119],[-120,-97],[-129,-62],[-122,-25],[-101,-4],[-79,0]]}
]

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const mod=(a,b)=>(a%b+b)%b
const angle=a=>mod(a+Math.PI,2*Math.PI)-Math.PI
// Round the control polygon, then smooth on an equal-distance grid.
// This avoids false steering spikes where long straights meet short arcs.
function circuit({points,meters,smooth}){
 let loop=points
 for(let pass=0;pass<3;pass++)loop=loop.flatMap(([x,z],i)=>{
  const [a,b]=loop[(i+1)%loop.length]
  return [[.75*x+.25*a,.75*z+.25*b],[.25*x+.75*a,.25*z+.75*b]]
 })
 const n=loop.length,edges=loop.map(([x,z],i)=>Math.hypot(x-loop[(i+1)%n][0],z-loop[(i+1)%n][1]))
 const scale=meters/edges.reduce((s,v)=>s+v,0)
 let j=0,d=0
 const samples=Array.from({length:meters},(_,s)=>{
  while(d+edges[j]*scale<s)d+=edges[j++]*scale
  return loop[j].map((x,k)=>x*scale+(loop[(j+1)%n][k]-x)*(s-d)/edges[j])
 })
 let first=0
 samples.forEach(([x,z],i)=>{if(Math.hypot(x,z)<Math.hypot(...samples[first]))first=i})
 const kernel=Array.from({length:6*smooth+1},(_,i)=>Math.exp(-.5*(i/smooth-3)**2))
 const sum=kernel.reduce((a,b)=>a+b)
 const result=samples.map((_,i)=>[0,1].map(k=>kernel.reduce((v,w,t)=>v+w*samples[(meters+first+i+t-3*smooth)%meters][k],0)/sum))
 return result.map(([x,z])=>[x-result[0][0],z-result[0][1]])
}
function buildPath(track){
const points=track.meters?circuit(track):track.points
const divisions=track.meters?1:200
const dense=[]
for(let i=0;i<points.length;i++)for(let j=0;j<divisions;j++){
 const t=j/divisions, [x,z]=[0,1].map(k=>{
 const [a,b,c,d]=[-1,0,1,2].map(n=>points[mod(i+n,points.length)][k])
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))})
 let p=dense.at(-1)
 dense.push({x,z,s:p?p.s+Math.hypot(x-p.x,z-p.z):0})
}
const last=dense.at(-1)
const perimeter=last.s+Math.hypot(last.x,last.z),length=track.meters||perimeter
if(track.meters)for(const p of dense){p.x*=length/perimeter;p.z*=length/perimeter;p.s*=length/perimeter}
dense.push({x:0,z:0,s:length})
const N=track.meters||2048, step=length/N
let cursor=0
const path=Array.from({length:N},(_,i)=>{
 let s=i*step
 while(dense[cursor+1].s<s)cursor++
 let a=dense[cursor],b=dense[cursor+1],f=(s-a.s)/(b.s-a.s)
 const u=i/N*Math.PI*2
 const y=track.id==='motegi'?30*Math.sin(Math.PI*clamp((s-1350)/2820,0,1))**2:
  track.meters?(1-Math.cos(2*u))*.65:4.5-4.5*Math.cos(u*2)+2*Math.sin(3*u)
 return {x:mix(a.x,b.x,f),z:mix(a.z,b.z,f),y,s}
})

 // Arcade lateral acceleration uses a longer baseline than the full simulator.
 const at=i=>path[mod(i,N)]
 for(let i=0;i<N;i++){
  const a=at(i-12), b=at(i+12)
  path[i].h=Math.atan2(b.x-a.x,a.z-b.z)
 }
 for(let i=0;i<N;i++){
  const r=track.meters?19:27
  path[i].bend=clamp(angle(at(i+r).h-at(i-r).h)/(2*r*step)*86,-1.65,1.65)
 }
 // Signed curvature (1/m) and a braking envelope propagated upstream.
 for(let i=0;i<N;i++){
  const r=Math.round(13/step),p=path[i]
  p.curvature=angle(at(i+r).h-at(i-r).h)/(2*r*step)
  p.corner=Math.min(72,Math.sqrt(9.3/Math.max(.0001,Math.abs(p.curvature))))
  p.pace=p.corner
 }
 for(let i=2*N-1;i>=0;i--){
  const p=at(i)
  p.pace=Math.min(p.pace,Math.sqrt(at(i+1).pace**2+2*6.25*step))
 }
 const xs=path.map(p=>p.x),zs=path.map(p=>p.z)
 const x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(...xs)-x0,h=Math.max(...zs)-z0
 const scale=98/Math.max(w,h)
 for(const p of path){
  p.mx=55+(p.x-x0-w/2)*scale
  p.my=55+(p.z-z0-h/2)*scale
 }
 // Continuous sampling prevents one-metre camera jumps, including across the finish line.
 function sample(s){
  const i=Math.floor(s/step),t=s/step-i,a=at(i),b=at(i+1)
  return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t),
   h:a.h+angle(b.h-a.h)*t,bend:mix(a.bend,b.bend,t),mx:mix(a.mx,b.mx,t),my:mix(a.my,b.my,t)}
 }
 return {length,step,path,sample,point:s=>at(Math.floor(s/step))}
}
const routes=tracks.map(buildPath)
