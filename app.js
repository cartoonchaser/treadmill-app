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
 if(m.ev==='data')return heard('2acd',m.bytes);
 if(m.ev==='heard')return heard(m.char,m.bytes);if(m.ev==='found')return foundDev(m);if(m.ev==='scanEnd')return scanEnd(m);if(m.ev==='reply')return heard('2ad9',m.bytes);if(m.ev==='gone')return gone();
 const c=calls[m.id];if(!c)return;delete calls[m.id];m.error?c[1](Error(m.error)):c[0](m.value||{})};
let toastT;const toast=t=>{$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),3200)};
const say=t=>{if(!$('voice').checked)return;if(native)return void ask('say',{text:t}).catch(()=>{});if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(t))};
const copyText=t=>native?ask('copy',{text:t}):navigator.clipboard.writeText(t);
let lastStatus='';const status=t=>{$('status').textContent=t;lastStatus=/^Connected/.test(t)?'':t;$$('.qstat').forEach(e=>e.textContent=lastStatus)};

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
{id:'forage',n:'Mushroom path',place:'Forest trail',mode:'Forage',how:'Something is hiding every 200 metres. Each find is worth 10 XP. The path rolls up and down by itself.',goal:'1.6 km',terrain:[0,1,2,1,3,2,1,2,0],speed:3.5,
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
const effort=(v,h)=>h+Math.max(0,v-2.5)*.9,hillsOf=s=>s.flatMap(x=>x.v2==null?[[x.m,effort(x.v,x.h)]]:[0,.33,.67,1].map(f=>[x.m/4,effort(x.v+(x.v2-x.v)*f,x.h+(x.h2-x.h)*f)]));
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
let cp=null,drv=null,range={min:1,max:12.2},spd=0,belt=false,sim=false,gen=0,queue=Promise.resolve(),incSeen=null,appVer=0;
const reg={spd:{t:3,ok:true,tries:0,at:0,prev:0},inc:{t:0,ok:true,tries:0,at:0,prev:0}},bt=[];
const note=t=>{bt.push(new Date().toTimeString().slice(0,8)+'  '+t);if(bt.length>300)bt.shift();$('btlog').textContent=bt.slice(-60).join('\n')};
const cap=()=>Math.min(store.get('cap',6.4),range.max),wait=ms=>new Promise(r=>setTimeout(r,ms));
const hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join(' ');
// cp is the open connection: {name,has(char),write(char,bytes,first),read(char)}. Stop cancels everything still queued.
function tx(c,b){const g=gen;queue=queue.then(()=>{if(g!==gen||!cp)return;note(`${c} > ${hex(b)}`);return cp.write(c,b)}).catch(e=>note(`${c} failed: ${e.message}`));return queue}
async function txStop(c,b){for(let i=0;i<8&&cp;i++)try{note(`${c} > ${hex(b)} (stop)`);await cp.write(c,b,true);return}catch(e){note('stop retry: '+e.message);await wait(150)}}

// standard fitness treadmills
const ftms={n:'standard',
 async hello(){await tx('2ad9',[0]);return true},
 start(){tx('2ad9',[0]);tx('2ad9',[7])},
 set(k,r){tx('2ad9',[0]);if(k==='spd'&&r.tries%2===0)tx('2ad9',[7]);const n=Math.round(r.t*(k==='spd'?100:10));tx('2ad9',[k==='spd'?2:3,n&255,n>>8&255])},
 stop(code){txStop('2ad9',[8,code])}};

// UREVO's own protocol. A message is 02, the body, a check byte and 03.
const frame=(...b)=>[2,...b,(b.reduce((a,x)=>a+x,0)&255)^0x5a,3];
const MPH=.1609344;let unit=store.get('unit',MPH),raw=0,seen=0,full=0,unitVote=0,waits=[],lastSet={k:'',at:0};
const until=(test,ms)=>new Promise(ok=>{const w={test,ok};waits.push(w);setTimeout(()=>{waits=waits.filter(x=>x!==w);ok(null)},ms)});
const talk=(c,b,test,ms=2500)=>{const w=until(test,ms);tx(c,b);return w};
const urevo={n:'UREVO',
 async hello(){if(!await talk('fff2',frame(0x51),(c,b)=>c==='fff1'&&b[1]===0x51))return false;
  await talk('fff2',frame(0x50,3),(c,b)=>c==='fff1'&&b[1]===0x50);
  if(cp?.has('fee2'))await talk('fee2',[0x5a,0xa5,1,3,0,1,0x10,0,0,0xcc,0x76],(c,b)=>c==='fee1'&&b[0]===0x5a);return true},
 async start(){const g=gen,on=()=>g===gen&&belt&&cp,GO=frame(0x53,1,0,0,0,0,0,0,0,0);if(spd>.3)return;
  await this.hello();if(!on())return;await wait(800);if(!on())return;tx('fff2',GO);await wait(180);if(!on())return;
  await talk('fff2',frame(0x40,2),(c,b)=>c==='fff1'&&b[1]===0x40);if(!on())return;await wait(450);if(!on())return;
  const ok=await talk('fff2',GO,(c,b)=>c==='fff1'&&b[1]===0x53,4000);if(!on())return;tx('fff2',frame(0x50,2));if(ok||spd>.3)return;
  note('start was not confirmed');if(cp.has('2ad9')){note('trying the standard way');drv=ftms;ftms.start()}else toast('The treadmill did not confirm the start. Try its remote.')},
 set(){const v=clamp(Math.min(Math.round(reg.spd.t/unit),Math.floor(cap()/unit+.01)),1,255),b=frame(0x53,2,v,Math.round(reg.inc.t*10)),k=hex(b);if(k===lastSet.k&&Date.now()-lastSet.at<600)return;lastSet={k,at:Date.now()};tx('fff2',b)},
 stop(code){lastSet.k='';txStop('fff2',code===2?frame(0x53,10):frame(0x53,3))},
 heard(b){if(b[0]!==2||b[1]!==0x51)return;seen=Date.now();
  if(b.length>=25){const s=(b.slice(1,b.length-2).reduce((a,x)=>a+x,0)&255)^0x5a;if(s!==b[b.length-2])return note('unreadable status: '+hex(b));full=seen;raw=b[3];spd=raw*unit;incSeen=b[4]/10}
  else if(seen-full>1500)spd=0}};
// the UREVO status counts in tenths of a mile or of a kilometre; the standard channel says which
function checkUnit(k){if(raw<8||k<.5||Date.now()-full>1200)return;const r=k/raw,u=Math.abs(r-.1)<.012?.1:Math.abs(r-MPH)<.015?MPH:0;if(!u||u===unit){unitVote=0;return}if(++unitVote>2){unitVote=0;unit=u;store.set('unit',u);lastSet.k='';spd=raw*unit;Object.assign(reg.spd,{ok:false,tries:0,at:0});note('treadmill counts in '+(u===.1?'km/h':'mph'))}}
function heard(c,b){if(c==='2acd'){const v=new DataView(new Uint8Array(b).buffer),f=v.getUint16(0,true);let o=2,k=null;if(!(f&1)&&b.length>=4){k=v.getUint16(o,true)/100;o+=2}if(f&2)o+=2;if(f&4)o+=3;
   if(drv===urevo){if(k!=null){checkUnit(k);if(Date.now()-full>4000)spd=k}}else{if(k!=null)spd=k;if(f&8&&b.length>=o+2)incSeen=v.getInt16(o,true)/10}return}
 if(!(c==='fff1'&&b.length>=25))note(`${c} < ${hex(b)}`);if(c==='fff1')urevo.heard(b);
 waits=waits.filter(w=>{if(!w.test(c,b))return true;w.ok(b);return false})}
setInterval(()=>{if(cp&&drv===urevo&&belt&&!sim&&spd>.3&&Date.now()-seen>2500)tx('fff2',frame(0x51))},2500);

function push(k){const r=reg[k];r.at=Date.now();r.tries++;if(!sim&&cp)drv.set(k,r)}
function setSpeed(v,quiet){const r=reg.spd;r.t=clamp(Math.round(v*10)/10,range.min,cap());r.ok=false;r.tries=0;if(belt&&spd>0)push('spd');if(!quiet)live()}
function setIncline(v,quiet){const r=reg.inc;r.t=clamp(v,0,9);r.ok=false;r.tries=0;if(belt&&spd>0)push('inc');if(!quiet)live()}
// keeps asking until the belt really is at the chosen speed
function regulate(){for(const k of['spd','inc']){const r=reg[k],cur=k==='spd'?spd:incSeen;if(cur==null)continue;
  const near=Math.abs(cur-r.t)<(k==='spd'?.16:.6),moving=Math.abs(cur-r.prev)>.04;r.prev=cur;
  if(near){r.ok=true;continue}
  if(r.ok){if(k==='spd'&&!moving&&Date.now()-r.at>4000&&cur>0)r.t=Math.round(cur*10)/10;continue} // changed on the remote: follow it
  if(moving||Date.now()-r.at<2200)continue;
  if(r.tries<(k==='spd'?9:4))push(k);else if(r.tries<90){r.tries=99;note(k+' not accepted, wanted '+r.t+', belt at '+cur);if(k==='spd')toast('The treadmill is ignoring speed changes. Use the remote, then copy the messages in Settings.')}}}
function beltStop(code){gen++;queue=Promise.resolve();belt=false;if(!sim&&cp)drv.stop(code)}
const gone=()=>{if(!cp)return;cp=null;spd=0;gen++;note('disconnected');if(S&&belt){belt=false;S.paused=true;live()}status('Disconnected. Use the remote to control the belt.');toast('Treadmill disconnected. Use the remote.');dot()};
const dot=()=>{$('dot').style.background=cp?'var(--time)':'var(--mute)';$('connect').textContent=cp?'Connected':'Connect';$('connect').disabled=!!cp;drawQuick()};

/* connecting, with a window that always says what is going on */
const LISTEN=['2acd','2ad9','fff1','fee1'],APK='https://github.com/cartoonchaser/treadmill-app/releases/latest/download/Trailpad.apk';
let joining=null,near=[],openBusy=false;
function connect(){if(cp)return Promise.resolve(true);if(joining)return joining.p;let ok;const p=new Promise(r=>ok=r);joining={p,ok};near=[];openBusy=false;$('btdlg').showModal();native?searchApp():searchWeb();return p}
function joined(v){const j=joining;joining=null;if($('btdlg').open)$('btdlg').close();j?.ok(v)}
$('btdlg').addEventListener('close',()=>{if(!joining)return;if(native&&appVer>1){ask('scanStop').catch(()=>{});if(openBusy)ask('close').catch(()=>{})}status('Not connected');joined(false)});
function btShow(text,o={}){status(text);$('btstat').textContent=text;$('btspin').hidden=!o.busy;$('bttips').hidden=!o.tips;
 $('btlist').innerHTML=near.length&&!openBusy?near.map((d,i)=>`<button class="li" data-dev="${i}"><div class="grow"><h3>${esc(d.name||'Unnamed device')}</h3><p class="mute sm">${d.good?'Looks like your treadmill':'Other device'}</p></div><span class="pill ${d.good?'pri':''}" style="display:grid;place-items:center">Connect</span></button>`).join(''):'';
 $('btlist').hidden=!$('btlist').innerHTML;$$('[data-dev]').forEach(b=>b.onclick=()=>openApp(near[b.dataset.dev]));
 $('btacts').innerHTML=(o.acts||[]).map(([n],i)=>`<button class="btn full ${i?'':'pri'}" data-act="${i}">${n}</button>`).join('');$$('[data-act]').forEach(b=>b.onclick=o.acts[b.dataset.act][1])}
const btFail=(text,acts)=>{openBusy=false;note('connect: '+text);btShow(text,{tips:true,acts})};
async function searchApp(){near=[];openBusy=false;
 if(appVer<2)return btShow('This needs the newest Trailpad app. The installed one has the old Bluetooth code.',{acts:[['Get the new app',()=>location.href=APK],['Try anyway',oldApp]]});
 btShow('Searching for your treadmill…',{busy:true});
 try{await ask('scan')}catch(e){if(!joining)return;if(e.message==='NO_PERMISSION')return btFail('Trailpad is not allowed to use Bluetooth. Allow Nearby devices in its settings, then come back.',[['Open settings',()=>ask('appSettings')],['Try again',searchApp]]);btFail(e.message+'.',[['Try again',searchApp]])}}
function foundDev(m){if(!joining||openBusy)return;const good=/^(URTM|UREVO|SYWP)/i.test(m.name)||m.services.includes('1826');if(!good&&!m.name)return;
 const d={id:m.id,name:m.name,good,rssi:m.rssi},i=near.findIndex(x=>x.id===m.id);if(i<0)near.push(d);else near[i]=d;near.sort((a,b)=>b.good-a.good||b.rssi-a.rssi);
 if(/^(URTM|UREVO)/i.test(m.name))return openApp(d);btShow('Searching for your treadmill…',{busy:true})}
function scanEnd(m){if(!joining||openBusy)return;if(m.error)return btFail(m.error,[['Try again',searchApp]]);btFail(near.some(d=>d.good)?'Pick your treadmill from the list.':near.length?'No treadmill recognised. If one of these is yours, tap it.':'No Bluetooth devices found nearby.',[['Search again',searchApp]])}
async function openApp(d){if(openBusy)return;openBusy=true;btShow(`Connecting to ${d.name||'the treadmill'}…`,{busy:true});
 try{const r=await ask('open',{device:d.id,listen:LISTEN});if(!joining)return ask('close').catch(()=>{});const have=r.chars.map(c=>c.split('/')[1]);note('features: '+r.chars.join(' '));if(r.failed.length)note('could not listen to '+r.failed.join(', '));
  await settle({name:r.name||d.name,has:c=>have.includes(c),write:(c,b,first)=>ask('write',{char:c,bytes:[...b],first:!!first}),read:async c=>(await ask('read',{char:c})).bytes})}
 catch(e){cp=null;ask('close').catch(()=>{});if(joining)btFail(e.message+'.',[['Search again',searchApp]])}}
async function oldApp(){btShow('Searching for your treadmill…',{busy:true});try{const d=await ask('connect');await settle({name:d.name,has:c=>c==='2ad9',write:(c,b)=>ask('write',{bytes:[...b]}),read:async()=>d.range||[]})}catch(e){btFail(e.message+'.',[['Get the new app',()=>location.href=APK],['Try again',oldApp]])}}
async function searchWeb(all){openBusy=false;const app=['Get the Android app',()=>open(APK)];
 if(!navigator.bluetooth)return btFail("This browser can't use Bluetooth. Use the Android app, or Chrome.",[app]);
 btShow('Pick your treadmill in the window from your browser.',{busy:true});
 try{const svc=[0x1826,0xfff0,0xfee0],dev=await navigator.bluetooth.requestDevice(all===true?{acceptAllDevices:true,optionalServices:svc}:{filters:[{namePrefix:'URTM'},{namePrefix:'UREVO'},{services:[0x1826]}],optionalServices:svc});
  openBusy=true;btShow('Connecting to '+(dev.name||'the treadmill')+'…',{busy:true});dev.addEventListener('gattserverdisconnected',gone);
  const g=await dev.gatt.connect(),ch={};for(const s of svc)try{for(const c of await(await g.getPrimaryService(s)).getCharacteristics())ch[c.uuid.slice(4,8)]??=c}catch{}
  note('features: '+Object.keys(ch).join(' '));
  for(const k of LISTEN)if(ch[k])try{ch[k].addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;heard(k,[...new Uint8Array(v.buffer,v.byteOffset,v.byteLength)])});await ch[k].startNotifications()}catch(e){note(`could not listen to ${k}: ${e.message}`)}
  if(!joining)return dev.gatt.disconnect();
  await settle({name:dev.name,has:k=>!!ch[k],write:(k,b)=>{const v=new Uint8Array(b);return ch[k].properties?.write===false?ch[k].writeValueWithoutResponse(v):ch[k].writeValueWithResponse(v)},read:async k=>{const v=await ch[k].readValue();return[...new Uint8Array(v.buffer,v.byteOffset,v.byteLength)]}})}
 catch(e){cp=null;if(!joining)return;const off=/disabled/i.test(e.message);btFail(e.name==='NotFoundError'?(off?'Bluetooth is off, or blocked for websites.':'No treadmill was picked.'):off?'This browser blocks Bluetooth for websites. Use the Android app, or Chrome.':`Couldn't connect: ${e.message}`,[['Try again',()=>searchWeb()],['Show every device',()=>searchWeb(true)],app])}}
