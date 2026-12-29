import config from './config.js';
const V='https://www.gstatic.com/firebasejs/11.0.2/firebase-',msg=t=>$('syncmsg').textContent=t;
const HELP={'auth/unauthorized-domain':'Add this website under Authorized domains in Firebase.','auth/popup-blocked':'Your browser blocked the Google window. Use email and password instead.','auth/popup-closed-by-user':'The Google window closed before finishing. Use email and password instead.','auth/cancelled-popup-request':'The Google window was already open. Try again.',
'auth/operation-not-allowed':'Email sign-in is switched off. In Firebase, open Authentication, Sign-in method, and enable Email/Password.','auth/admin-restricted-operation':'New accounts are switched off in Firebase.','auth/invalid-credential':"That email and password don't match. If you have no account yet, tap Create account.",'auth/email-already-in-use':'That email already has an account. Tap Sign in, or use Google if you joined that way.','auth/weak-password':'Use at least 6 characters.','auth/invalid-email':"That email address isn't complete.",'auth/too-many-requests':'Too many tries. Wait a few minutes.','auth/network-request-failed':'No connection. Check your internet and try again.','permission-denied':'The database refused access. Publish firestore.rules in Firebase.','unavailable':"Can't reach the database. Check your internet."};
const why=e=>HELP[e.code]||`${e.message} (${e.code||e.name})`;
const run=f=>a=>Promise.resolve().then(()=>f(a)).catch(e=>msg(why(e)));

