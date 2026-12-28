const $=id=>document.getElementById(id),$$=s=>[...document.querySelectorAll(s)];
const store={get:(k,d)=>{try{return JSON.parse(localStorage[k])??d}catch{return d}},set:(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch{}}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clock=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const dayKey=t=>new Date(t).toLocaleDateString('sv');
const monday=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return +d};
/* the Android app adds window.TrailpadNative: Bluetooth, Health Connect and speech */
const native=window.TrailpadNative||null,calls={};let callId=0,health=null,realSteps=null;
const ask=(cmd,o={})=>new Promise((ok,no)=>{if(!native)return no(Error('Needs the Android app'));calls[++callId]=[ok,no];native.postMessage(JSON.stringify({id:callId,cmd,...o}))});
if(native)native.onmessage=e=>{const m=JSON.parse(e.data);
 if(m.ev==='data')return onData({target:{value:new DataView(new Uint8Array(m.bytes).buffer)}});
 if(m.ev==='reply')return onReply(m.bytes);if(m.ev==='gone')return gone();
 const c=calls[m.id];if(!c)return;delete calls[m.id];m.error?c[1](Error(m.error)):c[0](m.value||{})};
let toastT;const toast=t=>{$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),3200)};
const say=t=>{if(!$('voice').checked)return;if(native)return void ask('say',{text:t}).catch(()=>{});if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(t))};
const copyText=t=>native?ask('copy',{text:t}):navigator.clipboard.writeText(t);
const status=t=>$('status').textContent=t;

/* ---------- content ---------- */
const places=[['Kyoto at night','rRHyNdxUyL0','NTqICaX1sNY','bWrVMcrrx3M'],['Iceland lava fields','hilxgH1eWBM','vxZg7iS2N8g','iPH9WwoZrWE'],['Plitvice waterfalls','TavJrDi2BhA','V-G66Jcl2LI'],['Lake Bled','yzDPjzyl-ek','zJhJc1RowOM'],['Dolomites','-_POw2AvHWI','MvrbKQ_is7g','uooBjpXObq4'],['Forest trail','RM_Btl6QDgg'],['Hallstatt','sS6uRTyv5bQ'],['Vilnius old town','y52ymMepNT4','LgCDGW4lbXQ'],['Vilnius at night','YdR12IsNAjo'],['Grindelwald, Alps','QzteC7U9R-I'],['Männlichen, Alps','zsp2XG8lPyw'],['Austrian mountain lake','4_gJ84TOjHA'],['Lake Lugano','ssoaEwdRc6E'],['Swiss valleys','bJ4vS0febyg']].map(([n,...v])=>({n,v}));
const P=n=>places.find(p=>p.n===n);
// step: minutes, km/h, incline %, name
const st=(m,v,h,n)=>({m,v,h,n}),warm=()=>st(4,3.5,0,'Warm up'),cool=()=>st(4,3,0,'Cool down');
const rounds=(n,...x)=>[...Array(n)].flatMap((_,i)=>x.map(s=>({...s,n:`${s.n} ${i+1} of ${n}`})));
const dice=()=>{const r=a=>a[Math.floor(Math.random()*a.length)];return[warm(),...[...Array(8)].map(()=>r([st(2,5.5,0,'Fast flat'),st(3,4,r([5,6,7]),'Surprise hill'),st(2,3.2,9,'Steep and slow'),st(3,4.5,2,'Rolling'),st(2,3,0,'Lucky rest'),st(1,6.2,0,'Quick burst')])),cool()]};
const workouts=[
{id:'stroll',n:'Easy stroll',d:'Flat and gentle. Good for a rest day.',s:[st(3,2.5,0,'Warm up'),st(14,3.5,0,'Stroll'),st(3,2.5,0,'Cool down')]},
{id:'desk',n:'Desk walk',d:'Slow enough to draw or type.',s:[st(5,2,0,'Settle in'),st(35,2.8,0,'Steady'),st(5,2,0,'Cool down')]},
{id:'build',n:'Slow build',d:'Every five minutes gets a little faster.',s:[3.2,3.8,4.4,5,5.6].map((v,i)=>st(5,v,0,['Easy','Warming up','Steady','Brisk','Strong finish'][i])).concat(cool())},
{id:'ladder',n:'Speed ladder',d:'Climb the speeds, touch the top, come down.',s:[warm(),...rounds(2,st(2,4.5,0,'Brisk'),st(2,5.2,0,'Faster'),st(1,6,0,'Top rung'),st(2,4,0,'Recover')),cool()]},
{id:'surge',n:'One-minute surges',d:'Eight short fast bursts with easy walking between.',s:[warm(),...rounds(8,st(1,6.2,1,'Surge'),st(1.5,3.8,0,'Recover')),cool()]},
{id:'pyramid',n:'Pyramid climb',d:'Steeper and steeper to the peak, then back down.',s:[warm(),...[2,4,6,8,9,8,6,4,2].map((h,i)=>st(3,i===4?3.5:4,h,i<4?'Climb':i===4?'Peak':'Ease off')),cool()]},
{id:'repeats',n:'Hill repeats',d:'The same hard hill, six times.',s:[warm(),...rounds(6,st(2,4,8,'Hill'),st(2,4.5,0,'Flat')),cool()]},
{id:'dice',n:'Dice walk',d:'Shuffled every time you open it. No two are the same.',make:dice},
{id:'mixed',n:'The gauntlet',d:'Climbs, bursts and a steep final push. The hardest walk here.',s:[warm(),...rounds(3,st(3,4.2,6,'Climb'),st(1,6,0,'Burst'),st(3,4.5,2,'Rolling'),st(1,3.5,0,'Breather')),...[8,9,8].map(h=>st(2,3.8,h,'Final push')),cool()]},
{id:'jog',n:'First jog',d:'Six one-minute jogs. Put the handlebar up and raise the speed limit to 7.5 in Settings.',s:[st(5,4.5,0,'Warm up'),...rounds(6,st(1,7.5,0,'Jog'),st(2,4.5,0,'Walk')),st(3,3,0,'Cool down')]}];
const mins=s=>Math.round(sum(s,x=>x.m));

const adventures=[
{id:'forage',n:'Mushroom path',place:'Forest trail',mode:'Forage',how:'Something is hiding every 200 metres. Each find is worth 3 acorns. The path rolls up and down by itself.',goal:'1.6 km',terrain:[0,1,2,1,3,2,1,2,0],speed:3.5,
 stars:s=>3},
{id:'sunset',n:'Before sunset',place:'Lake Bled',mode:'Beat the clock',how:'Reach the far shore, 2.2 km away, before the sun goes down in 35 minutes. You choose the pace.',goal:'2.2 km in 35 min',terrain:[0,1,1,0,2,1,0,1],speed:4,
 stars:s=>s.secs<=2100?3:s.secs<=2400?2:1},
{id:'lanterns',n:'Lantern street',place:'Kyoto at night',mode:'Wander',how:'An unhurried evening that keeps changing pace: slow at the stalls, quick over the bridges, up the shrine steps.',goal:'28 min',
 segs:[st(3,3,0,'Station square'),st(3,2.2,0,'Food stalls'),st(4,4.2,0,'Side streets'),st(2,2,0,'Tea house stop'),st(3,4.6,1,'Over the bridge'),st(4,3.2,6,'Shrine steps'),st(2,2,0,'View from the top'),st(4,4,0,'Down to the river'),st(3,2.8,0,'Last lanterns')],stars:s=>3},
{id:'ash',n:'Outrun the ash',place:'Iceland lava fields',mode:'Chase',how:'An ash cloud starts 150 metres behind and speeds up. Stay ahead for 18 minutes. If it catches you, you lose a star and get a head start again.',goal:'18 min',terrain:[0,1,2,1,2,3,2,1,0],speed:4,
 stars:s=>clamp(3-(s.caught||0),1,3)},
{id:'falls',n:'Top of the falls',place:'Plitvice waterfalls',mode:'Climb',how:'Only height counts. Climb 120 metres, as steep or as gentle as you like.',goal:'120 m up',terrain:[0,1,2,3,4,5,6,7,8],speed:3.8,inc:5,
 stars:s=>s.secs<=2100?3:s.secs<=3000?2:1},
{id:'summit',n:'Summit expedition',place:'Dolomites',mode:'Expedition',how:'A 600 metre mountain that takes several walks. Stop whenever you like: your height is saved, with camps every 150 metres.',goal:'600 m up, over days',terrain:[0,1,2,2.6,4,5,5.6,7,8.4,9],speed:3.8,inc:6,stars:s=>3}];
const FINDS=['a chanterelle','a wild strawberry','a jay feather','a porcini','a pine cone','a snail shell','some bilberries','a four-leaf clover'];
const ashSpeed=t=>t<720?3+t/720*2:t<900?5.4:4;

