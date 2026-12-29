const LIVE = !!FIREBASE.projectId;
const PRICE = Object.fromEntries(Object.values(MENU).flat());
// कुल राशि हमेशा मेन्यू की कीमतों से बनती है
function bill(items){
  const lines = Object.entries(items||{}).filter(([n,q])=>Object.hasOwn(PRICE,n)&&Number.isInteger(q)&&q>0&&q<100);
  const sub = lines.reduce((s,[n,q])=>s+PRICE[n]*q,0);
  const off = Math.round(sub*DISCOUNT)/100;
  return {lines,sub,off,total:sub-off};
}
const read = ()=>{try{return JSON.parse(localStorage.getItem("orders"))||[]}catch(e){return []}};
const write = o=>{localStorage.setItem("orders",JSON.stringify(o));dispatchEvent(new Event("orders"))};
const watchLocal = fn=>{addEventListener("storage",fn);addEventListener("orders",fn);fn()};

async function connect(){
  if(!LIVE) return {
    add:async o=>{const id=Date.now().toString(36);write([...read(),{...o,id,status:"new"}]);return id},
    watchOne:(id,fn)=>watchLocal(()=>fn(read().find(o=>o.id===id))),
    watchAll:fn=>watchLocal(()=>fn(read())),
    setStatus:async(id,status)=>write(read().map(o=>o.id===id?{...o,status}:o)),
    onUser:fn=>fn(true), login:async()=>{}
  };
  const base="https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  const [A,F,U]=await Promise.all(["app","firestore","auth"].map(x=>import(base+x+".js")));
  const app=A.initializeApp(FIREBASE), db=F.getFirestore(app), auth=U.getAuth(app);
  const fail=()=>alert("ऑर्डर लोड नहीं हुए। इंटरनेट और Firebase rules जाँचें।");
  return {
    add:async o=>(await F.addDoc(F.collection(db,"orders"),{...o,status:"new",createdAt:F.serverTimestamp()})).id,
    watchOne:(id,fn)=>F.onSnapshot(F.doc(db,"orders",id),d=>fn(d.data()),fail),
    watchAll:fn=>F.onSnapshot(F.query(F.collection(db,"orders"),F.orderBy("createdAt","desc"),F.limit(100)),s=>fn(s.docs.map(d=>({...d.data(),id:d.id})).reverse()),fail),
    setStatus:(id,status)=>F.updateDoc(F.doc(db,"orders",id),{status}),
    onUser:fn=>U.onAuthStateChanged(auth,u=>fn(!!u)),
    login:(e,p)=>U.signInWithEmailAndPassword(auth,e,p)
  };
}