// connected: work out which language this treadmill speaks
async function settle(link){cp=link;gen++;queue=Promise.resolve();spd=0;incSeen=null;raw=full=seen=0;
 if(link.has('2ad4'))try{const g=await link.read('2ad4');if(g.length>=4)range={min:Math.max(.5,(g[0]+g[1]*256)/100),max:(g[2]+g[3]*256)/100||12.2}}catch{}else range={min:1,max:12};
 drv=link.has('fff1')&&link.has('fff2')?urevo:ftms;btShow('Saying hello to the treadmill…',{busy:true});
 if(drv===urevo&&!await urevo.hello()){note('no answer in UREVO language');drv=link.has('2ad9')?ftms:null}else if(drv===ftms&&!link.has('2ad9'))drv=null;
 if(cp!==link)throw Error('The connection was lost');if(!drv)throw Error('It connected, but did not answer as a treadmill. Copy the messages in Settings and send them to me');
 if(drv===ftms)await ftms.hello();note(`ready, ${drv.n}, ${range.min} to ${range.max} km/h`);if(!joining){cp=null;return}
 status('Connected to '+(link.name||'treadmill'));dot();toast('Treadmill connected');joined(true)}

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
async function begin(what,preview){ // what: {q:quick walk}|{w:workout,s:steps}|{a:adventure}
 if(S)return;sim=!!preview;if(!sim&&!cp&&!await connect())return;
 const a=what.a,q=what.q,segs=what.s||a?.segs,pl=P(a?.place||what.w?.place);if(pl)choose(pl);
 S={what,segs,name:a?.n||what.w?.n||(q?.kind==='time'?q.min+' min walk':q?.kind==='dist'?q.km+' km walk':'Free walk'),secs:0,km:0,up:0,t:0,seg:-1,adj:0,finds:0,paused:false,moved:false,gap:150,caught:0,base:a?.id==='summit'?game().camp||0:0};
 spd=sim?0:spd;reg.spd.t=clamp(segs?segs[0].v:a?.speed||q?.v||3.5,range.min,cap());reg.inc.t=segs?segs[0].h:a?.inc||q?.h||0;reg.spd.ok=reg.inc.ok=false;reg.spd.tries=reg.inc.tries=0;
 document.body.classList.add('live-on');document.body.classList.remove('vid');$('calmart').innerHTML=a?scene(a.id):'';setVideo(!novid());if(ready&&!novid()){player.loadVideoById(cur.id,12);player.playVideo()}wake();if(native)ask('walking',{on:true}).catch(()=>{});live();countdown()}