/* scenes drawn for each adventure */
const tree=(x,y,s,c)=>`<path d="M${x} ${y-46*s}l${15*s} ${26*s}h-${7*s}l${11*s} ${20*s}h-${38*s}l${11*s}-${20*s}h-${7*s}z" fill="${c}"/>`;
const art={
forage:`<rect width="320" height="150" fill="#cfe8d2"/><circle cx="246" cy="42" r="20" fill="#fff6d6"/><path d="M0 92q80-34 170-10t150-14v90H0z" fill="#7fb98a"/>${[20,62,104,206,250,292].map((x,i)=>tree(x,112+i%2*8,1.15,'#2f7a50')).join('')}<path d="M0 118q160-24 320 0v40H0z" fill="#3c8f5c"/><path d="M120 150q50-34 34-46h12q22 14-6 46z" fill="#f0dcae"/><g transform="translate(214 124)"><path d="M-5 0h10v14h-10z" fill="#fff3df"/><path d="M-17 2q17-24 34 0z" fill="#d9480f"/><circle cx="-5" cy="-5" r="2.500" fill="#fff"/><circle cx="6" cy="-4" r="2" fill="#fff"/></g>`,
sunset:`<rect width="320" height="150" fill="#ffb27a"/><rect width="320" height="44" fill="#f58a6c"/><circle cx="212" cy="86" r="28" fill="#fff0b8"/><path d="M0 88l50-34 38 24 48-42 60 52h124v10H0z" fill="#9a5578"/><rect y="88" width="320" height="62" fill="#6d4a86"/><path d="M186 96h52M178 106h68M192 117h40" stroke="#ffd79b" stroke-width="4" stroke-linecap="round"/><path d="M62 114h60l-10 12H72z" fill="#331f3f"/><path d="M91 112V82l20 28z" fill="#ffe9d1"/>`,
lanterns:`<rect width="320" height="150" fill="#1d2250"/><path d="M0 150V52l34-14 34 14v98zM252 150V46l34-14 34 14v104z" fill="#3a2a5a"/><path d="M68 150V74l28-10 28 10v76zM196 150V70l28-10 28 10v80z" fill="#2c2350"/><path d="M0 30q80 44 160 14t160-10" fill="none" stroke="#0f1233" stroke-width="2"/>${[[40,44],[92,54],[146,48],[200,38],[258,38]].map(([x,y])=>`<ellipse cx="${x}" cy="${y+13}" rx="11" ry="13" fill="#ff7a45"/><path d="M${x-6} ${y}h12M${x-6} ${y+26}h12" stroke="#0f1233" stroke-width="3"/>`).join('')}<path d="M118 150l30-44h24l30 44z" fill="#6f5a8e"/><path d="M14 80h14v18H14zM44 80h14v18H44zM266 78h14v18h-14zM296 78h14v18h-14z" fill="#ffd58a"/>`,
ash:`<rect width="320" height="150" fill="#ddd3d6"/><path d="M96 0h110q24 18 4 36 14 16-10 26h-86q-30-8-14-26-26-18-4-36z" fill="#6d646c"/><path d="M78 124l62-66h36l66 66z" fill="#453b44"/><path d="M140 58h36l-8 12-10-4-8 8z" fill="#ff5a2a"/><path d="M158 66q-10 26 6 38t-4 24" fill="none" stroke="#ff5a2a" stroke-width="7" stroke-linecap="round"/><path d="M0 116q90-22 170 2t150-8v42H0z" fill="#2e2a30"/><path d="M0 136q120-16 320 0v20H0z" fill="#5c7a4c"/>`,
falls:`<rect width="320" height="150" fill="#bfe6ea"/><path d="M0 24h112v126H0zM214 10h106v140H214z" fill="#4f8a62"/><path d="M100 34h124v116H100z" fill="#3a6d55"/><path d="M118 34h28v88h-28zM156 34h40v92h-40z" fill="#f4fdff"/><path d="M126 40v72M166 42v74M182 42v64" stroke="#a9dde8" stroke-width="4" stroke-linecap="round"/><path d="M0 116q160-16 320 0v34H0z" fill="#27a0a8"/><path d="M30 130h50M130 134h70M236 128h46" stroke="#c9f3f2" stroke-width="4" stroke-linecap="round"/>${tree(34,34,.8,'#2c6b48')}${tree(70,34,.6,'#2c6b48')}${tree(262,20,.55,'#2c6b48')}`,
summit:`<rect width="320" height="150" fill="#9cc7ee"/><path d="M-10 150l84-92 50 48 58-90 76 86 34-32 60 80z" fill="#54688c"/><path d="M182 16l-24 37 14-4 10 10 12-12 16 4z" fill="#fff"/><path d="M74 58l-16 18 12-3 6 7 10-8z" fill="#fff"/><path d="M182 16V-2" stroke="#1c1c1e" stroke-width="2.500"/><path d="M183 0l18 6-18 6z" fill="#e23b36"/><path d="M0 126q160-30 320 0v30H0z" fill="#3d7a5a"/><path d="M118 130l15-24 15 24z" fill="#ffb020"/><path d="M133 106l-4 24h8z" fill="#8a4f00"/>`};
const scene=id=>`<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art[id]}</svg>`;

/* ---------- trail profile: the hill you move along ---------- */
const hillsOf=s=>s.map(x=>[x.m,x.h+Math.max(0,x.v-2.5)*.9]);
function trail(el,hs,p,o={}){
 const W=Math.max(200,el.clientWidth||320),H=o.h||64,tot=sum(hs,x=>x[0]),mx=Math.max(6,...hs.map(x=>x[1]));let c=0;
 const pts=hs.map(([w,h])=>{const x=(c+w/2)/tot;c+=w;return[x,H-8-h/mx*(H-24)]});pts.unshift([0,H-9]);pts.push([1,o.up?pts.at(-1)[1]:H-9]);
 const y=x=>{let i=1;while(i<pts.length-1&&x>pts[i][0])i++;const[a,b]=[pts[i-1],pts[i]],t=clamp((x-a[0])/(b[0]-a[0]||1),0,1),e=(1-Math.cos(t*Math.PI))/2;return a[1]+(b[1]-a[1])*e};
 let d='';for(let i=0;i<=90;i++)d+=(i?'L':'M')+(i/90*W).toFixed(1)+' '+y(i/90).toFixed(1);
 const col=o.live?['rgb(255 255 255/.45)','#ffd23f','rgb(255 255 255/.16)']:['var(--mute)','var(--tint)','var(--fill)'],id='c'+el.id+(o.id||'');
 let s=`<svg height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}L${W} ${H}L0 ${H}Z" fill="${col[2]}"/><path d="${d}" fill="none" stroke="${col[0]}" stroke-width="3" stroke-linecap="round"/>`;
 if(p!=null){const x=clamp(p,0,1);s+=`<clipPath id="${id}"><rect width="${x*W}" height="${H}"/></clipPath><g clip-path="url(#${id})"><path d="${d}L${W} ${H}L0 ${H}Z" fill="${col[1]}" opacity=".35"/><path d="${d}" fill="none" stroke="${col[1]}" stroke-width="5"/></g>`;
  for(const m of o.marks||[])s+=`<path d="M${m*W} ${y(m)}v-15l10 4-10 4" fill="${m<=x?col[1]:'none'}" stroke="${m<=x?col[1]:col[0]}" stroke-width="2"/>`;
  if(o.chaser!=null){const q=clamp(o.chaser,0,1);s+=`<g transform="translate(${q*W} ${y(q)-7})" fill="#8d8790" stroke="#fff" stroke-width="1.500"><circle cx="-7" r="7"/><circle cx="3" cy="-4" r="8"/><circle cx="9" cy="2" r="6"/></g>`}
  s+=`<circle cx="${clamp(x*W,9,W-9)}" cy="${y(x)}" r="9" fill="${col[1]}" stroke="${o.live?'#fff':'var(--card)'}" stroke-width="3.500"/>`}
 el.innerHTML=s+'</svg>'}

/* ---------- treadmill ---------- */
let dev,cp,range={min:1,max:12.2},spd=0,belt=false,sim=false,gen=0,queue=Promise.resolve(),incSeen=null;
const reg={spd:{t:3,ok:true,tries:0,at:0,prev:0},inc:{t:0,ok:true,tries:0,at:0,prev:0}},bt=[];
const note=t=>{bt.push(new Date().toTimeString().slice(0,8)+'  '+t);if(bt.length>150)bt.shift();$('btlog').textContent=bt.slice(-40).join('\n')};
const cap=()=>Math.min(store.get('cap',6.4),range.max);
const write=b=>{const v=new Uint8Array(b);return cp.properties?.write===false?cp.writeValueWithoutResponse(v):cp.writeValueWithResponse(v)};
function send(...b){if(!cp)return;const g=gen;queue=queue.then(()=>{if(g!==gen||!cp)return;note('sent '+b.join(' '));return write(b)}).catch(e=>note('failed '+b.join(' ')+': '+e.message));return queue}
function push(k){const r=reg[k];r.at=Date.now();r.tries++;if(sim||!cp)return;
 send(0);if(k==='spd'&&r.tries%2===0)send(7); // some UREVO models only accept a speed right after "resume"
 const n=Math.round(r.t*(k==='spd'?100:10));send(k==='spd'?2:3,n&255,(n>>8)&255)}
