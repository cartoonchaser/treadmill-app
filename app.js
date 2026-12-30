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
 if(m.dev==='hr')return m.ev==='heard'?heardHr(m.bytes):m.ev==='found'?hrFound(m):m.ev==='scanEnd'?hrEnd():m.ev==='gone'?hrGone():0;
 if(m.ev==='tick')return tick();if(m.ev==='stop')return S&&stopNow();if(m.ev==='pause')return S&&!S.paused&&pause();
 if(m.ev==='heard')return heard(m.char,m.bytes);if(m.ev==='found')return foundDev(m);if(m.ev==='scanEnd')return scanEnd(m);if(m.ev==='reply')return heard('2ad9',m.bytes);if(m.ev==='gone')return gone();
 const c=calls[m.id];if(!c)return;delete calls[m.id];m.error?c[1](Error(m.error)):c[0](m.value||{})};
let toastT;const toast=t=>{const e=$('toast');e.textContent=t;try{if(e.matches(':popover-open'))e.hidePopover();e.showPopover()}catch{}$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),3200)};
const say=t=>{if(!$('voice').checked||S?.draw)return;if(native)return void ask('say',{text:t}).catch(()=>{});if(window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(t))};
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
let resetting=false,cp=null,drv=null,range={min:1,max:12.2},spd=0,belt=false,sim=false,gen=0,queue=Promise.resolve(),incSeen=null,appVer=0;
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
 set(k,r){tx('2ad9',[0]);if(k==='spd'&&r.tries===4)tx('2ad9',[7]);const n=Math.round(aim(k)*(k==='spd'?100:10));tx('2ad9',[k==='spd'?2:3,n&255,n>>8&255])},
 raw:code=>({char:'2ad9',bytes:[8,code]}),stop(code){txStop('2ad9',[8,code])}};

// UREVO's own protocol. A message is 02, the body, a check byte and 03.
const frame=(...b)=>[2,...b,(b.reduce((a,x)=>a+x,0)&255)^0x5a,3];
const MPH=.1609344;let unit=store.get('unit',MPH),incu=store.get('incu',.1),rawInc=0,incStill=0,logged='',loggedAt=0,state=0,cd=0,known=false,raw=0,seen=0,full=0,unitVote=0,waits=[],lastSet={k:'',at:0};
const until=(test,ms)=>new Promise(ok=>{const w={test,ok};waits.push(w);setTimeout(()=>{waits=waits.filter(x=>x!==w);ok(null)},ms)});
const talk=(c,b,test,ms=2500)=>{const w=until(test,ms);tx(c,b);return w};
let stepAt=0;
function countSteps(c){if(!S||sim||!S.moved){stepAt=state===3?0:c;return}const d=c>=stepAt?c-stepAt:c;stepAt=c;if(d<900)S.st=(S.st||0)+d;else note(`step count jumped by ${d}, skipped`)}
// the counted steps, unless the counter clearly missed the walk. Then an estimate from the distance.
const counted=w=>w.st>0&&w.st>w.km*600&&(w.km<.05||w.st<w.km*2800);
const stepsIn=w=>counted(w)?w.st:Math.round(w.km*1350);
const urevo={n:'UREVO',
 async hello(){if(!await talk('fff2',frame(0x51),(c,b)=>c==='fff1'&&b[1]===0x51))return false;
  const hill=await talk('fff2',frame(0x50,3),(c,b)=>c==='fff1'&&b[1]===0x50&&b[2]===3);if(hill?.length>=7&&hill[3])setIncu(hill[3]>20?.1:1);
  const top=await talk('fff2',frame(0x50,2),(c,b)=>c==='fff1'&&b[1]===0x50&&b[2]===2);if(top?.length>=7)await limits(top[3],top[4]);
  if(cp?.has('fee2'))await talk('fee2',[0x5a,0xa5,1,3,0,1,0x10,0,0,0xcc,0x76],(c,b)=>c==='fee1'&&b[0]===0x5a);return true},
 async start(){const g=gen,on=()=>g===gen&&belt&&cp,GO=frame(0x53,1,0,0,0,0,0,0,0,0);if(spd>.3)return;
  if(!await this.settled(on))return;await this.hello();if(!on()||!await this.settled(on))return;
  const yes=(c,b)=>c==='fff1'&&(b[1]===0x53&&b[2]===1||b[1]===0x51&&(b[2]===2||b[2]===3));
  for(let i=0;i<3;i++){if(await talk('fff2',GO,yes,2000)||!on()||spd>.3)return; // most models start right here
   tx('fff2',frame(0x40,2));await wait(600);if(!on())return;if(await talk('fff2',GO,yes,2500)||!on()||spd>.3)return;
   note(`start was not confirmed, state ${state}`);if(!known&&cp.has('2ad9')){note('trying the standard way');drv=ftms;ftms.start();walkOn();return}
   if(state){tx('fff2',frame(0x53,3));await wait(1500);if(!on())return}if(!await this.settled(on))return}
  if(!on())return;belt=false;if(S){S.paused=true;S.zero=true}toast('The treadmill did not start. Press Resume to try again.');live()},
 // after a stop it needs about 15 seconds to close the old walk (states 4 and 1) and ignores Start until then
 async settled(on){let said=false;const t=Date.now();while(on()&&(state===4||state===1)&&Date.now()-t<40000){if(!said){said=true;note('waiting for the last walk to close, state '+state)}
   resetting=true;live();if(Date.now()-seen>2500)tx('fff2',frame(0x51));await wait(400)}if(resetting){resetting=false;if(on()){await wait(500);live()}}return !!on()},
 set(k,r){if(cp.has('2ad9')&&r.tries>=(k==='spd'?5:3)){note('trying the standard way for '+k);return ftms.set(k,r)}
  const v=clamp(Math.min(Math.round(aim('spd')/unit),Math.floor(cap()/unit+.01)),1,255),b=frame(0x53,2,v,Math.round(aim('inc')/incu)),id=hex(b);if(id===lastSet.k&&Date.now()-lastSet.at<600)return;lastSet={k:id,at:Date.now(),v,i:b[4]};tx('fff2',b)},
 raw:code=>({char:'fff2',bytes:code===2?frame(0x53,10):frame(0x53,3)}),stop(code){lastSet.k='';txStop('fff2',this.raw(code).bytes)},
 heard(b){if(b[0]!==2||b[1]!==0x51)return;const n=b.length,sum8=(b.slice(1,n-2).reduce((a,x)=>a+x,0)&255)^0x5a;if(n<5||sum8!==b[n-2])return note('unreadable status: '+hex(b));
  seen=Date.now();state=b[2];cd=state===2?b[3]:0;
  if(n>=12){full=seen;raw=b[3];readInc(b[4]);if(n===19)countSteps(b[11]+b[12]*256);spd=raw*unit;incSeen=b[4]*incu}else{raw=0;spd=0;if(state===0||state===2)stepAt=0}
  const l=n>=12?`belt says speed ${raw}, incline ${b[4]}, state ${state}`:`belt says state ${state}${cd?', starts in '+cd:''}`;
  if(l!==logged||(n>=12&&seen-loggedAt>10000)){logged=l;loggedAt=seen;note(l+(n>=12?' | '+hex(b):''))}}};
// max and min speed in the treadmill's own counting, next to the same limit in km/h from the standard channel
async function limits(hi,lo){let k=0;if(cp.has('2ad4'))try{const g=await cp.read('2ad4');k=(g[2]+g[3]*256)/100}catch{}
 const q=k/hi,u=Math.abs(q-.1)<.02?.1:Math.abs(q-MPH)<.02?MPH:0;if(u){known=true;if(u!==unit)lastSet.k='';unit=u;store.set('unit',u);store.set('unitok',1);$('unitbtn').textContent=u===.1?'km/h':'mph'}
 if(hi>lo&&lo>0&&(u||store.get('unitok',0)))range={min:Math.round(lo*unit*10)/10,max:Math.round(hi*unit*10)/10};note(`limits ${lo} to ${hi}, that is ${range.min} to ${range.max} km/h`)}
// incline comes in tenths of a percent or in whole ones. Nothing rests at 0.1 to 0.9, so that means whole ones.
function readInc(v){if(v!==rawInc){rawInc=v;incStill=Date.now()}else if(!known&&incu===.1&&v>0&&v<10&&Date.now()-incStill>3500)setIncu(1)}
function setIncu(u){if(u===incu)return;incu=u;store.set('incu',u);lastSet.k='';Object.assign(reg.inc,{ok:false,tries:0,at:0});note('incline counts in '+(u===1?'whole percent':'tenths'))}
function checkInc(k){if(known||k<1||rawInc<1||Date.now()-incStill<2500)return;const q=k/rawInc;if(Math.abs(q-.1)<.02)setIncu(.1);else if(Math.abs(q-1)<.15)setIncu(1)}
// no readable status: compare what was asked with what the belt settles on
let settled={k:0,n:0};
function learn(k,i){if(i!=null)incSeen=i;settled=Math.abs(k-settled.k)<.05?{k,n:settled.n+1}:{k,n:0};if(!lastSet.v||settled.n<4||Date.now()-lastSet.at<4000||k<.8)return;
 const q=k/lastSet.v,u=Math.abs(q-.1)<.008?.1:Math.abs(q-MPH)<.012?MPH:0;if(u&&u!==unit){unit=u;store.set('unit',u);store.set('unitok',1);lastSet={k:'',at:0};Object.assign(reg.spd,{ok:false,tries:0,at:0,seen:0});note('worked out from the belt: it counts in '+(u===.1?'km/h':'mph'))}
 if(i>=1&&lastSet.i){const w=i/lastSet.i;if(Math.abs(w-1)<.1)setIncu(1);else if(Math.abs(w-.1)<.01)setIncu(.1)}}
// the UREVO status counts in tenths of a mile or of a kilometre; the standard channel says which
function checkUnit(k){if(known||raw<8||k<.5||Date.now()-full>1200)return;const r=k/raw,u=Math.abs(r-.1)<.012?.1:Math.abs(r-MPH)<.015?MPH:0;if(!u){unitVote=0;return}if(u===unit){unitVote=Math.min(0,unitVote)-1;if(unitVote<-4&&!store.get('unitok',0))store.set('unitok',1);return}if(unitVote<0)unitVote=0;if(++unitVote>2){unitVote=0;unit=u;store.set('unitok',1);store.set('unit',u);lastSet.k='';spd=raw*unit;Object.assign(reg.spd,{ok:false,tries:0,at:0});note('treadmill counts in '+(u===.1?'km/h':'mph'))}}
function heard(c,b){if(c==='2acd'){const v=new DataView(new Uint8Array(b).buffer),f=v.getUint16(0,true);let o=2,k=null;if(!(f&1)&&b.length>=4){k=v.getUint16(o,true)/100;o+=2}if(f&2)o+=2;if(f&4)o+=3;
   if(drv===urevo){if(f&8&&b.length>=o+2)checkInc(v.getInt16(o,true)/10);if(k!=null){checkUnit(k);if(Date.now()-full>4000){spd=k;learn(k,f&8&&b.length>=o+2?v.getInt16(o,true)/10:null)}}}else{if(k!=null)spd=k;if(f&8&&b.length>=o+2)incSeen=v.getInt16(o,true)/10}return}
 if(!(c==='fff1'&&b[1]===0x51))note(`${c} < ${hex(b)}`);if(c==='fff1')urevo.heard(b);
 waits=waits.filter(w=>{if(!w.test(c,b))return true;w.ok(b);return false})}