function countdown(){let n=3;$('num').textContent=n;$('count').hidden=false;clearInterval(timer);timer=setInterval(()=>{if(--n)return $('num').textContent=n;clearInterval(timer);$('count').hidden=true;go()},1000)}
function go(){if(!S)return;stopUntil=0;if(!sim&&!cp){toast('Treadmill disconnected.');return finish()}S.paused=false;S.moved=false;S.zero=false;belt=true;last=Date.now();for(const r of Object.values(reg)){r.ok=false;r.tries=0;r.at=Date.now()}if(!sim)drv.start();play();live()}
function pause(){if(!S)return;if(S.paused)return countdown();beltStop(2);S.paused=true;S.zero=false;if(ready)player.pauseVideo();live()}
function stopNow(){clearInterval(timer);$('count').hidden=true;beltStop(1);stopUntil=Date.now()+12000;finish()}
function applySeg(i){const x=S.segs[i];S.seg=i;S.rv=x.v;S.rh=x.h;S.rat=Date.now();setSpeed(x.v+S.adj,1);setIncline(x.h,1);if(i||S.secs>3)navigator.vibrate?.(120);say(`${x.n}. ${x.m<1?x.m*60+' seconds':x.m+(x.m===1?' minute':' minutes')} at ${reg.spd.t}. ${x.say||''}`)}
function modeInfo(){ // title, sub, clock, progress, trail options
 const a=S.what.a,o={live:1,h:70},g=S.what.a?.id;
 if(S.segs){const tot=sum(S.segs,x=>x.m)*60;let end=0,i=0;for(;i<S.segs.length;i++){end+=S.segs[i].m*60;if(S.t<end)break}i=Math.min(i,S.segs.length-1);const nx=S.segs[i+1];
  return{title:S.segs[i].n,sub:nx?`Next: ${nx.n}, ${clamp(nx.v+S.adj,range.min,cap()).toFixed(1)} km/h${nx.h?`, ${nx.h}%`:''}`:'Last step',clock:clock(end-S.t),p:S.t/tot,hs:hillsOf(S.segs),o,i,f:1-(end-S.t)/(S.segs[i].m*60),done:S.t>=tot}}
 const T=a?.terrain,hs=T?.map(h=>[1,h]);
 if(g==='forage')return{title:'Mushroom path',sub:`${S.finds} found, next in ${Math.max(0,Math.round((S.finds+1)*200-S.km*1000))} m`,clock:Math.max(0,1.6-S.km).toFixed(2)+' km',p:S.km/1.6,hs,o,done:S.km>=1.6};
 if(g==='sunset'){const left=2100-S.secs,ahead=Math.round((S.km/2.2*2100-S.secs)/60*10)/10;return{title:left>0?'Before sunset':'After dark',sub:left<=0?'Keep going, the shore is close':S.secs<40?'2.2 km to the far shore':ahead>=0?`${ahead} min ahead of the sun`:`${-ahead} min behind, speed up a little`,clock:left>0?clock(left):'0:00',p:S.km/2.2,hs,o,done:S.km>=2.2}}
 if(g==='ash'){const k=Math.max(.25,S.km*1080/Math.max(60,S.secs));o.chaser=S.secs/1080-S.gap/1000/k;return{title:S.gap>60?'Stay ahead':'It is close!',sub:`Ash ${Math.max(0,Math.round(S.gap))} m behind, moving at ${ashSpeed(S.secs).toFixed(1)} km/h`,clock:clock(1080-S.secs),p:S.secs/1080,hs,o,done:S.secs>=1080}}
 if(g==='falls'){o.up=1;return{title:'Top of the falls',sub:'Steeper gets you there sooner',clock:Math.max(0,Math.ceil(120-S.up))+' m',p:S.up/120,hs,o,done:S.up>=120}}
 if(g==='summit'){o.up=1;o.marks=[.25,.5,.75];const h=S.base+S.up,nx=(Math.floor(h/150)+1)*150;return{title:'Summit expedition',sub:nx>=600?`${Math.ceil(600-h)} m to the summit`:`Camp ${nx/150} in ${Math.ceil(nx-h)} m`,clock:Math.floor(h)+' m',p:h/600,hs,o,done:h>=600}}
 const q=S.what.q;if(q&&q.kind!=='open'){const t=q.kind==='time',left=t?q.min*60-S.secs:q.km-S.km;return{title:S.name,sub:t?`${(q.min/60*reg.spd.t).toFixed(1)} km at this pace`:`About ${Math.max(1,Math.round(left/Math.max(1,reg.spd.t)*60))} min left`,clock:t?clock(left):Math.max(0,left).toFixed(2)+' km',p:t?S.secs/q.min/60:S.km/q.km,hs:[[1,1],[1,3],[1,2],[1,4],[1,2],[1,3],[1,1]],o,left:t?left:left*1000,done:left<=0}}
 const k=Math.floor(S.km);return{title:'Free walk',sub:`${Math.max(1,Math.round((k+1-S.km)*1000))} m to kilometre ${k+1}`,clock:'',p:S.km-k,hs:[[1,1],[1,3],[1,2],[1,4],[1,2],[1,3],[1,1]],o,done:false}}