function setSpeed(v,quiet){const r=reg.spd;r.t=clamp(Math.round(v*10)/10,range.min,cap());r.ok=false;r.tries=0;if(belt&&spd>0)push('spd');if(!quiet)live()}
function setIncline(v,quiet){const r=reg.inc;r.t=clamp(v,0,9);r.ok=false;r.tries=0;if(belt&&spd>0)push('inc');if(!quiet)live()}
// keeps asking until the belt really is at the chosen speed
function regulate(){for(const k of['spd','inc']){const r=reg[k],cur=k==='spd'?spd:incSeen;if(cur==null)continue;
  const near=Math.abs(cur-r.t)<(k==='spd'?.16:.6),moving=Math.abs(cur-r.prev)>.04;r.prev=cur;
  if(near){r.ok=true;continue}
  if(r.ok){if(k==='spd'&&!moving&&Date.now()-r.at>4000&&cur>0)r.t=Math.round(cur*10)/10;continue} // changed on the remote: follow it
  if(moving||Date.now()-r.at<2200)continue;
  if(r.tries<(k==='spd'?9:4))push(k);else if(r.tries<90){r.tries=99;note(k+' not accepted, wanted '+r.t+', belt at '+cur);if(k==='spd')toast('The treadmill is ignoring speed changes. Use the remote, then copy the messages in Settings.')}}}
function onData(e){const v=e.target.value,f=v.getUint16(0,true);let o=2;
 if(!(f&1)){spd=v.getUint16(o,true)/100;o+=2}if(f&2)o+=2;if(f&4)o+=3;if(f&8)incSeen=v.getInt16(o,true)/10}
const gone=()=>{cp=null;spd=0;gen++;note('disconnected');if(S&&belt){belt=false;S.paused=true;live()}status('Disconnected. Use the remote to control the belt.');toast('Treadmill disconnected. Use the remote.');dot()};
const onReply=b=>{const r=b.length>2?b[2]:0;note(`reply to ${b.length>1?b[1]:'?'}: ${['?','ok','not supported','bad value','failed','no control'][r]||r}`)};
async function connect(){
 if(native){try{status('Looking for your treadmill…');const d=await ask('connect'),g=d.range||[];
   if(g.length>=4)range={min:Math.max(.5,(g[0]+g[1]*256)/100),max:(g[2]+g[3]*256)/100||12.2};
   cp={writeValueWithResponse:v=>ask('write',{bytes:[...v]})};gen++;await send(0);status('Connected to '+d.name);dot();return true}
  catch(e){status(e.message+'.');note('connect: '+e.message);dot();return false}}
 if(!navigator.bluetooth){status('This browser has no Bluetooth. Use Chrome on Android or a computer.');return false}
 try{status('Looking for your treadmill…');
  dev=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'URTM'},{services:[0x1826]}],optionalServices:[0x1826]});
  dev.addEventListener('gattserverdisconnected',gone);
  status('Connecting…');const s=await(await dev.gatt.connect()).getPrimaryService(0x1826);
  try{const r=await(await s.getCharacteristic(0x2ad4)).readValue();range={min:Math.max(.5,r.getUint16(0,true)/100),max:r.getUint16(2,true)/100||12.2};note(`speed range ${range.min} to ${range.max}`)}catch{}
  const d=await s.getCharacteristic(0x2acd);d.addEventListener('characteristicvaluechanged',onData);await d.startNotifications();
  const c=await s.getCharacteristic(0x2ad9);c.addEventListener('characteristicvaluechanged',e=>onReply([...new Uint8Array(e.target.value.buffer)]));
  await c.startNotifications();cp=c;gen++;await send(0);status('Connected to '+dev.name);dot();return true
 }catch(e){status(e.name==='NotFoundError'?'No treadmill picked.':"Couldn't connect. Close the UREVO app and try again. ("+e.message+')');note('connect: '+e.message);dot();return false}}
const dot=()=>{$('dot').style.background=cp?'var(--time)':'var(--mute)';$('connect').textContent=cp?'Connected':'Connect';$('connect').disabled=!!cp;$('gofree').textContent=cp?'Start walk':'Connect and start'};
function beltStop(code){gen++;queue=Promise.resolve();belt=false;if(!sim&&cp){const b=[8,code];note('sent '+b.join(' '));Promise.resolve().then(()=>write(b)).catch(e=>{note('stop failed: '+e.message);send(...b)})}}

/* ---------- video ---------- */
let player,ready=false,cur={n:places[0].n,id:places[0].v[0]};
window.onYouTubeIframeAPIReady=()=>player=new YT.Player('player',{videoId:cur.id,playerVars:{playsinline:1,rel:0,controls:0,modestbranding:1,iv_load_policy:3,disablekb:1,start:12},events:{
 onReady:()=>ready=true,onStateChange:e=>{if(e.data===0)player.seekTo(12)},onError:()=>{toast("That video can't play here. Switching view.");choose(places[Math.floor(Math.random()*places.length)])}}});
function choose(pl,vid){cur={n:pl.n,id:vid||pl.v[Math.floor(Math.random()*pl.v.length)]};if(ready)document.body.classList.contains('live-on')&&!novid()?player.loadVideoById(cur.id,12):player.cueVideoById(cur.id,12);drawScenes()}
const novid=()=>store.get('novid',false);
function setVideo(on){store.set('novid',!on);document.body.classList.toggle('novid',!on);$('vidset').checked=on;$('vidic').setAttribute('href',on?'#i-nofilm':'#i-film');
 if(ready&&document.body.classList.contains('live-on')){if(on){if(player.getVideoData?.().video_id===cur.id)player.playVideo();else player.loadVideoById(cur.id,12);if(S?.paused)player.pauseVideo()}else player.pauseVideo()}drawScenes()}
const play=()=>{if(ready&&!novid())player.playVideo()};
let found=[];
function drawScenes(){const nv=novid();$('scenes').innerHTML=`<button id="nov" class="${nv?'on':''}" aria-pressed="${nv}"><span class="im none"><svg class="i" viewBox="0 0 24 24"><use href="#i-nofilm"/></svg></span>No video</button>`+[...found,...places].map((p,i)=>`<button data-p="${i}" class="${!nv&&p.n===cur.n?'on':''}" aria-pressed="${!nv&&p.n===cur.n}"><span class="im" style="background-image:url(https://i.ytimg.com/vi/${p.n===cur.n?cur.id:p.v[0]}/hqdefault.jpg)"></span>${esc(p.n)}</button>`).join('');
 $$('#scenes [data-p]').forEach(b=>b.onclick=()=>{choose([...found,...places][b.dataset.p]);setVideo(true)});$('nov').onclick=()=>setVideo(false)}
async function find(q){const m=q.match(/(?:v=|youtu\.be\/|live\/|shorts\/)([\w-]{11})/);
 if(m){found=[{n:'Your link',v:[m[1]]}];return choose(found[0])}
 const w=q.trim().toLowerCase();if(!w)return;const hit=places.find(p=>p.n.toLowerCase().includes(w));if(hit){choose(hit);return toast(hit.n+' selected')}
 const key=store.get('key','');if(!key)return toast(`"${q}" isn't built in. Paste a YouTube link, or add a key in Settings to search anywhere.`);
 try{const r=await fetch('https://www.googleapis.com/youtube/v3/search?'+new URLSearchParams({part:'snippet',type:'video',videoEmbeddable:'true',videoDuration:'long',maxResults:6,q:q+' 4K walking tour',key})),j=await r.json();
  if(!r.ok)throw Error(j.error?.message);if(!j.items.length)return toast('No walks found there. Try another place.');
  const t=document.createElement('textarea');found=j.items.map(v=>{t.innerHTML=v.snippet.title;return{n:t.value.slice(0,44),v:[v.id.videoId]}});choose(found[0]);$('scenes').scrollTo(0,0)}catch(e){toast('Search failed: '+e.message)}}
const vtime=()=>ready&&!novid()&&player.getCurrentTime?player.getCurrentTime():0;