setInterval(()=>{if(cp&&drv===urevo&&belt&&!sim&&spd>.3&&Date.now()-seen>2500)tx('fff2',frame(0x51))},2500);

// One loop keeps app and belt together. t is what we want, ok means the belt got there.
const TOL={spd:.16,inc:.6},beltAt=k=>k==='spd'?spd:incSeen;
// both values travel in one message, so a value changed on the remote must go along as it is now
const aim=k=>{const r=reg[k],c=beltAt(k);return r.ok&&c!=null&&Math.abs(c-r.t)>=TOL[k]?(k==='spd'?c:Math.round(c)):r.t};
function push(k){const r=reg[k];r.at=Date.now();r.gap=Infinity;r.tries++;if(!sim&&cp)drv.set(k,r)}
function want(k,v,quiet){Object.assign(reg[k],{t:v,ok:false,tries:0,off:0,gap:Infinity,seen:0});if(belt&&spd>.3)push(k);if(!quiet)live()}
const setSpeed=(v,quiet)=>want('spd',clamp(Math.round(v*10)/10,range.min,cap()),quiet),setIncline=(v,quiet)=>want('inc',clamp(Math.round(v),0,9),quiet);
function regulate(){const now=Date.now();for(const k of['spd','inc']){const r=reg[k],cur=beltAt(k);if(cur==null){r.ok=true;continue}
  const d=Math.abs(cur-r.t),still=Math.abs(cur-(r.prev??cur))<.05;r.prev=cur;
  if(d<TOL[k]){r.ok=true;r.off=0;r.gap=Infinity;continue}
  const take=()=>{const v=k==='spd'?Math.round(cur*10)/10:Math.round(cur),o=r.t;Object.assign(r,{t:v,ok:true,off:0});return v-o};
  if(r.ok){if(!still||now-r.at<4000){r.off=0;continue}if((r.off=(r.off||0)+1)<3)continue;const c=take();if(k==='spd'&&S?.segs)S.adj+=c;note(`followed the remote: ${k} ${r.t}`);continue}
  if(d<(r.gap??Infinity)-.04){r.gap=d;r.seen=now} // still on its way, the incline motor is slow
  if(now-Math.max(r.at,r.seen||0)<(k==='spd'?3500:9000))continue;
  if(r.tries<(k==='spd'?7:4)){push(k);continue}
  note(`${k} not accepted, wanted ${r.t}, belt at ${cur}`);take();toast(`The treadmill stays at ${k==='spd'?r.t.toFixed(1)+' km/h':r.t+'% incline'}. Following it.`)}}
// a belt that is still slowing down after Pause must stand still before it can start again
let starting=false;
async function startBelt(){const g=gen;starting=true;for(let i=0;i<12&&spd>.3;i++){const v=spd;await wait(1100);if(g!==gen)return;if(spd>=v-.05)break}
 if(g===gen&&belt&&cp&&spd<=.3)await drv.start();if(g===gen)starting=false}
function beltStop(code){gen++;starting=resetting=false;queue=Promise.resolve();belt=false;if(!sim&&cp)drv.stop(code)}
const gone=()=>{if(!cp)return;const v=spd;cp=null;spd=0;gen++;starting=false;note('disconnected');if(S&&!sim){S.lost=Date.now();S.lostMoving=belt&&v>.3;belt=false;S.paused=true;live()}status('Disconnected. Use the remote to control the belt.');toast(S?'Connection lost. Use the remote to stop. Reconnecting…':'Treadmill disconnected');dot();autoSoon(800)};
const dot=()=>{const on=cp&&!auto.busy;$('dot').style.background=on?'var(--time)':'var(--mute)';$('connect').textContent=on?'Connected':'Connect';$('connect').disabled=!!on;drawQuick();drawChip()};

/* connecting, with a window that always says what is going on */
const LISTEN=['2acd','2ad9','fff1','fee1'],APK='https://github.com/cartoonchaser/treadmill-app/releases/latest/download/Trailpad.apk';
let joining=null,near=[],openBusy=false,slowT=0;
const takeAct=()=>cloudAsk?[['Take over from another phone',takeOver]]:[];
function connect(){if(cp&&!auto.busy)return Promise.resolve(true);if(joining)return joining.p;auto.off=false;auto.tries=0;let ok;const p=new Promise(r=>ok=r);joining={p,ok};near=[];openBusy=false;$('btdlg').showModal();if(auto.busy)btShow('Connecting to your treadmill…',{busy:true});else native?searchApp():searchWeb();return p}
function joined(v){const j=joining;joining=null;myAsk=null;clearTimeout(askT);clearTimeout(slowT);if($('btdlg').open)$('btdlg').close();j?.ok(v)}
$('btdlg').addEventListener('close',()=>{if(!joining)return;if(native&&appVer>1){ask('scanStop').catch(()=>{});if(openBusy)ask('close').catch(()=>{})}status('Not connected');joined(false)});
function btShow(text,o={}){status(text);$('btstat').textContent=text;$('btspin').hidden=!o.busy;$('bttips').hidden=!o.tips;
 $('btlist').innerHTML=near.length&&!openBusy?near.map((d,i)=>`<button class="li" data-dev="${i}"><div class="grow"><h3>${esc(d.name||'Unnamed device')}</h3><p class="mute sm">${d.good?'Looks like your treadmill':'Other device'}</p></div><span class="pill ${d.good?'pri':''}" style="display:grid;place-items:center">Connect</span></button>`).join(''):'';
 $('btlist').hidden=!$('btlist').innerHTML;$$('[data-dev]').forEach(b=>b.onclick=()=>openApp(near[b.dataset.dev]));
 $('btacts').innerHTML=(o.acts||[]).map(([n],i)=>`<button class="btn full ${i?'':'pri'}" data-act="${i}">${n}</button>`).join('');$$('[data-act]').forEach(b=>b.onclick=o.acts[b.dataset.act][1])}
const btFail=(text,acts)=>{openBusy=false;note('connect: '+text);btShow(text,{tips:true,acts})};
async function searchApp(){near=[];openBusy=false;
 if(appVer<2)return btShow('This needs the newest Trailpad app. The installed one has the old Bluetooth code.',{acts:[['Get the new app',()=>location.href=APK],['Try anyway',oldApp]]});
 btShow('Searching for your treadmill…',{busy:true});clearTimeout(slowT);slowT=setTimeout(()=>{if(joining&&!openBusy&&!near.some(d=>d.good)&&!auto.busy)btShow('Still searching. If another phone is connected, the treadmill stays hidden.',{busy:true,acts:takeAct()})},5000);
 try{await ask('scan')}catch(e){if(!joining)return;if(e.message==='NO_PERMISSION')return btFail('Trailpad is not allowed to use Bluetooth. Allow Nearby devices in its settings, then come back.',[['Open settings',()=>ask('appSettings')],['Try again',searchApp]]);btFail(e.message+'.',[['Try again',searchApp]])}}
function foundDev(m){if(auto.busy)return autoFound(m);if(!joining||openBusy)return;const good=/^(URTM|UREVO|SYWP)/i.test(m.name)||m.services.includes('1826');if(!good&&!m.name)return;
 const d={id:m.id,name:m.name,good,rssi:m.rssi},i=near.findIndex(x=>x.id===m.id);if(i<0)near.push(d);else near[i]=d;near.sort((a,b)=>b.good-a.good||b.rssi-a.rssi);
 if(/^(URTM|UREVO)/i.test(m.name))return openApp(d);btShow($('btstat').textContent,{busy:true,acts:$('btacts').children.length?takeAct():[]})}
function scanEnd(m){if(auto.busy){if(auto.id){auto.id=null;autoFail()}return}if(!joining||openBusy)return;if(m.error)return btFail(m.error,[['Try again',searchApp]]);btFail(near.some(d=>d.good)?'Pick your treadmill from the list.':near.length?'No treadmill recognised. If one of these is yours, tap it.':'No Bluetooth devices found nearby.',[['Search again',searchApp],...takeAct()])}
async function openApp(d){if(openBusy)return;openBusy=true;btShow(`Connecting to ${d.name||'the treadmill'}…`,{busy:true});
 try{const link=await linkApp(d);if(!joining){ask('close').catch(()=>{});return}await settle(link)}
 catch(e){cp=null;if(!joining)return;ask('close').catch(()=>{});btFail(e.message+'.',[['Search again',searchApp],...takeAct()])}}
async function linkApp(d){const r=await ask('open',{device:d.id,listen:LISTEN}),have=r.chars.map(c=>c.split('/')[1]);note('features: '+r.chars.join(' '));if(r.failed.length)note('could not listen to '+r.failed.join(', '));
 return{id:d.id,name:r.name||d.name,has:c=>have.includes(c),write:(c,b,first)=>ask('write',{char:c,bytes:[...b],first:!!first}),read:async c=>(await ask('read',{char:c})).bytes}}
async function oldApp(){btShow('Searching for your treadmill…',{busy:true});try{const d=await ask('connect');await settle({name:d.name,has:c=>c==='2ad9',write:(c,b)=>ask('write',{bytes:[...b]}),read:async()=>d.range||[]})}catch(e){btFail(e.message+'.',[['Get the new app',()=>location.href=APK],['Try again',oldApp]])}}
async function linkWeb(dev){if(webDev!==dev){webDev=dev;dev.addEventListener('gattserverdisconnected',gone)}
 const g=await dev.gatt.connect(),ch={};for(const s of[0x1826,0xfff0,0xfee0])try{for(const c of await(await g.getPrimaryService(s)).getCharacteristics())ch[c.uuid.slice(4,8)]??=c}catch{}
 note('features: '+Object.keys(ch).join(' '));
 for(const k of LISTEN)if(ch[k])try{ch[k].addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;heard(k,[...new Uint8Array(v.buffer,v.byteOffset,v.byteLength)])});await ch[k].startNotifications()}catch(e){note(`could not listen to ${k}: ${e.message}`)}
 return{name:dev.name,has:k=>!!ch[k],write:(k,b)=>{const v=new Uint8Array(b);return ch[k].properties?.write===false?ch[k].writeValueWithoutResponse(v):ch[k].writeValueWithResponse(v)},read:async k=>{const v=await ch[k].readValue();return[...new Uint8Array(v.buffer,v.byteOffset,v.byteLength)]}}}
async function searchWeb(all){openBusy=false;const app=['Get the Android app',()=>open(APK)];
 if(!navigator.bluetooth)return btFail("This browser can't use Bluetooth. Use the Android app, or Chrome.",[app]);
 btShow('Pick your treadmill in the window from your browser.',{busy:true});
 try{const svc=[0x1826,0xfff0,0xfee0],dev=await navigator.bluetooth.requestDevice(all===true?{acceptAllDevices:true,optionalServices:svc}:{filters:[{namePrefix:'URTM'},{namePrefix:'UREVO'},{services:[0x1826]}],optionalServices:svc});
  openBusy=true;btShow('Connecting to '+(dev.name||'the treadmill')+'…',{busy:true});const link=await linkWeb(dev);if(!joining)return dev.gatt.disconnect();await settle(link)}
 catch(e){cp=null;if(!joining)return;const off=/disabled/i.test(e.message);btFail(e.name==='NotFoundError'?(off?'Bluetooth is off, or blocked for websites.':'No treadmill was picked.'):off?'This browser blocks Bluetooth for websites. Use the Android app, or Chrome.':`Couldn't connect: ${e.message}`,[['Try again',()=>searchWeb()],['Show every device',()=>searchWeb(true)],...takeAct(),app])}}