function live(){if(!S)return;const m=modeInfo();
 document.body.classList.toggle('segs',!!S.segs||m.left!=null);$('ltitle').textContent=S.paused?'Paused':m.title;$('lsub').textContent=S.paused?'Your walk is waiting':m.sub;$('lclock').textContent=m.clock;trail($('ltrail'),m.hs,m.p,m.o);
 if(novid()){const c=S.segs||m.left!=null;$('calmnum').textContent=c?m.clock:clock(S.secs);$('calmsub').textContent=S.segs?'left in this step':c?'to go':'walking'}$('mtime').textContent=clock(S.secs);$('mkm').textContent=S.km.toFixed(2);$('mup').textContent=Math.round(S.up);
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
 if(a==='forage'){const n=Math.min(8,Math.floor(S.km*5));if(n>S.finds){S.finds=n;const f=FINDS[(n-1)%8];toast(`You found ${f}. +10 XP`);say('You found '+f)}}
 if(a==='ash'){S.gap+=(spd-ashSpeed(S.secs))*dt/3.6;S.gap=Math.min(S.gap,400);if(S.gap<=0){S.caught++;S.gap=90;toast('The ash caught you. New head start: 90 m');say('The ash caught you. Keep moving.')}}
 if(a==='summit'){const h=S.base+S.up,c=Math.floor(h/150);if(S.camp==null)S.camp=Math.floor(S.base/150);if(c>S.camp&&c<4){S.camp=c;toast(`Camp ${c} reached at ${c*150} m`);say(`Camp ${c} reached`)}}
 const terr=S.what.a?.terrain;let m=modeInfo();
 if(S.segs&&m.i!==S.seg&&!m.done)applySeg(m.i);
 const sg=S.segs?.[m.i];if(sg?.v2!=null&&now-S.rat>6000){const v=Math.round((sg.v+(sg.v2-sg.v)*m.f)*10)/10,h=Math.round(sg.h+(sg.h2-sg.h)*m.f);if(Math.abs(v-S.rv)>=.2||(v===sg.v2&&v!==S.rv)){S.rv=v;S.rat=now;setSpeed(v+S.adj,1)}if(h!==S.rh){S.rh=h;S.rat=now;setIncline(h,1)}}
 if(m.left!=null&&!S.near&&m.left<(S.what.q.kind==='time'?30:40)){S.near=true;const t=S.what.q.kind==='time'?'30 seconds left. The belt will stop.':'Almost there. The belt will stop.';toast(t);say(t)}
 if(terr&&!['falls','summit'].includes(a)){const i=clamp(Math.floor(m.p*terr.length),0,terr.length-1);if(i!==S.ti){S.ti=i;setIncline(terr[i],1)}}
 if(!$('rec').checked&&!novid()){const h=store.get('hills',{})[cur.id];if(h){const x=h.filter(q=>q[0]<=vtime()).pop();if(x&&x[1]!==reg.inc.t)setIncline(x[1],1)}}
 if(ready&&player.setPlaybackRate){const r=spd>5.4?1.25:1;if(r!==S.rate)player.setPlaybackRate(S.rate=r)}
 regulate();live();if(m.done){S.done=true;stopNow()}},1000);
let stopAt=0,stopUntil=0,stopSpd=0; // repeat Stop for a few seconds if the belt is not slowing down

/* ---------- rewards ---------- */
const TITLES=['Stroller','Wanderer','Rambler','Pathfinder','Hiker','Hill walker','Ridge walker','Trail guide','Mountaineer','Legend'];
const game=()=>({u:0,stars:{},camp:0,...store.get('game',{})}); // stars per adventure, camp = height reached on the summit expedition
const saveGame=g=>{g.u=Date.now();store.set('game',g)};
const logs=()=>store.get('log',[]);
const wxp=w=>w.x??(w.m*10+(w.f?100:0));
const need=n=>200+100*n;
function levelOf(xp){let n=1;while(xp>=need(n)){xp-=need(n);n++}return{n,into:xp,need:need(n)}}
const xpNow=()=>levelOf(sum(logs(),wxp));
const title=n=>TITLES[Math.min(TITLES.length-1,Math.floor((n-1)/1.5))];
function streak(){const days=new Set(logs().map(w=>dayKey(w.t))),d=new Date();let n=0;if(!days.has(dayKey(d)))d.setDate(d.getDate()-1);while(days.has(dayKey(d))){n++;d.setDate(d.getDate()-1)}return n}

const dayOf=()=>logs().filter(w=>dayKey(w.t)===dayKey(Date.now()));
const km=l=>sum(l,w=>+w.km),up=l=>sum(l,w=>w.up||0),mn=l=>sum(l,w=>w.m);
/* ---------- finishing ---------- */
function finish(){const s=S;S=null;stopAt=Date.now();if(ready)player.pauseVideo();document.body.classList.remove('live-on','vid');if(native)ask('walking',{on:false}).catch(()=>{});window.speechSynthesis?.cancel();const pv=sim;sim=false;if(pv)spd=0;if(!s)return;
 if(!pv&&s.secs<60){toast('Under a minute, so it was not saved.');return refresh()}if(s.secs<3)return;
 const a=s.what.a,g=game(),m=Math.round(s.secs/60),stars=a&&s.done?a.stars(s):0,before=xpNow();
 const real=s.done&&!s.what.q,x=Math.round(m*10+s.up*2+(real?Math.min(100,m*5):0)+stars*30+s.finds*10);
 if(!pv){const l=logs();l.unshift({t:Date.now(),m,km:+s.km.toFixed(2),up:Math.round(s.up),x,n:s.name,s:Math.round(s.secs),d:DEV,...(a&&{a:a.id}),...(real&&s.what.w?.b&&{cw:1}),...(real&&{f:1})});
  if(a&&s.done){g.stars[a.id]=Math.max(stars,g.stars[a.id]||0);store.set('done',Math.max(store.get('done',0),adventures.indexOf(a)+1))}
  if(a?.id==='summit')g.camp=s.done?0:Math.round(s.base+s.up);
  saveGame(g);store.set('log',l.slice(0,2000));store.set('total',store.get('total',0)+s.km);cloud?.();if(native)healthPush().catch(e=>{note('health: '+e.message);toast("Couldn't save to Health Connect. It will try again next time.")})}
 const now=xpNow();refresh();
 $('sum').innerHTML=`<div class="in"><h1>${s.done?(a?`${esc(s.name)} complete`:s.what.q?'Goal reached':'Workout complete'):'Walk finished'}</h1><p class="mute">${pv?'This was a preview, so nothing was saved.':esc(s.name)}</p>${stars?`<p class="stars" style="font-size:34px" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</p>`:''}
 <div class="grid2 mt">${tile('time','time','Time',clock(s.secs),'')}${tile('dist','dist','Distance',s.km.toFixed(2),'km')}${tile('climb','climb','Climbed',Math.round(s.up),'m')}${tile('steps','steps','Steps',Math.round(s.km*1350).toLocaleString('en'),'est.')}</div>
 <div class="card mt"><div class="row between"><h3>+${x} XP</h3><h3>Level ${now.n}</h3></div><div class="meter mt"><i style="width:${now.into/now.need*100}%"></i></div><p class="mute sm" style="margin-top:6px">${now.n>before.n?`<b style="color:var(--tint)">Level ${now.n} reached!</b>`:`${now.need-now.into} XP to level ${now.n+1}`}</p></div><button class="btn pri full" style="margin-top:16px" data-close>Done</button></div>`;
 $('sum').showModal();if(!pv)say(s.done?s.what.q?'Goal reached. Well done.':'Well done. Workout complete.':'Walk saved.')}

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
 const wkm=km(wk),days=new Set(wk.map(w=>dayKey(w.t))).size;$('weekly').innerHTML=`<div class="row between"><h3>${wkm>=goal?'Weekly goal reached':'Weekly goal'}</h3><span class="mute sm num">${wkm.toFixed(1)} of ${goal} km</span></div><div class="meter" style="margin:10px 0 8px"><i style="width:${Math.min(100,wkm/goal*100)}%"></i></div><p class="mute sm">${days?`${mn(wk)} min over ${days} ${days===1?'day':'days'}`:'No walks yet this week'}</p>`;
 $('log').innerHTML=l.length?l.slice(0,8).map(w=>`<div class="li"><div class="grow"><h3>${esc(w.n||'Walk')}</h3><p class="mute sm">${new Date(w.t).toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})}, ${w.m} min${w.up?`, ${w.up} m up`:''}</p></div><b class="num">${(+w.km).toFixed(2)} km</b></div>`).join(''):'<div class="li mute">Your first walk will show up here.</div>';
 const L=xpNow();$('lvl').textContent=L.n;$('rank').textContent=title(L.n);$('xptext').textContent=`${L.need-L.into} XP to level ${L.n+1}`;$('xpbar').style.width=L.into/L.need*100+'%';
 drawExplore();drawQuick();$('capval').textContent=store.get('cap',6.4).toFixed(1);$('goalval').textContent=goal+' km'}
