const icon=(name,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||'')+'</svg>'
const wa='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3.4 16.7a9.7 9.7 0 1 1 3.8 3.8L2 22Z"/><path stroke="none" fill="currentColor" d="M9.2 6.6c-.7-.3-1.7.2-2.1 1.2-.6 1.3-.2 3.4 2.3 6 2.4 2.4 4.9 3.4 6.5 2.8 1.1-.5 1.6-1.4 1.5-2.2 0-.5-2.4-1.6-2.8-1.5-.5 0-.7 1.2-1.5 1.2-.9 0-3.4-2.2-3.5-3.1-.1-.5 1.1-1.1 1-1.7z"/></svg>'
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
const blank=()=>({h:'',b:'',st:'',items:'',pin:null,kind:'',note:''})
function get(k,f){try{return JSON.parse(localStorage.getItem('er.'+k))??f}catch{return f}}
function save(k,v){try{localStorage.setItem('er.'+k,JSON.stringify(v));return true}catch{toast('Storage unavailable. Changes will last for this session.');return false}}
let startMeters=0;let saved=get('saved',[]),historyList=get('history',[]),gps=null,source='shop',view='plan',pick=null,current=null,ride=false,watch=null,lastGPS=0,query='',pending=0
let order=blank()
// Invalid or incomplete old browser records must not prevent startup.
function validRecord(o){
 return o&&['b','h','st','items','kind','note'].every(k=>typeof o[k]==='string')&&
  (!o.pin||(Array.isArray(o.pin)&&Number.isFinite(o.pin[0])&&Number.isFinite(o.pin[1])))
}
const records=a=>Array.isArray(a)?a.filter(o=>validRecord(o)&&Number.isSafeInteger(o.id)):[]
saved=records(saved);historyList=records(historyList)
function origin(){return source==='gps'?gps:market}
function originName(){return source==='gps'?'My location':'Main Market'}
function name(o=order){if(o.b==='M')return o.h?'Shop '+o.h+', Main Market':'Main Market';return [o.h?'House '+o.h:'',o.b?'Block '+o.b:''].filter(Boolean).join(', ')||'Delivery pin'}
function key(o){return [o.b,o.h.toUpperCase(),o.st.toUpperCase()].join('-')}
function km(m){return m>=1000?(m/1000).toFixed(1)+' km':m+' m'}
let timer
function toast(msg){clearTimeout(timer);$('toast').textContent=msg;$('toast').className='on';timer=setTimeout(()=>$('toast').className='',3400)}
function modal(title,body){
 $('dialog').innerHTML='<div class="row"><h2>'+title+'</h2><button aria-label="Close" class="square" onclick="closeBox()">'+icon('X')+'</button></div>'+body
 const dialog=$('dialog')
 if(!dialog.open){
  if(dialog.showModal)dialog.showModal()
  else{dialog.setAttribute('open','');document.body.classList.add('legacyDialog')}
 }
 dialog.scrollTop=0
}
function closeBox(){
 const d=$('dialog')
 if(d.close)d.close()
 else{d.removeAttribute('open');document.body.classList.remove('legacyDialog')}
}
$('dialog').onclick=e=>{if(e.target===$('dialog')&&e.target.getBoundingClientRect().left>e.clientX)closeBox()}
const action=(text,fn,i='',cl='primary')=>'<button class="'+cl+'" onclick="'+fn+'">'+(i?icon(i):'')+text+'</button>'
function go(v){
 pending++
 if(pick)endPick()
 view=v;query='';collapse(false);render()
}
let expanded=false
const panel=$('panel'),phone=matchMedia('(max-width:760px)')
const measureQuick=new ResizeObserver(entries=>{
 for(const {target} of entries)if(target.isConnected&&target.offsetHeight)
  panel.parentElement.style.setProperty('--peek',(target.offsetHeight+32)+'px')
})
function bindSheet(){
 let drag=null,blockClick=false
 panel.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return
  blockClick=false
  if(!phone.matches||e.button!==0||!e.target.closest('.handle,#quick,.title')||view!=='plan')return
  e.target.setPointerCapture(e.pointerId)
  const top=panel.getBoundingClientRect().top
  const travel=Math.max(0,panel.offsetHeight-($('quick').offsetHeight+32))
  drag={id:e.pointerId,y:e.clientY,time:e.timeStamp,travel,start:top-panel.parentElement.getBoundingClientRect().bottom+panel.offsetHeight}
 })
 panel.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  const dy=e.clientY-drag.y
  if(!blockClick&&Math.abs(dy)<6)return
  if(!blockClick){panel.classList.add('sliding');blockClick=true}
  let offset=Math.max(0,Math.min(drag.travel,drag.start+dy))
  panel.style.transform='translate3d(0,'+offset+'px,0)'
  panel.classList.toggle('reveal',offset<drag.travel*.78)
 })
 function settle(e){
  if(drag?.id!==e.pointerId)return
  const dy=e.clientY-drag.y,dt=e.timeStamp-drag.time
  if(blockClick){
   const commit=e.type==='pointerup'&&Math.abs(dy)>(dt<240?17:Math.min(62,drag.travel*.28))
   panel.classList.remove('sliding','reveal');panel.style.transform=''
   if(commit&&expanded!==(dy<0))toggleSheet(dy<0)
  }
  drag=null
 }
 const cancelDrag=()=>{drag=null;panel.classList.remove('sliding','reveal');panel.style.transform=''}
 window.addEventListener('blur',cancelDrag)
 window.addEventListener('orientationchange',cancelDrag)
 for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,settle)
 panel.addEventListener('click',e=>{if(blockClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}},true)
}
function deliveryButton(){
 return action(order.kind==='sample'?'Finish preview':'Mark delivered','finish(true)','CircleCheck','primary doneRide')
}
function mapsButton(){
 const url=new URL('https://www.google.com/maps/dir/')
 url.searchParams.set('api','1')
 url.searchParams.set('destination',ll(order.pin).join(','))
 url.searchParams.set('travelmode','driving')
 const sample=order.kind==='sample'
 if(!sample)url.searchParams.set('dir_action','navigate')
 else url.searchParams.set('origin',ll(origin()).join(','))
 return '<a class="primary mapsLink" target="_blank" rel="noopener" href="'+esc(url.href)+'">'+icon('Navigation',20)+(sample?'Preview in Google Maps':'Navigate in Google Maps')+'</a>'
}
function toggleSheet(force){
 expanded=force??!expanded
 document.body.classList.toggle('detailed',expanded)
 panel.querySelector('.handle')?.setAttribute('aria-expanded',String(expanded))
 if($('sheetLabel'))$('sheetLabel').textContent=expanded?'Show map':''
 if(expanded)panel.querySelector('.form')?.scrollTo(0,0)
 else if(panel.contains(document.activeElement))document.activeElement.blur()
}
function sheet(){
 let summary=$('quick')
 if(!summary||view!=='plan')return
 let sample=order.kind==='sample',has=!!order.pin
 let destination=order.h||order.b||has?name():'Find a house'
 let tiny=sample?'Sample route':order.kind==='estimate'?'Plan location':order.kind==='saved'?'Saved pin':order.pin?'Pinned location':'Enter address'
 let meta=current?km(current.meters)+' · '+current.minutes+' min':'Set a pin'
 if(ride){
  const items=order.items.trim().replace(/\s*\n\s*/g,' · ')
  const street=order.st?'Street '+order.st+' · ':''
  summary.innerHTML='<div class="rideLine"><button class="rideAddress" onclick="toggleSheet(true)"><strong>'+esc(destination)+'</strong><small>'+esc(street+meta)+'</small></button></div>'+
   '<button class="itemPreview" onclick="orderDetails()">'+icon('Package',17)+'<span>'+esc(items||'Order details')+'</span>'+icon('ChevronRight',16)+'</button>'+
   '<div class="rideActions">'+mapsButton()+deliveryButton()+'</div>'
  return
 }
 let first='<button class="pasteSmall" onclick="importBox()">'+wa+'Paste order</button>'
 let last=current?action('Start ride','startRide()','Navigation'):action('Enter address','toggleSheet(true)','MapPin')
 summary.innerHTML='<div class="quickTop"><button class="from" onclick="origins()">'+icon(source==='shop'?'Store':'LocateFixed',16)+esc(originName())+icon('ChevronDown',15)+'</button><span>'+esc(tiny)+'</span></div><button class="quickDest" onclick="toggleSheet(true)"><span>'+esc(destination)+'</span>'+icon('Pencil',17)+'</button><div class="travel">'+(current?icon('Route',17)+meta:'Choose a block and house number')+'</div><div class="actions">'+first+last+'</div>'
}
function orderDetails(){
 modal('Order details','<p><b>'+esc(name())+'</b><br>'+esc([order.st?'Street '+order.st:'',order.note,'Eden Orchard'].filter(Boolean).join(' · '))+'</p><p class="wrap">'+esc(order.items.trim()||'No items listed.')+'</p>'+action('Back to map','closeBox()','MapPin'))
}
function askPlot(k){
 let b=k[0],h=k.slice(1)
 modal(esc(name({h,b})),'<p>Use this location from the Buraq Estate Hub plan? Check the entrance with the customer.</p>'+action('Set destination',"selectPlot('"+k+"')",'MapPin')+action('Cancel','closeBox()','','secondary'))
}
function selectPlot(k){
 closeBox()
 order={...blank(),items:order.kind==='sample'?'':order.items,b:k[0],h:k.slice(1),kind:'estimate',pin:plots[k]}
 go('plan');fit()
}
function migrate(){
 if(get('layout',0)===2)return
 for(let o of [...saved,...historyList,order]){
  if(o.kind==='sample'||!o.pin)continue
  o.pin=o.kind==='estimate'?plots[plotKey(o.b,o.h)]||null:legacyPoint(o.pin)
  if(!o.pin)o.kind=''
 }
 save('saved',saved);save('history',historyList);save('layout',2)
}
function render(){
 $('nav').innerHTML=[['plan','Map','Route planner'],['saved','Bookmark','Saved places'],['history','History','History']].map(([k,i,t])=>'<button aria-label="'+t+'" class="'+(view===k?'active':'')+'" onclick="go(\''+k+'\')">'+icon(i,19)+'<span>'+t+'</span></button>').join('')
 document.body.classList.toggle('otherPage',view!=='plan');document.body.classList.toggle('riding',ride)
 $('panel').innerHTML='<button class="handle" aria-label="Toggle delivery details" onclick="toggleSheet()"><span></span><b id="sheetLabel"></b></button><div id="quick"></div>'+(view==='plan'?(ride?ridePage():plan()):collection())
 measureQuick.disconnect()
 if(view==='plan')measureQuick.observe($('quick'))
 panel.querySelector('.handle').setAttribute('aria-expanded',String(expanded))
 $('sheetLabel').textContent=expanded?'Show map':''
 if(view==='plan'&&!ride)update()
 else if(view!=='plan')list()
 markers()
}
function collapse(force){toggleSheet(false)}
function plan(){
 return '<div class="form"><div class="row title"><h1>Plan delivery</h1><button class="text subtle" onclick="clearOrder()">'+icon('RotateCcw',16)+' Reset</button></div>'+
 '<button class="whatsapp" onclick="importBox()">'+wa+'Paste WhatsApp order'+icon('ClipboardPaste',19)+'</button>'+
 '<div class="section"><div class="row"><h3>Starting point</h3></div>'+
 '<button class="field source" onclick="origins()"><span class="sourceIcon">'+icon(source==='gps'?'LocateFixed':'Store',21)+'</span><span>'+originName()+(source==='shop'?' · Shops 32–34':'')+'</span>'+icon('ChevronDown',18)+'</button></div>'+
 '<div class="section"><div class="row"><h3>Delivery address</h3><button class="text" onclick="pinBox()">'+icon('MapPin',16)+' Set pin</button></div>'+
 '<div class="fields"><label>House no.<input id="house" autocapitalize="characters" maxlength="12" placeholder="e.g. 42" value="'+esc(order.h)+'" oninput="address()"></label>'+
 '<label>Street<input id="street" maxlength="24" placeholder="No." value="'+esc(order.st)+'" oninput="address()"></label>'+
 '<label>Block<span class="select"><select id="block" onchange="address()"><option value="">Select</option>'+['W','X','Y','Z','A','B','M'].map(b=>'<option value="'+b+'" '+(order.b===b?'selected':'')+'>'+(b==='M'?'Market':b)+'</option>').join('')+'</select>'+icon('ChevronDown',17)+'</span></label></div>'+
 '<div id="status"></div></div>'+
 '<div class="section products"><div class="row"><label for="items"><h3>Order items</h3></label><span class="muted">Optional</span></div><div class="itemfield">'+icon('Package',20)+'<textarea rows="2" id="items" maxlength="1400" placeholder="Add products or delivery notes" oninput="editItems(this.value)">'+esc(order.items)+'</textarea></div></div></div>'+
 '<div class="bottom"><div id="stats"></div><div class="actions">'+action('Start ride','startRide()','Navigation','primary start')+'<button class="book" aria-label="Save this place" title="Save this place" onclick="savePlace()">'+icon('Bookmark',23)+'</button></div></div>'
}
function clearOrder(){let keep=expanded&&!ride;order=blank();go('plan');toggleSheet(keep);fit()}
function editItems(value){
 if(order.kind==='sample'){
  order=blank()
  for(const field of ['house','street','block'])$(field).value=''
  update();markers();fit()
 }
 order.items=value
}
function address(){
 const previous=order.b+order.h
 order.h=$('house').value.trim().replace(/[۰-۹٠-٩]/g,v=>String(v.charCodeAt(0)%16));order.b=$('block').value;order.st=$('street').value.trim()
 if(order.kind==='sample'){
  if(document.activeElement!==$('house')){$('house').value=order.h=''}
  if(document.activeElement!==$('block'))$('block').value=order.b=''
  $('items').value=order.items=''
 }
 if(!['manual','shared','saved'].includes(order.kind)||(order.kind==='saved'?previous!==order.b+order.h:order.bound&&order.bound!==order.b+order.h)){order.pin=null;order.kind='';order.note='';order.bound='';matchAddress()}
 if(['manual','shared'].includes(order.kind)&&order.h&&order.b&&!order.bound)order.bound=order.b+order.h
 update();markers();fit()
}
function matchAddress(){
 const matches=order.h&&order.b?saved.filter(o=>o.pin&&o.b===order.b&&o.h.toUpperCase()===order.h.toUpperCase()):[]
 let record=matches.find(o=>key(o)===key(order))||(!order.st&&matches.length===1?matches[0]:null)
 if(record?.pin){order.pin=record.pin;order.kind='saved';order.note=record.note}
 else if(plots[plotKey(order.b,order.h)]){order.pin=plots[plotKey(order.b,order.h)];order.kind='estimate'}
}
function update(){
 current=route(origin(),order.pin)
 let status=$('status')
 if(!status)return
 let texts={sample:'Sample order · Try your own address',estimate:'Plan match · Confirm entrance',manual:'Pin set on map',shared:'Customer location pin',saved:'Saved pin'+(order.note?' · '+esc(order.note):'')}
 let text=order.pin&&!current?'No nearby road. Move the pin closer.':texts[order.kind]||(order.b&&order.h?'Plot unavailable. Set a pin to continue.':'Enter a house and block or set a pin.')
 status.innerHTML='<button class="text" onclick="'+(order.kind==='sample'?'clearOrder()':'pinBox()')+'">'+icon(order.kind==='sample'?'Info':current?'MapPinCheck':'MapPinPlus',16)+text+'</button>'
 status.className=current&&order.kind!=='estimate'?'':'warning'
 $('stats').innerHTML=stats()
 document.querySelectorAll('.start,.book').forEach(b=>b.disabled=!current)
}
function stats(){
 return '<div class="stats"><div>'+icon('Route',22)+'<div><small>Distance</small><strong>'+(current?km(current.meters):'—')+'</strong></div></div><div>'+icon('Clock3',22)+'<div><small>Est. time</small><strong>'+(current?current.minutes+' min':'—')+'</strong></div></div></div>'
}
function markers(){
 sheet()
 let html=''
 if(!pick){
  html='<div id="start" class="marker"><div class="originPin">'+icon(source==='shop'?'Store':'Navigation',22)+'</div><span class="flag">'+(source==='shop'?'Shop 32–34':originName())+'</span></div>'
  if(order.pin)html+='<div id="target" class="marker" role="button" tabindex="0" aria-label="Zoom to delivery" onclick="if(event.detail===0)focusPlot()" onkeydown="if(event.key===&quot;Enter&quot;)focusPlot()"><div class="drop"><b></b></div><span class="flag">'+esc(name())+'</span></div>'
 }else if(pick.point)html='<div id="chosen" class="marker"><div class="drop"><b></b></div></div>'
 $('markers').innerHTML=html;draw()
}
function origins(){
 modal('Starting point',[['shop','Store','Main Market · Shops 32–34','Lasani Pully, Sargodha Road'],['gps','LocateFixed','My GPS location','Use this phone’s location']].map(([v,i,t,s])=>'<button class="choice" onclick="setSource(\''+v+'\')">'+icon(i)+'<div>'+t+'<small>'+s+'</small></div>'+icon(v===source?'Check':'ChevronRight')+'</button>').join(''))
}
function setSource(v){
 if(v==='gps')return locate()
 if(v!=='shop')return
 closeBox();pending++;source='shop';render();fit()
}
function locate(){
 if(pick||ride){toast('Finish the current action first.');return}
 closeBox()
 if(!navigator.geolocation)return toast('GPS unavailable. Use the shop.')
 let id=++pending
 toast('Finding your location…')
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
  if(id!==pending||ride||pick)return
  let p=project(c.latitude,c.longitude)
  if(!inside(p)||snap(p).dist>49)return toast('GPS is outside the mapped streets of Eden Orchard.')
  if(c.accuracy>65)return toast('GPS is too imprecise. Try outdoors or use the shop.')
  gps=p;lastGPS=Date.now();source='gps';toast('Location found · ±'+Math.round(c.accuracy)+' m')
  view='plan';toggleSheet(false);render();fit()
 },()=>{if(id===pending)toast('GPS unavailable. Check permission or use the shop.')},{enableHighAccuracy:true,timeout:12000,maximumAge:5000})
}
function pinBox(){
 modal('Delivery pin','<p>Paste a full Google Maps link or coordinates, or choose the entrance on the map.</p><input id="locText" placeholder="Latitude, longitude or full link" aria-label="Customer pin"><p id="pinError" class="error"></p>'+action('Use location','readLocation()','MapPinCheck')+action('Choose on map',"startPick()",'MapPinned','secondary')+(order.pin?action('Remove pin',"removePin()",'MapPinOff','secondary'):''))
}
function removePin(){closeBox();order.bound='';if(order.kind==='sample')return clearOrder();order.pin=null;order.kind='';order.note='';render();fit()}
function readLocation(){
 let {pin,link}=parseOrder($('locText').value)
 if(!pin||!inside(pin)||snap(pin).dist>49){$('pinError').innerHTML=pin?'Use a pin near a mapped road in Eden Orchard.':link?shortHelp(link):'Could not read a location. Try decimal coordinates.';return}
 closeBox();setPoint(pin,'shared')
}
function setPoint(p,kind){
 if(order.kind==='sample')order=blank()
 toggleSheet(false);order.pin=p;order.kind=kind;order.bound=order.b&&order.h?order.b+order.h:'';render();fit()
}
function startPick(){
 closeBox();pending++
 pick={point:order.kind==='sample'?null:order.pin}
 document.body.classList.add('picking')
 $('pickbox').innerHTML='<div role="status"><b id="pinTitle"></b><small id="pinHint"></small></div><div class="actions">'+action('Cancel','endPick()','','secondary')+action('Use pin','confirmPick()','Check')+'</div>'
 previewPoint()
 resize()
 if(pick.point)to([pick.point[0],pick.point[1],2.8])
 else fit(true)
}
function previewPoint(error=''){
 const selected=!!pick.point
 $('pickbox').querySelector('.primary').disabled=!selected
 $('pinTitle').textContent=error?'Outside delivery area':selected?'Pin selected':'Set delivery pin'
 $('pinHint').textContent=error||(selected?'Tap again to move the pin.':'Tap the customer’s entrance on the map.')
 markers()
}
function choosePoint(p){
 if(!inside(p)||snap(p).dist>49){
  pick.point=null
  return previewPoint('Tap near a road inside Eden Orchard.')
 }
 pick.point=p
 previewPoint()
}
function endPick(){pick=null;document.body.classList.remove('picking');markers();resize();fit(true)}
function confirmPick(){
 let point=pick.point?.slice(0,2)
 if(!point)return
 endPick()
 setPoint(point,'manual')
}
function shortHelp(link){return 'This short link hides the coordinates. <a href="'+esc(link)+'" target="_blank" rel="noopener">Open in Maps</a>, press and hold the entrance and copy its coordinates.'}
function importBox(){
 modal('Paste WhatsApp order','<p>Copy the customer’s message from WhatsApp, then paste it below. Review the details before riding.</p><textarea id="message" rows="6" maxlength="3000" placeholder="House 42, Street 3, Block X&#10;2 milk packs, 1 loaf of bread&#10;Optional location link"></textarea><p id="parseInfo" class="error"></p>'+action('Use order','importOrder()','ClipboardList')+action('Paste from clipboard','clipboard()','ClipboardPaste','secondary'))
 $('message').focus()
}
async function clipboard(){
 const input=$('message'),info=$('parseInfo')
 try{
  const text=await navigator.clipboard.readText()
  if(input.isConnected&&$('dialog').open){input.value=text;input.focus()}
 }catch{info.textContent='Press and hold in the message box to paste, or use Ctrl + V.'}
}
function importOrder(){
 let s=$('message').value.trim(),o=parseOrder(s),msg=$('parseInfo')
 if(!s){msg.textContent='Paste a message first.';return}
 if(o.pin&&(!inside(o.pin)||snap(o.pin).dist>49)){msg.textContent='Location outside the mapped area. Check with the customer.';return}
 if(!o.pin&&o.link){msg.innerHTML=shortHelp(o.link)+'<br><button class="text" onclick="withoutLink()">Continue without link</button>';return}
 if(!o.pin&&!o.h&&!o.b&&!o.st){msg.innerHTML='No address found. Add a house and block or enter the location separately.<br><button class="text" onclick="useItemsOnly()">Use as order items</button>';return}
 closeBox();order={...blank(),...o,kind:o.pin?'shared':''};delete order.link
 if(!o.pin)matchAddress();else if(order.b&&order.h)order.bound=order.b+order.h
 go('plan');toggleSheet(!current);fit();toast('Order imported · Review the address and items')
}
function useItemsOnly(){
 let notes=$('message').value.trim()
 order={...blank(),items:notes};closeBox();go('plan');toggleSheet(true);fit()
}
function withoutLink(){$('message').value=$('message').value.replace(/https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[^\s]+/gi,'');importOrder()}
function savePlace(){
 if(order.kind==='sample')return toast('Choose a delivery before saving a place.')
 modal('Save place','<p>'+esc(name())+' · Confirm the entrance before saving.</p><label>Gate or landmark note<input id="note" maxlength="100" placeholder="Green gate opposite the park" value="'+esc(order.note)+'"></label>'+action('Save on this device','storePlace()','Bookmark'))
}
function storePlace(){
 let note=$('note').value.trim()
 if(!order.h&&!note){$('note').setCustomValidity('Add a note to identify this pin.');$('note').reportValidity();$('note').oninput=()=>$('note').setCustomValidity('');return}
 order.note=note;order.kind='saved'
 saved=[{...order,items:'',id:Date.now()},...saved.filter(o=>order.h?key(o)!==key(order):o.note!==note)]
 save('saved',saved);closeBox();update();markers();toast('Place saved')
}
function collection(){
 let sv=view==='saved'
 return '<div class="form"><div class="row title"><h1>'+(sv?'Saved places':'Ride history')+'</h1></div><input id="query" aria-label="Search places" oninput="query=this.value;list()" placeholder="Search house, block or note"><div id="list"></div></div><div class="bottom">'+action(ride?'Back to ride':'Back to planner',"go('plan')",'Map')+'</div>'
}
function list(){
 let sv=view==='saved',arr=sv?saved:historyList
 $('list').innerHTML=arr.filter(o=>[name(o),o.note,o.st].join(' ').toLowerCase().includes(query.toLowerCase())).map(o=>'<div class="record"><button class="choice" onclick="loadRecord('+o.id+')">'+icon(sv?'Bookmark':'CheckCheck')+'<div>'+esc(name(o))+'<small>'+esc([o.st?'Street '+o.st:'',o.note,sv?'':new Date(o.id).toLocaleDateString('en-GB')+' · '+km(o.meters)].filter(Boolean).join(' · '))+'</small></div></button><button class="square" aria-label="Delete record" onclick="deleteRecord('+o.id+')">'+icon('Trash2',18)+'</button></div>').join('')||'<div class="empty">'+icon(sv?'Bookmark':'History',32)+'<h3>'+(query?'No matches':sv?'No saved places yet':'No completed rides yet')+'</h3><p>'+(query?'Try a different house or block.':sv?'Save a pin with a gate note for repeat deliveries.':'Completed deliveries will appear here on this device.')+'</p></div>'
}
function deleteRecord(id){
 modal('Delete this entry?','<p>This removes it from this device.</p>'+action('Delete','removeRecord('+id+')','Trash2')+action('Cancel','closeBox()','','secondary'))
}
function removeRecord(id){if(view==='saved'){saved=saved.filter(o=>o.id!==id);save('saved',saved)}else{historyList=historyList.filter(o=>o.id!==id);save('history',historyList)}closeBox();list()}
function loadRecord(id){
 if(ride)return toast('End the active ride first.')
 let o=(view==='saved'?saved:historyList).find(o=>o.id===id)
 order={...o,items:order.kind==='sample'?'':order.items};go('plan');collapse(false);fit()
}
function startRide(){
 if(!current||ride)return
 pending++
 let warning=order.kind==='sample'?'This sample is for trying the controls only.':order.kind==='estimate'?'This location comes from the Buraq Estate Hub plan. Street numbers are for reference. Confirm the customer’s entrance.':'Check the delivery pin before you leave.'
 modal(order.kind==='sample'?'Preview sample ride':'Confirm route','<p><b>'+esc(originName())+' to '+esc(name())+'</b></p><p>'+warning+(source==='shop'?' The shop location is based on the plan.':'')+'</p>'+action(order.kind==='sample'?'Preview ride':'Start ride','begin()','Navigation')+action('Adjust destination',"startPick()",'MapPin','secondary'))
}
let rideToken=0
function begin(){
 if(!current||ride)return
 closeBox();startMeters=current.meters;ride=true;pending++;collapse(false);render();fit()
 const token=++rideToken
 if(source==='gps'&&navigator.geolocation)watch=navigator.geolocation.watchPosition(({coords:c})=>{
  if(!ride||token!==rideToken)return
  const p=project(c.latitude,c.longitude)
  const next=c.accuracy<=55&&route(p,order.pin)
  if(!next){toast('GPS weak. Showing the last route.');return}
  lastGPS=Date.now();gps=p;current=next
  if(view==='plan'){
   let f=document.querySelector('.form'),old=f.scrollTop
   if(f.querySelector('.stats'))f.querySelector('.stats').outerHTML=stats()
   const last=$('gpsTime');if(last)last.textContent=new Date(lastGPS).toLocaleTimeString()
   f.scrollTop=old
  }
  const [x,y]=screen(gps)
  const meta=panel.querySelector('.rideAddress small')
  if(meta)meta.textContent=(order.st?'Street '+order.st+' · ':'')+km(current.meters)+' · '+current.minutes+' min'
  draw()
  if(!pointers.size&&(x<20||y<20||x>W-30||y>H-30))fit()
 },()=>{if(ride&&token===rideToken)toast('Location paused. Showing the last route.')},{enableHighAccuracy:true,maximumAge:3000,timeout:20000})
}
function ridePage(){
 return '<div class="form"><div class="row title"><h1>'+(order.kind==='sample'?'Sample ride':'On the way')+'</h1><button class="text" onclick="finish(false)">End ride</button></div>'+stats()+'<div class="section"><h3>'+esc(name())+'</h3><p>'+esc([order.st?'Street '+order.st:'',order.note,'Eden Orchard'].filter(Boolean).join(' · '))+'</p><p>From '+esc(originName())+(source==='gps'?' · Last fix <span id="gpsTime">'+new Date(lastGPS).toLocaleTimeString()+'</span>':source==='shop'?' (plan)':'')+'</p><p>'+(current.walk>4?'Pin is about '+current.walk+' m from the last road. ':'')+(order.kind==='estimate'?'Confirm the estimated plot with the customer.':'')+'</p></div>'+(order.items?'<div class="section"><h3>Order items</h3><p class="wrap">'+esc(order.items)+'</p></div>':'')+'</div><div class="bottom">'+mapsButton()+deliveryButton()+'</div>'
}
function finish(done){
 if(!ride)return
 rideToken++
 if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;ride=false
 if(done&&order.kind!=='sample'){toggleSheet(false);historyList=[{...order,items:'',id:Date.now(),meters:startMeters},...historyList].slice(0,80);save('history',historyList);clearOrder();toast('Delivery completed')}
 else{go('plan');fit()}
}
function layers(){
 modal('Map layers',[['labels','Road and block labels',labels],['showPOI','Parks and landmarks',showPOI],['showPlots','Plot numbers',showPlots]].map(([k,t,v])=>'<label class="choice">'+t+'<input type="checkbox" '+(v?'checked':'')+' onchange="'+k+'=this.checked;draw()"></label>').join('')+'<p>Zoom in and tap a plot number to route there. Market shops appear at higher zoom.</p>'+action('Done','closeBox()'))
}
function help(){
 modal('Using Eden Rider','<p><b>1. Set your start</b><br>Start from Main Market, Shops 32–34, or choose My GPS location to start from your phone’s current position.</p><p><b>2. Paste an order</b><br>Paste WhatsApp text with the house, street, block and items. Coordinates take priority. The app has no access to your chats.</p><p><b>3. Check the entrance</b><br>Tap the red pin to see nearby numbers, pinch to zoom in and tap a number, or tap the address card to enter a house and block. The plan includes '+Object.keys(plots).length+' residential and market locations. Street numbers are notes only. For other addresses, set a pin or ask for coordinates. Use the bookmark to save a gate note.</p><p><b>4. Ride</b><br>The shortest route uses the local road network. Time assumes about 14 km/h without live traffic. GPS updates during a GPS ride while open. Follow local signs and stop before using your phone.</p><p>Drafts, pins and history stay in this browser. Reset clears the draft. Use the bin to delete individual places and rides.</p><p>Roads © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> (ODbL) · <a href="roads.json" download>Local road data</a> · Eden Orchard plan by Buraq Estate Hub. Plot outlines, street access and GPS alignment are approximate.</p>')
}
async function init(){
 document.querySelectorAll('[data-i]').forEach(v=>v.outerHTML=icon(v.dataset.i))
 const [data,addresses]=await Promise.all(['roads.json','plots.json'].map(async f=>{
  const result=await fetch(f)
  if(!result.ok)throw Error('Could not load '+f)
  return result.json()
 }))
 network(data);Object.assign(plots,addresses)
 migrate()
 bindSheet()
 const hideCredit=()=>$('credit').classList.add('retired')
 for(const event of ['pointerdown','wheel'])$('map').addEventListener(event,hideCredit,{once:true,passive:true})
 setTimeout(hideCredit,5000)
 prepareVectors();render();resize();new ResizeObserver(resize).observe(canvas);document.fonts.ready.then(draw)
}
init().catch(e=>{document.body.classList.add('otherPage','loadError');console.error(e.stack);$('panel').innerHTML='<div class="form"><h2>Map unavailable</h2><p>Reconnect and reload to open the map.</p><button class="primary" onclick="location.reload()">Reload</button></div>'})

function focusPlot(){
 if(!order.pin||pick)return
 if(cam[2]>=3)fit()
 else to([order.pin[0],order.pin[1],order.b==='M'?7:4.6])
}
