// PDF drawing coordinates at 1500 px sheet width, registered to the old street network.
const M=1.01,gate=[321,855],market=[753,427],boundary=[[35,470],[103,470],[103,337],[140,337],[140,207],[1216,207],[1216,396],[1310,396],[1310,537],[1370,537],[1370,875],[360,875],[302,865],[302,540],[35,540]]
const legacyPoint=([x,y])=>[724+(x-477)*.85,493+(y-574)*.845]
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
function inside([x,y]){
 let c=false
 boundary.forEach(([a,b],i)=>{let [u,v]=boundary[(i+1)%boundary.length];if((b>y)!=(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c})
 return c
}
function project(lat,lng){
 let x=(lng-73.077)*65000-890,y=(31.493-lat)*76050-747
 return legacyPoint([477+1.71*(.748*x+.664*y),574+1.71*(.748*y-.664*x)])
}
function ll([a,b]){
 let x=(a-724)/(.85*1.71),y=(b-493)/(.845*1.71)
 return [(31.493-(747+(y*.748+x*.664)/1.0004)/76050).toFixed(6),(73.077+(890+(x*.748-y*.664)/1.0004)/65000).toFixed(6)]
}
let roads=[],background=[],edges=[],graph=new Map()
function network(data){
 [roads,background]=data
 for(let [one,major,pts] of roads){
  pts.slice(1).forEach((b,i)=>{
   let a=pts[i],len=distance(a,b)
   if(!len)return
   edges.push({a,b,len,one})
   for(let p of [a,b])if(!graph.has(String(p)))graph.set(String(p),[])
   graph.get(String(a)).push([b,len,String(b)])
   if(!one)graph.get(String(b)).push([a,len,String(a)])
  })
 }
}
function snap(p){
 let best={dist:Infinity}
 for(let e of edges){
  let {a,b,len}=e,t=Math.min(1,Math.max(0,((b[0]-a[0])*(p[0]-a[0])+(b[1]-a[1])*(p[1]-a[1]))/(len*len)))
  let q=mix(a,b,t),dist=distance(p,q)
  if(dist<best.dist)best={dist,q,t,e}
 }
 return best
}
// Dijkstra with temporary start/end vertices inserted along the selected road segments.
function route(p,q){
 if(!p||!q||!inside(p)||!inside(q))return null
 let s=snap(p),f=front(q)
 if(Math.max(s.dist,f.dist)>49)return null
 // Keep one predecessor per junction instead of copying a path for every edge.
 const costs=new Map(),previous=new Map(),todo=new Set()
 const endA=String(f.e.a),endB=String(f.e.b)
 let best=null
 function offer(k,d,point,parent){
  if(d>=(costs.get(k)??Infinity))return
  costs.set(k,d);previous.set(k,{point,parent});todo.add(k)
 }
 if(s.e===f.e&&(!s.e.one||s.t<=f.t))best={len:distance(s.q,f.q),path:[s.q,f.q]}
 for(const a of [s.e.a,s.e.b])if(a===s.e.b||!s.e.one||distance(s.q,a)<.01)offer(String(a),distance(a,s.q),a,null)
 while(todo.size){
  let k,d=Infinity
  for(const id of todo){
   const cost=costs.get(id)
   if(cost<=d){k=id;d=cost}
  }
  if(best&&d>best.len)break
  todo.delete(k)
  const at=previous.get(k)
  if(k===endA||(k===endB&&(!f.e.one||distance(f.q,at.point)<.01))){
   const len=d+distance(f.q,at.point)
   if(!best||len<best.len){
    const path=[f.q]
    for(let node=at;node;node=node.parent)path.push(node.point)
    path.push(s.q);best={len,path:path.reverse()}
   }
  }
  for(const [b,len,id] of graph.get(k))offer(id,d+len,b,at)
 }
 if(!best)return null
 let meters=Math.round(best.len*M)
 return {...best,meters,minutes:Math.max(1,Math.ceil(meters/235)),walk:Math.round(f.dist*M)}
}
const plots=Object.create(null)
function plotKey(b,h){
 let n=h.toUpperCase().trim().replace(/^0+(?=\d)/,'').replace(/^(\d+)[ /]?([A-D])$/,'$1-$2')
 return b+n
}
function front(point){
 let [x,y,face]=point,dir=({W:[-1,0],E:[1,0],N:[0,-1],S:[0,1]})[face]
 if(!dir)return snap(point)
 let winner=null
 for(let e of edges){
  let [a,b]=e.a,[u,v]=e.b,dx=u-a,dy=v-b,den=dir[0]*dy-dir[1]*dx
  if(!den)continue
  let d=((a-x)*dy-(b-y)*dx)/den,t=((a-x)*dir[1]-(b-y)*dir[0])/den
  if(d>0&&d<=42&&t>=0&&t<=1&&(!winner||winner.dist>d))winner={e,t,dist:d,q:mix(e.a,e.b,t)}
 }
 return winner||snap(point)
}
function parseOrder(text){
 let raw=text.replace(/[۰-۹٠-٩]/g,v=>String(v.charCodeAt(0)%16)).replace(/،/g,',')
 try{raw=decodeURIComponent(raw)}catch{}
 raw=raw.replace(/گھر|مکان/g,'House ').replace(/گلی|سٹریٹ/g,'Street ').replace(/بلاک/g,'Block ').replace(/نمبر/g,'no ').replace(/ایکس/g,'X').replace(/وائی/g,'Y').replace(/زیڈ/g,'Z').replace(/ڈبلیو/g,'W')
 let gps=raw.match(/destination=(-?\d+\.\d+),\+?(-?\d+\.\d+)/i)||raw.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/i)||raw.match(/(?:destination=|[?&]q=|[?&]query=|[?&]ll=|@|^|[^\d.])(-?\d{1,2}\.\d{3,})\s*[, ]\s*\+?(-?\d{1,3}\.\d{3,})/i)
 let pin=gps?project(+gps[1],+gps[2]):null
 let link=raw.match(/https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]+/i)?.[0]
 let clean=raw.replace(/https?:\/\/[^\s]+/gi,' ').replace(/-?\d{1,2}\.\d{3,}\s*[, ]\s*-?\d{1,3}\.\d{3,}/g,' ')
 let full=clean.match(/\b(?:h(?:ouse)?|ghar|plot|home|makan|makaan)\.?\s*(?:no|number|num|nmbr|#)?[ .#:\-]*(\d{1,4}(?:[/-][a-d]\b)?)(?:[ -]?([abwxyz])\b)?/i)
 let pair=clean.match(/\b(\d{1,4})\s*[-/]?\s*([abwxyz])\b(?!\s*\d)/i)||clean.match(/\b([abwyz]|x)\s*[-/]\s*(\d{1,4})\b/i)
 let block=clean.match(/\b(?:block|blk|blck)[ .#:\-]*([abwxyz])\b/i)||clean.match(/\b([abwxyz])[ -]*(?:block|blk|blck)\b/i)
 let st=clean.match(/\b(?:st(?:reet)?|str|gali|galli|lane)\.?\s*(?:no|number|num|#)?[ .#:\-]*(\d{1,3}[a-z]?)\b/i)
 let leading=clean.match(/^\s*#?(\d{1,4})(?=\s*,|\s+street|\s+block)/i)
 if(full||pair&&st&&pair.index>=st.index&&pair.index<st.index+st[0].length)pair=null
 if(pair&&/^\d+x$/i.test(pair[0])&&/^\s+[a-z]/i.test(clean.slice(pair.index+pair[0].length))&&!/^\s+(?:block|st\b|street|gali)/i.test(clean.slice(pair.index+pair[0].length)))pair=null
 if(!full&&!pair&&!block)pair=clean.match(/^\s*([abwxyz])\s*(\d{1,4})(?=\s*(?:[,;\n]|$|st(?:reet)?\b|gali\b))/i)
 let h=full?.[1]||pair?.slice(1).find(t=>/^\d/.test(t))||leading?.[1]||''
 let b=(block?.[1]||full?.[2]||pair?.slice(1).find(t=>/^[abwxyz]$/i.test(t))||'').toUpperCase()
 if(!block&&/^[0-9]+[-/][ab]$/i.test(h)){b=h.slice(-1).toUpperCase();h=h.slice(0,-2)}
 if(!b&&/\b(?:shop|market)\b/i.test(clean)){let shop=clean.match(/\bshop[ #.:-]*(?:no[ #.:-]*)?(\d{1,3})/i);if(shop){h=shop[1];b='M';full=shop}}
 let items=clean
 for(let a of [full,pair,st,block,full||pair?null:leading])if(a)items=items.slice(0,a.index)+' '.repeat(a[0].length)+items.slice(a.index+a[0].length)
 if(b==='M')items=items.replace(/\bmain\s+market\b/gi,' ')
 items=items.replace(/(?:eden\s*orchards?|faisalabad|fsd|address|products?|items?|order|location|block)\b\s*:?/gi,' ').replace(/\b(?:\+?92|0)3\d{2}[\s-]?\d{7}\b/g,'').replace(/^[ ,;:\-]+|[ ,;:\-]+$/gm,'').replace(/[ ]{2,}/g,' ').replace(/\n{2,}/g,'\n').trim()
 return {h,b,st:st?.[1]||'',items,pin,link}
}