/* ---------- a walk ---------- */
let S=null,last=Date.now(),timer,chosen=null;
const wake=()=>navigator.wakeLock?.request('screen').catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(S&&!document.hidden)wake()});
async function begin(what,preview){ // what: {free}|{w:workout,s:steps}|{a:adventure}
 if(S)return;sim=!!preview;if(!sim&&!cp&&!await connect())return;
 const a=what.a,segs=what.s||a?.segs;if(a)choose(P(a.place));
 S={what,segs,name:a?.n||what.w?.n||'Free walk',secs:0,km:0,up:0,t:0,seg:-1,adj:0,finds:0,paused:false,moved:false,gap:150,caught:0,base:a?.id==='summit'?game().camp||0:0};
 spd=sim?0:spd;reg.spd.t=clamp(segs?segs[0].v:a?.speed||store.get('start',3.5),range.min,cap());reg.inc.t=segs?segs[0].h:a?.inc||0;reg.spd.ok=reg.inc.ok=false;reg.spd.tries=reg.inc.tries=0;
 document.body.classList.add('live-on');document.body.classList.remove('vid');$('calmart').innerHTML=a?scene(a.id):'';setVideo(!novid());if(ready&&!novid()){player.loadVideoById(cur.id,12);player.playVideo()}wake();if(native)ask('walking',{on:true}).catch(()=>{});live();countdown()}
function countdown(){let n=3;$('num').textContent=n;$('count').hidden=false;clearInterval(timer);timer=setInterval(()=>{if(--n)return $('num').textContent=n;clearInterval(timer);$('count').hidden=true;go()},1000)}
function go(){if(!S)return;stopUntil=0;if(!sim&&!cp){toast('Treadmill disconnected.');return finish()}S.paused=false;S.moved=false;S.zero=false;belt=true;last=Date.now();for(const r of Object.values(reg)){r.ok=false;r.tries=0;r.at=Date.now()}if(!sim){send(0);send(7)}play();live()}
function pause(){if(!S)return;if(S.paused)return countdown();beltStop(2);S.paused=true;S.zero=false;if(ready)player.pauseVideo();live()}
function stopNow(){clearInterval(timer);$('count').hidden=true;beltStop(1);stopUntil=Date.now()+12000;finish()}
function applySeg(i){const x=S.segs[i];S.seg=i;setSpeed(x.v+S.adj,1);setIncline(x.h,1);if(i||S.secs>3)navigator.vibrate?.(120);say(`${x.n}. ${x.m} minutes at ${reg.spd.t}`)}
function modeInfo(){ // title, sub, clock, progress, trail options
 const a=S.what.a,o={live:1,h:70},g=S.what.a?.id;
 if(S.segs){const tot=sum(S.segs,x=>x.m)*60;let end=0,i=0;for(;i<S.segs.length;i++){end+=S.segs[i].m*60;if(S.t<end)break}i=Math.min(i,S.segs.length-1);const nx=S.segs[i+1];
  return{title:S.segs[i].n,sub:nx?`Next: ${nx.n}, ${clamp(nx.v+S.adj,range.min,cap()).toFixed(1)} km/h${nx.h?`, ${nx.h}%`:''}`:'Last step',clock:clock(end-S.t),p:S.t/tot,hs:hillsOf(S.segs),o,i,done:S.t>=tot}}
 const T=a?.terrain,hs=T?.map(h=>[1,h]);
 if(g==='forage')return{title:'Mushroom path',sub:`${S.finds} found, next in ${Math.max(0,Math.round((S.finds+1)*200-S.km*1000))} m`,clock:Math.max(0,1.6-S.km).toFixed(2)+' km',p:S.km/1.6,hs,o,done:S.km>=1.6};
 if(g==='sunset'){const left=2100-S.secs,ahead=Math.round((S.km/2.2*2100-S.secs)/60*10)/10;return{title:left>0?'Before sunset':'After dark',sub:left<=0?'Keep going, the shore is close':S.secs<40?'2.2 km to the far shore':ahead>=0?`${ahead} min ahead of the sun`:`${-ahead} min behind, speed up a little`,clock:left>0?clock(left):'0:00',p:S.km/2.2,hs,o,done:S.km>=2.2}}
 if(g==='ash'){const k=Math.max(.25,S.km*1080/Math.max(60,S.secs));o.chaser=S.secs/1080-S.gap/1000/k;return{title:S.gap>60?'Stay ahead':'It is close!',sub:`Ash ${Math.max(0,Math.round(S.gap))} m behind, moving at ${ashSpeed(S.secs).toFixed(1)} km/h`,clock:clock(1080-S.secs),p:S.secs/1080,hs,o,done:S.secs>=1080}}
 if(g==='falls'){o.up=1;return{title:'Top of the falls',sub:'Steeper gets you there sooner',clock:Math.max(0,Math.ceil(120-S.up))+' m',p:S.up/120,hs,o,done:S.up>=120}}
 if(g==='summit'){o.up=1;o.marks=[.25,.5,.75];const h=S.base+S.up,nx=(Math.floor(h/150)+1)*150;return{title:'Summit expedition',sub:nx>=600?`${Math.ceil(600-h)} m to the summit`:`Camp ${nx/150} in ${Math.ceil(nx-h)} m`,clock:Math.floor(h)+' m',p:h/600,hs,o,done:h>=600}}
 const k=Math.floor(S.km);return{title:'Free walk',sub:`${Math.max(1,Math.round((k+1-S.km)*1000))} m to kilometre ${k+1}`,clock:'',p:S.km-k,hs:[[1,1],[1,3],[1,2],[1,4],[1,2],[1,3],[1,1]],o,done:false}}
function live(){if(!S)return;const m=modeInfo();
 document.body.classList.toggle('segs',!!S.segs);$('ltitle').textContent=S.paused?'Paused':m.title;$('lsub').textContent=S.paused?'Your walk is waiting':m.sub;$('lclock').textContent=m.clock;trail($('ltrail'),m.hs,m.p,m.o);
 if(novid()){$('calmnum').textContent=S.segs?m.clock:clock(S.secs);$('calmsub').textContent=S.segs?'left in this step':'walking'}$('mtime').textContent=clock(S.secs);$('mkm').textContent=S.km.toFixed(2);$('mup').textContent=Math.round(S.up);
 $('dspd').textContent=reg.spd.t.toFixed(1);$('dspdt').textContent=belt&&Math.abs(spd-reg.spd.t)>.16?`now ${spd.toFixed(1)}`:'km/h';$('dinc').textContent=reg.inc.t;$('pause').textContent=S.paused?'Resume':'Pause'}
setInterval(()=>{const now=Date.now(),dt=Math.min(30,(now-last)/1000);last=now;
 if(!S&&cp&&now<stopUntil&&spd>.3&&spd>=stopSpd-.05&&now-stopAt>3000){stopAt=now;beltStop(1)}if(!S)stopSpd=spd;
 if(!S)return;
 if(sim)spd=belt?(Math.abs(spd-reg.spd.t)<.4?reg.spd.t:spd+Math.sign(reg.spd.t-spd)*.4):0;
 if(!belt){if(S.paused&&!sim){if(spd<.1)S.zero=true;else if(S.zero&&$('count').hidden){belt=true;S.paused=false;S.moved=true;play()}}return live()}
 if(spd<.1){if(S.moved){S.still=(S.still||0)+dt;if(S.still>3){belt=false;S.paused=true;S.zero=true;S.still=0;if(ready)player.pauseVideo()}}return live()}
 S.still=0;if(!S.moved){S.moved=true;push('spd');push('inc')}
 S.secs+=dt;S.t+=dt;const dk=spd*dt/3600;S.km+=dk;S.up+=dk*1000*(incSeen!=null&&!sim?Math.max(0,incSeen):reg.inc.t)/100;
 const a=S.what.a?.id;
 if(a==='forage'){const n=Math.min(8,Math.floor(S.km*5));if(n>S.finds){S.finds=n;const f=FINDS[(n-1)%8];toast(`You found ${f}. +3 acorns`);say('You found '+f)}}
 if(a==='ash'){S.gap+=(spd-ashSpeed(S.secs))*dt/3.6;S.gap=Math.min(S.gap,400);if(S.gap<=0){S.caught++;S.gap=90;toast('The ash caught you. New head start: 90 m');say('The ash caught you. Keep moving.')}}
 if(a==='summit'){const h=S.base+S.up,c=Math.floor(h/150);if(S.camp==null)S.camp=Math.floor(S.base/150);if(c>S.camp&&c<4){S.camp=c;toast(`Camp ${c} reached at ${c*150} m`);say(`Camp ${c} reached`)}}
 const terr=S.what.a?.terrain;let m=modeInfo();
 if(S.segs&&m.i!==S.seg&&!m.done)applySeg(m.i);
 if(terr&&!['falls','summit'].includes(a)){const i=clamp(Math.floor(m.p*terr.length),0,terr.length-1);if(i!==S.ti){S.ti=i;setIncline(terr[i],1)}}
 if(!$('rec').checked&&!novid()){const h=store.get('hills',{})[cur.id];if(h){const x=h.filter(q=>q[0]<=vtime()).pop();if(x&&x[1]!==reg.inc.t)setIncline(x[1],1)}}
 if(ready&&player.setPlaybackRate){const r=spd>5.4?1.25:1;if(r!==S.rate)player.setPlaybackRate(S.rate=r)}
 regulate();live();if(m.done){S.done=true;stopNow()}},1000);
