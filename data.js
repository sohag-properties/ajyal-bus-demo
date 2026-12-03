// طبقة البيانات: دلوقتي localStorage (نسخة تجريبية). في النسخة الحقيقية تتبدل بـ Firebase بنفس الواجهة.
const CENTER=[26.5560,31.6948]; // مركز تجريبي تقريبي، يتبدل بالإحداثيات الحقيقية
const SCHOOL={name:'مدارس أجيال المستقبل الخاصة',lat:26.5560,lng:31.6948};
function seed(){
 const mk=(id,name,route)=>({id,name,route,driver:'سواق '+name,status:'idle',pos:route[0],idx:0,tripKind:'am',tripStart:null});
 const r=(dx,dy)=>Array.from({length:8},(_,i)=>[CENTER[0]+dx*(1-i/7),CENTER[1]+dy*(1-i/7)]);
 return {
  buses:[mk('b1','أتوبيس 1',r(0.012,0.010)),mk('b2','أتوبيس 2',r(-0.010,0.014)),mk('b3','أتوبيس 3',r(0.006,-0.013))],
  students:[
   {id:'s1',name:'أحمد محمد',bus:'b1',stop:5,parent:'p1',code:'STU-0001'},
   {id:'s2',name:'سارة محمود',bus:'b1',stop:3,parent:'p2',code:'STU-0002'},
   {id:'s3',name:'يوسف علي',bus:'b2',stop:4,parent:'p3',code:'STU-0003'},
   {id:'s4',name:'مريم حسن',bus:'b3',stop:2,parent:'p4',code:'STU-0004'}],
  parents:[{id:'p1',name:'والد أحمد'},{id:'p2',name:'والد سارة'},{id:'p3',name:'والد يوسف'},{id:'p4',name:'والد مريم'}],
  attendance:[], // {student,bus,kind:'board'|'alight',ts}
  notes:[],      // {parent,text,ts}
  consent:{},    // parentId: true
  stopPoints:{}  // studentId: {lat,lng,acc,ts,by,status:'pending'|'uploaded',demo,recapture}
 };
}
const DB={
 key:'schoolbus_v1',
 get(){try{const s=JSON.parse(localStorage.getItem(this.key));if(!s)return this.reset();s.stopPoints=s.stopPoints||{};return s}catch(e){return this.reset()}},
 reset(){const s=seed();localStorage.setItem(this.key,JSON.stringify(s));return s},
 set(s){localStorage.setItem(this.key,JSON.stringify(s))},
 update(fn){const s=this.get();fn(s);this.set(s);return s},
 onChange(cb){addEventListener('storage',e=>{if(e.key===this.key)cb(this.get())})}
};