/* ---------- Health Connect ---------- */
const DEV=store.get('dev',null)||(()=>{const d=Math.random().toString(36).slice(2,8);store.set('dev',d);return d})();
async function healthCheck(){if(native)try{health=await ask('healthStatus');if(health.steps){realSteps=(await ask('healthSteps')).days}await healthPush()}catch(e){note('health: '+e.message)}drawHealth();refresh()}
async function healthPush(){if(!health?.save)return;const sent=store.get('hc',[]),w=logs().filter(x=>x.d===DEV&&x.s&&!sent.includes(x.t)).slice(0,50);if(!w.length)return;
 await ask('healthSave',{walks:w.map(x=>({t:x.t,s:x.s,km:x.km,up:x.up||0,n:x.n}))});store.set('hc',[...w.map(x=>x.t),...sent].slice(0,500));toast(w.length>1?`${w.length} walks saved to Health Connect`:'Saved to Health Connect')}
function drawHealth(){const h=health,b=$('hcb');b.hidden=false;
 if(!native){$('hcs').textContent='Needs the Android app. A website is not allowed to write health data.';b.textContent='Get app';b.onclick=()=>open(APK)}
 else if(h?.state==='none'){$('hcs').textContent="This device doesn't support Health Connect.";b.hidden=true}
 else if(h?.save){$('hcs').textContent=h.steps?'On. Walks are saved, steps are read.':'On for walks. Steps are not allowed yet.';b.textContent='Manage';b.onclick=()=>ask('healthOpen').catch(e=>toast(e.message))}
 else{$('hcs').textContent='Save walks to Samsung Health, Google Health and other apps that use it.';b.textContent='Connect';b.onclick=async()=>{try{health=await ask('healthConnect');if(!health.save)toast('Access was not allowed. You can change it in Health Connect.');await healthCheck()}catch(e){toast(e.message)}}}}
document.addEventListener('visibilitychange',()=>{if(native&&!document.hidden&&!S)healthCheck()});
window.nativeBack=()=>{const d=$$('dialog[open]').pop();if(d){d.id==='builder'?$('bcancel').click():d.close();return true}if(document.body.classList.contains('live-on')){toast('Press Stop to end your walk');return true}if(!$$('.tab.on')[0].matches('[data-t=home]')){showTab('home');return true}return false};
function drawExplore(){const g=game(),done=store.get('done',0);
 $('advs').innerHTML=adventures.map((a,i)=>{const lock=i>done;return`<button class="adv" data-a="${i}" ${lock?'disabled':''}><div class="art">${scene(a.id)}${lock?`<div class="lock">Finish ${adventures[i-1].n} to unlock</div>`:''}</div><div class="body"><div class="row between"><h3 style="font-size:20px">${a.n}</h3><span class="stars">${g.stars[a.id]?'★'.repeat(g.stars[a.id])+'☆'.repeat(3-g.stars[a.id]):''}</span></div><p class="mute sm">${a.mode}: ${a.id==='summit'&&g.camp?`${g.camp} of 600 m climbed`:a.goal}</p></div></button>`}).join('');
 const mine=ownList(),wcard=(k,i,n,d,s,id)=>`<button class="wk" data-${k}="${i}"><div class="row between"><h3>${esc(n)}</h3><span class="mute sm num">${s?mins(s)+' min':'25 min or so'}</span></div><p class="mute sm">${d}</p>${s?`<div class="trail mt" id="${id}"></div>`:''}</button>`;
 $('works').innerHTML=`<div class="row between" style="margin-bottom:10px"><h2 style="margin:0">Your workouts</h2>${mine.length?'<button class="pill pri" data-new>Create</button>':''}</div>`+(mine.length?mine.map((w,i)=>{const s=compile(w.b),t=totals(s);return wcard('c',i,w.n,`${t.e}, ${t.k.toFixed(1)} km${t.u>=1?`, ${Math.round(t.u)} m up`:''}`,s,'tc'+i)}).join(''):'<div class="card"><h3>Build your own</h3><p class="mute sm" style="margin:4px 0 12px">Pick a shape, drag the speed and incline, and add repeat sets.</p><button class="btn pri full" data-new>Create workout</button></div>')
  +GROUPS.map(([g,ids])=>`<h2>${g}</h2>`+ids.map(id=>{const i=workouts.findIndex(w=>w.id===id),w=workouts[i];return wcard('w',i,w.n,w.d,w.s,'tw'+i)}).join('')).join('');
 workouts.forEach((w,i)=>w.s&&trail($('tw'+i),hillsOf(w.s),null,{h:38}));mine.forEach((w,i)=>trail($('tc'+i),hillsOf(compile(w.b)),null,{h:38}));
 $$('[data-new]').forEach(b=>b.onclick=()=>build());$$('[data-c]').forEach(b=>b.onclick=()=>{const w=mine[b.dataset.c];detail({w,s:compile(w.b)})});
 $$('[data-a]').forEach(b=>b.onclick=()=>detail({a:adventures[b.dataset.a]}));$$('[data-w]').forEach(b=>b.onclick=()=>{const w=workouts[b.dataset.w];detail({w,s:w.s||w.make()})})}