let stopAt=0,stopUntil=0,stopSpd=0; // repeat Stop for a few seconds if the belt is not slowing down

/* ---------- rewards ---------- */
const TITLES=['Stroller','Wanderer','Rambler','Pathfinder','Hiker','Hill walker','Ridge walker','Trail guide','Mountaineer','Legend'];
const SNACKS=[
{id:'apple',n:'Apple',lv:1,c:10,xp:1.1,t:'+10% XP'},{id:'mix',n:'Trail mix',lv:2,c:25,xp:1.25,t:'+25% XP'},{id:'cocoa',n:'Hot cocoa',lv:3,c:40,t:'Saves your streak if you miss a day'},
{id:'bun',n:'Honey bun',lv:4,c:45,nut:2,t:'Double acorns'},{id:'sand',n:'Summit sandwich',lv:6,c:70,xp:1.6,t:'+60% XP'},{id:'cakes',n:'Campfire pancakes',lv:8,c:120,xp:2,nut:2,t:'Double XP and acorns'}];
const SIZES={s:{n:'Small',c:15,xp:1.15},m:{n:'Medium',c:35,xp:1.35},b:{n:'Big',c:75,xp:1.75}};
const sizeOf=s=>s.size||({apple:'s',mix:'s',cocoa:'m',bun:'m'}[s.id]||'b');
const allSnacks=(g=game())=>[...SNACKS,...g.custom.map(x=>({...x,lv:1,own:1,c:SIZES[x.size].c,xp:SIZES[x.size].xp,t:`+${Math.round((SIZES[x.size].xp-1)*100)}% XP`}))];
const food={
cookie:'<circle cx="32" cy="33" r="24" fill="#d9a05b"/><path d="M12 24q10-14 28-13" stroke="#edc48c" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="#5c3017"><circle cx="24" cy="27" r="4"/><circle cx="40" cy="25" r="3.500"/><circle cx="32" cy="38" r="4.500"/><circle cx="44" cy="40" r="3.500"/><circle cx="21" cy="42" r="3.500"/></g>',
choc:'<rect x="14" y="8" width="36" height="48" rx="4" fill="#5c3017"/><path d="M19 13h11v9H19zM34 13h11v9H34zM19 26h11v7H19zM34 26h11v7H34z" fill="#7a4424"/><path d="M11 34l7 4 7-4 7 4 7-4 7 4 7-4v20a5 5 0 01-5 5H16a5 5 0 01-5-5z" fill="#7b4fc4"/><path d="M20 48h24" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
ice:'<path d="M18 34h28L32 60z" fill="#dd9444"/><path d="M24 36l12 16M40 36L28 52" stroke="#b86f28" stroke-width="2"/><circle cx="23" cy="28" r="10" fill="#ff9db0"/><circle cx="41" cy="28" r="10" fill="#fff1d6"/><circle cx="32" cy="18" r="11" fill="#9ed8c0"/><path d="M13 33h38" stroke="#f3b877" stroke-width="5" stroke-linecap="round"/>',
drink:'<path d="M15 20h34l-4 36a4 4 0 01-4 4H23a4 4 0 01-4-4z" fill="#ffb84d"/><path d="M16 30h32l-1 9H17z" fill="#ff8f3d"/><rect x="12" y="15" width="40" height="7" rx="3.500" fill="#f4f1ea"/><path d="M34 15l4-11h7" stroke="#e2453c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
crisps:'<path d="M16 8h32l3 48H13z" fill="#e2453c"/><path d="M16 8h32v6H16zM13 50h38v6H13z" fill="#b8302a"/><ellipse cx="32" cy="32" rx="14" ry="11" fill="#ffd166"/><path d="M23 32q9-9 18 0" stroke="#d98a3a" stroke-width="3" fill="none" stroke-linecap="round"/>',
rice:'<path d="M32 9c8 0 24 30 24 38 0 6-4 8-8 8H16c-4 0-8-2-8-8 0-8 16-38 24-38z" fill="#fbfbf7" stroke="#d8d8d0" stroke-width="2"/><path d="M22 36h20v19H22z" fill="#26443a"/><circle cx="26" cy="27" r="1.600" fill="#c9c9bf"/><circle cx="37" cy="24" r="1.600" fill="#c9c9bf"/>',
apple:'<path d="M32 20c-16-8-24 6-20 20 3 11 11 17 20 12 9 5 17-1 20-12 4-14-4-28-20-20z" fill="#e2453c"/><path d="M32 20c0-6 2-9 5-11" stroke="#6b3f1d" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M36 13c6-6 12-4 13-3-2 6-8 7-13 3z" fill="#4fa34a"/><path d="M19 30c1-4 4-6 7-6" stroke="#ffb3a8" stroke-width="3.500" fill="none" stroke-linecap="round"/>',
mix:'<path d="M14 18h36l4 34a5 5 0 01-5 5H15a5 5 0 01-5-5z" fill="#3f86c6"/><path d="M14 18l4-8h28l4 8z" fill="#2f6a9f"/><rect x="17" y="28" width="30" height="20" rx="9" fill="#fff4dc"/><circle cx="26" cy="37" r="4.500" fill="#a8642a"/><circle cx="35" cy="41" r="3.500" fill="#d9480f"/><ellipse cx="38" cy="34" rx="4.500" ry="3" fill="#dda15e"/>',
cocoa:'<path d="M12 26h34v18a11 11 0 01-11 11H23a11 11 0 01-11-11z" fill="#c23b4a"/><path d="M46 30h4a7 7 0 010 15h-4" fill="none" stroke="#c23b4a" stroke-width="5"/><ellipse cx="29" cy="26" rx="17" ry="5" fill="#5c3017"/><circle cx="24" cy="25" r="4" fill="#fff"/><circle cx="33" cy="26" r="4" fill="#ffe9ef"/><path d="M22 16c-3-4 3-5 0-9M34 16c-3-4 3-5 0-9" stroke="#b9b3b0" stroke-width="3" fill="none" stroke-linecap="round"/>',
bun:'<path d="M8 42c0-18 11-27 24-27s24 9 24 27c0 8-48 8-48 0z" fill="#d98a3a"/><path d="M13 32c3-10 10-15 19-15s16 5 19 15c-3 5-6-1-9 3s-6-2-10 2-6-3-10 0-6-2-9-5z" fill="#ffd166"/><path d="M24 25l3-2M36 23l3 2M30 29h3" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
sand:'<path d="M6 46L34 10l24 36z" fill="#e8b36a"/><path d="M8 44h49l-4-7H13z" fill="#5fae4e"/><path d="M13 38h40l-4-6H18z" fill="#e2453c"/><path d="M17 33h32l-4-6H22z" fill="#ffd166"/><path d="M6 46h52v5a3 3 0 01-3 3H9a3 3 0 01-3-3z" fill="#c98b43"/>',
cakes:'<ellipse cx="32" cy="50" rx="26" ry="6" fill="#c9ced6"/><rect x="11" y="39" width="42" height="10" rx="5" fill="#c97b30"/><rect x="12" y="30" width="40" height="10" rx="5" fill="#dd9444"/><rect x="11" y="21" width="42" height="10" rx="5" fill="#c97b30"/><path d="M14 22c4-5 32-5 36 0 1 4-3 3-3 8s-5 5-5 0-6-4-10-3-4 9-8 9-2-8-5-9-6-1-5-5z" fill="#8a4513"/><rect x="26" y="13" width="12" height="8" rx="2" fill="#ffe27a"/>'};
const foodSvg=(id,b=0)=>`<svg viewBox="0 0 64 64" aria-hidden="true"><mask id="m${id}${b}"><rect width="64" height="64" fill="#fff"/>${[[54,18,15],[46,42,17],[22,26,20]].slice(0,b).map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')}</mask><g mask="url(#m${id}${b})">${food[id]}</g></svg>`;
const game=()=>({u:0,extra:0,spent:0,bag:{},active:null,claimed:{},stars:{},camp:0,cocoa:[],paid:1,eaten:0,custom:[],...store.get('game',{})});
const saveGame=g=>{g.u=Date.now();store.set('game',g)};
const logs=()=>store.get('log',[]);
const wxp=w=>w.x??(w.m*10+(w.f?100:0));
const need=n=>200+100*n;
function levelOf(xp){let n=1;while(xp>=need(n)){xp-=need(n);n++}return{n,into:xp,need:need(n)}}
const xpNow=()=>levelOf(sum(logs(),wxp)),acorns=(g=game())=>Math.max(0,sum(logs(),w=>w.c??w.m)+g.extra-g.spent);
const title=n=>TITLES[Math.min(TITLES.length-1,Math.floor((n-1)/1.5))];
function payLevels(){const g=game(),n=xpNow().n;if(n>g.paid){g.extra+=(n-g.paid)*25;g.paid=n;saveGame(g)}}
function streak(){const g=game(),days=new Set([...logs().map(w=>dayKey(w.t)),...g.cocoa]),d=new Date();let n=0;if(!days.has(dayKey(d)))d.setDate(d.getDate()-1);while(days.has(dayKey(d))){n++;d.setDate(d.getDate()-1)}return n}
function cocoaCheck(){const g=game();if(!g.bag.cocoa)return;const days=new Set([...logs().map(w=>dayKey(w.t)),...g.cocoa]),k=n=>{const d=new Date();d.setDate(d.getDate()-n);return dayKey(d)};
 if(!days.has(k(1))&&days.has(k(2))){g.bag.cocoa--;g.cocoa=[...g.cocoa.slice(-20),k(1)];saveGame(g);toast('You missed yesterday, so a hot cocoa kept your streak going.')}}

