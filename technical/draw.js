'use strict'
const $=id=>document.getElementById(id)
const screenCanvas=$('screen'), ctx=screenCanvas.getContext('2d',{alpha:false})
let W,H,vertical,controls,pixelRatio,renderScale=1
const cars=[], art=[]
const loadImage=url=>{
 const im=new Image()
 im.src='../assets/'+url+'.webp?v=1.1.0'
 art.push(im.decode())
 return im
}
for(let i=0;i<7;i++)cars.push(loadImage('car'+i))
const sea=loadImage('sea')
function resize(){
 W=innerWidth
 H=innerHeight
 vertical=H>W
 controls=matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0 || vertical
 pixelRatio=Math.min(devicePixelRatio,2,Math.sqrt(2050000/(W*H)))*renderScale
 screenCanvas.width=Math.round(W*pixelRatio)
 screenCanvas.height=Math.round(H*pixelRatio)
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0)
}
resize()
const tau=Math.PI*2
function poly(c,color,...xy){
 c.fillStyle=color
 c.beginPath()
 c.moveTo(xy[0],xy[1])
 for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
 c.fill()
}
function rect(x,y,w,h,col){
 ctx.fillStyle=col
 ctx.fillRect(x,y,w,h)
}
function ellipse(c,x,y,w,h,col){
 c.fillStyle=col
 c.beginPath()
 c.ellipse(x,y,w,h,0,0,tau)
 c.fill()
}
function text(str,x,y,size,col='#fff',align='center',style='italic 900',font='Arial'){
 ctx.fillStyle=col
 ctx.textAlign=align
 ctx.font=style+' '+size+'px '+font+',sans-serif'
 ctx.fillText(str,x,y)
}
function shape(w,h,fn){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 fn(el.getContext('2d'))
 return el
}
// Roadside silhouettes are rasterized only once.
const palm=shape(480,700,c=>{
 poly(c,'#392e3b',206,700,235,480,241,335,222,171,239,163,266,326,265,490,249,700)
 for(let i=0;i<39;i++){
  const y=170+i*14,x=224+18*Math.sin(i*.09)
  poly(c,i%3?'#886044':'#ae8253',x,y,x+11+i*.28,y+2,x+8+i*.25,y+14,x+1,y+10)
 }
 for(let i=0;i<17;i++){
  const d=i%2?1:-1,a=i/17,dx=(120+99*Math.sin(2.2*a))*d,dy=370*a-135
  const col=['#184740','#006646','#027c4a','#084e42','#23793d','#42932d'][i%6]
  const px=t=>231+dx*t, py=t=>175+dy*t-(250-a*80)*t*(1-t)
  for(let j=0;j<32;j++){
   const t=j/32,l=Math.sin(Math.PI*t)*(.72+.28*Math.cos(j*12))*(59+15*a)
   const x=px(t),y=py(t),xx=px(t+.052),yy=py(t+.052)
   poly(c,col,x,y,xx,yy,x+d*(20+a*13),y+l,x+d*7,y+l*.61)
   poly(c,j%6?'#399039':'#8ebb37',x,y,xx,yy,x+d*6,y-l*.23)
  }
 }
})
const bushes=shape(480,245,c=>{
 let seed=47
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<580;i++){
  let x=32+rand()*416,y=74+rand()*195-30*Math.sin(x/140)+18*Math.sin(x/52)
  for(const [dx,dy,k,col] of [[0,0,37,'#054839'],[-5,-9,27,'#006742'],[-12,-23,15,'#227f34'],[-16,-32,6,'#83b43e']])
   ellipse(c,x+dx,y+dy,k*(.55+.45*rand()),k*.75,col)
 }
})
const trees=[null,...[1,2,3].map(id=>shape(210,280,c=>{
 let seed=85
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const colors=[null,['#194a39','#336b42','#5a903e','#91b649'],['#722f30','#b64827','#df7125','#ffb83e'],['#103c39','#145444','#227454','#51955b']][id]
 poly(c,'#463134',96,280,105,51,114,280)
 for(let i=0;i<105;i++){
  const a=rand()*tau,d=Math.sqrt(rand()),y=120+Math.sin(a)*d*90
  const x=105+Math.cos(a)*d*(id===3?y*.35:76)
  for(let j=0;j<4;j++){
   const size=26-5*j
   ellipse(c,x-j*3,y-j*5,size,size*.85,colors[j])
  }
 }
})) ]
let skyIndex=-1, cachedSky
function getSky(id){
 if(id===0)return sea
 if(skyIndex===id)return cachedSky
 skyIndex=id
 // A single cached panorama per venue, offset by the current heading.
 cachedSky=shape(2400,800,c=>{
  let seed=id*238
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const sky=c.createLinearGradient(0,0,0,660)
  sky.addColorStop(0,['','#176dbe','#384992','#2977a4'][id])
  sky.addColorStop(.78,['','#91ddfa','#ffa989','#bbecf1'][id])
  sky.addColorStop(1,['','#fffbe4','#ffe1a1','#fffcde'][id])
  c.fillStyle=sky;c.fillRect(0,0,2400,800)
  if(id===2)ellipse(c,1170,462,61,61,'#fff6bd')
  for(let i=0;i<65;i++){
   const x=rand()*2400,y=190+rand()*330
   for(let j=0;j<8;j++)ellipse(c,x+rand()*170,y-rand()*23,20+rand()*64,5+rand()*14,'#fff9ed32')
  }
  for(let n=0;n<3;n++){
   const colors=[null,['#84afc4','#709aa7','#58868c'],['#b18194','#785f83','#4c5476'],['#8ebca8','#679486','#407969']][id]
   c.fillStyle=colors[n];c.beginPath();c.moveTo(0,690)
   for(let x=0;x<=2400;x+=5){
    const peaks=id===1?96*Math.exp(-(((x-960)/126)**2))+82*Math.exp(-(((x-1110)/102)**2)):0
    const h=(1-.3*n)*(peaks+[0,18,127,70][id]*(1+.38*Math.sin(x/92+n)+.2*Math.sin(x/32)))
    c.lineTo(x,622+n*9-h-rand()*6)
   }
   c.lineTo(2400,690);c.fill()
  }
  c.fillStyle=['','#8da65a','#ac744d','#62a34f'][id];c.fillRect(0,655,2400,145)
  for(let x=0;x<2400;x+=7){
   const h=14+rand()*(id===1?13:32)
   const col=['','#376950','#713f45','#1f5c46'][id]
   ellipse(c,x,654-h/2,10,h/2+6,col)
   if(id===1 && x%84===0){
    c.fillStyle='#e5e7de';c.fillRect(x,620,80,35)
    c.fillStyle='#4f6c82';c.fillRect(x,623,80,9)
    c.fillStyle='#195597';c.fillRect(x,638,80,4)
   }
  }
 })
 return cachedSky
}
// Lamp centres measured in each rear view, relative to the road anchor.
const lamps=[
 [[-70,-40,70,-40],[-90,-42,49,-39],[-112,-45,22,-38],[-136,-47,-9,-36],[-154,-50,-49,-35]],
 [[-69,-32,69,-32],[-89,-34,47,-30],[-112,-36,23,-29],[-133,-39,-9,-26],[-154,-42,-49,-25]]
]
function sprite(id,angle,x,y,scale,brake){
 const k=clamp(Math.round(Math.abs(angle)/6),0,4)
 const size=cars[id].width/3,w=scale*4
 ctx.save()
 ctx.translate(x,y)
 // The source camera sits behind the right flank at positive azimuth.
 if(angle< -3)ctx.scale(-1,1)
 // Every view includes its projected underbody and four contact shadows.
 // Frame y=.91 is the shared ground datum, not the bottom of the exhaust.
 ctx.drawImage(cars[id],k%3*size,Math.floor(k/3)*size,size,size,-w/2,-w*.91,w,w)
 if(brake)for(let side of [0,2]){
  const lamp=lamps[id%2][k],sx=w*lamp[side]/376,sy=w*lamp[side+1]/376
  let grad=ctx.createRadialGradient(sx,sy,0,sx,sy,.059*w)
  grad.addColorStop(0,'#fffeca');grad.addColorStop(.21,'#ff3724');grad.addColorStop(1,'#ff000000')
  ellipse(ctx,sx,sy,.09*w,.078*w,grad)
 }
 ctx.restore()
}
function board(x,y,u,word,col){
 rect(x-1.95*u,y-u*1.8,.14*u,1.8*u,'#263c55')
 rect(x+1.81*u,y-u*1.8,.14*u,1.8*u,'#263c55')
 rect(x-2.5*u,y-2.3*u,5*u,1.66*u,'#fff')
 rect(x-2.43*u,y-2.23*u,4.86*u,1.52*u,col)
 text(word,x,y-u*1.18,u*.8)
}
function gate(p,bridge,label='COAST SPRINT'){
 const {x,y,u}=p
 const color=bridge?'#ed3d25':'#0b2350'
 for(const sign of [-1,1]){
  const left=x+(7.55*sign-.32)*u
  rect(left,y-u*(bridge?12:7.5),u*.64,u*(bridge?12:7.5),color)
  rect(left,y-u*(bridge?12:7.5),u*.16,u*(bridge?12:7.5),bridge?'#ff9675':'#688294')
  if(bridge)poly(ctx,color,left,y-u*4,left,y-u*7,x+sign*4*u,y-8*u,x+sign*4*u,y-u*7)
 }
 if(bridge){
  for(const n of [7.7,10.45])rect(x-7.55*u,y-n*u,15.1*u,.66*u,color)
 }else{
  rect(x-7.9*u,y-u*7.5,15.8*u,1.95*u,color)
  rect(x-7.9*u,y-5.6*u,15.8*u,.11*u,'#ffce25')
  for(let k=0;k<5;k++)for(let j=0;j<4;j++)for(let a of [-1,1])
   if((k+j)%2)rect(x+(5.4+k*.49)*a*u,y-(7.5-j*.49)*u,.49*u*a,.49*u,'white')
  text(label,x,y-6.13*u,1.28*u)
 }
}
function background(r,horizon){
 const img=getSky(r.course)
 const h=Math.max(H*.54,W*.39),w=h*3
 const x=(W-w)*(.5+.46*Math.sin(r.route.point(r.s).h))
 const y=horizon-h*.822
 rect(0,0,W,H,['#08cbdd','#16babb','#41bc85','#2479ab'][r.course])
 ctx.drawImage(img,x,y,w,h)
 if(r.course)return
 const seaLine=y+h*.92
 const grad=ctx.createLinearGradient(0,seaLine,0,H)
 grad.addColorStop(0,'#00989900')
 grad.addColorStop(.12,['#08cbdd','#16babb','#41bc85','#2479ab'][r.course])
 grad.addColorStop(1,'#025f91')
 rect(0,seaLine,W,H,grad)
}
// Rotate the same centreline used by the course map into the chase camera.
function drawRace(r,count){
 const q=r.route.point
 const pitch=r.pitch*.19
 const horizon=H*((vertical?.383:.405)-pitch),base=H*(vertical?.756:controls?.795:.831)
 const fast=clamp(r.v/speedLimit,0,1)
 const eye=6.45-fast*2.65
 const focus=Math.min(H*1.045,W*.89)*(eye/6.45)*(1-.08*fast-.055*r.glow)
 const cameraX=r.x*(vertical?.81:.705)+r.roll*1.3
 const here=r.route.sample(r.s)
 ctx.save()
 if(r.flash>0){
  const zoom=1+r.flash*.14
  ctx.translate((1-zoom)*W/2+Math.sin(r.time*145)*r.flash*Math.min(W*.055,r.debris?39:14),
    (1-zoom)*H/2+(r.debris?Math.sin(r.time*88)*r.flash*23:0))
  ctx.scale(zoom,zoom)
 }
 background(r,horizon)
 const sin=Math.sin(here.h),cos=Math.cos(here.h)
 const stride=3,first=Math.floor(r.s/stride)*stride-3
 function frameAt(s){
  const p=r.route.sample(s),dx=p.x-here.x,dz=p.z-here.z
  const theta=angle(p.h-here.h)
  return {s,d:s-r.s,bend:p.bend,theta,cs:Math.cos(theta),sn:Math.sin(theta),
   right:dx*cos+dz*sin-cameraX,depth:eye+dx*sin-dz*cos,
   height:(base-horizon)*eye-(p.y-here.y)*H*.22}
 }
 function edge(frame,x){
  const depth=frame.depth-frame.sn*x
  const inv=1/Math.max(1,depth),u=focus*inv
  return {x:W/2+(frame.right+frame.cs*x)*u,y:horizon+frame.height*inv,u,depth}
 }
 const row=[],obj=[]
 for(let n=0;n<94;n++){
  const f=frameAt(first+n*stride)
  if(n>3 && f.depth<1)break
  row.push(Object.assign(f,edge(f,0)))
 }
 const end=row.at(-1).d
 const project=(d,x=0)=>edge(frameAt(r.s+d),x)
 const add=(d,paint)=>{if(d>-2.3&&d<end&&d<262)obj.push({d,paint})}
 // Ground is independent of the ribbon so the infield stays visible through a U-turn.
 const ground=ctx.createLinearGradient(0,horizon-3,0,H)
 ground.addColorStop(0,['#77a957','#93bd5c','#e4af52','#5a9554'][r.course])
 ground.addColorStop(1,['#578f43','#668f3d','#b17b3f','#2c6739'][r.course])
 rect(0,horizon-3,W,H,ground)
 const railCols=['#eaf7ff','#91a4b6','#455373']
 const sideColors=[['#7ea536','#90b638'],['#509a48','#72aa43'],['#d79c35','#c98236'],['#3f784c','#436d52']][r.course]
 for(let n=row.length-2;n>=0;n--){
  const a=row[n],b=row[n+1],i=Math.round(a.s/stride)
  const band=(l,h,col)=>{
   const al=edge(a,l),ah=edge(a,h),bl=edge(b,l),bh=edge(b,h)
   poly(ctx,col,al.x,al.y,ah.x,ah.y,bh.x,bh.y,bl.x,bl.y)
   if(h-l>1){ctx.closePath();ctx.strokeStyle=col;ctx.lineWidth=.75;ctx.stroke()}
  }
  const bridge=!r.course&&mod(a.s,r.length)>525&&mod(a.s,r.length)<780
  const t=mod(Math.floor(i/2),2)
  if(bridge)band(-10,10,'#9aabba')
  if(!r.course&&!bridge)band(-11,-8,'#36bcca')
  band(-7.42,7.42,t?'#8994a2':'#909da9')
  band(-6.42,6.42,t?'#444f64':'#4b576d')
  for(const sign of [-1,1]){
   band(sign*6.03,sign*6.42,t?'#ff4438':'#fffbe7')
   band(sign*5.88,sign*6.03,'#f8fbff')
   band(sign*5.34,sign*5.88,'#232c4229')
   band(sign*3.63,sign*3.75,'#29394c3d')
   if(i%3===0)band(sign*6.6,sign*7.28,'#ffffff89')
   if(i%3===0)band(sign*1.98,sign*2.09,'#e2ebf3')
   const ra=edge(a,sign*railX),rb=edge(b,sign*railX)
   if(i%2===0)rect(ra.x,ra.y-ra.u*.84,ra.u*.14,ra.u*.84,'#374866')
   for(let m=0;m<3;m++){
    const h=.96-m*.165
    poly(ctx,bridge?['#ff8660','#d93423','#8b2322'][m]:railCols[m],ra.x,ra.y-ra.u*h,rb.x,rb.y-rb.u*h,rb.x,rb.y-rb.u*(h-.18)+.5,ra.x,ra.y-ra.u*(h-.18)+.5)
   }
   if(i%3===0 && a.d<85 && ra.depth>1){
    rect(ra.x-ra.u*.09,ra.y-ra.u*1.15,ra.u*.18,ra.u*.42,'#fff9eb')
    rect(ra.x-ra.u*.09,ra.y-ra.u*1.08,ra.u*.18,ra.u*.15,'#fa5429')
   }
   if(a.d<0 || a.d>230)continue
   const side=edge(a,sign*10.4)
   if(side.depth<1)continue
   const {x,y,u}=side
   if(bridge)continue
   const lapS=mod(a.s,r.length)
   if(r.course===1 && (lapS<106 || lapS>1970)){
    // Pit garages and a stepped grandstand on opposite sides of the straight.
    const face=(l,h,color)=>{
     const ax=x,bx=edge(b,sign*10.4).x
     poly(ctx,color,ax,y-l*u,bx,b.y-l*b.u,bx,b.y-h*b.u,ax,y-h*u)
    }
    if(sign>0){
     face(0,6.2,'#f6f4e9');face(.1,3.2,i%4?'#263f54':'#bac8d1')
     face(3.3,3.8,'#1555a5');face(4,5.45,i%3?'#42718c':'#264967');face(5.9,6.35,'#263649')
    }else{
     face(0,1.5,'#8b99a5')
     for(let j=0;j<8;j++)face(1.5+j*.39,1.9+j*.39,(j+i)%3?'#23659e':'#9bc4e1')
     face(6.5,6.95,'#e4edf2')
     if(i%4===0)rect(x,y-6.5*u,.14*u,6.5*u,'#5c7081')
    }
    continue
   }
   if(sign===1 && r.course===1 && lapS>=702 && lapS<705)add(a.d,()=>gate(a,false,'TSUKUBA'))
   if(r.course!==2&&sign===1&&i%3===0)add(a.d,()=>ctx.drawImage(bushes,x-u*2.7,y-u*2.55,u*8,u*2.65))
   if(i%11===(sign>0?2:7))add(a.d,()=>{
    const h=u*(8.2+Math.sin(i)*1.25)
    if(r.course){
     const tx=x
     ctx.drawImage(trees[r.course],tx-h*.375,y-h,h*.75,h)
    }else ctx.drawImage(palm,x-.35*h,y-h,h*.7,h)
   })
   if(Math.abs(a.bend)>.58&&Math.sign(a.bend)===-sign&&i%5===0){
    add(a.d,()=>{
     const xx=ra.x,y=ra.y,u=ra.u
     rect(xx-.08*u,y-u*1.9,u*.16,u*1.9,'#283b50')
     rect(xx-u*.85,y-u*2.85,1.7*u,1.68*u,'#101a32')
     const k=-sign*u
     poly(ctx,'#ffda14',xx-k*.6,y-u*2.72,xx+k*.04,y-u*2.72,xx+k*.67,y-u*2,xx+k*.04,y-u*1.29,xx-k*.6,y-u*1.29,xx+k*.06,y-u*2)
    })
   }else if(i%23===(sign>0?3:14))add(a.d,()=>board(x,y,u,sign>0?'SPRINT':'COAST',sign>0?'#e43c2a':'#1255ac'))
  }
  if(bridge&&i%20===0)add(a.d,()=>gate(a,true))
 }
 for(let lap=1;lap<=laps;lap++){
  const d=r.length*lap-r.s
  if(d>Math.min(end,265)||d< -4)continue
  for(let j=0;j<3;j++){
   const a=frameAt(r.s+d+j*.56),b=frameAt(r.s+d+(j+1)*.56)
   for(let k=-10;k<10;k++){
    const l=k*.599,h=l+.599,al=edge(a,l),ah=edge(a,h),bl=edge(b,l),bh=edge(b,h)
    poly(ctx,(k+j)%2?'white':'#101825',al.x,al.y,ah.x,ah.y,bh.x,bh.y,bl.x,bl.y)
   if(h-l>1){ctx.closePath();ctx.strokeStyle=col;ctx.lineWidth=.75;ctx.stroke()}
   }
  }
  add(d,()=>gate(project(d),false))
 }
 for(const pad of r.pads){
  const d=pad.s-r.s
  if(pad.used||d>Math.min(end,220)||d< -3)continue
  const patch=(color,...xy)=>{
   const coords=[]
   for(let i=0;i<xy.length;i+=2){
    const p=project(d+xy[i],pad.x+xy[i+1])
    coords.push(p.x,p.y)
   }
   poly(ctx,color,...coords)
  }
  patch('#00c7ff',-1,-1.55,6,-1.55,6,1.55,-1,1.55)
  for(let j=0;j<6;j+=2)patch('#e3ffff',j,-1.33,j+1.7,0,j,1.33,j,.72,j+.92,0,j,-.72)
 }
 for(const rival of r.rivals){
  const d=rival.s-r.s+(r.field && rival.time ? Math.max(0,r.time-rival.time)*rival.v : 0)
  add(d,()=>{
   const p=project(d,rival.x)
   if(p.depth<1)return
   const yaw=rival.yaw+frameAt(r.s+d).theta*57.3+(rival.x-r.x)*-21/(d+eye)
   ctx.globalAlpha=clamp((d+2)/2,0,1)
   if(rival.power)for(const side of [-1,1])
    ellipse(ctx,p.x+p.u*side*.56,p.y,p.u*.22,p.u*.09,'#5ff7ffcc')
   sprite(rival.id,yaw,p.x,p.y,p.u,rival.brake)
   if(rival.scrape>0 && rival.v>10 && d<65){
    const edge=p.x+p.u*rival.railSide*.88
    ctx.fillStyle='#ffda66'
    for(let n=0;n<7;n++){
     const t=mod(r.time*5+n*.37,1)
     rect(edge-rival.railSide*t*p.u*.42,p.y-p.u*(.12+.42*Math.sin(t*3+n*.26)),
       Math.max(1,p.u*.085),Math.max(1,p.u*.035),'#ffda66')
    }
   }
   ctx.globalAlpha=1
  })
 }
 obj.sort((a,b)=>b.d-a.d)
 for(const o of obj)o.paint()
 const playerX=W/2+(r.x-cameraX)*focus/eye
 const rush=Math.max(r.glow,.27*fast**3)
 if(rush>.02){
  for(let i=0;i<29;i++){
   const a=i*2.4,t=mod(r.s/31+i*.36,1),dx=Math.sin(a)*W,dy=Math.cos(a)*H
   const x=W*.5+dx*(.28+t*.52),y=horizon+dy*(.28+t*.52)
   poly(ctx,'rgba(220,252,255,'+(.48*t*rush)+')',x,y,x+dx*.13,y+dy*.13,x+dy*.003,y-dx*.003)
  }
  for(const side of [-1,1]){
   let x=playerX+side*focus/eye*.68
   const g=ctx.createLinearGradient(x,base-6,x,H)
   g.addColorStop(0,'rgba(34,233,255,'+r.glow+')');g.addColorStop(1,'#00bfff00')
   poly(ctx,g,x-15,base-7,x+15,base-7,x+side*80+40,H,x+side*80-40,H)
  }
 }
 const scale=focus/eye
 if(r.debris){
  debris(r,playerX,base,scale,false)
  if(r.hitDepth>0)debris(r,playerX,base,scale,true)
 }
 vehicleView(r,playerX,base,scale)
 if(r.debris && r.hitDepth<=0)debris(r,playerX,base,scale,true)
 if(r.off||r.flash>0){
  const left=r.x<0,grad=ctx.createLinearGradient(left?0:W,0,left?W*.2:W*.8,0)
  grad.addColorStop(0,'#ff4c2699');grad.addColorStop(1,'#ff4c2600');rect(0,0,W,H,grad)
 }
 ctx.restore()
 drawHud(r,count)
}
function debris(r,x,y,scale,front){
 const age=debrisDuration-r.debris
 x+=scale*r.hitSide
 y-=scale*(r.hitDepth+2)*.29
 ctx.save()
 if(!front){
  for(let i=0;i<24;i++){
   const t=age-i*.031
   if(t<0||t>.86)continue
   const dx=(Math.sin(i*4)*(.8+t*2.4)-r.hitSide*t*.9)*scale
   const size=(.23+t*.86)*scale
   const py=y-(.17+t*(.74+.46*Math.sin(i)))*scale
   const g=ctx.createRadialGradient(x+dx,py,0,x+dx,py,size)
   g.addColorStop(0,'rgba(236,239,247,'+.52*(1-t/.86)+')')
   g.addColorStop(1,'#a8b2bf00')
   ellipse(ctx,x+dx,py,size,size,g)
  }
 }else{
  ctx.lineCap='round'
  for(let i=0;i<32;i++){
   const t=age-(i%9)*.018
   if(t<0||t>.55)continue
   const vx=7*Math.sin(i*24.3),vy=1.6+4.6*Math.abs(Math.cos(i*3.7))
   const px=x+(t*vx)*scale,py=y-(.35+vy*t-9*t*t)*scale
   if(py>y+.16*scale)continue
   ctx.globalAlpha=1-t/.55;ctx.lineWidth=scale*.025
   ctx.strokeStyle=i%3?'#ffaf39':'#fff9be'
   ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+vx*scale*.033,py+(18*t-vy)*scale*.033);ctx.stroke()
  }
 }
 ctx.restore()
}
function drawHud(r,count){
 const unit=Math.min(W/1150,H/675)
 const s=vertical?Math.min(W/428,H/740):unit
 const pad=Math.max(W*.032,16)
 const grad=ctx.createLinearGradient(0,0,0,H*.28)
 grad.addColorStop(0,'#001332a8');grad.addColorStop(1,'#00133200')
 rect(0,0,W,H*.28,grad)
 const bottom=ctx.createLinearGradient(0,H,0,H*.76)
 bottom.addColorStop(0,'#010d22ce');bottom.addColorStop(1,'#031d4200')
 rect(0,H*.76,W,H*.24,bottom)
 ctx.save()
 ctx.translate(pad,H*.04);ctx.scale(s,s)
 ctx.shadowColor='#02204798';ctx.shadowBlur=4
 text('POS',0,14,15,'#fff','left')
 text(r.rank,0,68,61,'#ffdf28','left')
 text('/ 5',44,66,26,'#fff','left')
 rect(100,2,2,63,'#ffffff80')
 text('LAP',122,14,15,'white','left')
 text(r.lap+' / 2',120,56,33,'white','left')
 if(count<=0&&!r.done&&r.rivals.length){
  const lead=r.rank===1
  let gap=Infinity
  for(const rival of r.rivals){
   const d=(rival.s-r.s)*(lead?-1:1)
   if(d>=0)gap=Math.min(gap,d)
  }
  if(isFinite(gap)){
   const alert=lead&&gap<14
   poly(ctx,alert?'#ae2716ec':'#061c3fcc',0,80,171,80,164,106,-7,106)
   text(lead?'2位との差':'前の車まで',6,99,15,'white','left','bold')
   text(Math.round(gap)+' m',153,99,17,alert?'#fff175':'#96f4ff','right')
  }
 }
 ctx.restore()
 ctx.save()
 ctx.translate(vertical?W*.68:W/2,H*.04)
 ctx.scale(s,s)
 ctx.shadowColor='#03254a';ctx.shadowBlur=5
 text('TIME',0,14,14,'#a6f4ff')
 text(formatTime(r.time),0,49,vertical?23:30,'white','center','bold','monospace')
 ctx.restore()
 drawMap(r,count)
 const compact=controls
 const u=vertical?Math.min(W/440,1.28):s
 ctx.save()
 ctx.translate(compact?W/2:W-pad,H-(vertical?H*.166:25*u));ctx.scale(u,u)
 ctx.shadowColor='#00132f';ctx.shadowBlur=5
 text(Math.round(r.v*3.6),compact?22:-65,-3,compact?43:65,'white','right')
 text('km/h',compact?30:-54,-5,compact?15:20,'white','left')
 ctx.restore()
 ctx.save()
 ctx.translate(compact?W/2-112*u:pad,vertical?H*.875:H-u*(compact?88:31))
 ctx.scale(u,u)
 text('BOOST',0,0,17,'#fff','left')
 for(let i=0;i<15;i++){
  const x=71+i*10
  poly(ctx,i<r.fuel*.15?(r.power?'#ffdf23':'#3deaff'):'#b3c5d35c',x,0,x+7.5,0,x+12,-15,x+4.5,-15)
 }
 ctx.restore()
 ctx.save()
 ctx.shadowColor='#081932bb';ctx.shadowBlur=7
 const mid=vertical?.32:.29
 const next=r.route.point(r.s+r.v*.95)
 if(count<0&&!r.done&&r.v>next.pace+1){
  let apex=next
  for(let d=r.v*.95;d<145;d+=4){
   const p=r.route.point(r.s+d)
   if(p.corner>apex.corner+1.5)break
   if(p.corner<apex.corner)apex=p
  }
  const label=(apex.curvature>0?'右 ↱  ':'左 ↰  ')+Math.round(apex.corner*3.6)+' km/h'
  const warnX=vertical?W*.31:W*.5,warnY=vertical?Math.max(H*.19,H*.04+137*s):H*.185
  rect(warnX-95*s,warnY-23*s,190*s,33*s,'#bc281ce6')
  text(label,warnX,warnY,18*s,'white','center','900')
 }
 if(count>3){ctx.restore();return}
 if(count>-.7){
  const v=count>0?Math.ceil(count):'GO!'
  text(v,W/2,H*mid,Math.min(H*.153,W*.215),'#ffe337')
  if(count>0){
   text(tracks[r.course].name+'   /   2 LAPS',W/2,H*mid+30*s,19*s,'white','center','900')
   text(controls?'「加速」を長押し':'↑ / W でアクセル',W/2,H*mid+58*s,20*s,'#fff27a','center','900')
  }
 }else if(r.done){
  text('FINISH!',W/2,H*.33,Math.min(H*.125,W*.178),'#ffe12e')
 }else if(!r.throttle&&r.v<.4){
  text(controls?'「加速」を長押し':'↑ / W でアクセル',W/2,H*mid,24*s,'#ffe931','center','900')
 }else if(r.messageTime>0 && r.message==='壁に激突'){
  text(r.message,W/2,H*mid,24*s,'#ffad55','center','900')
 }else if(r.off){
  text('コースに戻ろう',W/2,H*mid,24*s,'#ffec78','center','900')
 }else if(r.messageTime>0){
  text(r.message,W/2,H*mid,30*s,r.message.includes('LAP')?'#ffde35':'#6ffaff')
 }
 ctx.restore()
}
const sections=[
 [[0,'ホーム直線'],[226,'防波堤ヘアピン'],[424,'海岸の左カーブ'],[532,'赤い橋'],[770,'高速右カーブ'],[1060,'Ｓ字入口'],[1190,'Ｓ字出口'],[1400,'左カーブ'],[1580,'最終コーナー'],[1850,'ホーム直線']],
 [[0,'ホーム直線'],[106,'第1コーナー'],[292,'Ｓ字'],[521,'第1ヘアピン'],[639,'短い直線'],[695,'ダンロップ'],[830,'80R'],[1096,'第2ヘアピン'],[1244,'バック直線'],[1650,'最終コーナー'],[1950,'ホーム直線']],
 [[0,'ホーム直線'],[41,'連続左カーブ'],[183,'右への切り返し'],[273,'右ヘアピン'],[381,'中間直線'],[455,'奥の右カーブ'],[638,'バック直線'],[815,'最終複合'],[947,'最終左カーブ']],
 [[0,'ホーム直線'],[57,'第1コーナー'],[128,'連続左カーブ'],[275,'Ｓ字'],[408,'右ヘアピン'],[560,'左への切り返し'],[655,'奥のヘアピン'],[770,'高速区間'],[925,'最終コーナー'],[1103,'ホーム直線']]
]
let mapBox
function sectionAt(r){
 return sections[r.course].findLast(item=>item[0]<=mod(r.s,r.length))[1]
}
function plotMap(c,r,large){
 const point=r.route.sample,me=point(r.s)
 c.save()
 c.lineCap=c.lineJoin='round'
 const path=(start,len,step,color,width)=>{
  c.beginPath()
  for(let i=0;i<=len;i+=step){
   const p=point(start+i)
   c.lineTo(p.mx,p.my)
  }
  if(len===r.length)c.closePath()
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 path(0,r.length,4,'#e0efff',large?1.9:2.5)
 path(r.s,Math.min(140,r.length*.1),2,'#24e7ff',large?3:3.8)
 const start=point(0)
 c.save();c.translate(start.mx,start.my);c.rotate(start.h)
 for(let i=0;i<8;i++){
  c.fillStyle=(i+Math.floor(i/4))%2?'white':'#051f38'
  c.fillRect(i%4*2-4,Math.floor(i/4)*2-2,2,2)
 }
 c.restore()
 for(const a of r.rivals){
  const p=point(a.s)
  ellipse(c,p.mx,p.my,large?2.1:3.3,large?2.1:3.3,'#07162b')
  ellipse(c,p.mx,p.my,large?1.6:2.45,large?1.6:2.45,'#ff6262')
 }
 c.translate(me.mx,me.my);c.rotate(me.h)
 if(large)c.scale(.7,.7)
 poly(c,'#031730',0,-9,7,7,0,4,-7,7)
 poly(c,'#ffdf27',0,-7,5,5,0,2,-5,5)
 c.restore()
}
function drawMap(r,count){
 const w=vertical?Math.min(W*.34,H*.22):Math.min(W*.21,H*.33,258)
 const x=W-w-Math.max(10,W*.024),y=vertical?Math.max(56,H*.108):Math.max(52,H*.04+45)
 const h=w*.88
 mapBox={x,y,w,h}
 ctx.save()
 ctx.translate(x,y)
 ctx.fillStyle='#041b37e0'
 ctx.beginPath();ctx.roundRect(0,0,w,h,10);ctx.fill()
 const font=Math.max(10,Math.min(17,w*.085))
 text(tracks[r.course].short+'　'+Math.floor(mod(r.s,r.length))+' m',w*.07,font+3,font,'#b9edff','left','bold')
 text('+',w*.91,font+3,font+3,'#fff')
 ctx.save()
 const k=(h-2*font-9)/110
 ctx.translate(w/2,h/2);ctx.scale(k,k);ctx.translate(-55,-55)
 plotMap(ctx,r,false)
 ctx.restore()
 text(sectionAt(r),w*.5,h-6,font,'#ffe564','center','bold')
 ctx.restore()
}