// connected: work out which language this treadmill speaks
async function settle(link,quiet){cp=link;gen++;queue=Promise.resolve();spd=0;incSeen=null;raw=full=seen=0;known=false;state=cd=0;
 if(link.has('2ad4'))try{const g=await link.read('2ad4');if(g.length>=4)range={min:Math.max(.5,(g[0]+g[1]*256)/100),max:(g[2]+g[3]*256)/100||12.2}}catch{}else range={min:1,max:12};
 drv=link.has('fff1')&&link.has('fff2')?urevo:ftms;btShow('Saying hello to the treadmill…',{busy:true});
 if(drv===urevo&&!await urevo.hello()){note('no answer in UREVO language');drv=link.has('2ad9')?ftms:null}else if(drv===ftms&&!link.has('2ad9'))drv=null;
 if(cp!==link)throw Error('The connection was lost');if(!drv)throw Error('It connected, but did not answer as a treadmill. Copy the messages in Settings and send them to me');
 if(drv===ftms)await ftms.hello();note(`ready, ${drv.n}, ${range.min} to ${range.max} km/h`);if(!joining&&!quiet){cp=null;return}
 if(link.id)store.set('last',{id:link.id,name:link.name});auto.busy=false;auto.tries=0;status('Connected to '+(link.name||'treadmill'));dot();if(S?.lost)afterLost();
 if(joining){if(bg()&&!store.get('asked',0)){store.set('asked',1);await ask('notifyAsk').catch(()=>{})}toast('Treadmill connected');joined(true)}if(!hr.on)hrFind(true)}

/* ---------- video ---------- */
let player,ready=false,cur={n:places[0].n,id:places[0].v[0]};
window.onYouTubeIframeAPIReady=()=>player=new YT.Player('player',{videoId:cur.id,playerVars:{playsinline:1,rel:0,controls:0,modestbranding:1,iv_load_policy:3,disablekb:1,start:12},events:{
 onReady:()=>ready=true,onStateChange:e=>{if(e.data===0)player.seekTo(12)},onError:()=>{toast("That video can't play here. Switching view.");choose(places[Math.floor(Math.random()*places.length)])}}});
function choose(pl,vid){cur={n:pl.n,id:vid||pl.v[Math.floor(Math.random()*pl.v.length)]};if(ready)document.body.classList.contains('live-on')&&!novid()?player.loadVideoById(cur.id,12):player.cueVideoById(cur.id,12);drawScenes()}
// walks start without video. The switch in Settings changes that; the other buttons only count for the walk at hand.
let vidOn=store.get('vidstart',false);
const novid=()=>!vidOn;
function setVideo(on){vidOn=on;document.body.classList.toggle('novid',!on);$('vidic').setAttribute('href',on?'#i-nofilm':'#i-film');
 if(ready&&document.body.classList.contains('live-on')){if(on){if(player.getVideoData?.().video_id===cur.id)player.playVideo();else player.loadVideoById(cur.id,12);if(S?.paused)player.pauseVideo()}else player.pauseVideo()}drawScenes()}
const play=()=>{if(ready&&!novid()&&!S?.draw&&!document.hidden)player.playVideo()};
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
 if(S)return;if(!preview&&(!cp||auto.busy)&&!await connect())return;if(S)return;sim=!!preview;
 const a=what.a,q=what.q,segs=what.s||a?.segs,pl=P(a?.place||what.w?.place);if(pl)choose(pl);
 S={what,segs,name:a?.n||what.w?.n||(q?.kind==='draw'?'Drawing walk':q?.kind==='time'?q.min+' min walk':q?.kind==='dist'?q.km+' km walk':'Free walk'),draw:q?.kind==='draw',secs:0,km:0,up:0,t:0,seg:-1,adj:0,finds:0,paused:false,moved:false,gap:150,caught:0,base:a?.id==='summit'?game().camp||0:0};if(realSteps)S.hb=+(realSteps[dayKey(Date.now())]||0);
 spd=sim?0:spd;reg.spd.t=clamp(segs?segs[0].v:a?.speed||q?.v||3.5,range.min,cap());reg.inc.t=segs?segs[0].h:a?.inc||q?.h||0;reg.spd.ok=reg.inc.ok=false;reg.spd.tries=reg.inc.tries=0;
 document.body.classList.add('live-on');document.body.classList.remove('vid');document.body.classList.toggle('draw',S.draw);if(q?.zone&&!fresh())toast('No heart rate yet, so your incline stays as set.');$('calmart').innerHTML=a?scene(a.id):'';setVideo(!novid());if(ready&&!novid()&&!S.draw){player.loadVideoById(cur.id,12);player.playVideo()}wake();walkOn();live();countdown()}
function countdown(){let n=3;$('num').textContent=n;$('count').hidden=false;clearInterval(timer);timer=setInterval(()=>{if(--n)return $('num').textContent=n;clearInterval(timer);$('count').hidden=true;go()},1000)}
function go(){if(!S)return;stopUntil=0;if(!sim&&(!cp||auto.busy)){toast('Not connected yet.');S.paused=true;return live()}S.paused=false;S.moved=false;S.zero=false;belt=true;last=Date.now();for(const r of Object.values(reg)){r.ok=false;r.tries=0;r.seen=0;r.at=Date.now()}if(!sim)startBelt();play();live()}
function pause(){if(!S)return;if(S.paused){if(!sim&&!cp)return toast('Still reconnecting. Use the remote if you need to stop.');return countdown()}beltStop(2);S.paused=true;S.zero=false;S.pauseAt=Date.now();S.pv=spd;if(ready)player.pauseVideo();live()}
function stopNow(){clearInterval(timer);$('count').hidden=true;beltStop(1);stopUntil=Date.now()+(S?.lost?60000:12000);if(S?.lost)toast('Stop the belt with the remote.');finish()}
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
 const q=S.what.q;if(S.draw)return{title:'Drawing walk',sub:'',clock:'',p:0,hs:[[1,1]],o,done:false};if(q&&(q.kind==='time'||q.kind==='dist')){const t=q.kind==='time',left=t?q.min*60-S.secs:q.km-S.km;return{title:S.name,sub:t?`${(q.min/60*reg.spd.t).toFixed(1)} km at this pace`:`About ${Math.max(1,Math.round(left/Math.max(1,reg.spd.t)*60))} min left`,clock:t?clock(left):Math.max(0,left).toFixed(2)+' km',p:t?S.secs/q.min/60:S.km/q.km,hs:[[1,1],[1,3],[1,2],[1,4],[1,2],[1,3],[1,1]],o,left:t?left:left*1000,done:left<=0}}
 const k=Math.floor(S.km);return{title:'Free walk',sub:`${Math.max(1,Math.round((k+1-S.km)*1000))} m to kilometre ${k+1}`,clock:'',p:S.km-k,hs:[[1,1],[1,3],[1,2],[1,4],[1,2],[1,3],[1,1]],o,done:false}}
const askUnit=()=>S&&!sim&&!S.paused&&!S.lost&&drv===urevo&&!store.get('unitok',0)&&S.secs>12&&raw>=8&&reg.spd.ok;
function live(){if(!S||document.hidden)return;const m=modeInfo();
 document.body.classList.toggle('segs',!!S.segs||m.left!=null);$('ltitle').textContent=S.lost?'Reconnecting…':S.paused?'Paused':belt&&!S.moved?(resetting?'Getting ready…':cd?`Belt starts in ${cd}`:'Belt is starting…'):m.title;$('lsub').textContent=S.lost?'Use the remote if you need to stop':S.paused?'Your walk is waiting':belt&&!S.moved?(resetting?'The treadmill is still closing your last walk. It starts by itself in a few seconds':'Everything counts from when it moves'):S.segs&&!S.ready?'Getting up to speed, then this step begins':S.vote?`Chat votes: ${HILLS.map(([n],i)=>n+' '+tally(S.vote)[i]).join(', ')}`:m.sub;$('lclock').textContent=m.clock;trail($('ltrail'),m.hs,m.p,m.o);
 if(novid()){const c=S.segs||m.left!=null;$('calmnum').textContent=c?m.clock:clock(S.secs);$('calmsub').textContent=S.segs?'left in this step':c?'to go':'walking'}$('mtime').textContent=clock(S.secs);$('mkm').textContent=S.km.toFixed(2);$('mup').textContent=Math.round(S.up);$('mst').textContent=stepsIn(S).toLocaleString('en');$('mupb').hidden=hr.on;$('mhrb').hidden=!hr.on;$('mhr').textContent=fresh()?hr.bpm:'--';
 $('dspd').textContent=reg.spd.t.toFixed(1);$('dspdt').textContent=belt&&Math.abs(spd-reg.spd.t)>.16?`belt ${spd.toFixed(1)}`:'km/h';$('dinc').textContent=reg.inc.t;$('dinct').textContent=belt&&!sim&&incSeen!=null&&Math.abs(incSeen-reg.inc.t)>=.6?`belt ${Math.round(incSeen)}%`:'% incline';$('askunit').hidden=!askUnit();if(askUnit()){$('ua').textContent=(raw*.1).toFixed(1);$('ub').textContent=(raw*MPH).toFixed(1)}$('pause').textContent=S.paused?'Resume':'Pause'}