const GROUPS=[['Easy',['stroll','desk','build']],['Speed',['ladder','surge','jog']],['Hills',['pyramid','repeats']],['Mixed',['dice','mixed']]];
function detail(x){chosen=x;const a=x.a,s=x.s||a?.segs,c=cap(),top=s&&Math.max(...s.map(q=>Math.max(q.v,q.v2??0))),fast=s&&top>c,mine=x.w?.b;
 $('sheet').innerHTML=`${a?`<div class="art" style="height:170px">${scene(a.id)}</div>`:''}<div class="in"><h1>${esc((a||x.w).n)}</h1><p class="mute">${a?a.how:mine?'Your own workout':x.w.d}</p>
 <div class="card mt"><div class="trail" id="dt"></div><p class="sm" style="margin-top:8px">${s?`${mins(s)} min, up to ${Math.min(c,top)} km/h, incline up to ${Math.max(...s.map(q=>Math.max(q.h,q.h2??0)))}%`:a.goal}</p></div>
 ${fast?`<p class="sm mt" style="color:var(--steps)">Your speed limit is ${c} km/h, so faster steps are capped.</p>`:''}
 ${s?`<div class="card mt steps">${s.map(q=>`<div><span>${esc(q.n)}</span><span class="mute num">${lenText(q.m)}, ${paceText({...q,v:Math.min(c,q.v),...(q.v2!=null&&{v2:Math.min(c,q.v2)})})}</span></div>`).join('')}</div>`:''}
 <label class="card row between mt"><span><b>Scenery video</b><br><span class="mute sm">${esc(a?a.place:x.w.place||cur.n)}</span></span><input type="checkbox" class="sw" id="dvid" ${novid()?'':'checked'}></label><button class="btn pri full" style="margin-top:16px" id="dgo">${cp?'':'Connect and '}${cp?'Start':'start'} ${a?'adventure':'workout'}</button>${a?'':`<button class="btn full" id="dedit">${mine?'Edit workout':'Make my own version'}</button>`}<button class="btn full" id="dprev">Preview without treadmill</button><button class="btn full" data-close style="background:none">Not now</button></div>`;
 $('sheet').showModal();$('sheet').scrollTop=0;trail($('dt'),s?hillsOf(s):a.terrain.map(h=>[1,h]),a?.id==='summit'?game().camp/600:null,{h:76,up:['falls','summit'].includes(a?.id),marks:a?.id==='summit'?[.25,.5,.75]:[]});
 $('dvid').onchange=()=>setVideo($('dvid').checked);$('dgo').onclick=()=>{$('sheet').close();showTab('walk');begin(chosen)};if(!a)$('dedit').onclick=()=>mine?build(x.w):build({id:'w'+Date.now(),n:'My '+x.w.n.toLowerCase(),b:fold(s)},true);$('dprev').onclick=()=>{$('sheet').close();begin(chosen,true)}}

/* ---------- quick walk: on Summary and on Walk ---------- */
const quick=()=>({kind:'time',min:20,km:2,v:store.get('start',3.5),h:0,...store.get('quick',{})});
const setQuick=o=>{store.set('quick',{...quick(),...o});drawQuick()};
function drawQuick(){const q=quick(),t=q.kind==='time',c=cap(),v=Math.min(q.v,c),kids={time:'Time',dist:'Distance',open:'No goal'};
 $$('.quick').forEach(el=>{const at=document.activeElement?.closest?.('.quick')===el?document.activeElement.dataset.q:null;
 el.innerHTML=`<div class="seg" style="margin:0 0 12px">${Object.entries(kids).map(([k,n])=>`<button data-q="kind:${k}" class="${q.kind===k?'on':''}" aria-pressed="${q.kind===k}">${n}</button>`).join('')}</div>
 ${q.kind==='open'?'<p class="mute sm" style="text-align:center;padding:10px 0 14px">Walk as long as you like and press Stop when done.</p>':`<div class="goal"><button data-q="g:-1" aria-label="Less">−</button><div class="num"><b>${t?q.min:q.km}</b> ${t?'min':'km'}</div><button data-q="g:1" aria-label="More">+</button></div><div class="chips">${(t?[10,20,30,45]:[1,2,3,5]).map(x=>`<button data-q="set:${x}" class="${(t?q.min:q.km)===x?'on':''}">${x} ${t?'min':'km'}</button>`).join('')}</div>`}
 <div class="two"><div><span class="mute sm">Speed</span><div class="mini"><button data-q="v:-0.5" aria-label="Slower">−</button><b class="num">${v.toFixed(1)}</b><button data-q="v:0.5" aria-label="Faster">+</button></div></div><div><span class="mute sm">Incline</span><div class="mini"><button data-q="h:-1" aria-label="Less incline">−</button><b class="num">${q.h}%</b><button data-q="h:1" aria-label="More incline">+</button></div></div></div>
 <button class="btn pri full" data-q="go">${cp?'Start walk':'Connect and start'}</button><p class="mute sm qstat" role="status">${esc(lastStatus)}</p>`;
 el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const[k,x]=b.dataset.q.split(':'),q=quick();
  if(k==='go')return begin({q:quick()});if(k==='kind')return setQuick({kind:x});if(k==='set')return setQuick(q.kind==='time'?{min:+x}:{km:+x});
  if(k==='g')return setQuick(q.kind==='time'?{min:clamp(q.min+5*x,5,180)}:{km:clamp(q.km+.5*x,.5,20)});
  if(k==='v'){if(+x>0&&q.v>=cap())toast(`Your limit is ${cap()} km/h. Change it in Settings on the Walk tab.`);return setQuick({v:clamp(Math.min(q.v,cap())+ +x,1,cap())})}setQuick({h:clamp(q.h+ +x,0,9)})});
 if(at)el.querySelector(`[data-q="${at}"]`)?.focus({preventScroll:true})})}

/* ---------- your own workouts ---------- */
// a workout is a list of blocks: a step {m,v,h,v2,h2,n,say} or a set {x,s:[steps]}
const own=()=>store.get('custom',[]),ownList=()=>own().filter(w=>!w.del).sort((a,b)=>b.u-a.u);
const saveOwn=w=>store.set('custom',[...own().filter(x=>x.id!==w.id),{...w,u:Date.now()}]);
const ramp=s=>(s.v2!=null&&s.v2!==s.v)||(s.h2!=null&&s.h2!==s.h);
const autoName=s=>ramp(s)?((s.v2??s.v)+(s.h2??s.h)>=s.v+s.h?'Build up':'Ease down'):s.h>=7?'Steep hill':s.h>=4?'Hill':s.v<3?'Easy':s.v<4.4?'Steady':s.v<5.6?'Brisk':'Fast';
const compile=b=>b.flatMap(x=>x.s?[...Array(x.x)].flatMap((_,i)=>x.s.map(s=>({...s,n:`${s.n||autoName(s)} ${i+1} of ${x.x}`}))):[{...x,n:x.n||autoName(x)}]).map(s=>s.v2==null&&s.h2==null?s:{...s,v2:s.v2??s.v,h2:s.h2??s.h});
const paceText=s=>`${s.v.toFixed(1)}${s.v2!=null&&s.v2!==s.v?' to '+s.v2.toFixed(1):''} km/h${s.h||s.h2?`, ${s.h}${s.h2!=null&&s.h2!==s.h?' to '+s.h2:''}%`:''}`;
const lenText=m=>m<1?m*60+' sec':Number.isInteger(m)?m+' min':clock(m*60)+' min';
function totals(s){const c=cap(),a=x=>(Math.min(c,x.v)+Math.min(c,x.v2??x.v))/2,h=x=>(x.h+(x.h2??x.h))/2,m=sum(s,x=>x.m),k=sum(s,x=>x.m/60*a(x)),u=sum(s,x=>x.m/60*a(x)*10*h(x)),e=m?sum(s,x=>x.m*(Math.max(0,a(x)-2.5)*.9+h(x)*.7))/m:0;return{m,k,u,e:e<1.4?'Easy':e<2.9?'Moderate':'Hard'}}
const TPL={Steady:()=>[st(4,3.2,0),st(20,4,0),st(3,3,0)],Intervals:()=>[st(4,3.5,0),{x:6,s:[st(1,6,0),st(2,4,0)]},st(3,3,0)],Hills:()=>[st(4,3.5,0),{x:4,s:[st(3,4,6),st(2,4.2,1)]},st(3,3,0)],'Build up':()=>[st(4,3,0),{...st(15,3.5,0),v2:5.5,h2:0},st(4,3,0)],Empty:()=>[st(5,3.5,0)]};
// turn a ready-made list of steps back into sets, so a copy is easy to edit
function fold(s){const c=s.map(x=>({...x,n:(x.n||'').replace(/ \d+ of \d+$/,'')})),k=x=>[x.m,x.v,x.h,x.n].join('|'),out=[];for(let i=0;i<c.length;){let best=null;for(let L=2;L<=5;L++){let r=1;while(i+(r+1)*L<=c.length&&c.slice(i,i+L).every((x,j)=>k(x)===k(c[i+r*L+j])))r++;if(r>1&&(!best||r*L>best.r*best.L))best={r,L}}
 if(best){out.push({x:best.r,s:c.slice(i,i+best.L)});i+=best.r*best.L}else out.push(c[i++])}return out}
