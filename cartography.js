const $=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d'),surface=$('surface')
let W=0,H=0,ang=0,cam=[625,614,1],anim=0,labels=true,showPlots=true,showPOI=true,dragging=false
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
function line(c,ps,col,w){
 c.beginPath(); ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
 c.lineWidth=w;c.strokeStyle=col;c.stroke()
}
function dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill()}
// Keep parcel geometry in map coordinates so zooming never enlarges a raster plan.
const lite=typeof navigator!=='undefined'&&((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4)
const plotZoom=1.9
function numberZoom(key){
 return key.length>4?4:key[0]==='M'?3.2:plotZoom
}
const parcels=new Map(),shops=[],numbers=[],parkPaths=new Map()
function rounded(path,...args){
 if(path.roundRect)path.roundRect(...args)
 else path.rect(...args.slice(0,4))
}
function prepareVectors(){
 for(const [k,[x,y,f]] of Object.entries(plots)){
  numbers.push([k,plots[k]])
  if(f==='C'){shops.push([x,y]);continue}
  const vertical=f==='W'||f==='E',size=k[0]==='W'?14:k[0]==='A'?11:k[0]==='B'?7:9
  const w=vertical?size*1.26:size,h=vertical?size:size*1.26
  // Batch nearby plots into vector tiles. Only paint tiles in the viewport.
  const tx=Math.floor(x/100),ty=Math.floor(y/100),id=tx+ty*32
  if(!parcels.has(id))parcels.set(id,{x:tx*100+50,y:ty*100+50,bg:new Path2D(),a:new Path2D(),b:new Path2D()})
  const cell=parcels.get(id)
  cell.bg.rect(x-w/2,y-h/2,w,h)
  rounded((Math.round(13*x+17*y)%5<3?cell.a:cell.b),x-w/2+.45,y-h/2+.45,w-.9,h-.9,.75)
 }
}
function drawVectors(c,z){
 const radius=Math.hypot(W,H)/(2*z)+18
 c.lineCap='round';c.lineJoin='round'
 let seed=19,r=()=>((seed=seed*16807%2147483647)/2147483647)
 function tree(x,y,size=3){
  const tint=r()<.55?'#86caa1':'#a0d8ac'
  if(z<(lite?1.4:.53)||Math.abs(x-cam[0])>radius||Math.abs(y-cam[1])>radius)return
  dot(c,x+.3,y+.7,size,'#8fcca7');dot(c,x,y,size*.88,tint)
 }
 function park(d,x,y,w,h,n){
  if(!parkPaths.has(d))parkPaths.set(d,new Path2D(d))
  const path=parkPaths.get(d);c.fillStyle='#c3eacf';c.fill(path);c.save();c.clip(path)
  for(let i=0;i<n;i++)tree(x+r()*w,y+r()*h,r()*2.3+1.8)
  c.restore()
 }
 c.fillStyle='#e9eef3';c.beginPath();boundary.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill()
 // Parcel cells are an illustration. Printed centres and frontage are used for routing.
 const cos=Math.abs(Math.cos(ang)),sin=Math.abs(Math.sin(ang))
 const halfX=(W*cos+H*sin)/(2*z)+62,halfY=(H*cos+W*sin)/(2*z)+62
 for(const cell of parcels.values()){
  if(Math.abs(cell.x-cam[0])>halfX||Math.abs(cell.y-cam[1])>halfY)continue
  if(z>=.65){c.fillStyle='#f4f7fa';c.fill(cell.bg)}
  c.fillStyle='#dee5ed';c.fill(cell.a)
  c.fillStyle='#e3e9f0';c.fill(cell.b)
 }
 park('M465 258H514V319H465Z',465,258,49,61,14)
 park('M351 784H463V823H351Z',351,784,112,39,23)
 park('M208 210H305V245H208Z',208,210,97,35,11)
 park('M129 384H156V484H129Z',129,384,27,100,11)
 park('M351 852H369V872H334Z',334,852,35,20,6)
 park('M792 505H848V549H792Z',792,505,56,44,8)
 park('M467 346H491V379H467Z',467,346,24,33,4)
 park('M1270 606H1295V625H1270Z',1270,606,25,19,3)
 park('M1012 483Q1055 439 1104 437Q1222 435 1170 539Q1129 623 1153 708Q1170 762 1143 812L1144 462H1034Z',1012,437,177,375,94)
 park('M1200 412H1234V840H1147Q1193 764 1173 695Q1149 620 1199 529Q1225 475 1189 443Z',1150,412,84,428,111)
 c.fillStyle='#e4def1';c.fillRect(1171,605,42,65);c.fillRect(644,391,40,48)
 c.fillStyle='#dbe5f4';c.fillRect(572,538,65,66)
 dot(c,724,493,72,'#f6f3fa')
 for(const [x,y] of shops){
  c.save();c.translate(x,y);c.rotate(Math.atan2(y-493,x-724));c.fillStyle='#e9d9c7';c.fillRect(-4,-2,8,4);c.restore()
 }
 for(let pass=0;pass<2;pass++)for(let [one,maj,p] of roads){
  let w=maj===2?13:maj?10:8
  line(c,p,pass?'white':'#d7e0e9',w+(pass?0:1.4))
 }
 for(let [x,y,u,v] of [[166,493,268,493],[297,493,324,493],[356,493,633,493],[802,493,943,493],[358,838,1131,838],[724,221,724,380],[724,585,724,822]]){
  let len=Math.hypot(x-u,y-v)
  line(c,[[x,y],[u,v]],'#c1e6be',3)
  for(let i=5;i<len;i+=15)tree(...mix([x,y],[u,v],i/len),1.85)
 }
 dot(c,724,493,16,'#b8e6c5');dot(c,724,493,9,'#f6fff9');dot(c,724,493,7,'#96d5ef')
 for(let i=0;i<10;i++)tree(724+13*Math.cos(i*.628),493+13*Math.sin(i*.628),1.9)
}
function rot(x,y,a=ang){return [Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y]}
function screen(p){let [x,y]=rot(p[0]-cam[0],p[1]-cam[1]);return [W/2+x*cam[2],H/2+y*cam[2]]}
function world(x,y){let [u,v]=rot((x-W/2)/cam[2],(y-H/2)/cam[2],-ang);return [cam[0]+u,cam[1]+v]}
function to(next,instant=false){
 cancelAnimationFrame(anim)
 if(instant||reduce){cam=next;draw();return}
 let t=performance.now(),from=cam
 function tick(now){
  let p=Math.min(1,(now-t)/430)
  cam=next.map((v,i)=>v+(from[i]-v)*(1-p)**3);draw()
  if(p<1)anim=requestAnimationFrame(tick)
 }
 anim=requestAnimationFrame(tick)
}
// Decorative contours outside the service area. No geographic data or routable features.
let terrain,extent
function overview(){
 if(extent&&extent.w===W&&extent.h===H&&extent.a===ang)return extent
 const points=boundary.map(([x,y])=>rot(x,y))
 const axes=[0,1].map(i=>points.map(p=>p[i]))
 const ranges=axes.map(v=>[Math.min(...v),Math.max(...v)])
 const [[l,r],[t,b]]=ranges
 const z=Math.min((W-Math.min(120,W*.11))/(r-l),(H-Math.min(130,Math.max(H*.18,Math.min(60,H*.35))))/(b-t))
 return extent={w:W,h:H,a:ang,z,cx:(l+r)/2,cy:(t+b)/2,dx:r-l,dy:b-t}
}
function constrain(){
 const e=overview(),z=Math.max(e.z,cam[2])
 let [x,y]=rot(cam[0],cam[1])
 // Ease the view back to centre over the last part of the zoom range.
 const slack=1-e.z/z
 const bound=(n,mid,span,px)=>{
  const limit=Math.min(span/2,Math.max(0,(span-px/z)/2)+slack*px*.42/z)
  return mid+Math.max(-limit,Math.min(limit,n-mid))
 }
 cam=[...rot(bound(x,e.cx,e.dx,W),bound(y,e.cy,e.dy,H),-ang),z]
}
function backdrop(c,z){
 if(!terrain){
  const tile=document.createElement('canvas');tile.width=tile.height=lite?512:1024
  const g=tile.getContext('2d')
  if(!lite)g.scale(2,2);g.fillStyle='#deede8';g.fillRect(0,0,512,512)
  g.strokeStyle='#c0dcd4';g.lineWidth=.7
  const f=Math.PI/256
  for(let j=-6;j<39;j++){
   g.beginPath()
   for(let x=-4;x<=516;x+=4){
    let y=j*16
    let a=x*f+.56*Math.sin(y*f),b=y*f+.57*Math.sin(a*2)
    g.lineTo(x,y+39*Math.sin(a)+23*Math.cos(b+a)+11*Math.sin(2*a-b))
   }
   g.stroke()
  }
  terrain=ctx.createPattern(tile,'repeat')
 }
 const [u,v]=screen([710,545])
 const scale=(lite ? .92 : .46)*Math.pow(z/.6,.25)
 terrain.setTransform?.(new DOMMatrix().translate(u,v).scale(scale))
 c.fillStyle=terrain;c.fillRect(0,0,W,H)
 c.save();c.beginPath()
 boundary.forEach(p=>c.lineTo(...screen(p)));c.closePath()
 c.lineJoin='round';c.shadowBlur=lite?0:18;c.shadowColor='#254c5340';c.shadowOffsetY=5
 c.fillStyle='#fff';c.fill();c.shadowColor='transparent'
 c.strokeStyle='#75aca4';c.lineWidth=9;c.stroke()
 c.strokeStyle='white';c.lineWidth=6;c.stroke();c.restore()
}

function fit(instant=false){
 if(!W||!H)return
 if(!current||pick){
  const e=overview()
  return to([...rot(e.cx,e.cy,-ang),e.z],instant===true)
 }
 let points=current.path.concat([order.pin,origin()])
 let a=points.map(p=>rot(p[0],p[1])),xs=a.map(p=>p[0]),ys=a.map(p=>p[1])
 let l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
 let padY=Math.min(185,H*.61)
 let s=Math.max(.16,Math.min((W-Math.min(W*.33,255))/Math.max(1,r-l),(H-padY)/Math.max(1,b-t),W<570?2.45:2.62))
 let p=rot((l+r)/2+(W<520?8:12)/s,(t+b)/2-Math.min(H*.055,W<520?15:19)/s,-ang)
 to([...p,s],instant===true)
}
function zoom(r,x=W/2,y=H/2,instant=false){
 let p=world(x,y),s=Math.max(overview().z,Math.min(cam[2]*r,9)),[u,v]=rot((x-W/2)/s,(y-H/2)/s,-ang)
 to([p[0]-u,p[1]-v,s],instant)
}
function north(){ang=ang<-.5?0:-Math.atan2(.664,.748);fit()}
function resize(){
 const box=canvas.getBoundingClientRect()
 if(!box.width||!box.height)return
 const keep=W===box.width&&Math.abs(H-box.height)<110&&W>0
 W=box.width;H=box.height
 const d=Math.min(window.devicePixelRatio||1,lite?1.35:2,Math.sqrt((lite?900000:2600000)/(W*H)))
 const w=Math.round(W*d),h=Math.round(H*d)
 if(canvas.width===w&&canvas.height===h){draw();return}
 canvas.width=w;canvas.height=h
 ctx.setTransform(w/W,0,0,h/H,0,0);if(keep)draw();else fit(true)
}
function draw(){
 if(!W||!H)return
 constrain()
 let z=cam[2],c=ctx
 backdrop(c,z)
 c.save();c.translate(W/2,H/2);c.scale(z,z);c.rotate(ang);c.translate(-cam[0],-cam[1])
 drawVectors(c,z);c.restore()
 if(pick){c.setLineDash([5,5]);line(c,boundary.concat([boundary[0]]).map(screen),'#6990d9',1.7);c.setLineDash([])}
 let ends=[origin(),order.pin].filter(Boolean).map(screen)
 function label(x,y,txt,sz,color,weight=700,angle=0,kind=''){
  let p=screen([x,y]),[u,v]=p
  if(u<(kind?55:25)||u>W-(kind?60:30)||v<12||v>H-22||u>W-62&&v<210)return
  if(W<520&&z<.8&&angle)return

  if(W<520&&z<.38&&kind)return
  if(!pick&&ends.some(([a,b])=>Math.abs(u-a)<(kind?84:68)&&v>b-81&&v<b+(kind?94:25))&&!(W<520&&z<.38))return
  c.save();c.translate(u,v);c.rotate(angle);c.font=weight+' '+sz+'px Manrope, sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.strokeStyle='rgba(255,255,255,.92)';c.lineWidth=3;c.strokeText(txt,0,0);c.fillStyle=color;c.fillText(txt,0,0)
  if(kind){
   c.translate(0,-22);dot(c,0,0,12,'white');dot(c,0,0,10.5,color)
   c.fillStyle='white';c.strokeStyle='white';c.lineWidth=1.5
   if(kind==='park'){
    for(let j of [-3,3]){dot(c,j,j===3?-2:0,j===3?3.3:2.6,'white');c.fillRect(j-1,0,2,6)}
   }else if(kind==='mosque'){
    dot(c,0,0,4.2,'white');c.fillRect(-4,2,8,3);c.fillRect(-.6,-6,1.2,4);c.fillRect(-6,-3,1.2,8);c.fillRect(5,-3,1.2,8)
   }else{c.fillRect(-5,-1,10,6);line(c,[[-6,-3],[0,-6],[6,-3]],'white',2);c.fillStyle=color;c.fillRect(-1,2,2,4)}
  }
  c.restore()
 }
 if(labels&&z<=overview().z*1.15&&ang===0){
  let [x,y]=screen([716,207])
  if(y>45){
   c.save();c.textAlign='center';c.fillStyle='#416c68';c.font='800 12px Manrope,sans-serif';c.letterSpacing='2px'
   c.fillText('EDEN ORCHARD',x,y-23);c.restore()
  }
 }
 if(labels){
  if(z>.83)for(let [x,y,t,a] of [[494,838,100],[957,838,100],[497,493,80],[724,323,80,1],[724,727,80,1],[850,214,30],[1024,339,40],[567,661,50,1],[1206,309,40,1],[1115,677,40,1],[852,747,40,1],[789,300,40,1],[410,252,40],[407,431,40],[1180,560,70,1],[1262,653,40,1],[237,421,35,1],[433,634,46],[1035,691,40],[926,375,40,1]])label(x,y,t+' ft Road',Math.min(13,9+z),'#77879a',650,ang+(a?-Math.PI/2:0))
  if(!showPlots?z<3:z<plotZoom)for(let [x,y,t] of [[560,352,'Z'],[927,318,'Y'],[587,688,'W'],[1025,636,'X'],[395,653,'A'],[209,416,'B']]){
   if(z<.32&&t==='A')x=411
   label(x,y,z<.5?t:'BLOCK '+t,Math.min(18,12+z*2),'#6e8199',800)
  }
 }
 if(showPOI&&z>.5){
  for(let [x,y,t,k,color] of [[489,293,'Z Park','park','#288057'],[820,537,'Mosque','mosque','#158b7d'],[1208,713,'Eden Park','park','#288057'],[403,814,'W Park','park','#288057'],[328,848,'Main gate','gate','#577496'],[1193,637,'Community centre','building','#8074ad'],[724,493,'Main Market','building','#8074ad'],[479,372,'Mosque','mosque','#158b7d'],[142,443,'B Park','park','#288057'],[1283,618,'Mosque','mosque','#158b7d']]){
   if(z<1.3&&[1193,479,328,142,1283,724].includes(x))continue
   label(x,y,t,12,color,800,0,k)
  }
 }
 const highlight=showPlots&&order.pin?.[2]&&z>=(order.b==='M'?3.2:3)&&!pick&&plots[plotKey(order.b,order.h)]&&distance(plots[plotKey(order.b,order.h)],order.pin)<.1
 if(showPlots&&z>=plotZoom){
  const reach=Math.hypot(W,H)/(2*z)+20
  for(let [k,p] of numbers){
   if(Math.abs(p[0]-cam[0])>reach||Math.abs(p[1]-cam[1])>reach)continue
   if(z<numberZoom(k))continue
   let [x,y]=screen(p)
   if(x<-20||y<0||x>W+20||y>H)continue
   let t=k.slice(1),sz=Math.min(13,Math.max(9,z*3.1))
   c.font='700 '+sz+'px Manrope, sans-serif';c.fillStyle=z<3?'#40556f':'#556980';c.textAlign='center';c.textBaseline='middle'
   c.fillText(t,x,y,Math.min(58,(k[0]==='M'?4:7.2)*z))
  }
 }
 if(current&&!pick){
  if(!highlight&&order.pin[2]){
   let [u,v]=screen(order.pin)
   dot(c,u,v,Math.min(32,z*6),'#ff4b5b36')
  }
  let ps=current.path.map(screen),w=W<520?6:8
  c.lineCap='round';c.lineJoin='round';c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0
  line(c,ps,'white',w+5)
  line(c,ps,'#164fe6',w+1);line(c,ps,'#3276ff',w-2)
  for(let i=1;i<ps.length-1;i++){
   let a=ps[i-1],p=ps[i],b=ps[i+1]
   if(distance(a,p)<4||distance(p,b)<4)continue
   if(Math.abs((a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1]))<.52*distance(a,p)*distance(p,b)){
    dot(c,...p,w*.72,'#1859ef');dot(c,...p,w*.43,'white')
   }
  }
  if(current.walk>4){c.setLineDash([1,6]);line(c,[ps[ps.length-1],screen(order.pin)],'#e14a56',3);c.setLineDash([])}
 }
 if(highlight){
  const [x,y]=screen(order.pin),t=plotKey(order.b,order.h).slice(1)
  const width=Math.min(t.length*8+11,(order.b==='M'?4.4:7.6)*z)
  c.save();c.translate(x,y)
  c.beginPath();rounded(c,-width/2,-12,width,24,7)
  c.fillStyle='#e5374c';c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()
  c.fillStyle='white';c.font='800 13px Manrope, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.fillText(t,0,0,width-5);c.restore()
 }
 document.querySelectorAll('.marker').forEach(el=>{
  if(el.id==='target')el.style.display=highlight?'none':''
  let p=el.id==='start'?origin():el.id==='target'?order.pin:pick?.point
  if(p){let [x,y]=screen(p)
   let tag=el.querySelector('.flag')
   if(tag){
    tag.style.display=z>=3||z<.42||H<215?'none':''
    if(!tag._width&&tag.style.display!=='none')tag._width=tag.offsetWidth
    const half=(tag._width||0)/2
    let xx=Math.min(W-half-7-(y<300?50:0),Math.max(x,half+7))
    tag.style.left=xx-x+(el.id==='target'?22:0)+'px'
    tag.style.bottom=(y<(W<520?111:124)||el.id==='target'&&current&&screen(current.path[current.path.length-2])[1]<y-6)&&y<H-62?(el.id==='target'?'-44px':'-65px'):''
    tag.style.visibility=(x<0||x>W||el.id==='start'&&order.pin&&distance(screen(order.pin),[x,y])<105)?'hidden':'visible'
   }
   el.style.transform='translate('+x+'px,'+y+'px)'}
 })
 document.querySelector('.north svg').style.transform='rotate('+(ang+Math.atan2(.664,.748))+'rad)'
 let m=[10,20,50,100,200,500].find(x=>x*z/M>=40)||500
 $('scale').textContent=m+' m';$('scale').style.width=m*z/M+'px'
}
const pointers=new Map()
let tap=null,frame=0,velocity=null
function glide(e){
 const v=velocity
 velocity=null
 if(reduce||!v||e.timeStamp-v.time>65||Math.hypot(v.x,v.y)<.09)return
 let last=performance.now()
 function step(now){
  const dt=Math.min(40,Math.max(0,now-last)),decay=Math.exp(-dt/135)
  last=now
  const [dx,dy]=rot(v.x,v.y,-ang),factor=(1-decay)*135/cam[2]
  cam=[cam[0]-dx*factor,cam[1]-dy*factor,cam[2]]
  v.x*=decay;v.y*=decay
  draw()
  if(Math.hypot(v.x,v.y)>.025)anim=requestAnimationFrame(step)
 }
 anim=requestAnimationFrame(step)
}
const localPoint=e=>{
 const rect=surface.getBoundingClientRect()
 return [e.clientX-rect.left,e.clientY-rect.top]
}
function scheduleMap(){
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})
}
for(const event of ['contextmenu','selectstart','dragstart','gesturestart','gesturechange','gestureend']){
 surface.addEventListener(event,e=>e.preventDefault(),{passive:false})
}
surface.onpointerdown=e=>{
 if(e.button!==0)return
 e.preventDefault()
 cancelAnimationFrame(anim)
 surface.setPointerCapture(e.pointerId)
 const p=localPoint(e)
 pointers.set(e.pointerId,p)
 velocity=pointers.size===1&&e.pointerType==='touch'?{x:0,y:0,time:e.timeStamp}:null
 tap=pointers.size===1?{start:p,target:!!e.target.closest('#target'),time:e.timeStamp}:null
}
surface.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 const p=localPoint(e)
 if(tap&&distance(p,tap.start)<6)return
 tap=null
 // Anchor the map point under the previous midpoint to the new midpoint.
 const before=[...pointers.values()]
 pointers.set(e.pointerId,p)
 if(before.length>2)return
 if(velocity&&before.length===1){
  const dt=Math.max(6,e.timeStamp-velocity.time)
  const speed=i=>Math.max(-1.8,Math.min(1.8,(p[i]-before[0][i])/dt))
  velocity={x:velocity.x*.45+speed(0)*.55,y:velocity.y*.45+speed(1)*.55,time:e.timeStamp}
 }
 const after=[...pointers.values()]
 const center=pts=>pts.length===1?pts[0]:mix(pts[0],pts[1],.5)
 const anchor=world(...center(before)),[x,y]=center(after)
 let z=cam[2]
 if(before.length===2){
  const gap=distance(...before)
  if(gap>1)z=Math.min(9,Math.max(overview().z,z*distance(...after)/gap))
 }
 const [dx,dy]=rot((x-W/2)/z,(y-H/2)/z,-ang)
 cam=[anchor[0]-dx,anchor[1]-dy,z]
 constrain();scheduleMap()
}
surface.onpointerup=e=>{
 if(!pointers.delete(e.pointerId))return
 const candidate=tap,local=localPoint(e)
 tap=null
 if(!candidate&&!pointers.size)glide(e)
 if(!candidate||pointers.size||distance(local,candidate.start)>=6||e.timeStamp-candidate.time>550)return
 if(candidate.target)return focusPlot()
 if(pick)choosePoint(world(...local))
 else if(!ride&&view==='plan'&&showPlots&&cam[2]>=plotZoom){
  let p=world(...local),best=null,dist=18/cam[2]
  for(let [k,q] of Object.entries(plots)){
   if(cam[2]<numberZoom(k))continue
   let d=distance(p,q);if(d<dist){best=k;dist=d}
  }
  if(best)askPlot(best)
 }
}
surface.onpointercancel=surface.onlostpointercapture=e=>{
 if(pointers.delete(e.pointerId)){tap=null;velocity=null}
}
window.addEventListener('blur',()=>{pointers.clear();tap=null})
surface.onwheel=e=>{
 e.preventDefault()
 zoom(Math.exp(-Math.sign(e.deltaY)*.155),...localPoint(e),true)
}