async function start(){
  const [{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+n+'.js')));
  const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
  let user,family,unsub,ready=false,later;
  const me=()=>F.doc(db,'users',user.uid),member=c=>F.doc(db,'families',c,'members',user.uid);
  const KEYS=['log','total','done','goal','hills','game','custom','plan'];
  async function push(){
    if(!ready)return;
    const data={};KEYS.forEach(k=>data[k]=store.get(k,null));
    await F.setDoc(me(),{data:JSON.stringify(data),family:family||null},{merge:true});
    if(!family)return;
    const log=data.log||[],today=log.filter(w=>dayKey(w.t)===dayKey(Date.now())),week=log.filter(w=>w.t>=monday()),L=xpNow();
    await F.setDoc(member(family),{name:user.displayName||'Walker',day:dayKey(Date.now()),km:km(today),min:mn(today),weekStart:dayKey(monday()),week:km(week),wx:week.reduce((t,w)=>t+wxp(w),0),lv:L.n,lp:L.into/L.need,last:today[0]?.n||''},{merge:true});
  }
  const save=store.set;
  store.set=(k,v)=>{save(k,v);if(KEYS.includes(k)){clearTimeout(later);later=setTimeout(run(push),1200)}};
  cloud=run(push);

  const heard=new Set();let wired=0;
  // the first look only marks old requests as seen
  function calls(d,first){for(const[k,f]of[['ask',wanted],['reply',tookReply]]){const a=d[k];if(!a?.id)continue;const id=k+a.id+(a.what||'');if(heard.has(id))continue;heard.add(id);if(!first)f({...a,name:d.name||a.name||''})}}
  const tell=async o=>{const v={...o,name:user.displayName||''};await Promise.all([F.setDoc(me(),v,{merge:true}),family&&F.setDoc(member(family),v,{merge:true})])};
  function wire(){if(wired)return;wired=1;let first=true;F.onSnapshot(me(),s=>{if(s.exists())calls(s.data(),first);first=false},()=>{});cloudAsk=a=>tell({ask:a});cloudReply=a=>tell({reply:{...a,at:Date.now()}})}
  function watch(){
    let first=true;unsub?.();$('invite').hidden=!family;
    if(!family){drawBoard=()=>{};$('board').innerHTML='<div class="li mute">Start a family, or join one with a code.</div>';return}
    unsub=F.onSnapshot(F.collection(db,'families',family,'members'),snap=>{
      snap.docs.forEach(d=>calls(d.data(),first));first=false;
      const now=dayKey(monday());
      drawBoard=()=>{const k=boardBy,score=m=>k==='lv'?m.lv+m.lp:m[k],show=m=>k==='w'?m.w.toFixed(1)+' km':k==='wx'?Math.round(m.wx)+' XP':'Level '+m.lv;
        const list=snap.docs.map(d=>({id:d.id,...d.data()})).map(m=>({...m,w:m.weekStart===now?+m.week||0:0,wx:m.weekStart===now?+m.wx||0:0,lv:+m.lv||1,lp:+m.lp||0})).sort((a,b)=>score(b)-score(a)),top=Math.max(.01,score(list[0]||{lv:1,lp:0,w:0,wx:0}));
        $('board').innerHTML=list.map((m,i)=>`<div class="li"><b class="num" style="width:20px">${i+1}</b><div class="grow"><h3>${esc(m.name)}${m.id===user.uid?' (you)':''} <span class="mute sm">${k==='lv'?esc(title(m.lv)):'Level '+m.lv}</span></h3><div class="meter" style="margin:6px 0 4px"><i style="width:${score(m)/top*100}%"></i></div><p class="mute sm">${m.day===dayKey(Date.now())&&m.min?`Today: ${(+m.km).toFixed(1)} km in ${+m.min} min${m.last?', '+esc(m.last):''}`:'No walk yet today'}</p></div><b class="num" style="white-space:nowrap">${show(m)}</b></div>`).join('')};
      drawBoard();
    },e=>msg(why(e)));
  }
  async function join(code){
    if(!/^[\w-]{20,}$/.test(code))return msg("That invite code isn't complete.");
    if(family&&family!==code)await F.deleteDoc(member(family));
    family=code;await push();watch();$('code').value='';msg('You are in. Your family can see your week.');
  }
  const mail=()=>$('mail').value.trim(),pass=()=>$('pass').value;
  $('mailform').onsubmit=e=>{e.preventDefault();msg('Signing in…');run(()=>A.signInWithEmailAndPassword(auth,mail(),pass()))()};
  $('mailup').onclick=()=>{if(!$('uname').value.trim())return msg('Add your name first, so your family knows who you are.');if(!$('mailform').reportValidity())return;msg('Creating your account…');
    run(async()=>{const c=await A.createUserWithEmailAndPassword(auth,mail(),pass());await A.updateProfile(c.user,{displayName:$('uname').value.trim()});await signedIn(c.user)})()};
  $('forgot').onclick=()=>{if(!mail())return msg('Type your email above first.');run(async()=>{await A.sendPasswordResetEmail(auth,mail());msg('Reset email sent. Check your inbox.')})()};
  if(native)$('signin').hidden=true; // Google does not allow its sign-in inside apps like this one
  $('signin').onclick=()=>{msg('Waiting for the Google window. If none opens, use email and password.');run(()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()))()};
  $('signout').onclick=run(async()=>{await push();await A.signOut(auth);location.reload()});
  $('create').onclick=run(()=>join(crypto.randomUUID()));$('join').onclick=run(()=>join($('code').value.trim()));
  $('invite').onclick=run(async()=>{await copyText(family);toast('Code copied. Send it only to family.')});

  async function signedIn(u){
    user=u;$('auth').hidden=true;$('fam').hidden=false;msg('Signed in. Syncing your walks…');
    const snap=await F.getDoc(me()),c=snap.exists()?JSON.parse(snap.data().data):{};family=snap.data()?.family;
    const log=[...new Map([...(c.log||[]),...store.get('log',[])].map(w=>[w.t,w])).values()].sort((a,b)=>b.t-a.t).slice(0,2000);
    save('log',log);save('total',Math.max(c.total||0,store.get('total',0)));save('done',Math.max(c.done||0,store.get('done',0)));save('goal',c.goal||store.get('goal',7));save('hills',{...c.hills,...store.get('hills',{})});
    const by={};for(const w of[...(c.custom||[]),...store.get('custom',[])])if(!by[w.id]||w.u>by[w.id].u)by[w.id]=w;save('custom',Object.values(by));
    const pl=store.get('plan',null);if(c.plan&&(!pl||c.plan.u>(pl.u||0)))save('plan',c.plan);
    const mine=store.get('game',null);if(c.game&&(!mine||(c.game.u||0)>(mine.u||0)))save('game',c.game);
    cloudLive=(code,p)=>F.setDoc(F.doc(db,'live',code),{...p,uid:u.uid,at:F.serverTimestamp()});
    ready=true;await push();watch();wire();refresh();msg(`Synced as ${u.displayName||u.email}`);
  }
  A.onAuthStateChanged(auth,run(async u=>{if(!u)return msg('');if(user?.uid!==u.uid)await signedIn(u)}));
}
if(config.apiKey)start().catch(e=>msg("Sign-in couldn't load. Check your internet and reload. ("+e.message+')'));
else msg('Sync is off until config.js is filled in.');
