'use strict'
// A small, depth-buffered renderer for the player's car. Only the car's
// bounding box is rasterized. Track and opponents stay on the 2D canvas.
const vehicleView=(()=>{
 const width=560,height=258,ppm=108,anchor=197
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const c=canvas.getContext('2d'),image=c.createImageData(width,height)
 const pixels=new Uint32Array(image.data.buffer),depth=new Float32Array(pixels.length)
 const models=[]
 function unpack({n,wheels,palette,data}){
  const raw=Uint8Array.from(atob(data),s=>s.charCodeAt(0)),view=new DataView(raw.buffer)
  const xyz=new Float32Array(6*n),material=new Int32Array(n)
  for(let i=0;i<n;i++){
   const base=i*10
   for(let j=0;j<3;j++){
    xyz[i*6+j]=view.getInt16(base+j*2,true)*.0001
    xyz[i*6+j+3]=view.getInt8(base+j+6)/127
   }
   material[i]=palette[raw[base+9]]
  }
  return {n,xyz,wheels,material,tri:new Uint16Array(raw.buffer,10*n),pos:new Float32Array(n*6)}
 }
 const byte=v=>v>255?255:v<0?0:v|0
 function raster(p,tri){
  for(let j=0;j<tri.length;j+=3){
   const a=6*tri[j],b=6*tri[j+1],d=6*tri[j+2]
   const x=p[a],y=p[a+1],x1=p[b],y1=p[b+1],x2=p[d],y2=p[d+1]
   const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y
   const det=dx*ey-dy*ex
   if(Math.abs(det)<.055)continue
   const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(width-1,Math.max(x,x1,x2)|0)
   const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(height-1,Math.max(y,y1,y2)|0)
   if(right<left||bottom<top)continue
   const du=ey/det,dv=-dy/det
   const z=p[a+2],dz=p[b+2]-z,ez=p[d+2]-z
   for(let py=top;py<=bottom;py++){
    let u=(left-x)*du-(py-y)*ex/det,v=(left-x)*dv+(py-y)*dx/det
    let ptr=py*width+left
    for(let px=left;px<=right;px++,u+=du,v+=dv,ptr++){
     if(u<-.0001||v<-.0001||u+v>1.0001)continue
     const inv=z+u*dz+v*ez
     if(depth[ptr]>=inv)continue
     depth[ptr]=inv
     const w=1-u-v
     const red=p[a+3]*w+p[b+3]*u+p[d+3]*v
     const green=p[a+4]*w+p[b+4]*u+p[d+4]*v
     const blue=p[a+5]*w+p[b+5]*u+p[d+5]*v
     pixels[ptr]=0xff000000|(blue<<16)|(green<<8)|red
    }
   }
  }
 }
 // The four shadows use the same unpitched centres as the tyre meshes.
 function blob(ctx,x,y,w,h,alpha){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h)
  const grad=ctx.createRadialGradient(0,0,0,0,0,1)
  grad.addColorStop(0,'rgba(2,6,15,'+alpha+')')
  grad.addColorStop(.68,'rgba(2,6,15,'+alpha*.74+')')
  grad.addColorStop(1,'rgba(2,6,15,0)')
  ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 function draw(r,x,y,scale,target){
  const ctx=target||screenCanvas.getContext("2d")
  const mesh=models[r.model]??(models[r.model]=unpack(bodies[r.model]))
  const {xyz,material,wheels,pos:p,tri,n}=mesh
  const yaw=r.yaw*Math.PI/180,sy=Math.sin(yaw),cy=Math.cos(yaw)
  const cr=Math.cos(r.roll),sr=Math.sin(r.roll),cp=Math.cos(r.pitch),sp=Math.sin(r.pitch)
  const wheelAngle=r.steer*.20,sw=Math.sin(wheelAngle),cw=Math.cos(wheelAngle)
  const spin=r.s/(r.model?.284:.32),cs=Math.cos(spin),ss=Math.sin(spin)
  let min=width,max=0,lo=height,hi=0
  // Local +Z is the tail. Only the sprung mass rotates about the roll centre.
  for(let i=0;i<n;i++){
   const base=i*6,code=material[i],part=code>>>28,kind=(code>>>24)&15
   let X=xyz[base],Y=xyz[base+1],Z=xyz[base+2]
   let nx=xyz[base+3],ny=xyz[base+4],nz=xyz[base+5]
   if(!part){
    const rx=X*cr-(Y-.34)*sr,ry=X*sr+(Y-.34)*cr
    X=rx;Y=.34+ry*cp+Z*sp;Z=Z*cp-ry*sp
    const u=nx*cr-ny*sr,v=nx*sr+ny*cr
    nx=u;ny=v*cp+nz*sp;nz=nz*cp-v*sp
   }else{
    const pivot=wheels[part-1]
    const ly=Y-pivot[1],lz=Z-pivot[2]
    Y=pivot[1]+ly*cs+lz*ss;Z=pivot[2]+lz*cs-ly*ss
    const q=ny*cs+nz*ss;nz=nz*cs-ny*ss;ny=q
    if(pivot[2]<0){
     const u=X-pivot[0],v=Z-pivot[2]
     X=pivot[0]+u*cw-v*sw;Z=pivot[2]+u*sw+v*cw
     const tx=nx*cw-nz*sw;nz=nx*sw+nz*cw;nx=tx
    }
   }
   const xx=X*cy-Z*sy,zz=X*sy+Z*cy
   const inv=1/(8-zz)
   const px=width*.5+ppm*8.28*xx*inv,py=anchor+ppm*8.28*((2.04-Y)*inv-2.04/6.82)
   min=Math.min(min,px);max=Math.max(max,px);lo=Math.min(lo,py);hi=Math.max(hi,py)
   p[base]=px;p[base+1]=py;p[base+2]=inv
   const nn=nx*cy-nz*sy
   nz=nx*sy+nz*cy;nx=nn
   if(nz+ny*.19-nx*xx*.12<0){nx=-nx;ny=-ny;nz=-nz}
   const sun=Math.max(0,-.52*nx+.76*ny+.39*nz)
   const shade=.53+.34*sun+.17*ny+.13*Math.min(1,Y*1.9)
   const band=2*(nz+ny*.18)*ny-.18
   let highlight=Math.max(0,1-Math.abs(band-.23)*3)
   highlight=highlight*highlight
   const shine=Math.max(0,-.31*nx+.514*ny+.797*nz)
   const s2=shine*shine,s4=s2*s2,s8=s4*s4,s16=s8*s8
   const spot=s16*s16*s8*s2
   let R=(code>>16)&255,G=(code>>8)&255,B=code&255
   if(kind===1){
    if(r.paint!=null){R=r.paint>>16;G=r.paint>>8&255;B=r.paint&255}
    const sky=highlight*79+spot*160+Math.max(0,ny)*28
    R=R*(shade+.11)+sky*.78;G=G*shade+sky*.97;B=B*shade+sky*1.14
   }else if(kind===3){
    const t=clamp(.42+ny*.53+.15*nx+(Y-.94)*1.4,0,1)
    R=8+42*t+highlight*45;G=20+65*t+highlight*60;B=34+101*t+highlight*65
   }else if(kind===2){
    R=r.brake?255:174*shade;G=r.brake?58:8;B=r.brake?23:14
   }else if(kind===4){
    R=23;G=30;B=42
   }else if(kind===5){
    const t=.31+.25*sun+.3*ny+.5*highlight+.5*spot
    R=R*t+8;G=G*t+13;B=B*t+22
   }else{
    R=R*shade;G=G*shade;B=B*shade+4
   }
   p[base+3]=byte(R);p[base+4]=byte(G);p[base+5]=byte(B)
  }
  pixels.fill(0);depth.fill(0)
  raster(p,tri)
  const left=Math.max(0,Math.floor(min)-1),top=Math.max(0,Math.floor(lo)-1)
  const w=Math.min(width,Math.ceil(max)+2)-left,h=Math.min(height,Math.ceil(hi)+2)-top
  c.putImageData(image,0,0,left-3,top-3,w+6,h+6)
  // Project a tapered shadow patch along the centreline and under each tyre.
  for(let j=-4;j<=4;j++){
   const z=j*.4,t=8.28*scale/(8-z*cy)
   blob(ctx,x-z*sy*t,y+2.04*(t-8.28*scale/6.82),t*.96,t*.22,.5)
  }
  for(const [a,,b] of wheels){
   const t=8.28*scale/(8-b*cy-a*sy)
   blob(ctx,x+(a*cy-b*sy)*t,y+2.04*(t-8.28*scale/6.82),.24*t,.082*t,.96)
  }
  const u=scale/ppm
  ctx.drawImage(canvas,left,top,w,h,x+(left-width/2)*u,y+(top-anchor)*u,w*u,h*u)
  if(r.brake && !r.crash && Math.abs(r.yaw)<45){
   for(const side of [-1,1]){
    const lx=(r.model?.553:.57)*side,ly=(r.model?.463:.543)-.34,lz=r.model?2:1.995
    const xx=lx*cr-ly*sr,yy=lx*sr+ly*cr
    const z=lz*cp-yy*sp,t=scale*8.28/(8-xx*sy-z*cy)
    const bx=x+(xx*cy-z*sy)*t,by=y+(1.70-yy*cp-lz*sp)*t-2.04*8.28*scale/6.82
    const g=ctx.createRadialGradient(bx,by,0,bx,by,.22*t)
    g.addColorStop(0,'#ffffbc');g.addColorStop(.28,'#ff1e0ceb');g.addColorStop(1,'#ff000000')
    ellipse(ctx,bx,by,.225*t,.225*t,g)
   }
  }
 }
 return draw
})()