setInterval(tick,1000);
function tick(){const now=Date.now();if(now-last<450)return;const dt=Math.min(30,(now-last)/1000);last=now;if(!document.hidden)drawChip();if(S){keepWalk(now);moreTick(now)}
 if(!S&&cp&&now<stopUntil&&spd>.3&&spd>=stopSpd-.05&&now-stopAt>3000){stopAt=now;beltStop(1)}if(!S)stopSpd=spd;
 if(!S)return;
 if(sim)spd=belt?(Math.abs(spd-reg.spd.t)<.4?reg.spd.t:spd+Math.sign(reg.spd.t-spd)*.4):0;
 if(!belt){if(S.paused&&!sim){if(!S.zero&&cp&&S.pauseAt&&now-S.pauseAt>3000&&spd>.3&&spd>=S.pv-.05){S.pauseAt=now;note('pause had no effect, stopping instead');beltStop(1)}S.pv=spd;if(spd<.1)S.zero=true;else if(S.zero&&$('count').hidden){belt=true;S.paused=false;S.moved=true;play()}}return live()}
 if(starting&&!sim)return live();
 if(spd<.1){if(S.moved){S.still=(S.still||0)+dt;if(S.still>3){belt=false;S.paused=true;S.zero=true;S.still=0;if(ready)player.pauseVideo()}}return live()}
 S.still=0;if(!S.moved){S.moved=true;for(const k of['spd','inc']){Object.assign(reg[k],{ok:false,tries:0,seen:0,prev:null});push(k)}}
 if(!S.ready&&((reg.spd.ok&&reg.inc.ok)||S.secs>25))S.ready=true;
 S.secs+=dt;if(S.ready)S.t+=dt;const dk=spd*dt/3600;S.km+=dk;S.up+=dk*1000*(incSeen!=null&&!sim?Math.max(0,incSeen):reg.inc.t)/100;
 const a=S.what.a?.id;
 if(a==='forage'){const n=Math.min(8,Math.floor(S.km*5));if(n>S.finds){S.finds=n;const f=FINDS[(n-1)%8];toast(`You found ${f}. +10 XP`);say('You found '+f)}}
 if(a==='ash'){S.gap+=(spd-ashSpeed(S.secs))*dt/3.6;S.gap=Math.min(S.gap,400);if(S.gap<=0){S.caught++;S.gap=90;toast('The ash caught you. New head start: 90 m');say('The ash caught you. Keep moving.')}}
 if(a==='summit'){const h=S.base+S.up,c=Math.floor(h/150);if(S.camp==null)S.camp=Math.floor(S.base/150);if(c>S.camp&&c<4){S.camp=c;toast(`Camp ${c} reached at ${c*150} m`);say(`Camp ${c} reached`)}}
 const terr=S.what.a?.terrain;let m=modeInfo();
 if(S.segs&&m.i!==S.seg&&!m.done)applySeg(m.i);
 const sg=S.segs?.[m.i];if(sg?.v2!=null&&now-S.rat>6000){const v=Math.round((sg.v+(sg.v2-sg.v)*m.f)*10)/10,h=Math.round(sg.h+(sg.h2-sg.h)*m.f);if(Math.abs(v-S.rv)>=.2||(v===sg.v2&&v!==S.rv)){S.rv=v;S.rat=now;setSpeed(v+S.adj,1)}if(h!==S.rh){S.rh=h;S.rat=now;setIncline(h,1)}}
 if(m.left!=null&&!S.near&&m.left<(S.what.q.kind==='time'?30:40)){S.near=true;const t=S.what.q.kind==='time'?'30 seconds left. The belt will stop.':'Almost there. The belt will stop.';toast(t);say(t)}
 if(terr&&!['falls','summit'].includes(a)){const i=clamp(Math.floor(m.p*terr.length),0,terr.length-1);if(i!==S.ti){S.ti=i;setIncline(terr[i],1)}}
 if(!$('rec').checked&&!novid()&&!S.draw&&!S.what.q?.zone&&!S.hillEnd){const h=store.get('hills',{})[cur.id];if(h){const x=h.filter(q=>q[0]<=vtime()).pop();if(x&&x[0]!==S.hi){S.hi=x[0];setIncline(x[1],1)}}}
 if(ready&&player.setPlaybackRate){const r=spd>5.4?1.25:1;if(r!==S.rate)player.setPlaybackRate(S.rate=r)}
 regulate();live();if(m.done){S.done=true;stopNow()}}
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
function finish(){const s=S;S=null;setTimeout(()=>{if(!S)setVideo(store.get('vidstart',false))},0);if(s&&!sim)note(`steps: treadmill counted ${s.st||0}, distance suggests ${Math.round(s.km*1350)}`);stopAt=Date.now();if(ready)player.pauseVideo();document.body.classList.remove('live-on','vid','draw');if(native)ask('walking',{on:false}).catch(()=>{});store.set('live',null);chatOff();streamTick(Date.now(),true);window.speechSynthesis?.cancel();const pv=sim;sim=false;if(pv)spd=0;if(!s)return;
 if(!pv&&s.secs<60){toast('Under a minute, so it was not saved.');return refresh()}if(s.secs<3)return;
 const a=s.what.a,g=game(),m=Math.round(s.secs/60),stars=a&&s.done?a.stars(s):0,before=xpNow();
 const real=s.done&&!s.what.q,x=Math.round(m*10+s.up*2+(real?Math.min(100,m*5):0)+stars*30+s.finds*10);
 if(!pv){const l=logs();l.unshift({...entry(s,x),...(a&&{a:a.id}),...(real&&s.what.w?.b&&{cw:1}),...(real&&{f:1})});
  if(s.what.plan!=null&&(s.done||s.secs>=mins(s.what.s)*48)){const p=plan();if(p&&p.done.length===s.what.plan){p.done.push({t:Date.now(),f:0});savePlan(p);s.planned=1}}
  if(a&&s.done){g.stars[a.id]=Math.max(stars,g.stars[a.id]||0);store.set('done',Math.max(store.get('done',0),adventures.indexOf(a)+1))}
  if(a?.id==='summit')g.camp=s.done?0:Math.round(s.base+s.up);
  saveGame(g);store.set('log',l.slice(0,2000));store.set('total',store.get('total',0)+s.km);cloud?.();if(native)healthPush().catch(e=>{note('health: '+e.message);toast("Couldn't save to Health Connect. It will try again next time.")})}
 const now=xpNow();refresh();
 $('sum').innerHTML=`<div class="in"><h1>${s.done?(a?`${esc(s.name)} complete`:s.what.q?'Goal reached':'Workout complete'):'Walk finished'}</h1><p class="mute">${pv?'This was a preview, so nothing was saved.':esc(s.name)}</p>${stars?`<p class="stars" style="font-size:34px" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</p>`:''}
 <div class="grid2 mt">${tile('time','time','Time',clock(s.secs),'')}${tile('dist','dist','Distance',s.km.toFixed(2),'km')}${tile('climb','climb','Climbed',Math.round(s.up),'m')}${tile('steps','steps','Steps',stepsIn(s).toLocaleString('en'),counted(s)?'counted':'est.')}${s.hDur>20?tile('red','heart','Average pulse',Math.round(s.hSum/s.hDur),'max '+s.hMax):''}${tile('climb','fire','Energy',kcal({s:s.secs,km:s.km,up:s.up}),'kcal est.')}</div>${s.planned?feelRow:''}
 <div class="card mt"><div class="row between"><h3>+${x} XP</h3><h3>Level ${now.n}</h3></div><div class="meter mt"><i style="width:${now.into/now.need*100}%"></i></div><p class="mute sm" style="margin-top:6px">${now.n>before.n?`<b style="color:var(--tint)">Level ${now.n} reached!</b>`:`${now.need-now.into} XP to level ${now.n+1}`}</p></div><button class="btn pri full" style="margin-top:16px" data-close>Done</button></div>`;
 $('sum').showModal();$('sum').scrollTop=0;if(s.planned)feelWire();if(!pv)say(s.done?s.what.q?'Goal reached. Well done.':'Well done. Workout complete.':'Walk saved.')}

/* ---------- drawing the tabs ---------- */
const ic=n=>`<svg class="i" viewBox="0 0 24 24"><use href="#i-${n}"/></svg>`;
const tile=(c,i,n,v,u)=>`<div class="card"><span class="cat" style="color:var(--${c})">${ic(i)}${n}</span><div class="big num" style="margin-top:8px">${v}<small>${u}</small></div></div>`;
let sel=6;
// Samsung Health can take hours to hand steps to Health Connect. Until a walk shows up there, count it from the treadmill distance.
// hb is what Health Connect said just before the walk, so it is never counted twice.
function stepsOn(k,l){const w=l.filter(x=>dayKey(x.t)===k).sort((a,b)=>a.t-b.t),est=sum(w,stepsIn);if(!realSteps)return{n:est,add:0};
 const have=+(realSteps[k]||0),hb=w[0]?.hb,late=est>50&&(hb!=null?w.every(counted)||have-hb<est*.7:have<est*.7),n=late?(hb!=null?Math.max(have,hb+est):have+est):have;return{n,add:n-have}}