let W=null,openAt='',dirty=false,sure=0;
function build(w,fresh){W=structuredClone(w||{id:'w'+Date.now(),n:'',b:TPL.Intervals()});dirty=!!fresh&&!!w;openAt='';sure=0;$('btitle').textContent=fresh||!w?'New workout':'Edit workout';$('bname').value=W.n;$('btpl').hidden=!!w;$('bdel').hidden=fresh||!w;$('bdel').textContent='Delete workout';$('bcancel').textContent='Cancel';
 $('bplace').innerHTML=`<option value="">Whatever is picked on Walk</option>`+places.map(p=>`<option ${W.place===p.n?'selected':''}>${esc(p.n)}</option>`).join('');$('btpls').innerHTML=Object.keys(TPL).map(k=>`<button type="button" data-tpl="${k}" class="${k==='Intervals'?'on':''}">${k}</button>`).join('');
 $$('[data-tpl]').forEach(b=>b.onclick=()=>{W.b=TPL[b.dataset.tpl]();openAt='';$$('[data-tpl]').forEach(x=>x.classList.toggle('on',x===b));drawBlocks()});$('builder').showModal();$('builder').scrollTop=0;drawBlocks()}
const at=p=>{const[i,j]=p.split('.').map(Number);return j>=0?[W.b[i].s,j]:[W.b,i]};
function drawTotals(){const s=compile(W.b),t=totals(s);trail($('btrail'),hillsOf(s),null,{h:70});$('btot').textContent=`${Math.round(t.m)} min, ${t.k.toFixed(1)} km, ${Math.round(t.u)} m up`;$('bdiff').textContent=t.e;const f=Math.max(...s.map(x=>Math.max(x.v,x.v2??0)));$('bwarn').hidden=f<=cap();$('bwarn').textContent=`Your speed limit is ${cap()} km/h, so faster steps are capped.`+(f>6.4?' Above 6.4 needs the handlebar up.':'')}
const slider=(p,k,l,v,a,b,s,txt)=>`<div class="sl"><div class="row between"><span>${l}</span><b class="num" data-val="${p}|${k}">${txt}</b></div><div class="row"><button type="button" data-nud="${p}|${k}|${-s}" aria-label="${l} down">−</button><input type="range" min="${a}" max="${b}" step="${s}" value="${v}" data-sl="${p}|${k}" aria-label="${l}"><button type="button" data-nud="${p}|${k}|${s}" aria-label="${l} up">+</button></div></div>`;
const valText=(k,v)=>k==='m'?lenText(v):k[0]==='v'?v.toFixed(1)+' km/h':v+'%';
function stepHtml(s,p,last){const o=openAt===p,r=s.v2!=null;return`<div class="blk ${o?'open':''}"><button type="button" class="bh" data-open="${p}" aria-expanded="${o}"><i class="bar" style="height:${clamp(10+s.v*3+s.h*3,14,50)}px"></i><span class="grow"><b>${esc(s.n||autoName(s))}</b><span class="mute sm num" data-sum="${p}">${lenText(s.m)}, ${paceText(s)}</span></span><span class="mute sm">${o?'Close':'Edit'}</span></button>
 ${o?`<div class="bb">${slider(p,'m','Length',s.m,.5,45,.5,lenText(s.m))}${slider(p,'v',r?'Speed at the start':'Speed',s.v,1,8,.1,valText('v',s.v))}${r?slider(p,'v2','Speed at the end',s.v2,1,8,.1,valText('v',s.v2)):''}${slider(p,'h',r?'Incline at the start':'Incline',s.h,0,9,1,s.h+'%')}${r?slider(p,'h2','Incline at the end',s.h2,0,9,1,s.h2+'%'):''}
 <label class="row between" style="min-height:48px"><span>Change gradually<br><span class="mute sm">Drift from one pace to another</span></span><input type="checkbox" class="sw" data-ramp="${p}" ${r?'checked':''}></label>
 <input class="field" data-txt="${p}|n" maxlength="24" value="${esc(s.n||'')}" placeholder="Name: ${autoName(s)}" aria-label="Step name"><input class="field" data-txt="${p}|say" maxlength="80" value="${esc(s.say||'')}" placeholder="Coach says (optional)" aria-label="What the voice coach says">
 ${tools(p,last)}</div>`:''}</div>`}
const tools=(p,last)=>`<div class="tools"><button type="button" data-do="up|${p}" ${/(^|\.)0$/.test(p)?'disabled':''}>Up</button><button type="button" data-do="down|${p}" ${last?'disabled':''}>Down</button><button type="button" data-do="copy|${p}">Copy</button><button type="button" data-do="del|${p}" style="color:var(--red)">Remove</button></div>`;
function drawBlocks(){$('blocks').innerHTML=W.b.map((x,i)=>x.s?`<div class="set"><div class="row between"><h3>Repeat</h3><div class="step"><button type="button" data-rep="${i}|-1" aria-label="Fewer rounds">−</button><b class="num">${x.x} times</b><button type="button" data-rep="${i}|1" aria-label="More rounds">+</button></div></div>${x.s.map((s,j)=>stepHtml(s,i+'.'+j,j===x.s.length-1)).join('')}<button type="button" class="pill" data-in="${i}" style="margin:4px 0 10px">Add step to set</button>${tools(''+i,i===W.b.length-1)}</div>`:stepHtml(x,''+i,i===W.b.length-1)).join('');drawTotals();
 const re=()=>{dirty=true;drawBlocks()},B=$('blocks');
 B.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{openAt=openAt===b.dataset.open?'':b.dataset.open;drawBlocks()});
 const put=(p,k,v,el)=>{const[a,i]=at(p),s=a[i],r=B.querySelector(`[data-sl="${p}|${k}"]`);s[k]=clamp(Math.round(v*10)/10,+r.min,+r.max);dirty=true;r.value=s[k];B.querySelector(`[data-val="${p}|${k}"]`).textContent=valText(k,s[k]);const q=B.querySelector(`[data-sum="${p}"]`);q.textContent=`${lenText(s.m)}, ${paceText(s)}`;q.previousElementSibling.textContent=s.n||autoName(s);drawTotals()};
 B.querySelectorAll('[data-sl]').forEach(r=>r.oninput=()=>put(...r.dataset.sl.split('|'),+r.value));
 B.querySelectorAll('[data-nud]').forEach(b=>b.onclick=()=>{const[p,k,d]=b.dataset.nud.split('|'),[a,i]=at(p);put(p,k,a[i][k]+ +d)});
 B.querySelectorAll('[data-ramp]').forEach(c=>c.onchange=()=>{const[a,i]=at(c.dataset.ramp),s=a[i];if(c.checked){s.v2=Math.min(8,Math.round((s.v+1)*10)/10);s.h2=s.h}else{delete s.v2;delete s.h2}re()});
 B.querySelectorAll('[data-txt]').forEach(t=>t.oninput=()=>{const[p,k]=t.dataset.txt.split('|'),[a,i]=at(p);a[i][k]=t.value;dirty=true;if(k==='n')B.querySelector(`[data-sum="${p}"]`).previousElementSibling.textContent=t.value||autoName(a[i])});
 B.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>{const[i,d]=b.dataset.rep.split('|');W.b[i].x=clamp(W.b[i].x+ +d,2,20);re()});
 B.querySelectorAll('[data-in]').forEach(b=>b.onclick=()=>{const s=W.b[b.dataset.in].s;if(s.length>=8)return toast('A set holds 8 steps.');s.push(st(2,4,0));openAt=b.dataset.in+'.'+(s.length-1);re()});
 B.querySelectorAll('[data-do]').forEach(b=>b.onclick=()=>{const[d,p]=b.dataset.do.split('|'),[a,i]=at(p),pre=p.includes('.')?p.split('.')[0]+'.':'',was=openAt===p;
  if(d==='del'){if(W.b.length===1&&a.length===1)return toast('A workout needs at least one step.');a.splice(i,1);if(pre&&!a.length)W.b.splice(+pre.slice(0,-1),1);openAt=''}
  else if(d==='copy'){if(a.length>=24)return toast('That is plenty of steps.');a.splice(i+1,0,structuredClone(a[i]));openAt=was?pre+(i+1):''}
  else{const j=d==='up'?i-1:i+1;[a[i],a[j]]=[a[j],a[i]];openAt=was?pre+j:''}re()})}