const dayOf=()=>logs().filter(w=>dayKey(w.t)===dayKey(Date.now()));
const km=l=>sum(l,w=>+w.km),up=l=>sum(l,w=>w.up||0),mn=l=>sum(l,w=>w.m);
const Q={ten:['Walk for 10 minutes',mn,10,'min'],one:['Cover 1 km',km,1,'km'],noon:['Walk before noon',l=>l.filter(w=>new Date(w.t).getHours()<12).length,1,''],
climb:['Climb 30 metres',up,30,'m'],brisk:['Average 4.5 km/h on a walk',l=>Math.max(0,...l.filter(w=>w.m>=8).map(w=>+w.km/w.m*60)),4.5,'km/h'],twice:['Go for two separate walks',l=>l.filter(w=>w.m>=5).length,2,''],
work:['Finish a workout',l=>l.filter(w=>w.f&&!w.a).length,1,''],adv:['Play an adventure',l=>l.filter(w=>w.a).length,1,''],long:['Walk 25 minutes in one go',l=>Math.max(0,...l.map(w=>w.m)),25,'min']};
const TIER=[['ten','one','noon'],['climb','brisk','twice'],['work','adv','long']],PAY=[6,10,14];
const WEEK=[['Walk on four different days',l=>new Set(l.map(w=>dayKey(w.t))).size,4,'days'],['Climb 200 metres',up,200,'m'],['Finish two adventures',l=>l.filter(w=>w.a&&w.f).length,2,''],['Walk 90 minutes in total',mn,90,'min'],['Finish three workouts',l=>l.filter(w=>w.f&&!w.a).length,3,'']];
const fmt=v=>+(+v).toFixed(1);
function questRow(id,q,l,pay,key){const g=game(),v=q[1](l),ok=v>=q[2],got=(g.claimed[key]||[]).includes(id);
 return`<div class="li"><div class="grow"><h3>${q[0]}</h3><div class="meter" style="margin:7px 0 4px"><i style="width:${Math.min(100,v/q[2]*100)}%"></i></div><p class="mute sm num">${fmt(Math.min(v,q[2]))} of ${q[2]} ${q[3]}</p></div>${got?'<span class="mute sm">Claimed</span>':`<button class="pill ${ok?'pri':''}" ${ok?'':'disabled'} data-claim="${key}|${id}|${pay}">${ok?'Claim ':''}${pay} acorns</button>`}</div>`}

/* ---------- finishing ---------- */
function finish(){const s=S;S=null;stopAt=Date.now();if(ready)player.pauseVideo();document.body.classList.remove('live-on','vid');if(native)ask('walking',{on:false}).catch(()=>{});window.speechSynthesis?.cancel();const pv=sim;sim=false;if(pv)spd=0;if(!s)return;
 if(!pv&&s.secs<60){toast('Under a minute, so it was not saved.');return refresh()}if(s.secs<3)return;
 const a=s.what.a,g=game(),sn=allSnacks(g).find(x=>x.id===g.active),m=Math.round(s.secs/60),stars=a&&s.done?a.stars(s):0,before=xpNow();
 const x=Math.round((m*10+s.up*2+(s.done?100:0)+stars*30)*(sn?.xp||1)),c=Math.round((m+s.finds*3+(s.done?10:0))*(sn?.nut||1));
 if(!pv){const l=logs();l.unshift({t:Date.now(),m,km:+s.km.toFixed(2),up:Math.round(s.up),x,c,n:s.name,s:Math.round(s.secs),d:DEV,...(a&&{a:a.id}),...(s.done&&{f:1})});
  if(sn){g.active=null;}
  if(a&&s.done){g.stars[a.id]=Math.max(stars,g.stars[a.id]||0);store.set('done',Math.max(store.get('done',0),adventures.indexOf(a)+1))}
  if(a?.id==='summit')g.camp=s.done?0:Math.round(s.base+s.up);
  saveGame(g);store.set('log',l.slice(0,2000));store.set('total',store.get('total',0)+s.km);payLevels();cloud?.();if(native)healthPush().catch(e=>{note('health: '+e.message);toast("Couldn't save to Health Connect. It will try again next time.")})}
 const now=xpNow();refresh();
 $('sum').innerHTML=`<div class="in"><h1>${s.done?(a?`${esc(s.name)} complete`:'Workout complete'):'Walk finished'}</h1><p class="mute">${pv?'This was a preview, so nothing was saved.':esc(s.name)}</p>${stars?`<p class="stars" style="font-size:34px" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</p>`:''}
 <div class="grid2 mt">${tile('time','time','Time',clock(s.secs),'')}${tile('dist','dist','Distance',s.km.toFixed(2),'km')}${tile('climb','climb','Climbed',Math.round(s.up),'m')}${tile('steps','steps','Steps',Math.round(s.km*1350).toLocaleString('en'),'est.')}</div>
 <div class="card mt"><div class="row between"><h3>+${x} XP</h3><h3 style="color:var(--nut)">+${c} acorns</h3></div>${sn?`<p class="mute sm">${esc(sn.n)} boost: ${sn.t}</p>`:''}<div class="meter mt"><i style="width:${now.into/now.need*100}%"></i></div><p class="mute sm" style="margin-top:6px">${now.n>before.n?`<b style="color:var(--tint)">Level ${now.n} reached!</b> +25 acorns${SNACKS.filter(q=>q.lv>before.n&&q.lv<=now.n).map(q=>`. ${q.n} unlocked`).join('')}`:`${now.need-now.into} XP to level ${now.n+1}`}</p></div><button class="btn pri full" style="margin-top:16px" data-close>Done</button></div>`;
 $('sum').showModal();if(!pv)say(s.done?'Well done. Workout complete.':'Walk saved.')}