function refresh(){const l=logs(),g=game(),t=dayOf(),wk=l.filter(w=>w.t>=monday()),goal=store.get('goal',7);
 $('date').textContent=new Date().toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long'});
 const d7=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{d,...stepsOn(dayKey(d),l)}}),mx=Math.max(2000,...d7.map(x=>x.n));
 $('stepsrc').textContent=!realSteps?'From your treadmill walks':d7[sel].add?`${(d7[sel].n-d7[sel].add).toLocaleString('en')} from Health Connect, ${d7[sel].add.toLocaleString('en')} from the treadmill`:'From Health Connect';$('csteps').textContent=d7[sel].n.toLocaleString('en');$('cday').textContent=sel===6?'Today':d7[sel].d.toLocaleDateString('en',{weekday:'long'});
 $('chart').innerHTML=d7.map((x,i)=>`<button class="${i===sel?'sel':''}" data-d="${i}" aria-label="${x.d.toLocaleDateString('en',{weekday:'long'})}, ${x.n} steps"><i style="height:${x.n/mx*96}px"></i>${x.d.toLocaleDateString('en',{weekday:'narrow'})}</button>`).join('');
 $$('#chart button').forEach(b=>b.onclick=()=>{sel=+b.dataset.d;refresh()});
 const n=streak();$('tiles').innerHTML=tile('dist','dist','Distance',km(t).toFixed(1),'km')+tile('climb','climb','Climbed',Math.round(up(t)),'m')+tile('nut','fire','Streak',n,n===1?'day':'days')+(()=>{const m=new Date();m.setDate(1);m.setHours(0,0,0,0);return`<button class="card" id="toprog" style="text-align:left"><span class="cat" style="color:var(--tint)">${ic('home')}This month</span><div class="big num" style="margin-top:8px">${km(l.filter(w=>w.t>=+m)).toFixed(1)}<small>km</small></div><span class="sm" style="color:var(--tint);font-weight:600">See progress</span></button>`})();$('toprog').onclick=openProgress;drawGoals(d7[6].n);drawPlans();$('oldapp').hidden=!(native&&appVer&&appVer<NEWEST);
 const wkm=km(wk),days=new Set(wk.map(w=>dayKey(w.t))).size;$('weekly').innerHTML=`<div class="row between"><h3>${wkm>=goal?'Weekly goal reached':'Weekly goal'}</h3><span class="mute sm num">${wkm.toFixed(1)} of ${goal} km</span></div><div class="meter" style="margin:10px 0 8px"><i style="width:${Math.min(100,wkm/goal*100)}%"></i></div><p class="mute sm">${days?`${mn(wk)} min over ${days} ${days===1?'day':'days'}`:'No walks yet this week'}</p>`;
 $('log').innerHTML=l.length?l.slice(0,8).map(w=>`<div class="li"><div class="grow"><h3>${esc(w.n||'Walk')}</h3><p class="mute sm">${new Date(w.t).toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})}, ${w.m} min${w.up?`, ${w.up} m up`:''}</p></div><b class="num">${(+w.km).toFixed(2)} km</b></div>`).join(''):'<div class="li mute">Your first walk will show up here.</div>';
 const L=xpNow();$('lvl').textContent=L.n;$('rank').textContent=title(L.n);$('xptext').textContent=`${L.need-L.into} XP to level ${L.n+1}`;$('xpbar').style.width=L.into/L.need*100+'%';
 drawExplore();drawQuick();$('capval').textContent=store.get('cap',6.4).toFixed(1);$('goalval').textContent=goal+' km';for(const k in GOALS)$('gv_'+k).textContent=goalOf(k).toLocaleString('en');$('kgval').textContent=store.get('kg',75)+' kg';$('ageval').textContent=store.get('age',0)||'Not set'}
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
// keep looking while the app is open: steps from the watch arrive late
setInterval(()=>{if(native&&health?.steps&&!document.hidden&&!S&&!document.querySelector('dialog[open]'))ask('healthSteps').then(v=>{if(JSON.stringify(v.days)!==JSON.stringify(realSteps)){realSteps=v.days;refresh()}}).catch(()=>{})},60000);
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
function drawQuick(){const q=quick(),t=q.kind==='time',c=cap(),v=Math.min(q.v,c),kids={time:'Time',dist:'Distance',open:'Open',draw:'Draw'},D=q.kind==='draw',dv=Math.min(q.dv||2,c),z=q.zone||'';
 $$('.quick').forEach(el=>{const at=document.activeElement?.closest?.('.quick')===el?document.activeElement.dataset.q:null;
 el.innerHTML=`<div class="seg" style="margin:0 0 12px">${Object.entries(kids).map(([k,n])=>`<button data-q="kind:${k}" class="${q.kind===k?'on':''}" aria-pressed="${q.kind===k}">${n}</button>`).join('')}</div>
 ${D?'<p class="mute sm" style="text-align:center;padding:8px 6px 4px">Slow and steady while you work. No video, no voice, nothing changes by itself.</p>':q.kind==='open'?'<p class="mute sm" style="text-align:center;padding:10px 0 14px">Walk as long as you like and press Stop when done.</p>':`<div class="goal"><button data-q="g:-1" aria-label="Less">−</button><div class="num"><b>${t?q.min:q.km}</b> ${t?'min':'km'}</div><button data-q="g:1" aria-label="More">+</button></div><div class="chips">${(t?[10,20,30,45]:[1,2,3,5]).map(x=>`<button data-q="set:${x}" class="${(t?q.min:q.km)===x?'on':''}">${x} ${t?'min':'km'}</button>`).join('')}</div>`}
 ${D?`<div class="goal" style="margin:6px 0 14px"><button data-q="dv:-0.2" aria-label="Slower">−</button><div class="num"><b>${dv.toFixed(1)}</b> km/h</div><button data-q="dv:0.2" aria-label="Faster">+</button></div>`:`<div class="two"><div><span class="mute sm">Speed</span><div class="mini"><button data-q="v:-0.5" aria-label="Slower">−</button><b class="num">${v.toFixed(1)}</b><button data-q="v:0.5" aria-label="Faster">+</button></div></div><div><span class="mute sm">Incline</span><div class="mini"><button data-q="h:-1" aria-label="Less incline">−</button><b class="num">${q.h}%</b><button data-q="h:1" aria-label="More incline">+</button></div></div></div>${hr.on||z?`<span class="mute sm">Hold my heart rate${z&&maxHr()?`: ${zoneText(z)}`:''}</span><div class="chips" style="margin:6px 0 14px"><button data-q="zone:" class="${z?'':'on'}">Off</button>${Object.entries(ZONES).map(([k,[n]])=>`<button data-q="zone:${k}" class="${z===k?'on':''}">${n}</button>`).join('')}</div>`:''}`}
 <button class="btn pri full" data-q="go">${cp&&!auto.busy?'Start walk':'Connect and start'}</button><p class="mute sm qstat" role="status">${esc(lastStatus)}</p>`;
 el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const[k,x]=b.dataset.q.split(':'),q=quick();
  if(k==='go'){const w=quick();return begin({q:w.kind==='draw'?{kind:'draw',v:Math.min(w.dv||2,cap()),h:0}:{...w,zone:maxHr()?w.zone:''}})}if(k==='dv')return setQuick({dv:clamp(Math.round(((q.dv||2)+ +x)*10)/10,1,3.4)});if(k==='zone'){if(x&&!maxHr()){$('settings').showModal();$('agerow').scrollIntoView({block:'center'});return toast('Set your age first, so the zones fit you.')}return setQuick({zone:x})}if(k==='kind')return setQuick({kind:x});if(k==='set')return setQuick(q.kind==='time'?{min:+x}:{km:+x});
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
/* ---------- staying connected ---------- */
const NEWEST=3,bg=()=>native&&appVer>=3; // what the installed Android app can do
let auto={busy:false,off:false,tries:0,t:0,id:null},webDev=null,idleT=0;
const wantAuto=()=>store.get('auto',true)&&!auto.off;
function autoSoon(ms){clearTimeout(auto.t);auto.t=setTimeout(autoJoin,ms)}
async function autoJoin(){const need=S?.lost||Date.now()<stopUntil;if((cp&&!auto.busy)||auto.busy||joining||!(need||wantAuto())||(document.hidden&&!need))return;
 if(!need&&auto.tries>=15)return;const last=store.get('last',null);
 if(bg()&&last){auto.busy=true;auto.id=last.id;auto.tries++;dot();try{await ask('scan',{quiet:true,seconds:8})}catch(e){auto.busy=false;dot();if(need)autoSoon(4000)}}
 else if(webDev&&need){auto.busy=true;dot();try{await settle(await linkWeb(webDev),true)}catch(e){note('reconnect: '+e.message);autoFail()}}}
function autoFail(){cp=null;auto.busy=false;dot();if(joining)return native?searchApp():searchWeb();autoSoon(S?.lost||Date.now()<stopUntil?1500:20000)}
async function autoFound(m){if(m.id!==auto.id)return;auto.id=null;try{await settle(await linkApp(m),true)}catch(e){note('reconnect: '+e.message);ask('close').catch(()=>{});autoFail()}}
// back after a drop: carry on only if the belt is still moving. This never starts it.
async function afterLost(){await wait(2600);if(!S?.lost||!cp)return;const gap=(Date.now()-S.lost)/1000,was=S.lostMoving;S.lost=0;
 if(spd>.3){belt=true;S.paused=false;S.moved=true;S.still=0;if(was&&gap<180){S.secs+=gap;S.t+=gap;S.km+=spd*gap/3600}last=Date.now();if(Math.abs(spd-reg.spd.t)>.2)reg.spd.t=Math.round(spd*10)/10;for(const r of Object.values(reg))Object.assign(r,{ok:true,tries:0,at:Date.now()});play();toast('Reconnected. Your walk carries on.');say('Reconnected')}
 else{S.zero=true;toast('Reconnected. The belt has stopped. Press Resume when you are ready.')}walkOn();live()}
function drop(){if(!cp)return;starting=false;cp=null;spd=0;gen++;if(bg())ask('close').catch(()=>{});else webDev?.gatt.disconnect();status('Not connected');dot()}
// the treadmill talks to one phone at a time, so leave it free as soon as this app is out of sight and the belt is still
function letGo(){if(!document.hidden||S||!cp)return;if(spd>.3){idleT=setTimeout(letGo,2000);return}stopUntil=0;drop()}
/* taking over from another phone: it is asked through the family or your own account, and lets go */
const DEVID=store.get('devid','')||(d=>(store.set('devid',d),d))(crypto.randomUUID());
let myAsk=null,askT=0,theirAsk=null;
async function takeOver(){if(!cloudAsk||!joining)return;if(myAsk)return;const id=crypto.randomUUID();myAsk={id,at:Date.now(),free:false};if(native&&appVer>1)ask('scanStop').catch(()=>{});openBusy=true;near=[];btShow('Asking the other phone to let go…',{busy:true});note('asked for the treadmill');
 clearTimeout(askT);askT=setTimeout(()=>{if(myAsk?.id===id){myAsk=null;if(joining){btFail('No other phone answered. It may be closed, offline, not in your family, or on an older Trailpad. The UREVO app has to be closed by hand.',[['Search again',native?searchApp:()=>searchWeb()]])}}},12000);
 try{await cloudAsk({id,dev:DEVID,at:Date.now()})}catch(e){clearTimeout(askT);myAsk=null;if(joining)btFail("Couldn't reach the other phone: "+e.message,[['Search again',native?searchApp:()=>searchWeb()]])}}
// an answer to our request
function tookReply(a){if(!myAsk||a.id!==myAsk.id)return;const n=a.name||'The other phone';note(`${n} answered: ${a.what}`);clearTimeout(askT);
 if(a.what==='walking'){if(joining)btShow(`${n} is walking right now. They were asked to finish.`,{busy:true});askT=setTimeout(()=>{if(myAsk?.id===a.id){myAsk=null;if(joining)btFail(`${n} did not answer. The treadmill is still in use.`,[['Ask again',takeOver]])}},60000);return}
 myAsk=null;if(!joining)return;if(a.what==='no')return btFail(`${n} is still walking and wants to finish first.`,[['Ask again',takeOver]]);
 btShow(`${n} let go. Connecting…`,{busy:true});setTimeout(()=>{if(joining){openBusy=false;native?searchApp():searchWeb()}},1500)}
// someone else wants it. A walk is never ended without a yes, unless it has stood paused and nobody answers.
function wanted(a){if(a.dev===DEVID||!cp||sim||Math.abs(Date.now()-a.at)>300000)return;const n=a.name||'Someone';note(n+' wants the treadmill');
 if(!S&&spd<=.3){giveUp(a,`${n} is using the treadmill now.`);return}
 theirAsk=a;cloudReply({id:a.id,what:'walking'}).catch(()=>{});$('wantt').textContent=n+' wants the treadmill';if(!$('wantdlg').open)$('wantdlg').showModal();say(n+' wants the treadmill');
 clearTimeout(wantT);wantT=setTimeout(()=>{if(theirAsk!==a)return;if(!S||(S.paused&&!S.lost&&spd<=.3))handOver();else keepIt()},25000)}
let wantT=0;
function giveUp(a,t){auto.off=true;clearTimeout(auto.t);stopUntil=0;drop();cloudReply({id:a.id,what:'free'}).catch(e=>note('reply: '+e.message));toast(t)}
async function handOver(){const a=theirAsk;if(!a)return;theirAsk=null;clearTimeout(wantT);$('wantdlg').close();if(S)stopNow();for(let i=0;i<20&&spd>.3;i++)await wait(500);if(spd>.3)return cloudReply({id:a.id,what:'no'}).catch(()=>{});await wait(600);giveUp(a,'Handed over. Your walk is saved.')}
function keepIt(){const a=theirAsk;theirAsk=null;clearTimeout(wantT);if($('wantdlg').open)$('wantdlg').close();if(a)cloudReply({id:a.id,what:'no'}).catch(()=>{})}
$('wanty').onclick=handOver;$('wantn').onclick=keepIt;$('wantdlg').addEventListener('cancel',e=>{e.preventDefault();keepIt()});
document.addEventListener('visibilitychange',()=>{clearTimeout(idleT);if(document.hidden){if(S){if(ready)player.pauseVideo()}else idleT=setTimeout(letGo,4000)}else{auto.tries=0;if(S&&!S.paused)play();autoSoon(300);if(S)live()}});
const chipState=()=>S?.lost||auto.busy?['Connecting','var(--steps)']:cp?[spd>.3?spd.toFixed(1)+' km/h':'Connected','var(--time)']:['Not connected','var(--mute)'];
function drawChip(){const[t,c]=chipState();if($('chipt').textContent!==t)$('chipt').textContent=t;$('chipd').style.background=c;$('chipd').classList.toggle('pulse',t==='Connecting');$('chiph').hidden=!fresh();if(fresh())$('chiph').textContent=hr.bpm;
 if($('linkdlg').open){$('lks').textContent=cp&&!auto.busy?(spd>.3?`Moving at ${spd.toFixed(1)} km/h`:'Connected. The belt is standing still.'):t==='Connecting'?'Looking for it…':'Not connected';$('lkb').textContent=cp?'Disconnect':'Connect';$('hrs').textContent=hr.on?(fresh()?`${hr.bpm} beats a minute`:(Date.now()-(hr.since||0)>15000?'No pulse yet. Keep the watch app open and the watch snug on your wrist.':'Connected, waiting for a pulse')):hr.busy||'Chest strap, or a watch with a sharing app';$('hrb').textContent=hr.on?'Disconnect':hr.opening?'Wait…':hr.busy?'Cancel':'Connect'}}
$('chip').onclick=()=>{$('linkdlg').showModal();$('autosw').checked=store.get('auto',true);drawChip()};
$('autosw').onchange=()=>{store.set('auto',$('autosw').checked);auto.off=false;auto.tries=0;autoSoon(100)};
$('lkb').onclick=async()=>{if(cp){if(S)return toast('Finish your walk first.');auto.off=true;clearTimeout(auto.t);drop();return drawChip()}auto.off=false;$('linkdlg').close();if(await connect())$('linkdlg').showModal();drawChip()};

/* the notification and a safety copy of the walk */
const walkOn=()=>{if(native)ask('walking',{on:true,belt:!sim,title:S.name,text:'Starting',...(!sim&&drv&&{stop:drv.raw(1),pause:drv.raw(2)})}).catch(()=>{})};
let noted=0,kept=0;
function keepWalk(now){if(!S||sim)return;if(bg()&&now-noted>2500){noted=now;ask('notify',{title:S.lost?'Connection lost':S.paused?'Walk paused':S.name,text:S.lost?'Use the remote. Reconnecting…':`${clock(S.secs)}, ${S.km.toFixed(2)} km, ${spd.toFixed(1)} km/h`,paused:!!S.paused}).catch(()=>{})}
 if(now-kept>10000&&S.secs>=60){kept=now;store.set('live',entry(S,Math.round(S.secs*10/60+S.up*2)))}}
const entry=(s,x)=>({t:Date.now(),m:Math.round(s.secs/60),km:+s.km.toFixed(2),up:Math.round(s.up),x,n:s.name,s:Math.round(s.secs),d:DEV,...(s.hDur>20&&{h:Math.round(s.hSum/s.hDur),hx:s.hMax}),...(s.hb!=null&&{hb:s.hb}),...(s.st>0&&{st:s.st})});
function rescue(){const w=store.get('live',null);if(!w)return;store.set('live',null);const l=logs();if(l.some(q=>Math.abs(q.t-w.t)<30000))return;store.set('log',[w,...l].sort((a,b)=>b.t-a.t).slice(0,2000));toast('Your last walk was cut off, so it was saved for you.')}

/* ---------- heart rate ---------- */
const hr={on:false,bpm:0,at:0,busy:'',near:[]};const fresh=()=>hr.on&&Date.now()-hr.at<6000;
const maxHr=()=>{const a=store.get('age',0);return a?Math.round(208-.7*a):0};
const ZONES={easy:['Easy',.6,.7],steady:['Steady',.7,.8],hard:['Hard',.8,.88]};
const zoneText=z=>`${Math.round(maxHr()*ZONES[z][1])} to ${Math.round(maxHr()*ZONES[z][2])}`;
function heardHr(b){if((b[0]&6)===4)return;const v=b[0]&1?b[1]+b[2]*256:b[1];if(v>25&&v<240){hr.bpm=v;hr.at=Date.now()}}
$('hrget').onclick=()=>{const u='https://play.google.com/store/apps/details?id=lukas.the.coder.heartforbluetooth';native?location.href=u:open(u)};
const WATCH=/watch|galaxy|wear|sm-?r\d|gear/i;
function hrList(){$('hrlist').hidden=!hr.near.length||hr.on;$('hrlist').innerHTML=hr.near.map((d,i)=>`<button class="li" data-hr="${i}"><div class="grow"><h3>${esc(d.name||'Heart rate sensor')}</h3>${d.good?'':'<p class="mute sm">Not sharing its heart rate yet</p>'}</div><span class="pill ${d.good?'pri':''}" style="display:grid;place-items:center">Connect</span></button>`).join('');$$('[data-hr]').forEach(b=>b.onclick=()=>hrOpen(hr.near[b.dataset.hr]))}
function hrHelp(t){hr.help=t;$('hrhelp').hidden=!t;if(t)$('hrwhy').textContent=t}
async function hrFind(quiet){if(hr.on||hr.busy)return;
 if(native){if(!bg())return toast('Heart rate needs the newest Trailpad app.');hrHelp('');hr.near=[];hrList();hr.want=quiet?store.get('hrlast',null)?.id:null;if(quiet&&!hr.want)return;hr.busy='Searching…';drawChip();try{await ask('scan',{dev:'hr',quiet:!!quiet,seconds:quiet?8:15})}catch(e){hr.busy='';if(!quiet)toast(e.message==='NO_PERMISSION'?'Allow Nearby devices for Trailpad in your phone settings.':e.message)}return drawChip()}
 if(quiet)return;if(!navigator.bluetooth)return toast("This browser can't use Bluetooth.");
 try{const d=await navigator.bluetooth.requestDevice({filters:[{services:[0x180d]}]});hr.busy='Connecting…';drawChip();const c=await(await(await d.gatt.connect()).getPrimaryService(0x180d)).getCharacteristic(0x2a37);c.addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;heardHr([...new Uint8Array(v.buffer,v.byteOffset,v.byteLength)])});await c.startNotifications();d.addEventListener('gattserverdisconnected',hrGone);hr.web=d;hr.on=true}catch(e){if(e.name!=='NotFoundError')toast("Couldn't connect: "+e.message)}hr.busy='';drawChip();drawQuick()}
function hrFound(m){if(hr.on||hr.opening)return;const good=m.services.includes('180d');
 if(hr.want){if(m.id===hr.want||(good&&m.name&&m.name===store.get('hrlast',null)?.name))hrOpen(m);return} // watches change their address, so the name counts too
 if(!good&&!WATCH.test(m.name))return;const d={...m,good},i=hr.near.findIndex(x=>x.id===m.id);if(i<0)hr.near.push(d);else hr.near[i]={...d,good:good||hr.near[i].good};hr.near.sort((a,b)=>b.good-a.good);hrList()}
function hrEnd(){if(hr.opening)return;hr.busy='';if(!hr.want&&!hr.on&&!hr.near.some(d=>d.good))hrHelp('Nothing nearby is sharing a heart rate.');drawChip()}
async function hrOpen(d){if(hr.opening)return;hr.opening=true;hr.busy='Connecting…';hrHelp('');drawChip();try{let r;
  for(let i=0;;i++){r=await ask('open',{dev:'hr',device:d.id,listen:['2a37']});if(!r.chars.some(c=>c.endsWith('/2a37')))throw Error((d.name||'It')+' connected, but it is not sharing a heart rate.');if(!r.failed.length)break;note('heart rate: '+r.failed.join(', '));if(i===2)throw Error('It connected, but would not send its heart rate. Accept the pairing request on the watch and try again.');hr.busy='Accept pairing if asked…';drawChip();await wait(5000)}
  hr.on=true;hr.since=Date.now();hr.near=[];store.set('hrlast',{id:d.id,name:r.name||d.name})}
 catch(e){note('heart rate: '+e.message);ask('close',{dev:'hr'}).catch(()=>{});if(!hr.want)hrHelp(/refused|long|Bluetooth/.test(e.message)?`Couldn't connect to ${d.name||'it'}. Keep it awake and close to this phone.`:e.message)}hr.opening=false;hr.busy='';hrList();drawChip();drawQuick()}
function hrGone(){const was=hr.on;hr.on=false;if(was&&S){toast('Heart rate lost. Trying again.');setTimeout(()=>hrFind(true),2000)}drawChip();drawQuick()}
$('hrb').onclick=()=>{if(hr.busy&&!hr.opening){ask('scanStop',{dev:'hr'}).catch(()=>{});hr.busy='';return drawChip()}if(!hr.on)return hrFind();hr.on=false;if(native)ask('close',{dev:'hr'}).catch(()=>{});else hr.web?.gatt.disconnect();store.set('hrlast',null);drawChip();drawQuick()};
// holds a zone with the hill, never by speeding up. Too high always wins.
function zoneTick(now){const z=S.what.q?.zone;if(!z||!maxHr()||!fresh())return;const[,lo,hi]=ZONES[z],m=maxHr();S.hq=[...(S.hq||[]).slice(-14),hr.bpm];const a=sum(S.hq,x=>x)/S.hq.length;
 if(a>m*.92&&now-(S.zh||0)>45000){S.zh=S.zat=now;setIncline(0);if(reg.spd.t>3)setSpeed(3);const t='Your heart rate is very high. Easing right off.';toast(t);return say(t)}
 if(S.secs<120||now-(S.zat||0)<30000)return;
 if(a<m*lo&&reg.inc.t<8){S.zat=now;setIncline(reg.inc.t+1)}else if(a>m*hi){S.zat=now;if(reg.inc.t>0)setIncline(reg.inc.t-1);else if(reg.spd.t>2.5)setSpeed(reg.spd.t-.3)}}

/* ---------- training plans ---------- */
const blk=(...x)=>[warm(),...x.flat(),cool()];
const PLANS=[
{id:'base',n:'30 minutes without stopping',w:4,d:'Longer walks with shorter breaks, until you need none.',make:(w,d)=>{const v=4+(d===2?.2:0),h=d===1?1:0;return[
 blk(rounds(4,st(4,v,h,'Steady'),st(1.5,3.2,0,'Easy'))),blk(rounds(3,st(7,v,h,'Steady'),st(1.5,3.2,0,'Easy'))),blk(rounds(2,st(12,v,h,'Steady'),st(2,3.2,0,'Easy'))),blk([st([25,28,30][d],4.2,0,'Without stopping')])][w]}},
{id:'hills',n:'Hill legs',w:4,d:'From gentle slopes to a proper climb.',make:(w,d)=>d===1?blk([st(20+w*3,4.2,1,'Rolling base')]):d===2?blk([2,3+w,4+w,Math.min(9,5+w),4+w,2].map((h,i)=>st(2.5,3.9,h,i<4?'Climb':'Ease off'))):[
 blk(rounds(5,st(2,3.8,4,'Hill'),st(2,3.8,0,'Flat'))),blk(rounds(5,st(2.5,3.8,5,'Hill'),st(2,4,1,'Flat'))),blk(rounds(4,st(4,3.8,6,'Hill'),st(2,4,1,'Flat'))),blk(rounds(3,st(6,3.8,7,'Hill'),st(2,4,1,'Flat')))][w]},
{id:'jog',n:'From walking to jogging',w:6,jog:1,d:'Short jogs that grow week by week. Needs the handlebar up and a speed limit of 7.5.',make:(w,d)=>blk(rounds([6,6,6,4,3,2][w]+(d===2&&w<5?1:0),st([1,1.5,2,3,5,8][w],7.5,0,'Jog'),st([2,2,2,2,2.5,3][w],4.5,0,'Walk')))}];
const plan=()=>{const p=store.get('plan',null);return p?.id?p:null},savePlan=p=>{store.set('plan',{...p,u:Date.now()});refresh()};
function planNow(){const p=plan();if(!p)return null;const P=PLANS.find(x=>x.id===p.id),i=p.done.length,tot=P.w*3,ago=i?(Date.now()-p.done[i-1].t)/864e5:99,gap=i&&ago>10,lvl=clamp(sum(p.done,x=>x.f||0)-(gap?1:0),-4,4);
 const steps=j=>P.make(Math.floor(j/3),j%3).map(s=>/^(Warm|Cool)/.test(s.n)?s:s.h>=4?{...s,h:clamp(s.h+lvl,1,9)}:{...s,v:Math.round((s.v+lvl*.2)*10)/10});
 return{p,P,i,tot,lvl,gap,steps,over:i>=tot,rest:i&&dayKey(p.done[i-1].t)===dayKey(Date.now()),name:`Week ${Math.floor(i/3)+1}, day ${i%3+1}`}}
function planCard(){const c=planNow();if(!c)return'';if(c.over)return`<div class="card"><h3>${c.P.n}: finished</h3><p class="mute sm" style="margin:4px 0 12px">All ${c.tot} sessions done. Pick your next plan whenever you like.</p><button class="btn full" data-pend>Choose another plan</button></div>`;
 const s=c.steps(c.i);return`<div class="card"><div class="row between"><h3>${c.name}</h3><span class="mute sm num">${mins(s)} min</span></div><p class="mute sm">${c.rest?'Done for today. Rest, then do this one tomorrow or the day after.':c.gap?'Welcome back. This one is a little easier than before.':c.P.n}</p><div class="trail mt" data-ptrail></div><div class="meter mt"><i style="width:${c.i/c.tot*100}%"></i></div><p class="mute sm" style="margin:6px 0 12px">${c.i} of ${c.tot} sessions done</p><button class="btn ${c.rest?'':'pri'} full" data-pgo>${c.rest?'Look at the next one':'Open session'}</button></div>`}
function planWire(el){const c=planNow();el.querySelectorAll('[data-ptrail]').forEach((t,i)=>{t.id=el.id+'t'+i;trail(t,hillsOf(c.steps(c.i)),null,{h:40})});
 el.querySelectorAll('[data-pgo]').forEach(b=>b.onclick=()=>{const c=planNow();detail({w:{id:'plan',n:c.name,d:c.P.n+'. '+c.P.d},s:c.steps(c.i),plan:c.i})});el.querySelectorAll('[data-pend]').forEach(b=>b.onclick=()=>{savePlan({id:null});showTab('trails');pickView('plansv')})}
let quit=0;
function drawPlans(){const c=planNow(),el=$('plansv');el.innerHTML=(c?`<h2 style="margin-top:0">Your plan</h2>${planCard()}${c.over?'':'<button class="btn full mt" id="pquit" style="background:none;color:var(--red)">Leave this plan</button>'}`:'<p class="mute" style="margin-bottom:14px">Three walks a week with rest days between. After each one you say how it felt, and the next adjusts.</p>')+`${c?'<h2>Other plans</h2>':''}`+PLANS.filter(P=>P.id!==c?.P.id).map(P=>`<div class="card" style="margin-bottom:12px"><div class="row between"><h3>${P.n}</h3><span class="mute sm">${P.w} weeks</span></div><p class="mute sm" style="margin:4px 0 12px">${P.d}</p><button class="btn full" data-pstart="${P.id}">${c?'Switch to this plan':'Start plan'}</button></div>`).join('');
 planWire(el);$$('[data-pstart]').forEach(b=>b.onclick=()=>{if(planNow()&&!planNow().over&&b.textContent!=='Tap again to switch')return b.textContent='Tap again to switch';savePlan({id:b.dataset.pstart,done:[]});scrollTo(0,0);toast('Plan started')});
 if($('pquit'))$('pquit').onclick=()=>{if(Date.now()-quit>4000){quit=Date.now();return $('pquit').textContent='Tap again to leave'}savePlan({id:null})};
 $('phome').innerHTML=c?'<h2>Your plan</h2>'+planCard():'';planWire($('phome'))}
const feelRow='<div class="card mt" id="feel"><h3>How did that feel?</h3><div class="grid2 mt" style="grid-template-columns:repeat(3,1fr);gap:8px"><button class="btn" data-f="-1">Too hard</button><button class="btn" data-f="0">Good</button><button class="btn" data-f="1">Too easy</button></div></div>';
function feelWire(){$$('[data-f]').forEach(b=>b.onclick=()=>{const p=plan();if(!p?.done.length)return;const f=+b.dataset.f;p.done[p.done.length-1].f=f;savePlan(p);$('feel').innerHTML=`<p>${f<0?'Got it. The next one is a little easier.':f>0?'Got it. The next one is a little harder.':'Good. The next one follows the plan.'}</p>`})}

/* ---------- daily goals and progress ---------- */
const GOALS={kcal:['Energy','kcal',200,10,'--climb'],min:['Walking','min',30,5,'--time'],steps:['Steps','',6000,500,'--steps']},goalOf=k=>store.get('g_'+k,GOALS[k][2]);
function kcal(w){const s=w.s||w.m*60;if(!s)return 0;const v=w.km*60000/s,g=w.km?(w.up||0)/(w.km*1000):0;return Math.round(s/60*((v>120?.2*v+.9*v*g:.1*v+1.8*v*g)+3.5)*store.get('kg',75)/200)}
const arc=(r,f)=>{const a=x=>(x*270+135)*Math.PI/180,p=x=>`${(60+r*Math.cos(a(x))).toFixed(2)} ${(60+r*Math.sin(a(x))).toFixed(2)}`;return`M${p(0)}A${r} ${r} 0 ${f*270>180?1:0} 1 ${p(f)}`};
function drawGoals(steps){const t=dayOf(),v={kcal:sum(t,kcal),min:mn(t),steps};
 $('goals').innerHTML=`<div class="glist">${Object.entries(GOALS).map(([k,[n,u,,,c]])=>`<div><span class="cat" style="color:var(${c})">${n}</span><p class="num"><b>${v[k].toLocaleString('en')}</b><span class="mute"> of ${goalOf(k).toLocaleString('en')} ${u}</span></p></div>`).join('')}</div>
 <svg viewBox="0 0 120 120" role="img" aria-label="${Object.entries(GOALS).map(([k,[n]])=>`${n} ${Math.round(v[k]/goalOf(k)*100)} percent`).join(', ')}">${Object.entries(GOALS).map(([k,[,,,,c]],i)=>{const r=52-i*15,f=Math.min(1,v[k]/goalOf(k));return`<path d="${arc(r,1)}" stroke="var(${c})" opacity=".18"/>${f>.005?`<path d="${arc(r,f)}" stroke="var(${c})"/>`:''}`}).join('')}${Object.keys(GOALS).every(k=>v[k]>=goalOf(k))?'<path d="M50 60l7 7 13-14" stroke="var(--time)" style="stroke-width:5"/>':''}</svg>`}
let pby='km';const PBY={km:['Distance','km',w=>+w.km,'--dist'],min:['Time','min',w=>w.m,'--time'],up:['Climbed','m',w=>w.up||0,'--climb']};
function drawProgress(){const l=logs(),[n,u,f,c]=PBY[pby],now=new Date(),mk=i=>{const a=new Date(now.getFullYear(),now.getMonth()-5+i,1),b=new Date(now.getFullYear(),now.getMonth()-4+i,1);return{a,t:sum(l.filter(w=>w.t>=+a&&w.t<+b),f)}},ms=[0,1,2,3,4,5].map(mk),mx=Math.max(1,...ms.map(m=>m.t)),r=v=>pby==='km'?v.toFixed(1):Math.round(v);
 const la=new Date(now.getFullYear(),now.getMonth()-1,1),end=new Date(now.getFullYear(),now.getMonth(),0).getDate(),lb=new Date(now.getFullYear(),now.getMonth()-1,Math.min(end,now.getDate()),23,59,59),was=sum(l.filter(w=>w.t>=+la&&w.t<=+lb),f),is=ms[5].t,df=is-was;
 const best=(g,ok=()=>true)=>l.filter(ok).reduce((b,w)=>!b||g(w)>g(b)?w:b,null),wks={};l.forEach(w=>{const d=new Date(w.t);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);wks[+d]=(wks[+d]||0)+ +w.km});const bw=Object.entries(wks).sort((a,b)=>b[1]-a[1])[0];
 const pace=w=>w.km/(w.s?w.s/3600:w.m/60),days=[...new Set(l.map(w=>dayKey(w.t)))].sort();let run=0,top=0,pv=null;for(const d of days){run=pv&&Math.round((new Date(d)-new Date(pv))/864e5)===1?run+1:1;top=Math.max(top,run);pv=d}
 const day=t=>new Date(+t).toLocaleDateString('en',{day:'numeric',month:'short',year:'numeric'}),row=(a,b,d)=>`<div class="li"><div class="grow"><h3>${a}</h3><p class="mute sm">${d}</p></div><b class="num">${b}</b></div>`,A=best(w=>w.m),B=best(w=>+w.km),C=best(w=>w.up||0),D=best(pace,w=>w.m>=10);
 $('pbody').innerHTML=`<div class="card"><div class="cat" style="color:var(${c})">${n}</div><div class="big num" style="margin-top:4px">${r(is)}<small>${u} this month</small></div><p class="mute sm">${was&&Math.abs(df)<.05?'The same as by this day last month':was?`${r(Math.abs(df))} ${u} ${df>=0?'more':'less'} than by this day last month`:'Nothing yet from last month to compare with'}</p><div class="mbars">${ms.map((m,i)=>`<div class="${i===5?'now':''}"><span class="num">${m.t?r(m.t):''}</span><i style="height:${m.t/mx*92}px;background:var(${c})"></i>${m.a.toLocaleDateString('en',{month:'short'})}</div>`).join('')}</div></div>
 <h2>Personal bests</h2><div class="list">${l.length?row('Longest walk',A.m+' min',day(A.t))+row('Farthest',(+B.km).toFixed(2)+' km',day(B.t))+(C.up?row('Most climbed',C.up+' m',day(C.t)):'')+(D?row('Fastest',pace(D).toFixed(1)+' km/h',day(D.t)+', walks of 10 minutes or more'):'')+row('Best week',bw[1].toFixed(1)+' km','Week of '+day(bw[0]))+row('Longest streak',top+(top===1?' day':' days'),'Days in a row'):'<div class="li mute">Your bests show up after your first walk.</div>'}</div>`}