$('badd').onclick=()=>{if(W.b.length>=24)return toast('That is plenty of steps.');W.b.push(st(5,4,0));openAt=''+(W.b.length-1);dirty=true;drawBlocks();$('blocks').lastElementChild.scrollIntoView({block:'nearest'})};
$('bset').onclick=()=>{if(W.b.length>=24)return toast('That is plenty of steps.');W.b.push({x:4,s:[st(1,5.5,0),st(2,4,0)]});openAt='';dirty=true;drawBlocks();$('blocks').lastElementChild.scrollIntoView({block:'nearest'})};
$$('[data-hard]').forEach(b=>b.onclick=()=>{const d=+b.dataset.hard;for(const s of W.b.flatMap(x=>x.s||[x]))for(const k of['v','v2'])if(s[k]!=null)s[k]=clamp(Math.round((s[k]+d)*10)/10,1,8);dirty=true;drawBlocks();toast(d>0?'All speeds up by 0.2 km/h':'All speeds down by 0.2 km/h')});
$('bname').oninput=()=>{W.n=$('bname').value;dirty=true};$('bplace').onchange=()=>{W.place=$('bplace').value;dirty=true};
$('bsave').onclick=()=>{const t=totals(compile(W.b)).m;if(t>240)return toast('Keep it under 4 hours.');W.n=W.n.trim()||'My workout';saveOwn(W);dirty=false;$('builder').close();$('sheet').close();showTab('trails');pickView('works');toast(W.n+' saved')};
$('bcancel').onclick=()=>{if(dirty&&Date.now()-sure>4000){sure=Date.now();$('bcancel').textContent='Tap again to discard changes';return}$('builder').close()};
$('builder').addEventListener('cancel',e=>{e.preventDefault();$('bcancel').click()});
$('bdel').onclick=()=>{if($('bdel').textContent!=='Tap again to delete')return $('bdel').textContent='Tap again to delete';store.set('custom',own().map(w=>w.id===W.id?{id:w.id,del:1,u:Date.now()}:w));$('builder').close();$('sheet').close();refresh();toast('Workout deleted')};
/* ---------- wiring ---------- */
$$('nav')[0].innerHTML=[['home','home','Summary'],['walk','walk','Walk'],['trails','climb','Workouts'],['family','fam','Family']].map(([k,i,n])=>`<button data-go="${k}">${ic(i)}${n}</button>`).join('');
function showTab(t){$$('.tab').forEach(x=>x.classList.toggle('on',x.dataset.t===t));$$('nav [data-go]').forEach(b=>{b.classList.toggle('on',b.dataset.go===t);b.toggleAttribute('aria-current',b.dataset.go===t)});scrollTo(0,0);refresh()}
$$('[data-go]').forEach(b=>b.onclick=()=>showTab(b.dataset.go));
const pickView=v=>{$$('[data-v]').forEach(x=>{x.classList.toggle('on',x.dataset.v===v);$(x.dataset.v).hidden=x.dataset.v!==v});drawExplore()};$$('[data-v]').forEach(b=>b.onclick=()=>pickView(b.dataset.v));
document.addEventListener('click',e=>{if(e.target.matches('[data-close]')||(e.target.tagName==='DIALOG'&&e.target.id!=='builder'))e.target.closest('dialog').close()});
$('connect').onclick=connect;$('unitbtn').onclick=()=>{unit=unit===.1?MPH:.1;store.set('unit',unit);lastSet.k='';$('unitbtn').textContent=unit===.1?'km/h':'mph';toast('Changed. Test it standing on the side rails.')};$('unitbtn').textContent=unit===.1?'km/h':'mph';$('demo').onclick=()=>begin({q:quick()},true);
$('pause').onclick=pause;$('stop').onclick=stopNow;$('cancel').onclick=()=>{clearInterval(timer);$('count').hidden=true;if(S.secs>0){S.paused=true;live()}else{S=null;sim=false;if(ready)player.pauseVideo();document.body.classList.remove('live-on');if(native)ask('walking',{on:false}).catch(()=>{})}};
$('vidbtn').onclick=()=>setVideo(novid());$('vidset').onchange=()=>setVideo($('vidset').checked);
$('eye').onclick=()=>{const on=document.body.classList.toggle('vid');if(on)toast('Video only. Tap the eye to bring controls back.')};
$$('#live [data-s]').forEach(b=>b.onclick=()=>{const d=+b.dataset.s,o=reg.spd.t;setSpeed(o+d);if(S?.segs)S.adj+=reg.spd.t-o;if(reg.spd.t===o&&d>0)toast(`Your limit is ${cap()} km/h. Change it in Settings.`)});
$$('#live [data-i]').forEach(b=>b.onclick=()=>{setIncline(reg.inc.t+ +b.dataset.i);if($('rec').checked&&!novid()){const h=store.get('hills',{}),t=vtime();h[cur.id]=[...(h[cur.id]||[]).filter(p=>p[0]<t),[t,reg.inc.t]];store.set('hills',h)}});
const stepper=(a,k,d,lo,hi)=>$$(`[data-${a}]`).forEach(b=>b.onclick=()=>{store.set(k,clamp(Math.round((store.get(k,d)+ +b.dataset[a])*10)/10,lo,hi));refresh()});
stepper('cap','cap',6.4,2,12);stepper('goal','goal',7,1,100);
$('findform').onsubmit=e=>{e.preventDefault();find($('place').value)};$('openset').onclick=()=>$('settings').showModal();
$('key').value=store.get('key','');$('key').onchange=()=>store.set('key',$('key').value.trim());$('voice').checked=store.get('voice',true);$('voice').onchange=()=>store.set('voice',$('voice').checked);
$('copylog').onclick=()=>copyText(bt.join('\n')||'Nothing yet').then(()=>toast('Copied'),()=>toast("Couldn't copy. Select the text instead."));
var cloud=null,drawBoard=()=>{};let boardBy='wx';$$('[data-b]').forEach(b=>b.onclick=()=>{boardBy=b.dataset.b;$$('[data-b]').forEach(x=>x.classList.toggle('on',x===b));drawBoard()}); // set by sync.js
setVideo(!novid());dot();showTab('home');drawHealth();const showVer=()=>$('ver').textContent=`Trailpad 9, ${native?'Android app '+(appVer||'?')+(appVer<2?' (update needed)':''):'website'}`;showVer();if(native)ask('hello').then(v=>{appVer=v.version||1;showVer();healthCheck()},()=>{});