/* ---------- drawing the tabs ---------- */
const ic=n=>`<svg class="i" viewBox="0 0 24 24"><use href="#i-${n}"/></svg>`;
const tile=(c,i,n,v,u)=>`<div class="card"><span class="cat" style="color:var(--${c})">${ic(i)}${n}</span><div class="big num" style="margin-top:8px">${v}<small>${u}</small></div></div>`;
let sel=6;
function refresh(){const l=logs(),g=game(),t=dayOf(),wk=l.filter(w=>w.t>=monday()),goal=store.get('goal',7);
 $('date').textContent=new Date().toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'});
 const d7=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{d,n:realSteps?+(realSteps[dayKey(d)]||0):Math.round(km(l.filter(w=>dayKey(w.t)===dayKey(d)))*1350)}}),mx=Math.max(2000,...d7.map(x=>x.n));
 $('stepsrc').textContent=realSteps?'From Health Connect':'Estimated from treadmill distance';$('csteps').textContent=d7[sel].n.toLocaleString('en');$('cday').textContent=sel===6?'Today':d7[sel].d.toLocaleDateString('en',{weekday:'long'});
 $('chart').innerHTML=d7.map((x,i)=>`<button class="${i===sel?'sel':''}" data-d="${i}" aria-label="${x.d.toLocaleDateString('en',{weekday:'long'})}, ${x.n} steps"><i style="height:${x.n/mx*96}px"></i>${x.d.toLocaleDateString('en',{weekday:'narrow'})}</button>`).join('');
 $$('#chart button').forEach(b=>b.onclick=()=>{sel=+b.dataset.d;refresh()});
 const n=streak();$('tiles').innerHTML=tile('dist','dist','Distance',km(t).toFixed(1),'km')+tile('time','time','Time',mn(t),'min')+tile('climb','climb','Climbed',Math.round(up(t)),'m')+tile('nut','fire','Streak',n,n===1?'day':'days');
 const seed=Math.floor(new Date(dayKey(Date.now()))/864e5),dk=dayKey(Date.now()),wkK='w'+dayKey(monday());
 $('quests').innerHTML=TIER.map((x,i)=>{const id=x[(seed+i*2)%3];return questRow(id,Q[id],t,PAY[i],dk)}).join('');
 const wi=Math.floor(monday()/6048e5)%WEEK.length;$('weekly').innerHTML=questRow('g',[`Walk ${goal} km`,km,goal,'km'],wk,25,wkK)+questRow('c'+wi,WEEK[wi],wk,40,wkK);
 $$('[data-claim]').forEach(b=>b.onclick=()=>{const[k,id,p]=b.dataset.claim.split('|'),g=game();if((g.claimed[k]||[]).includes(id))return;g.claimed={...Object.fromEntries(Object.entries(g.claimed).slice(-14)),[k]:[...(g.claimed[k]||[]),id]};g.extra+=+p;saveGame(g);toast(`+${p} acorns`);refresh()});
 $('log').innerHTML=l.length?l.slice(0,8).map(w=>`<div class="li"><div class="grow"><h3>${esc(w.n||'Walk')}</h3><p class="mute sm">${new Date(w.t).toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})}, ${w.m} min${w.up?`, ${w.up} m up`:''}</p></div><b class="num">${(+w.km).toFixed(2)} km</b></div>`).join(''):'<div class="li mute">Your first walk will show up here.</div>';
 /* camp */
 const L=xpNow(),A=acorns(g);$('rank').textContent=`Level ${L.n}, ${title(L.n)}`;$('xptext').textContent=`${L.need-L.into} XP to level ${L.n+1}`;$('xpbar').style.width=L.into/L.need*100+'%';$('nuts').textContent=A;
 const shelf=allSnacks(g),ac=shelf.find(x=>x.id===g.active);$('active').textContent=ac?`${ac.n} eaten: ${ac.t} on your next walk.`:'No snack eaten yet for your next walk.';
 $('snacks').innerHTML=Object.entries(SIZES).map(([z,Z])=>`<p class="sz">${Z.n}</p><div class="snacks">`+shelf.filter(s=>sizeOf(s)===z).map(s=>{const own=g.bag[s.id]||0,lock=L.n<s.lv,auto=s.id==='cocoa';return`<div class="snack ${lock?'locked':''}">${foodSvg(s.ic||s.id)}<b>${esc(s.n)}${own?` (${own})`:''}</b><span class="mute">${s.t}</span>${lock?`<span class="pill" style="display:grid;place-items:center;color:var(--mute)">Level ${s.lv}</span>`:own&&!auto?`<button class="pill pri" data-eat="${s.id}" ${g.active?'disabled':''}>Eat</button>`:`<button class="pill" data-buy="${s.id}" ${A<s.c?'disabled':''}>${s.c} acorns</button>`}${s.own?`<button class="edit" data-edit="${s.id}">Edit</button>`:''}</div>`}).join('')+'</div>').join('');
 $$('[data-edit]').forEach(b=>b.onclick=()=>snackDialog(b.dataset.edit));
 $$('[data-buy]').forEach(b=>b.onclick=()=>{const g=game(),s=allSnacks(g).find(x=>x.id===b.dataset.buy);if(acorns(g)<s.c)return;g.spent+=s.c;g.bag[s.id]=(g.bag[s.id]||0)+1;saveGame(g);refresh();toast(s.id==='cocoa'?'Cocoa packed. It is used by itself if you miss a day.':s.n+' packed')});
 $$('[data-eat]').forEach(b=>b.onclick=()=>eat(b));
 $('road').innerHTML=[...Array(12)].map((_,i)=>{const n=i+1,s=SNACKS.find(x=>x.lv===n);return`<div class="rn ${n<=L.n?'got':''} ${n===L.n?'now':''}"><b>${n}</b>${s?s.n:n===1?'':'25 acorns'}</div>`}).join('');
 const B=[['First walk',l.length,1],['3-day streak',n,3],['7-day streak',n,7],['Ten walks',l.length,10],['25 km walked',km(l),25],['500 m climbed',up(l),500],['One-hour walk',Math.max(0,...l.map(w=>w.m)),60],['All adventures',Object.keys(g.stars).length,6],['Ten snacks eaten',g.eaten,10]];
 $('badges').innerHTML=B.map(([n,v,t])=>`<div class="${v>=t?'got':''}"><b>${v>=t?'✓':Math.floor(v/t*100)+'%'}</b>${n}</div>`).join('');
 drawExplore();$('stval').textContent=store.get('start',3.5).toFixed(1)+' km/h';$('capval').textContent=store.get('cap',6.4).toFixed(1);$('goalval').textContent=goal+' km'}
function eat(b){const id=b.dataset.eat,g=game(),s=allSnacks(g).find(x=>x.id===id),box=b.parentElement;if(g.active)return;g.bag[id]--;g.active=id;g.eaten++;saveGame(g);b.disabled=true;let n=0;
 const t=setInterval(()=>{n++;navigator.vibrate?.(25);box.querySelector('svg').outerHTML=n<4?foodSvg(s.ic||id,n):'<svg viewBox="0 0 64 64"></svg>';if(n>=4){clearInterval(t);toast(`${s.n} eaten. ${s.t} on your next walk.`);refresh()}},330)}
let draft=null;
function snackDialog(id){const g=game(),x=g.custom.find(c=>c.id===id);if(!x&&g.custom.length>=12)return toast('The shelf holds 12 of your own snacks. Remove one first.');draft=x?{...x}:{id:'my'+Date.now(),n:'',size:'s',ic:'cookie'};$('sdt').textContent=x?'Edit snack':'Add a snack';$('sname').value=draft.n;$('sdel').hidden=!x;drawDraft();$('snackdlg').showModal()}
function drawDraft(){$('ssize').innerHTML=Object.entries(SIZES).map(([k,z])=>`<button type="button" data-z="${k}" class="${draft.size===k?'on':''}" aria-pressed="${draft.size===k}">${z.n}</button>`).join('');const z=SIZES[draft.size];$('sinfo').textContent=`Costs ${z.c} acorns and gives ${Math.round((z.xp-1)*100)}% more XP on your next walk.`;
 $('sicons').innerHTML=['cookie','choc','ice','drink','crisps','rice','apple','mix','cocoa','bun','sand','cakes'].map(k=>`<button type="button" data-ic="${k}" class="${draft.ic===k?'on':''}" aria-label="${{choc:'chocolate',ice:'ice cream',rice:'rice ball',mix:'trail mix',sand:'sandwich',cakes:'pancakes'}[k]||k}" aria-pressed="${draft.ic===k}">${foodSvg(k)}</button>`).join('');
 $$('[data-z]').forEach(b=>b.onclick=()=>{draft.size=b.dataset.z;drawDraft()});$$('[data-ic]').forEach(b=>b.onclick=()=>{draft.ic=b.dataset.ic;drawDraft()})}
$('addsnack').onclick=()=>snackDialog();
$('snackform').onsubmit=e=>{e.preventDefault();draft.n=$('sname').value.trim();if(!draft.n)return;const g=game(),i=g.custom.findIndex(c=>c.id===draft.id);if(i<0)g.custom.push(draft);else g.custom[i]=draft;saveGame(g);$('snackdlg').close();refresh();toast(draft.n+' is on the shelf')};
$('sdel').onclick=()=>{const g=game(),s=allSnacks(g).find(x=>x.id===draft.id);g.extra+=(g.bag[draft.id]||0)*s.c;delete g.bag[draft.id];if(g.active===draft.id)g.active=null;g.custom=g.custom.filter(c=>c.id!==draft.id);saveGame(g);$('snackdlg').close();refresh();toast('Removed. Packed ones were refunded.')};

/* ---------- Health Connect ---------- */
const DEV=store.get('dev',null)||(()=>{const d=Math.random().toString(36).slice(2,8);store.set('dev',d);return d})(),APK='https://github.com/cartoonchaser/treadmill-app/releases/latest/download/Trailpad.apk';
async function healthCheck(){if(native)try{health=await ask('healthStatus');if(health.steps){realSteps=(await ask('healthSteps')).days}await healthPush()}catch(e){note('health: '+e.message)}drawHealth();refresh()}
async function healthPush(){if(!health?.save)return;const sent=store.get('hc',[]),w=logs().filter(x=>x.d===DEV&&x.s&&!sent.includes(x.t)).slice(0,50);if(!w.length)return;
 await ask('healthSave',{walks:w.map(x=>({t:x.t,s:x.s,km:x.km,up:x.up||0,n:x.n}))});store.set('hc',[...w.map(x=>x.t),...sent].slice(0,500));toast(w.length>1?`${w.length} walks saved to Health Connect`:'Saved to Health Connect')}
