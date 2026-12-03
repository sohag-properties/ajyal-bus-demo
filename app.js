const $=s=>document.querySelector(s),app=$('#app');
let session=JSON.parse(sessionStorage.getItem('sess')||'null'),map,markers={},timer,qrScanner;
const t=ts=>new Date(ts).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
function toast(m){const e=$('#toast');e.textContent=m;e.style.display='block';setTimeout(()=>e.style.display='none',4000)}
function notify(parent,text){DB.update(s=>s.notes.unshift({parent,text,ts:Date.now()}))}
// تسجيل مكان بيت الطالب: بيتحفظ على الموبايل الأول وبيتبعت لما النت يرجع
function ptStatus(p){if(!p)return{t:'لسه متسجلش',cls:'off'};if(p.status==='pending')return{t:'محفوظ على الموبايل · هيتبعت لما النت يرجع',cls:'wait'};return{t:'اتأكد ووصل للإدارة',cls:'on'}}
function tryUpload(){
 if(!navigator.onLine)return;
 const s=DB.get(),ids=Object.keys(s.stopPoints).filter(k=>s.stopPoints[k].status==='pending');if(!ids.length)return;
 setTimeout(()=>{DB.update(st=>ids.forEach(k=>{if(st.stopPoints[k]&&st.stopPoints[k].status==='pending')st.stopPoints[k].status='uploaded'}));render()},1500);
}
function capturePoint(sid,bid,done){
 toast('جاري تحديد المكان…');
 const fin=(pt,demo)=>{DB.update(s=>{s.stopPoints[sid]={...pt,ts:Date.now(),by:bid,status:'pending',demo:!!demo,recapture:false}});tryUpload();toast(demo?'تم تأكيد الموقع (نقطة تجريبية للعرض)':'تم تأكيد الموقع');if(done)done()};
 const bail=()=>{const b=DB.get().buses.find(x=>x.id===bid);fin({lat:+b.pos[0].toFixed(6),lng:+b.pos[1].toFixed(6),acc:null},true)};
 if(!navigator.geolocation)return bail();
 navigator.geolocation.getCurrentPosition(p=>fin({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy)},false),bail,{enableHighAccuracy:true,timeout:10000,maximumAge:0});
}
addEventListener('online',()=>{tryUpload();render()});
addEventListener('offline',()=>render());
function login(r,id){session={role:r,id};sessionStorage.setItem('sess',JSON.stringify(session));render()}
$('#logout').onclick=()=>{sessionStorage.removeItem('sess');session=null;stopTimer();render()};
function stopTimer(){clearInterval(timer);timer=null}
const busIcon=L.divIcon({html:'<div style="font-size:28px">🚌</div>',className:'',iconSize:[30,30]});
function initMap(el,center){if(map){map.remove();map=null}markers={};map=L.map(el).setView(center||CENTER,14);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);L.marker(CENTER,{title:'المدرسة'}).addTo(map).bindPopup(SCHOOL.name);return map}
function drawBus(b){if(!markers[b.id])markers[b.id]=L.marker(b.pos,{icon:busIcon}).addTo(map).bindTooltip(b.name,{permanent:false});else markers[b.id].setLatLng(b.pos)}
function drawRoute(b){L.polyline(b.route,{color:'#d4af37',weight:4,opacity:.5}).addTo(map);b.route.forEach((p,i)=>L.circleMarker(p,{radius:5,color:'#d4af37',fill:true}).addTo(map).bindTooltip('محطة '+(i+1)))}
const statusText=b=>b.status==='running'?(b.tripKind==='am'?'الأتوبيس في الطريق للمدرسة':'الأتوبيس في طريق العودة'):'الأتوبيس لسه ما بدأش الرحلة';

