import config from './config.js';
const V='https://www.gstatic.com/firebasejs/11.0.2/firebase-';
const msg=t=>$('syncmsg').textContent=t;
const day=d=>new Date(d).toLocaleDateString('sv');
const monday=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return d};

async function start(){
  const [{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+n+'.js')));
  const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
  let user,family,unsub,ready=false;
  const me=()=>F.doc(db,'users',user.uid),member=c=>F.doc(db,'families',c,'members',user.uid);

  async function push(){
    if(!ready)return;
    const data={};['log','total','done','goal','hills'].forEach(k=>data[k]=store.get(k,null));
    await F.setDoc(me(),{data:JSON.stringify(data),family:family||null});
    if(!family)return;
    const log=data.log||[],sum=(a,k)=>a.reduce((t,w)=>t+ +w[k],0),today=log.filter(w=>w.t&&day(w.t)===day(Date.now()));
    await F.setDoc(member(family),{name:user.displayName||'Walker',day:day(Date.now()),km:sum(today,'km'),min:sum(today,'m'),
      weekStart:day(monday()),week:sum(log.filter(w=>w.t>=+monday()),'km')});
  }
  const save=store.set;
  store.set=(k,v)=>{save(k,v);if(k!=='key')push().catch(e=>msg('Sync failed: '+e.message))};

  function watch(){
    unsub?.();$('board').textContent=family?'':'Start a family or join one with a code.';
    if(!family)return;
    unsub=F.onSnapshot(F.collection(db,'families',family,'members'),snap=>{
      const list=snap.docs.map(d=>d.data()).map(m=>({...m,w:m.weekStart===day(monday())?m.week:0})).sort((a,b)=>b.w-a.w);
      $('board').replaceChildren(...list.map((m,i)=>{const p=document.createElement('p'),t=m.day===day(Date.now());
        p.className='walker';const c=document.createElement('div'),x=document.createElement('span');c.className='coin '+['next','done'][i]||'coin';c.textContent=i+1;x.textContent=`${m.name}: ${m.w.toFixed(1)} km this week. Today ${t?`${m.km.toFixed(1)} km, ${m.min} min`:'no walk yet'}.`;p.append(c,x);return p}));
    },e=>msg('Family board failed: '+e.message));
  }
  async function join(code){
    if(!/^[\w-]{20,}$/.test(code))return msg("That invite code isn't complete.");
    if(family&&family!==code)await F.deleteDoc(member(family));
    family=code;await push();watch();msg('Joined.');
  }
  const help={'auth/unauthorized-domain':'Add this website under Authorized domains in Firebase.','auth/popup-blocked':'The sign-in window was blocked. Allow pop-ups for this site.','auth/popup-closed-by-user':'The sign-in window closed before finishing. Open the link in Chrome itself and try again.','auth/operation-not-allowed':'Turn on Google sign-in in Firebase.','permission-denied':'The database refused access. Publish firestore.rules in Firebase.'};
  const why=e=>`${help[e.code]||e.message} (${e.code||e.name})`;
  const run=f=>a=>Promise.resolve(f(a)).catch(e=>msg(why(e)));
  $('signin').onclick=run(()=>user?A.signOut(auth).then(()=>location.reload()):A.signInWithPopup(auth,new A.GoogleAuthProvider()));
  $('create').onclick=run(()=>join(crypto.randomUUID()));
  $('join').onclick=run(()=>join($('code').value.trim()));
  $('invite').onclick=run(()=>family?navigator.clipboard.writeText(family).then(()=>msg('Code copied. Send it only to family.')):msg('Start a family first.'));

  A.onAuthStateChanged(auth,run(async u=>{
    user=u;if(!u)return;
    $('signin').textContent='Sign out';msg(`Signed in as ${u.displayName}. Syncing…`);
    const snap=await F.getDoc(me()),cloud=snap.exists()?JSON.parse(snap.data().data):{};
    family=snap.data()?.family;
    const log=[...new Map([...(cloud.log||[]),...store.get('log',[])].map(w=>[w.t,w])).values()].sort((a,b)=>b.t-a.t).slice(0,400);
    save('log',log);
    save('total',Math.max(cloud.total||0,store.get('total',0),log.reduce((t,w)=>t+ +w.km,0)));
    save('done',Math.max(cloud.done||0,store.get('done',0)));
    save('goal',cloud.goal||store.get('goal',7));
    save('hills',{...cloud.hills,...store.get('hills',{})});
    ready=true;await push();$('goal').value=store.get('goal',15);showLog();watch();
    $('fam').hidden=false;msg('Synced as '+u.displayName);
  }));
}
if(config.apiKey)start().catch(e=>msg('Sync could not start: '+e.message));
else{$('signin').disabled=true;msg('Sync is off until config.js is filled in.')}