function drawHealth(){const h=health,b=$('hcb');b.hidden=false;
 if(!native){$('hcs').textContent='Needs the Android app. A website is not allowed to write health data.';b.textContent='Get app';b.onclick=()=>open(APK)}
 else if(h?.state==='none'){$('hcs').textContent="This device doesn't support Health Connect.";b.hidden=true}
 else if(h?.save){$('hcs').textContent=h.steps?'On. Walks are saved, steps are read.':'On for walks. Steps are not allowed yet.';b.textContent='Manage';b.onclick=()=>ask('healthOpen').catch(e=>toast(e.message))}
 else{$('hcs').textContent='Save walks to Samsung Health, Google Health and other apps that use it.';b.textContent='Connect';b.onclick=async()=>{try{health=await ask('healthConnect');if(!health.save)toast('Access was not allowed. You can change it in Health Connect.');await healthCheck()}catch(e){toast(e.message)}}}}
document.addEventListener('visibilitychange',()=>{if(native&&!document.hidden&&!S)healthCheck()});
window.nativeBack=()=>{const d=$$('dialog[open]').pop();if(d){d.close();return true}if(document.body.classList.contains('live-on')){toast('Press Stop to end your walk');return true}if(!$$('.tab.on')[0].matches('[data-t=home]')){showTab('home');return true}return false};
function drawExplore(){const g=game(),done=store.get('done',0);
 $('advs').innerHTML=adventures.map((a,i)=>{const lock=i>done;return`<button class="adv" data-a="${i}" ${lock?'disabled':''}><div class="art">${scene(a.id)}${lock?`<div class="lock">Finish ${adventures[i-1].n} to unlock</div>`:''}</div><div class="body"><div class="row between"><h3 style="font-size:20px">${a.n}</h3><span class="stars">${g.stars[a.id]?'★'.repeat(g.stars[a.id])+'☆'.repeat(3-g.stars[a.id]):''}</span></div><p class="mute sm">${a.mode}: ${a.id==='summit'&&g.camp?`${g.camp} of 600 m climbed`:a.goal}</p></div></button>`}).join('');
 $('works').innerHTML=workouts.map((w,i)=>{const s=w.s;return`<button class="wk" data-w="${i}"><div class="row between"><h3>${w.n}</h3><span class="mute sm">${s?mins(s)+' min':'25 min or so'}</span></div><p class="mute sm">${w.d}</p>${s?`<div class="trail mt" id="tw${i}"></div>`:''}</button>`}).join('');
 workouts.forEach((w,i)=>w.s&&trail($('tw'+i),hillsOf(w.s),null,{h:38}));
 $$('[data-a]').forEach(b=>b.onclick=()=>detail({a:adventures[b.dataset.a]}));$$('[data-w]').forEach(b=>b.onclick=()=>{const w=workouts[b.dataset.w];detail({w,s:w.s||w.make()})})}
function detail(x){chosen=x;const a=x.a,s=x.s||a?.segs,c=cap(),fast=s&&Math.max(...s.map(q=>q.v))>c;
 $('sheet').innerHTML=`${a?`<div class="art" style="height:170px">${scene(a.id)}</div>`:''}<div class="in"><h1>${(a||x.w).n}</h1><p class="mute">${a?a.how:x.w.d}</p>
 <div class="card mt"><div class="trail" id="dt"></div><p class="sm" style="margin-top:8px">${s?`${mins(s)} min, up to ${Math.min(c,Math.max(...s.map(q=>q.v)))} km/h, incline up to ${Math.max(...s.map(q=>q.h))}%`:a.goal}</p></div>
 ${fast?`<p class="sm mt" style="color:var(--steps)">Your speed limit is ${c} km/h, so faster steps are capped.</p>`:''}
 ${s?`<div class="card mt steps">${s.map(q=>`<div><span>${q.n}</span><span class="mute num">${q.m} min, ${Math.min(c,q.v)} km/h${q.h?`, ${q.h}%`:''}</span></div>`).join('')}</div>`:''}
 <label class="card row between mt"><span><b>Scenery video</b><br><span class="mute sm">${a?a.place:cur.n}</span></span><input type="checkbox" class="sw" id="dvid" ${novid()?'':'checked'}></label><button class="btn pri full" style="margin-top:16px" id="dgo">${cp?'':'Connect and '}${cp?'Start':'start'} ${a?'adventure':'workout'}</button><button class="btn full" id="dprev">Preview without treadmill</button><button class="btn full" data-close style="background:none">Not now</button></div>`;
 $('sheet').showModal();$('sheet').scrollTop=0;trail($('dt'),s?hillsOf(s):a.terrain.map(h=>[1,h]),a?.id==='summit'?game().camp/600:null,{h:76,up:['falls','summit'].includes(a?.id),marks:a?.id==='summit'?[.25,.5,.75]:[]});
 $('dvid').onchange=()=>setVideo($('dvid').checked);$('dgo').onclick=()=>{$('sheet').close();showTab('walk');begin(chosen)};$('dprev').onclick=()=>{$('sheet').close();begin(chosen,true)}}

/* ---------- wiring ---------- */
$$('nav')[0].innerHTML=[['home','home','Summary'],['walk','walk','Walk'],['trails','climb','Explore'],['camp','camp','Camp'],['family','fam','Family']].map(([k,i,n])=>`<button data-go="${k}">${ic(i)}${n}</button>`).join('');
function showTab(t){$$('.tab').forEach(x=>x.classList.toggle('on',x.dataset.t===t));$$('nav [data-go]').forEach(b=>{b.classList.toggle('on',b.dataset.go===t);b.toggleAttribute('aria-current',b.dataset.go===t)});scrollTo(0,0);refresh();if(t==='camp')$('road').scrollLeft=Math.max(0,(xpNow().n-2)*92)}
$$('[data-go]').forEach(b=>b.onclick=()=>showTab(b.dataset.go));
$$('[data-v]').forEach(b=>b.onclick=()=>{$$('[data-v]').forEach(x=>{x.classList.toggle('on',x===b);$(x.dataset.v).hidden=x!==b});drawExplore()});
document.addEventListener('click',e=>{if(e.target.matches('[data-close]')||e.target.tagName==='DIALOG')e.target.closest('dialog').close()});
$('connect').onclick=connect;$('gofree').onclick=()=>begin({free:1});$('demo').onclick=()=>begin({free:1},true);
$('pause').onclick=pause;$('stop').onclick=stopNow;$('cancel').onclick=()=>{clearInterval(timer);$('count').hidden=true;if(S.secs>0){S.paused=true;live()}else{S=null;sim=false;if(ready)player.pauseVideo();document.body.classList.remove('live-on');if(native)ask('walking',{on:false}).catch(()=>{})}};
$('vidbtn').onclick=()=>setVideo(novid());$('vidset').onchange=()=>setVideo($('vidset').checked);
$('eye').onclick=()=>{const on=document.body.classList.toggle('vid');if(on)toast('Video only. Tap the eye to bring controls back.')};
$$('#live [data-s]').forEach(b=>b.onclick=()=>{const d=+b.dataset.s,o=reg.spd.t;setSpeed(o+d);if(S?.segs)S.adj+=reg.spd.t-o;if(reg.spd.t===o&&d>0)toast(`Your limit is ${cap()} km/h. Change it in Settings.`)});
$$('#live [data-i]').forEach(b=>b.onclick=()=>{setIncline(reg.inc.t+ +b.dataset.i);if($('rec').checked&&!novid()){const h=store.get('hills',{}),t=vtime();h[cur.id]=[...(h[cur.id]||[]).filter(p=>p[0]<t),[t,reg.inc.t]];store.set('hills',h)}});
const stepper=(a,k,d,lo,hi)=>$$(`[data-${a}]`).forEach(b=>b.onclick=()=>{store.set(k,clamp(Math.round((store.get(k,d)+ +b.dataset[a])*10)/10,lo,hi));refresh()});
stepper('st','start',3.5,1,6);stepper('cap','cap',6.4,2,12);stepper('goal','goal',7,1,100);
$('findform').onsubmit=e=>{e.preventDefault();find($('place').value)};$('openset').onclick=()=>$('settings').showModal();
$('key').value=store.get('key','');$('key').onchange=()=>store.set('key',$('key').value.trim());$('voice').checked=store.get('voice',true);$('voice').onchange=()=>store.set('voice',$('voice').checked);
$('copylog').onclick=()=>copyText(bt.join('\n')||'Nothing yet').then(()=>toast('Copied'),()=>toast("Couldn't copy. Select the text instead."));
var cloud=null; // set by sync.js
setVideo(!novid());payLevels();cocoaCheck();dot();showTab('home');drawHealth();if(native)ask('hello').then(healthCheck,()=>{});