function render(){
 $('#logout').hidden=!session;stopTimer();
 if(!session)return loginView();
 if(session.role==='parent')return parentView();
 if(session.role==='driver')return driverView();
 adminView();
}
function loginView(){
 const s=DB.get();
 app.innerHTML=`<div class="hero"><div><small>مرحباً بكم في</small><b>مدارس أجيال المستقبل الخاصة</b><span>بالبواريك</span></div></div><div class="card"><h2>أهلاً بيك</h2><p>اختار إنت مين:</p><div class="roles">
 <button class="b" data-r="parent">ولي أمر</button><button class="b sec" data-r="driver">سواق / مشرف أتوبيس</button><button class="b sec" data-r="admin">إدارة المدرسة</button></div>
 <div id="pick"></div><p class="note">في النسخة الحقيقية الدخول بكود شخصي أو رقم الموبايل. هنا اختيار مباشر للتجربة.</p>
 <button class="b sec sm" id="rst">إعادة تعيين البيانات التجريبية</button></div>`;
 app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{
  const r=b.dataset.r;if(r==='admin')return login('admin','admin');
  const opts=r==='parent'?s.parents.map(p=>`<option value="${p.id}">${p.name}</option>`):s.buses.map(x=>`<option value="${x.id}">${x.name}</option>`);
  $('#pick').innerHTML=`<select id="sel">${opts.join('')}</select><button class="b" id="go">دخول</button>`;$('#go').onclick=()=>login(r,$('#sel').value)});
 $('#rst').onclick=()=>{DB.reset();toast('تم')}
}
function parentView(){
 const s=DB.get(),p=s.parents.find(x=>x.id===session.id),kids=s.students.filter(x=>x.parent===p.id);
 if(!s.consent[p.id]){app.innerHTML=`<div class="card"><h2>موافقة ولي الأمر</h2><p>التطبيق بيعرض مكان أتوبيس ابنك ويبعتلك إشعارات الركوب والنزول. بيانات ابنك بتظهر لك وللسواق وللإدارة بس. موافق؟</p><button class="b" id="ok">موافق</button></div>`;$('#ok').onclick=()=>{DB.update(s=>s.consent[p.id]=true);render()};return}
 const kid=kids[0],bus=s.buses.find(b=>b.id===kid.bus);
 app.innerHTML=`<div class="card"><h2>${kid.name}</h2><div class="status" id="st"></div><div id="map" class="map"></div><div id="eta" class="note"></div></div>
 <div class="card"><h3>كود ابنك (للسواق يعمله مسح عند الركوب)</h3><div id="qr"></div><div class="note" style="text-align:center">${kid.code}</div></div>
 <div class="card"><h3>الإشعارات</h3><div id="notes"></div></div>`;
 initMap('map',bus.pos);drawRoute(bus);new QRCode($('#qr'),{text:kid.code,width:160,height:160});
 const upd=s=>{const b=s.buses.find(x=>x.id===kid.bus);$('#st').textContent=statusText(b);drawBus(b);
  const left=b.status==='running'?Math.max(0,kid.stop-b.idx):null;$('#eta').textContent=left===null?'':(left?`باقي ${left} محطات على محطة ابنك`:'وصل أو عدّى محطة ابنك');
  $('#notes').innerHTML=s.notes.filter(n=>n.parent===p.id).map(n=>`<div class="row"><span>${n.text}</span><small>${t(n.ts)}</small></div>`).join('')||'<span class="note">مفيش إشعارات لسه</span>'};
 upd(s);DB.onChange(upd);timer=setInterval(()=>upd(DB.get()),2000);
}
function driverView(){
 const bid=session.id;
 const draw=()=>{const s=DB.get(),b=s.buses.find(x=>x.id===bid),studs=s.students.filter(x=>x.bus===bid);
 const st=k=>s.attendance.some(a=>a.student===k&&a.bus===bid&&a.kind==='board'&&Date.now()-a.ts<864e5)?(s.attendance.some(a=>a.student===k&&a.kind==='alight'&&Date.now()-a.ts<864e5)?'نزل':'ركب'):'لسه';
 app.innerHTML=`<div class="card"><h2>${b.name}</h2><div class="status">${statusText(b)}</div>
 <div class="tabs"><button class="b ${b.tripKind==='am'?'':'sec'}" data-k="am">رحلة الصبح (للمدرسة)</button><button class="b ${b.tripKind==='pm'?'':'sec'}" data-k="pm">رحلة العودة</button></div>
 ${b.status==='running'?'<button class="b red" id="end">إنهاء الرحلة</button>':'<button class="b" id="start">بدء الرحلة</button>'}
 <p class="note">${b.status==='running'?'سيب الشاشة مفتوحة، التتبع بيشتغل طول ما الصفحة مفتوحة. في التجربة الأتوبيس بيتحرك تلقائي على الخط.':'لما تبدأ، مكانك بيتبعت لأولياء الأمور.'}</p></div>
 <div class="card"><h3>مسح كود الطالب</h3><video id="vid" style="width:100%;border-radius:10px;display:none" playsinline></video><button class="b sec" id="scan">فتح الكاميرا للمسح</button><p class="note">لو الكاميرا مش شغالة اختار الطالب يدوي من القايمة تحت.</p></div>
 <div class="card"><h3>الطلبة</h3>${navigator.onLine?'':'<p class="note offbar">مفيش نت دلوقتي — النقط بتتحفظ على الموبايل وبتتبعت لوحدها لما النت يرجع.</p>'}
 ${studs.map(x=>{const p=s.stopPoints[x.id],ps=ptStatus(p);return `<div class="stublock">
 <div class="row"><span>${x.name} <span class="tag ${st(x.id)==='لسه'?'wait':'on'}">${st(x.id)}</span></span><span><button class="b sm" data-b="${x.id}">ركب</button> <button class="b sm sec" data-a="${x.id}">نزل</button></span></div>
 <button class="b gps" data-gps="${x.id}">📍 ده مكان الطالب</button>
 <div class="ptline"><span class="tag ${ps.cls}">${ps.t}</span>${p?`<small class="note">${p.demo?'(نقطة تجريبية) ':''}${t(p.ts)}${p.acc?` · دقة ±${p.acc}م`:''}</small>`:''}${p&&p.recapture?'<span class="tag off">مطلوب إعادة التسجيل</span>':''}</div>
 </div>`}).join('')}</div>`;
 app.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{DB.update(s=>s.buses.find(x=>x.id===bid).tripKind=e.dataset.k);draw()});
 const start=$('#start');if(start)start.onclick=()=>{DB.update(s=>{const b=s.buses.find(x=>x.id===bid);b.status='running';b.idx=0;b.pos=b.tripKind==='am'?b.route[0]:b.route[b.route.length-1];if(b.tripKind==='pm')b.route=b.route.slice().reverse();s.students.filter(x=>x.bus===bid).forEach(x=>s.notes.unshift({parent:x.parent,text:'بدأت رحلة الأتوبيس',ts:Date.now()}))});run();draw()};
 const end=$('#end');if(end)end.onclick=()=>{DB.update(s=>{const b=s.buses.find(x=>x.id===bid);b.status='idle';s.students.filter(x=>x.bus===bid).forEach(x=>s.notes.unshift({parent:x.parent,text:'انتهت رحلة الأتوبيس',ts:Date.now()}))});stopTimer();draw()};
 app.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>mark(e.dataset.b,'board'));app.querySelectorAll('[data-a]').forEach(e=>e.onclick=()=>mark(e.dataset.a,'alight'));
 app.querySelectorAll('[data-gps]').forEach(e=>e.onclick=()=>capturePoint(e.dataset.gps,bid,draw));
 $('#scan').onclick=scan;};
 const mark=(id,kind)=>{DB.update(s=>{const x=s.students.find(y=>y.id===id);s.attendance.push({student:id,bus:bid,kind,ts:Date.now()});s.notes.unshift({parent:x.parent,text:`${x.name} ${kind==='board'?'ركب الأتوبيس':'نزل من الأتوبيس'}`,ts:Date.now()})});toast('تم التسجيل');draw()};
 const scan=async()=>{if(!('BarcodeDetector' in window)){toast('المسح مش مدعوم على المتصفح ده. استخدم القايمة.');return}
  try{const v=$('#vid');v.style.display='block';const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});v.srcObject=st;await v.play();const d=new BarcodeDetector({formats:['qr_code']});
  const loop=async()=>{if(!v.srcObject)return;const r=await d.detect(v);if(r.length){const x=DB.get().students.find(y=>y.code===r[0].rawValue&&y.bus===bid);if(x){const k=DB.get().attendance.some(a=>a.student===x.id&&a.kind==='board'&&Date.now()-a.ts<864e5)?'alight':'board';st.getTracks().forEach(t=>t.stop());v.srcObject=null;return mark(x.id,k)}}setTimeout(loop,500)};loop()}catch(e){toast('الكاميرا مش متاحة. استخدم القايمة.')}};
 const run=()=>{stopTimer();timer=setInterval(()=>{DB.update(s=>{const b=s.buses.find(x=>x.id===bid);if(b.status!=='running')return;
  if(b.idx<b.route.length-1){b.idx++;b.pos=b.route[b.idx];s.students.filter(x=>x.bus===bid).forEach(x=>{if(b.tripKind==='am'&&b.idx===x.stop-1)s.notes.unshift({parent:x.parent,text:'الأتوبيس قرّب من محطة ابنك',ts:Date.now()})})}})},2500)};
 draw();if(DB.get().buses.find(x=>x.id===bid).status==='running')run();
}
function adminView(){
 const draw=()=>{const s=DB.get();
 app.innerHTML=`<div class="card"><h2>كل الأتوبيسات</h2><div id="map" class="map" style="height:340px"></div>
 ${s.buses.map(b=>`<div class="row"><span>${b.name} · ${b.driver}</span><span class="tag ${b.status==='running'?'on':'off'}">${b.status==='running'?'شغال':'واقف'}</span></div>`).join('')}</div>
 <div class="card"><h3>الحضور (النهارده)</h3><table><tr><th>الطالب</th><th>الأتوبيس</th><th>الحركة</th><th>الوقت</th></tr>${s.attendance.slice().reverse().map(a=>`<tr><td>${s.students.find(x=>x.id===a.student).name}</td><td>${s.buses.find(b=>b.id===a.bus).name}</td><td>${a.kind==='board'?'ركب':'نزل'}</td><td>${t(a.ts)}</td></tr>`).join('')||'<tr><td colspan=4 class="note">لسه مفيش حركة</td></tr>'}</table></div>
 <div class="card"><h3>أماكن بيوت الطلبة</h3>${s.students.map(x=>{const p=s.stopPoints[x.id];return `<div class="row"><span>${x.name}<br><small class="note">${p?`${ptStatus(p).t} · ${t(p.ts)}${p.acc?` · دقة ±${p.acc}م`:''}${p.demo?' · نقطة تجريبية':''} · سجلها ${(s.buses.find(b=>b.id===p.by)||{}).name||''}`:'لسه متسجلش'}</small></span><span>${p?`<span class="tag ${p.status==='uploaded'?'on':'wait'}">${p.status==='uploaded'?'مؤكد':'عند السواق'}</span> <button class="b sm sec" data-re="${x.id}">إعادة التسجيل</button>`:''}</span></div>`}).join('')}</div>
 <div class="card"><h3>الطلبة وأتوبيساتهم</h3>${s.students.map(x=>`<div class="row"><span>${x.name}</span><select data-s="${x.id}" style="width:auto">${s.buses.map(b=>`<option value="${b.id}" ${b.id===x.bus?'selected':''}>${b.name}</option>`).join('')}</select></div>`).join('')}
 <h3 style="margin-top:12px">إضافة طالب</h3><input id="nn" placeholder="اسم الطالب"><select id="nb">${s.buses.map(b=>`<option value="${b.id}">${b.name}</option>`).join('')}</select><button class="b" id="add">إضافة</button></div>`;
 initMap('map');s.buses.forEach(b=>{drawRoute(b);drawBus(b)});
 Object.keys(s.stopPoints).forEach(sid=>{const p=s.stopPoints[sid];if(p.status!=='uploaded')return;const st2=s.students.find(x=>x.id===sid);L.circleMarker([p.lat,p.lng],{radius:7,color:'#4cd6a0',fill:true,fillOpacity:.9}).addTo(map).bindTooltip('بيت '+(st2?st2.name:sid))});
 app.querySelectorAll('[data-re]').forEach(e=>e.onclick=()=>{DB.update(st=>{if(st.stopPoints[e.dataset.re])st.stopPoints[e.dataset.re].recapture=true});toast('طلبت من السواق إعادة تسجيل النقطة');draw()});
 app.querySelectorAll('[data-s]').forEach(e=>e.onchange=()=>DB.update(s=>s.students.find(x=>x.id===e.dataset.s).bus=e.value));
 $('#add').onclick=()=>{const n=$('#nn').value.trim();if(!n)return;DB.update(s=>{const i=s.students.length+1,pid='p'+(s.parents.length+1);s.parents.push({id:pid,name:'ولي أمر '+n});s.students.push({id:'s'+i,name:n,bus:$('#nb').value,stop:3,parent:pid,code:'STU-'+String(i).padStart(4,'0')})});draw()}};
 draw();timer=setInterval(()=>{const s=DB.get();s.buses.forEach(b=>markers[b.id]&&drawBus(b))},2000);
}
const q=new URLSearchParams(location.search);if(q.get('test')){const [r,i]=q.get('test').split(':');DB.update(s=>{s.consent.p1=true;if(q.get('run')){const b=s.buses[0];b.status='running';b.idx=4;b.pos=b.route[4];s.notes.unshift({parent:'p1',text:'الأتوبيس قرّب من محطة ابنك',ts:Date.now()});s.attendance.push({student:'s1',bus:'b1',kind:'board',ts:Date.now()})}});session={role:r,id:i};}
render();
