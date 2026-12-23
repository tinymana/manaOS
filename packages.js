'use strict';
/* Apps that ship with ManaOS. Each is one HTML file, the same format Claude writes. */
const appPage = (name, color, css, body, js) => `<!-- app: ${JSON.stringify({ name, color })} -->
<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width"><style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#0b1040);--ink:light-dark(#04082b,#f4f5ff);--sink:light-dark(#f0f0f6,#1b2268);--c:${color}}
*{box-sizing:border-box}html,body{height:100%;margin:0}body{background:var(--bg);color:var(--ink);font:500 17px/1.4 system-ui,sans-serif;display:flex;flex-direction:column;overflow:hidden}
button{font:inherit;color:inherit;border:0;background:var(--sink);border-radius:14px;min-height:44px;padding:0 14px;cursor:pointer;font-weight:600;touch-action:manipulation}
${css}
</style></head><body>
${body}
<script>
${js}
<\/script></body></html>`;

const PKG = {
  calculator: { n: 'Calculator', d: 'Everyday sums with a tape', html: () => appPage('Calculator', '#0057ff',
`#tape{flex:1;overflow:auto;padding:12px 18px 0;text-align:right;opacity:.65;display:flex;flex-direction:column;justify-content:flex-end}#n{font-size:clamp(34px,11vw,58px);font-weight:700;text-align:right;padding:4px 18px 10px;overflow-x:auto;white-space:nowrap}
#k{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 10px 10px;flex:0 1 360px;grid-auto-rows:1fr}#k button{font-size:23px;min-height:46px}.o{background:light-dark(#dfe8ff,#26339a)!important}.e{background:var(--c)!important;color:#fff!important}`,
`<div id="tape"></div><div id="n">0</div><div id="k"></div>`,
`let x='',tape=[];const n=document.getElementById('n'),T=document.getElementById('tape'),K=['C','(',')','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','⌫','='];
document.getElementById('k').innerHTML=K.map(c=>'<button class="'+('÷×−+()'.includes(c)?'o':c==='='?'e':'')+'">'+c+'</button>').join('');
const show=()=>{n.textContent=x||'0';n.scrollLeft=1e6;T.textContent='';tape.slice(-12).forEach(l=>{const d=document.createElement('div');d.textContent=l;T.append(d)})};
function calc(s){const t=s.match(/[\\d.]+|[-+*/()]/g)||[];let i=0;const f=()=>{const v=t[i++];if(v==='-')return -f();if(v==='('){const r=e();i++;return r}if(v===undefined||isNaN(v))throw 0;return +v},m=()=>{let a=f();while(t[i]==='*'||t[i]==='/'){a=t[i++]==='*'?a*f():a/f()}return a},e=()=>{let a=m();while(t[i]==='+'||t[i]==='-'){a=t[i++]==='+'?a+m():a-m()}return a};const r=e();if(i<t.length)throw 0;return r}
function key(c){if(c==='C')x='';else if(c==='⌫')x=x.slice(0,-1);else if(c==='='){if(!x)return;try{const r=calc(x.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-'));if(!isFinite(r))throw 0;const s=String(+r.toPrecision(12)).replace('-','−');tape.push(x+' = '+s);x=s;os.save(tape.slice(-50))}catch{tape.push('Check: '+x)}}else x+=c;show()}
document.getElementById('k').onclick=e=>e.target.tagName==='BUTTON'&&key(e.target.textContent);
onkeydown=e=>{const m={'*':'×','/':'÷','-':'−',Enter:'=',Backspace:'⌫',Escape:'C'},c=m[e.key]||e.key;if(K.includes(c)){e.preventDefault();key(c)}};
os.load().then(t=>{if(Array.isArray(t))tape=t;show()});`) },

  sketch: { n: 'Sketch', d: 'Draw with a finger or mouse', html: () => appPage('Sketch', '#8000ff',
`canvas{flex:1;min-height:0;width:100%;touch-action:none;background:#fff;cursor:crosshair}#b{display:flex;gap:6px;padding:8px;overflow-x:auto;align-items:center}#b button{flex:none}.s{width:44px;padding:0!important;border:4px solid var(--bg)!important;border-radius:50%!important}.s.on{outline:3px solid var(--ink)}`,
`<canvas id="c"></canvas><div id="b"></div>`,
`const c=document.getElementById('c'),g=c.getContext('2d'),B=document.getElementById('b'),C=['#04082b','#00b8e6','#0057ff','#8000ff','#e0115f','#ff8a00','#12a150','#ffffff'];let col=C[0],w=5,S=[],cur;
B.innerHTML=C.map((x,i)=>'<button class="s'+(i?'':' on')+'" style="background:'+x+'" aria-label="Color '+(i+1)+'"></button>').join('')+'<button data-a="w">Medium</button><button data-a="u">Undo</button><button data-a="x">Clear</button><button data-a="e">Save picture</button>';
const draw=()=>{const r=devicePixelRatio||1;if(c.width!==c.clientWidth*r||c.height!==c.clientHeight*r){c.width=c.clientWidth*r;c.height=c.clientHeight*r}g.setTransform(r,0,0,r,0,0);g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.lineCap=g.lineJoin='round';for(const s of S){g.strokeStyle=s.c;g.lineWidth=s.w;g.beginPath();s.p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));if(s.p.length===1)g.lineTo(s.p[0][0]+.1,s.p[0][1]);g.stroke()}};
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);cur={c:col,w,p:[[e.offsetX|0,e.offsetY|0]]};S.push(cur);draw()};c.onpointermove=e=>{if(cur){cur.p.push([e.offsetX|0,e.offsetY|0]);draw()}};c.onpointerup=c.onpointercancel=()=>{cur=null;os.save(S.slice(-400))};
B.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;if(!a){col=C[[...B.children].indexOf(b)];B.querySelectorAll('.s').forEach(s=>s.classList.toggle('on',s===b))}if(a==='w'){w=w===5?14:w===14?2:5;b.textContent=w===5?'Medium':w===14?'Thick':'Thin'}if(a==='u'){S.pop();draw();os.save(S)}if(a==='x'){S=[];draw();os.save(S)}if(a==='e')os.export('sketch.png',c.toDataURL('image/png')).then(p=>os.notify('Saved to '+p),x=>os.notify(x.message))};
new ResizeObserver(draw).observe(c);os.load().then(s=>{if(Array.isArray(s))S=s;draw()});`) },

  snake: { n: 'Snake', d: 'The classic, with swipe controls', html: () => appPage('Snake', '#12a150',
`#t{display:flex;justify-content:space-between;padding:12px 16px;font-weight:700}canvas{flex:1;min-height:0;width:100%;touch-action:none}#m{position:absolute;inset:52px 0 0;display:grid;place-content:center;text-align:center;gap:12px;font-size:20px;font-weight:700}#m button{background:var(--c);color:#fff;padding:0 28px}`,
`<div id="t"><span id="s">0</span><span id="h"></span></div><canvas id="c"></canvas><div id="m"><div id="q">Swipe or use the arrow keys</div><button id="go">Play</button></div>`,
`const $=i=>document.getElementById(i),c=$('c'),g=c.getContext('2d'),W=17;let H=17,S,d,nd,f,on=0,best=0,z,ox,oy;const size=()=>{const r=devicePixelRatio||1;c.width=c.clientWidth*r;c.height=c.clientHeight*r;z=Math.min(c.width/W,c.height/17);H=Math.max(10,Math.floor(c.height/z));ox=(c.width-z*W)/2;oy=(c.height-z*H)/2;S&&draw()};
const food=()=>{do f=[Math.random()*W|0,Math.random()*H|0];while(S.some(s=>s[0]===f[0]&&s[1]===f[1]))},dark=()=>matchMedia('(prefers-color-scheme:dark)').matches;
function draw(){g.clearRect(0,0,c.width,c.height);g.fillStyle=dark()?'#141b5a':'#eefaf1';g.fillRect(ox,oy,z*W,z*H);S.forEach((s,i)=>{g.fillStyle=i?(i%2?'#12a150':'#1bb560'):'#0a6b34';g.beginPath();g.roundRect(ox+s[0]*z+1,oy+s[1]*z+1,z-2,z-2,z*.3);g.fill()});g.fillStyle='#e0115f';g.beginPath();g.arc(ox+(f[0]+.5)*z,oy+(f[1]+.5)*z,z*.38,0,7);g.fill()}
function start(){S=[[8,8],[7,8],[6,8]];d=nd=[1,0];food();on=1;$('m').hidden=true;$('m').style.display='none';$('s').textContent=0;setTimeout(tick,200)}
function tick(){if(!on)return;d=nd;const h=[S[0][0]+d[0],S[0][1]+d[1]];if(h[0]<0||h[1]<0||h[0]>=W||h[1]>=H||S.some(s=>s[0]===h[0]&&s[1]===h[1])){on=0;const n=S.length-3;if(n>best){best=n;os.save(best);$('h').textContent='Best '+best}$('q').textContent='You ate '+n;$('go').textContent='Play again';$('m').style.display='';return}S.unshift(h);if(h[0]===f[0]&&h[1]===f[1]){$('s').textContent=S.length-3;food()}else S.pop();draw();setTimeout(tick,Math.max(70,150-S.length*2))}
const turn=(x,y)=>{if(d&&(x!==-d[0]||y!==-d[1]))nd=[x,y]};onkeydown=e=>{const k={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(k){e.preventDefault();turn(...k)}else if((e.key===' '||e.key==='Enter')&&!on)start()};let p;c.onpointerdown=e=>p=[e.clientX,e.clientY];c.onpointermove=e=>{if(!p)return;const x=e.clientX-p[0],y=e.clientY-p[1];if(Math.hypot(x,y)>24){Math.abs(x)>Math.abs(y)?turn(Math.sign(x),0):turn(0,Math.sign(y));p=[e.clientX,e.clientY]}};onpointerup=()=>p=null;$('go').onclick=start;
S=[[8,8],[7,8],[6,8]];f=[12,8];new ResizeObserver(size).observe(c);os.load().then(b=>{best=+b||0;if(best)$('h').textContent='Best '+best});`) },

  timer: { n: 'Timer', d: 'Countdown with presets', html: () => appPage('Timer', '#e0115f',
`main{flex:1;display:grid;place-content:center;justify-items:center;gap:20px;padding:16px}#d{font-size:clamp(60px,22vw,128px);font-weight:700;line-height:1;font-variant-numeric:tabular-nums}#b{width:min(80vw,420px);height:12px;border-radius:9px;background:var(--sink);overflow:hidden}#b i{display:block;height:100%;background:var(--c)}.r{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}#go{background:var(--c);color:#fff;padding:0 34px}`,
`<main><div id="d"></div><div id="b"><i></i></div><div class="r" id="p"></div><div class="r"><button id="go">Start</button><button id="rs">Reset</button></div></main>`,
`const $=i=>document.getElementById(i);let set=300,left=300,end=0;const fm=s=>(s/60|0)+':'+String(Math.ceil(s)%60).padStart(2,'0'),show=()=>{const s=Math.ceil(left);$('d').textContent=(s/60|0)+':'+String(s%60).padStart(2,'0');$('b').firstChild.style.width=100*left/set+'%';$('go').textContent=end?'Pause':'Start'};
$('p').innerHTML=[1,5,10,25].map(m=>'<button data-m="'+m+'">'+m+' min</button>').join('')+'<button data-a="60">Add 1 min</button>';$('p').onclick=e=>{const b=e.target.dataset;if(b.m){set=left=b.m*60;end=0;os.save(set)}if(b.a){left+=60;set=Math.max(set,left);if(end)end+=60000}show()};
$('go').onclick=()=>{if(end)end=0;else{if(left<=0)left=set;end=Date.now()+left*1000}show()};$('rs').onclick=()=>{end=0;left=set;show()};setInterval(()=>{if(!end)return;left=Math.max(0,(end-Date.now())/1000);if(!left){end=0;os.notify('Timer finished')}show()},200);os.load().then(s=>{if(+s>0)set=left=+s;show()});`) },
};
for (const id of ['calculator', 'sketch', 'snake']) img(`${APPS}/${id}.app`, PKG[id].html());

/* Runs first inside every app frame and gives it the "os" object. */
const APPSHIM = `<script>{let n=0;const w={};addEventListener('message',e=>{const d=e.data;if(e.source!==parent||!d||!w[d.id])return;d.err?w[d.id][1](Error(d.err)):w[d.id][0](d.v);delete w[d.id]});const c=(m,...a)=>new Promise((y,x)=>{w[++n]=[y,x];parent.postMessage({mana:1,id:n,m,a:JSON.parse(JSON.stringify(a))},'*')});self.os={load:()=>c('load'),save:v=>c('save',v),notify:t=>c('notify',String(t)),ask:p=>c('ask',String(p)),export:(f,d)=>c('export',String(f),String(d))};addEventListener('error',e=>c('error',e.message+(e.lineno?' (line '+e.lineno+')':'')));addEventListener('unhandledrejection',e=>c('error',String(e.reason&&e.reason.message||e.reason)));addEventListener('pointerdown',()=>c('focus'),true)}<\/script>`;