$$('[data-pby]').forEach(b=>b.onclick=()=>{pby=b.dataset.pby;$$('[data-pby]').forEach(x=>x.classList.toggle('on',x===b));drawProgress()});
const openProgress=()=>{drawProgress();$('progdlg').showModal();$('progdlg').scrollTop=0};

/* ---------- streaming: overlay and chat votes ---------- */
const strm=()=>({on:false,chan:'',votes:false,max:5,hr:false,...store.get('stream',{})}),setStrm=o=>{const s={...strm(),...o};if(!s.code)s.code=crypto.randomUUID();store.set('stream',s);drawStrm();return s};
const HILLS=[['Flat',()=>0],['Rolling',m=>Math.max(1,Math.round(m/2))],['Steep',m=>m]];
let chat=null,sent=0,liveErr=0;
function drawStrm(){const s=strm();$('son').checked=s.on;$('svote').checked=s.votes;$('shr').checked=s.hr;if(document.activeElement!==$('schan'))$('schan').value=s.chan;$('smax').textContent=s.max+'%';$('sinfo2').textContent=cloudLive?'':'Sign in on the Family tab first. The overlay gets its numbers through your account.'}
$('openstrm').onclick=()=>{drawStrm();$('strmdlg').showModal()};$('son').onchange=()=>setStrm({on:$('son').checked});$('shr').onchange=()=>setStrm({hr:$('shr').checked});
$('svote').onchange=()=>setStrm({votes:$('svote').checked});$('schan').onchange=()=>setStrm({chan:$('schan').value.trim().replace(/^.*twitch\.tv\//i,'').replace(/^[@#]/,'').toLowerCase().replace(/[^a-z0-9_]/g,'')});
$$('[data-smax]').forEach(b=>b.onclick=()=>setStrm({max:clamp(strm().max+ +b.dataset.smax,2,9)}));
$('scopy').onclick=()=>copyText(new URL('overlay.html#'+setStrm({}).code,location.href).href).then(()=>toast('Overlay link copied'),()=>toast("Couldn't copy the link."));
function chatOn(){const s=strm();if(chat||!s.on||!s.votes||!s.chan)return;const ws=chat=new WebSocket('wss://irc-ws.chat.twitch.tv:443');ws.onopen=()=>{ws.send('NICK justinfan'+(10000+Math.floor(Math.random()*80000)));ws.send('JOIN #'+s.chan)};
 ws.onmessage=e=>{for(const l of String(e.data).split('\r\n')){if(l.startsWith('PING'))ws.send('PONG :tmi.twitch.tv');const m=l.match(/^(?:@\S+ )?:(\w+)!\S+ PRIVMSG #\S+ :\s*!?([123])\s*$/);if(m&&S?.vote)S.vote.by[m[1]]=+m[2]-1}};ws.onclose=()=>{if(chat===ws)chat=null};ws.onerror=()=>note('chat connection failed')}
const chatOff=()=>{const c=chat;chat=null;c?.close()};
const tally=v=>HILLS.map((_,i)=>Object.values(v.by).filter(x=>x===i).length);
const canVote=()=>{const q=S?.what.q;return q&&q.kind!=='draw'&&!q.zone&&strm().on&&strm().votes};
function voteTick(now){if(!canVote()||S.paused)return;chatOn();const m=strm().max;if(S.hillEnd&&now>S.hillEnd){S.hillEnd=0;setIncline(S.hillBack);toast('Back to your own incline')}
 if(!S.vote){if(!S.nextVote)S.nextVote=now+90000;if(now>S.nextVote&&!S.hillEnd&&chat?.readyState===1&&!(S.what.q.kind==='time'&&S.what.q.min*60-S.secs<240)){S.vote={by:{},end:now+40000};toast('Chat is voting on your next hill')}}
 else if(now>S.vote.end){const t=tally(S.vote),top=Math.max(...t);S.vote=null;S.nextVote=now+240000;if(!top)return toast('Nobody voted, so nothing changes');const i=t.indexOf(top),h=Math.min(m,HILLS[i][1](m));S.hillBack=reg.inc.t;S.hillEnd=now+120000;setIncline(h);S.won={n:HILLS[i][0],h,at:now};const x=`Chat picked ${HILLS[i][0].toLowerCase()}, ${h} percent, for two minutes`;toast(x);say(x)}}
function streamTick(now,end){const s=strm();if(!s.on||!cloudLive||sim||!S&&!end)return;if(!end&&now-sent<4000)return;sent=now;
 const p=end?{on:false}:{on:true,name:S.name,v:+spd.toFixed(1),inc:reg.inc.t,km:+S.km.toFixed(2),secs:Math.round(S.secs),up:Math.round(S.up),steps:stepsIn(S),paused:!!S.paused,max:s.max,...(s.hr&&fresh()&&{hr:hr.bpm}),...(S.vote&&{vote:{left:Math.round((S.vote.end-now)/1000),n:HILLS.map(([n,f])=>`${n} ${f(s.max)}%`),c:tally(S.vote)}}),...(S.won&&now-S.won.at<15000&&{won:`${S.won.n} ${S.won.h}%`})};
 cloudLive(s.code||setStrm({}).code,p).then(()=>liveErr=0,e=>{note('overlay: '+e.message);if(++liveErr===2)toast('The overlay is blocked. Publish the new firestore.rules in Firebase.')})}

/* everything that runs once a second during a walk */
function moreTick(now){if(fresh()&&!S.paused){S.hSum=(S.hSum||0)+hr.bpm;S.hDur=(S.hDur||0)+1;S.hMax=Math.max(S.hMax||0,hr.bpm)}if(!S.paused){zoneTick(now);voteTick(now)}streamTick(now)}

/* ---------- wiring ---------- */
$$('nav')[0].innerHTML=[['home','home','Summary'],['walk','walk','Walk'],['trails','climb','Workouts'],['family','fam','Family']].map(([k,i,n])=>`<button data-go="${k}">${ic(i)}${n}</button>`).join('');
function showTab(t){$$('.tab').forEach(x=>x.classList.toggle('on',x.dataset.t===t));$$('nav [data-go]').forEach(b=>{b.classList.toggle('on',b.dataset.go===t);b.toggleAttribute('aria-current',b.dataset.go===t)});scrollTo(0,0);refresh()}
$$('[data-go]').forEach(b=>b.onclick=()=>showTab(b.dataset.go));
const pickView=v=>{$$('[data-v]').forEach(x=>{x.classList.toggle('on',x.dataset.v===v);$(x.dataset.v).hidden=x.dataset.v!==v});drawExplore()};$$('[data-v]').forEach(b=>b.onclick=()=>pickView(b.dataset.v));
document.addEventListener('click',e=>{if(e.target.matches('[data-close]')||(e.target.tagName==='DIALOG'&&e.target.id!=='builder'))e.target.closest('dialog').close()});
$('connect').onclick=connect;const useUnit=u=>{const c=u!==unit;unit=u;store.set('unit',u);store.set('unitok',1);lastSet.k='';$('unitbtn').textContent=u===.1?'km/h':'mph';if(c){spd=raw*u;Object.assign(reg.spd,{ok:false,tries:0,at:0,seen:0})}live()};$('ua').onclick=()=>useUnit(.1);$('ub').onclick=()=>useUnit(MPH);$('unitbtn').onclick=()=>{unit=unit===.1?MPH:.1;store.set('unit',unit);store.set('unitok',1);lastSet.k='';$('unitbtn').textContent=unit===.1?'km/h':'mph';toast('Changed. Test it standing on the side rails.')};$('unitbtn').textContent=unit===.1?'km/h':'mph';$('demo').onclick=()=>begin({q:quick()},true);
$('pause').onclick=pause;$('stop').onclick=stopNow;$('cancel').onclick=()=>{clearInterval(timer);$('count').hidden=true;if(S.secs>0){S.paused=true;live()}else{S=null;sim=false;if(ready)player.pauseVideo();document.body.classList.remove('live-on');if(native)ask('walking',{on:false}).catch(()=>{})}};
$('vidbtn').onclick=()=>setVideo(novid());$('vidset').checked=store.get('vidstart',false);$('vidset').onchange=()=>{store.set('vidstart',$('vidset').checked);setVideo($('vidset').checked)};
$('eye').onclick=()=>{const on=document.body.classList.toggle('vid');if(on)toast('Video only. Tap the eye to bring controls back.')};
$$('#live [data-s]').forEach(b=>b.onclick=()=>{const d=+b.dataset.s*(S?.draw?.4:1),o=reg.spd.t;setSpeed(o+d);if(S?.segs)S.adj+=reg.spd.t-o;if(reg.spd.t===o&&d>0)toast(`Your limit is ${cap()} km/h. Change it in Settings.`)});
$$('#live [data-i]').forEach(b=>b.onclick=()=>{if(S)S.hillEnd=0;if(S)S.zat=Date.now();setIncline(reg.inc.t+ +b.dataset.i);if($('rec').checked&&!novid()){const h=store.get('hills',{}),t=vtime();h[cur.id]=[...(h[cur.id]||[]).filter(p=>p[0]<t),[t,reg.inc.t]];store.set('hills',h)}});
const stepper=(a,k,d,lo,hi)=>$$(`[data-${a}]`).forEach(b=>b.onclick=()=>{store.set(k,clamp(Math.round((store.get(k,d)+ +b.dataset[a])*10)/10,lo,hi));refresh()});
stepper('cap','cap',6.4,2,12);stepper('goal','goal',7,1,100);for(const k in GOALS)stepper('g'+k,'g_'+k,GOALS[k][2],GOALS[k][3],k==='steps'?50000:2000);stepper('kg','kg',75,30,250);
$$('[data-age]').forEach(b=>b.onclick=()=>{const a=store.get('age',0);store.set('age',a?clamp(a+ +b.dataset.age,14,99):30);refresh()});$('getapp').onclick=()=>native?location.href=APK:open(APK);
$('findform').onsubmit=e=>{e.preventDefault();find($('place').value)};$('openset').onclick=()=>$('settings').showModal();
$('key').value=store.get('key','');$('key').onchange=()=>store.set('key',$('key').value.trim());$('voice').checked=store.get('voice',true);$('voice').onchange=()=>store.set('voice',$('voice').checked);
$('copylog').onclick=()=>copyText(bt.join('\n')||'Nothing yet').then(()=>toast('Copied'),()=>toast("Couldn't copy. Select the text instead."));
// the page can be up to ten minutes old, so ask the site which version is current
const VER=+(document.querySelector('script[src*="app.js"]').src.match(/v=(\d+)/)?.[1]||0);let updAt=0;
async function update(asked){if(S||joining||document.querySelector('dialog[open]:not(#settings)')||(!asked&&Date.now()-updAt<60000))return;updAt=Date.now();
 try{const t=await(await fetch('index.html?t='+Date.now(),{cache:'no-store'})).text(),v=+(t.match(/app\.js\?v=(\d+)/)?.[1]||0);if(v>VER&&!S&&!joining&&!new URLSearchParams(location.search).has('v'+v)){if(cp)drop();return location.replace('./?v'+v)}if(asked)toast('You have the newest version')}catch{if(asked)toast("Couldn't check. Is the internet on?")}}
$('upd').onclick=()=>update(true);document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
var cloud=null,cloudLive=null,cloudAsk=null,cloudReply=async()=>{},drawBoard=()=>{};let boardBy='wx';$$('[data-b]').forEach(b=>b.onclick=()=>{boardBy=b.dataset.b;$$('[data-b]').forEach(x=>x.classList.toggle('on',x===b));drawBoard()}); // set by sync.js
setTimeout(update,1200);rescue();setVideo(!novid());dot();showTab('home');drawHealth();const showVer=()=>$('ver').textContent=`Trailpad ${VER}, ${native?'Android app '+(appVer||'?')+(appVer<NEWEST?' (update needed)':''):'website'}`;showVer();if(native)ask('hello').then(v=>{appVer=v.version||1;showVer();healthCheck();autoSoon(400)},()=>{});
