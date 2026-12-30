// Rising-curve style. Everything is a pure function of time; content comes from /work/plan.json (references/plan.md).
const W=1080,H=1920,cv=document.getElementById('c'),x=cv.getContext('2d');
const J=u=>fetch(u).then(r=>r.json()),plan=await J('/work/plan.json'),meta=await J('/work/meta.json'),FPS=meta.fps;
const B={grad:['#ff7a2f','#ee2f7b','#6a35c9'],ink:'#2b1257',accent:'#d81e6e',muted:'#7a68a0',white:'#ffffff',...plan.brand},[O,K,V]=B.grad,WH='#ffffff';
const COL=c=>({ink:B.ink,accent:B.accent,white:WH}[c]||c||B.ink);
await Promise.all([300,500,700].flatMap(w=>['مشيّك','aB1'].map(s=>document.fonts.load(`${w} 40px P`,s))));
const load=u=>new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
const LOGO=B.logo?await load('/work/'+B.logo):null;
// ---- time
const cl=v=>Math.min(1,Math.max(0,v)),mix=(a,b,p)=>a+(b-a)*p;
const E={l:p=>p,o3:p=>1-(1-p)**3,o5:p=>1-(1-p)**5,in3:p=>p**3,io:p=>p<.5?4*p**3:1-(-2*p+2)**3/2,back:p=>1+2.2*(p-1)**3+1.2*(p-1)**2};
const k=(t,a,b,e=E.o3)=>e(cl((t-a)/(b-a))),pop=(t,a,b)=>Math.max(0,k(t,a,a+.36,E.back)*(1-k(t,b-.16,b,E.in3)));
// ---- drawing
let REC=null,CUR=null;                                                     // text boxes for the layout check
const lg=(a,b,c,d,...s)=>{const g=x.createLinearGradient(a,b,c,d);s.forEach((v,i)=>g.addColorStop(i/(s.length-1),v));return g};
const sh=(b=0,y=0,c=B.ink+'45')=>{x.shadowBlur=b;x.shadowOffsetY=y;x.shadowColor=b?c:'transparent'};
const font=(s,w=700)=>{x.font=`${w} ${s}px P`;x.direction='rtl'},wid=(s,px,w=700)=>{font(px,w);return x.measureText(s).width};
function at(cx,cy,sc,rot,al,f){if(al<=0||sc<=0)return;x.save();x.globalAlpha*=al;x.translate(cx,cy);x.rotate(rot);x.scale(sc,sc);f();x.restore()}
function txt(s,cx,cy,px,{w=700,col=B.ink,al='center'}={}){font(px,w);x.textAlign=al;x.textBaseline='alphabetic';x.fillStyle=col;x.fillText(s,cx,cy);
 if(REC){const m=x.measureText(s),T=x.getTransform(),p=[[-m.actualBoundingBoxLeft,-m.actualBoundingBoxAscent],[m.actualBoundingBoxRight,m.actualBoundingBoxDescent]].map(([a,b])=>[T.a*(cx+a)+T.c*(cy+b)+T.e,T.b*(cx+a)+T.d*(cy+b)+T.f]);REC.push({s,id:CUR.id,front:CUR.front,x0:Math.min(p[0][0],p[1][0]),x1:Math.max(p[0][0],p[1][0]),y0:Math.min(p[0][1],p[1][1]),y1:Math.max(p[0][1],p[1][1])})}}
const NS='http://www.w3.org/2000/svg',PC={};
const path=d=>PC[d]||(PC[d]=(()=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);const L=p.getTotalLength(),n=Math.ceil(L/8);return{L,P2:new Path2D(d),pts:[...Array(n+1)].map((_,i)=>{const q=p.getPointAtLength(L*i/n);return[q.x,q.y]}),at:u=>{const q=p.getPointAtLength(L*cl(u));return[q.x,q.y]}}})());
function line(p,u,lw,st,glow){if(u<=0)return;x.save();x.lineCap=x.lineJoin='round';x.lineWidth=lw;x.strokeStyle=st;x.setLineDash([p.L*cl(u),p.L*2]);if(glow)sh(50,22,glow);x.stroke(p.P2);x.restore()}
const blob=(r,f)=>{x.beginPath();x.arc(0,0,r,0,7);x.fillStyle=f;x.fill()};
const IC={link:['M-6 -14 L8 -28 A17 17 0 0 1 32 -4 L18 10','M6 14 L-8 28 A17 17 0 0 1 -32 4 L-18 -10'],check:['M-26 2 L-8 20 L28 -20'],clock:['M0 -30 A30 30 0 1 1 -.1 -30','M0 -16 V2 L13 10'],phone:['M-17 -32 H17 V32 H-17 Z','M-5 22 H5'],
 cart:['M-34 -24 H-22 L-12 12 H20 L30 -14 H-18','M-8 25 V26','M16 25 V26'],heart:['M0 26 C-60 -12 -22 -44 0 -16 C22 -44 60 -12 0 26 Z'],bolt:['M6 -32 L-20 6 H0 L-6 32 L20 -6 H0 Z'],plus:['M0 -26 V26','M-26 0 H26'],x:['M-20 -20 L20 20','M20 -20 L-20 20'],up:['M-20 20 L20 -20','M-10 -20 H20 V10'],bell:['M-24 16 C-14 4 -20 -28 0 -28 C20 -28 14 4 24 16 Z','M-6 27 H6'],star:['M0 -30 L9 -10 L30 -8 L14 6 L19 28 L0 16 L-19 28 L-14 6 L-30 -8 L-9 -10 Z'],send:['M34 0L-28 -28L-14 0L-28 28Z']};
function icon(n,col,lw=9){if(n==='person'){x.fillStyle=col;x.beginPath();x.arc(0,-9,15,0,7);x.fill();x.beginPath();x.ellipse(0,29,28,19,0,Math.PI,0);x.fill();return}x.lineWidth=lw;x.lineCap=x.lineJoin='round';x.strokeStyle=col;(IC[n]||IC.star).forEach(d=>x.stroke(path(d).P2))}
function person(r,bg){blob(r,bg);x.save();x.beginPath();x.arc(0,0,r,0,7);x.clip();x.fillStyle=WH;x.beginPath();x.arc(0,-r*.2,r*.34,0,7);x.fill();x.beginPath();x.ellipse(0,r*.82,r*.66,r*.58,0,0,7);x.fill();x.restore()}
const box=(w,h,r,f)=>{x.beginPath();x.roundRect(-w/2,-h/2,w,h,r);x.fillStyle=f;sh(46,20);x.fill();sh()};
const desc=(s,px,w=700)=>{font(px,w);return x.measureText(s).actualBoundingBoxDescent};
const lastCurve=o=>o.d||plan.items.slice(0,o.id).filter(q=>q.type==='curve').at(-1)?.d||D.curve;   // points sit on the curve before them
// ---- pieces: plan item type -> draw(t, item)
const R={
 // the signature: a glowing line that climbs behind the speaker. keys = [[time, share of the path], ...]
 curve(t,o){const p=path(o.d||D.curve);if(o.grid!==false){x.save();x.globalAlpha*=k(t,o.a,o.a+.6);x.strokeStyle='#ffffff60';x.lineWidth=2;for(let y=250;y<=1101;y+=170){x.beginPath();x.moveTo(W*(1-k(t,o.a+y/3000,o.a+.8+y/3000)),y);x.lineTo(W,y);x.stroke()}x.restore()}
  let u=o.keys[0][1];for(let i=1;i<o.keys.length;i++){const[a,A]=o.keys[i-1],[b,C]=o.keys[i];if(t>=a)u=mix(A,C,k(t,a,b,E.io))}if(u<.01)return;const[a,b]=p.at(u),n=Math.round(u*(p.pts.length-1)),base=o.base||1110;
  if(o.area!==false){x.beginPath();x.moveTo(p.pts[0][0],base);for(let i=0;i<=n;i++)x.lineTo(...p.pts[i]);x.lineTo(a,b);x.lineTo(a,base);x.closePath();const top=Math.min(...p.pts.map(q=>q[1]));x.fillStyle=lg(0,top,0,base,K+'60',O+'00');x.fill()}
  line(p,u,o.width||24,lg(0,1000,980,260,O,K,V),K+'90');const last=o.keys.at(-1)[0],pu=t>last?1+.25*Math.max(0,Math.sin((t-last)*7)):1;at(a,b,1,0,1,()=>{blob(56*pu,'#ffffff66');blob(33,WH);blob(18,V)})},
 point(t,o){const[a,b]=path(lastCurve(o)).at(o.u);at(a,b,pop(t,o.a,o.b),0,1,()=>{blob(22,WH);blob(12,K);txt(o.s,o.dx||0,o.dy||-44,o.size||48,{col:COL(o.col)})})},
 // a thin gradient line that ties a whole passage together
 ribbon(t,o){x.save();x.globalAlpha*=1-k(t,o.b-.3,o.b);line(path(o.d||D.ribbon),k(t,o.a,o.a+.6,E.io),o.width||14,lg(0,0,W,0,O,K,V));x.restore()},
 word(t,o){let px=o.size||160;const w=o.w||700,mw=wid(o.s,px,w),mx=o.max||960;if(mw>mx)px*=mx/mw;const S={w,col:COL(o.col)},X=o.x??540,q=k(t,o.b-.14,o.b,E.in3);
  if(o.pop){const p=k(t,o.a,o.a+.3,E.back);at(X,o.y-px*.3,mix(1.7,1,p)*mix(1,.8,q),0,cl((t-o.a)/.09)*(1-q),()=>txt(o.s,0,px*.3,px,S));return}
  x.save();x.beginPath();x.rect(-50,o.y-px*1.25,W+100,px*1.75);x.clip();txt(o.s,X,o.y+(1-k(t,o.a,o.a+.32,E.o5))*px*1.7-q*px*1.9,px,S);x.restore()},
 chip(t,o){const px=o.size||38,w=wid(o.s,px)+px*2.6,h=px*2,mk=o.mark??'؟';at(o.x,o.y+Math.sin(t*2.2+o.x)*6,pop(t,o.a,o.b),o.rot||0,1,()=>{box(w,h,h/2,WH);x.save();x.translate(w/2-h/2,0);blob(h*.34,B.grad[(o.i??1)%3]);if(IC[mk]||mk==='person'){x.scale(h/150,h/150);icon(mk,WH,11)}else txt(mk,0,px*.3,px*.8,{col:WH});x.restore();txt(o.s,-h*.36,px*.34,px)})},
 // something that slips away (dashed) and is pulled back
 flyer(t,o){const p=path(o.d||D.flyer),[a,b]=o.out,[c,d]=o.back||[1e9,1e9+1],go=k(t,a,b),rt=k(t,c,d,E.io),u=.86*go*(1-rt),[X,Y]=p.at(u);
  if(go>0){x.save();x.lineWidth=14;x.lineCap='round';x.setLineDash([2,30]);x.strokeStyle=lg(200,0,1000,0,O,K,V);x.beginPath();for(let i=0;i<=60*go;i++){const q=p.at(.86*i/60);i?x.lineTo(...q):x.moveTo(...q)}x.globalAlpha*=1-k(t,o.b-.2,o.b);x.stroke();x.restore()}
  at(X,Y+Math.sin(t*3)*7,pop(t,o.a,o.b),u*.35,1,()=>{sh(40,20);blob(102,WH);sh();const g=lg(-92,-92,92,92,V,K,O);if((o.icon||'person')==='person')person(92,g);else{blob(92,g);x.scale(1.5,1.5);icon(o.icon,WH,8)}})},
 // logo + name, underlined by the line
 brand(t,o){const px=o.size||210,y=o.y||296,w=wid(o.s,px),L=LOGO?px*.81:0,tot=w+(L?L*1.02+44:0),q=k(t,o.b-.14,o.b,E.in3);
  if(L)at(540+tot/2-L/2,y-px*.305,pop(t,o.a,o.b),(1-k(t,o.a,o.a+.36,E.back))*-1.2,1,()=>x.drawImage(LOGO,-L*.52,-L*.52*LOGO.height/LOGO.width,L*1.04,L*1.04*LOGO.height/LOGO.width));
  R.word(t,{...o,size:px,x:540-tot/2+w/2,y,max:900});const u=k(t,o.a+.2,o.a+.7,E.io);x.save();x.globalAlpha*=1-q;x.fillStyle=lg(540-tot/2,0,540+tot/2,0,O,K,V);x.beginPath();x.roundRect(540+tot/2-tot*u,y+Math.max(60,desc(o.s,px)+22),tot*u,12,6);x.fill();x.restore()},
 tick(t,o){const y=o.y||1345,px=o.size||190,w=wid(o.s,px),X=o.x??575;at(X+w/2+px*.62,y-px*.29,pop(t,o.a,o.b),0,1,()=>{sh(30,14);blob(px*.39,lg(-70,-70,70,70,V,K));sh();x.scale(px/190,px/190);icon(o.icon||'check',WH,14)});R.word(t,{pop:1,col:'white',...o,x:X,y,size:px})},
 // a comment / search / message box that types a word and sends it
 field(t,o){const w=800,h=140;at(540,o.y||1370,pop(t,o.a,o.b),0,1,()=>{box(w,h,46,WH);x.save();x.translate(w/2-78,0);person(42,lg(-40,-40,40,40,O,K));x.restore();const G=[...new Intl.Segmenter('ar').segment(o.s)].map(q=>q.segment),n=t<o.typeAt?0:Math.min(G.length,1+Math.floor((t-o.typeAt)/.09)),s=G.slice(0,n).join(''),X=w/2-146;
  if(!n)txt(o.placeholder||'أضف تعليق ..',X,17,48,{w:500,al:'right',col:B.muted});else{const px=Math.min(62,62*510/wid(o.s,62));txt(s,X,20,px,{al:'right'});if(t<o.sendAt&&Math.floor(t*4)%2===0){x.fillStyle=K;x.fillRect(X-wid(s,px)-12,-34,5,64)}}
  const sp=t>o.sendAt-.06?1-.18*Math.sin(cl((t-o.sendAt+.06)/.2)*3.14):1;x.save();x.translate(-w/2+80,0);x.scale(-sp,sp);blob(48,n?lg(-40,-40,40,40,V,K):'#cdbde8');x.scale(.8,.8);x.translate(5,0);x.fillStyle=WH;x.fill(path(IC.send[0]).P2);x.restore()})},
 // the answer: gradient bar with an icon and a tick
 reply(t,o){const p=k(t,o.a,o.a+.36,E.back),q=k(t,o.b-.16,o.b,E.in3),w=800,h=140;at(540,(o.y||1545)+(1-p)*60,Math.max(0,mix(.6,1,p)*(1-q)),0,cl(p*2),()=>{box(w,h,46,lg(w/2,-h/2,-w/2,h/2,V,K,O));x.save();x.translate(w/2-78,0);blob(46,'#ffffff30');x.scale(.86,.86);icon(o.icon||'link',WH);x.restore();txt(o.s,w/2-146,19,Math.min(56,56*500/wid(o.s,56)),{al:'right',col:WH});x.save();x.translate(-w/2+80,0);const c=k(t,o.a+.35,o.a+.6,E.back);x.scale(c,c);blob(44,WH);x.scale(.78,.78);icon('check',V,11);x.restore()})},
 // short list, one row per spoken point: rows = [{s, at, icon}]
 steps(t,o){o.rows.forEach((r,i)=>{const y=(o.y||1300)+i*145;at(540,y,pop(t,r.at,o.b),0,1,()=>{box(800,126,42,WH);x.save();x.translate(322,0);blob(42,lg(-40,-40,40,40,V,K));x.scale(.74,.74);icon(r.icon||'check',WH,11);x.restore();txt(r.s,256,18,Math.min(54,54*590/wid(r.s,54)),{al:'right'})})})},
 // counts up to a REAL number the speaker says or the user supplied
 counter(t,o){const v=Math.round(mix(o.from||0,o.to,k(t,o.a,o.a+(o.dur||1),E.o3)));R.word(t,{...o,s:`${o.prefix||''}${v.toLocaleString('en-US')}${o.suffix||''}`})},
 end(t,o){const y=o.y||1385;R.word(t,{a:o.a,b:1e6,s:o.s,x:540,y,size:o.size||190});if(o.line){const g=Math.round(y+Math.max(115,desc(o.s,o.size||190)+92)),z=Math.round(g+Math.max(70,desc(o.line,68)+34));R.word(t,{a:o.a+.35,b:1e6,s:o.line,x:540,y:g,size:68,w:500});line(path(`M880 ${z}C 700 ${z-25} 420 ${z-25} 200 ${z-8}`),k(t,o.a+.55,o.a+1.05,E.io),12,lg(200,0,880,0,V,K,O))}}};
const D={curve:'M-20 1010 C 90 985 130 900 215 905 S 330 960 420 850 S 560 690 640 640 S 850 560 985 262',ribbon:'M-20 470 C 160 440 260 380 420 380 S 760 470 1100 330',flyer:'M205 600 C 250 280 560 120 1170 250'};
const FRONT=new Set(['tick','field','reply','steps','end']);
const items=plan.items.map((o,id)=>({b:meta.n/FPS+1,...o,id,front:o.front??FRONT.has(o.type)}));items.forEach(o=>{if(!R[o.type])throw Error('unknown item type: '+o.type)});
function layer(t,front){for(const o of items){const e=o.end??o.b;if(o.front!==front||t<o.a||t>=e)continue;CUR=o;x.save();R[o.type](t,o);x.restore()}}
window.frame=async i=>{const n=String(i).padStart(4,'0'),t=i/FPS;const[b,p]=await Promise.all([load(`/work/F/b${n}.jpg`),t<(plan.fgEnd??1e9)?load(`/work/F/p${n}.webp`):null]);x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;sh();x.drawImage(b,0,0,W,H);layer(t,false);if(p)x.drawImage(p,0,0,W,H);layer(t,true);return new Promise(f=>cv.toBlob(f,'image/jpeg',.96))};
// layout check on settled text: off screen, text on text, text on the face, words lost behind the head
window.qa=()=>{const bad=new Map(),add=(m,t)=>{if(!bad.has(m))bad.set(m,t)};for(let i=0;i<meta.n;i+=2){const t=i/FPS;REC=[];x.setTransform(1,0,0,1,0,0);layer(t,false);layer(t,true);const L=REC.filter(r=>{const o=items[r.id],s=o.type==='steps'?Math.max(...o.rows.map(q=>q.at)):o.a+(o.type==='end'?.35:0);return t>s+.4&&t<(o.b??1e9)-.2});REC=null;const h=meta.heads[i];
  const ov=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)),ar=a=>(a.x1-a.x0)*(a.y1-a.y0);
  L.forEach((a,j)=>{if(a.x0<18||a.x1>W-18||a.y0<110||a.y1>H-250)add(`outside the safe area: "${a.s}"`,t);L.slice(j+1).forEach(b=>{if(a.id!==b.id&&ov(a,b)>.02*Math.min(ar(a),ar(b)))add(`text over text: "${a.s}" / "${b.s}"`,t)});
   if(h&&t<(plan.fgEnd??1e9)){const f={x0:h[0],y0:h[1],x1:h[0]+h[2],y1:h[1]+h[3]},q=ov(a,f)/ar(a);if(a.front&&q>.05)add(`text on the face: "${a.s}"`,t);if(!a.front&&q>.3)add(`hidden behind the head: "${a.s}"`,t)}})}
 REC=null;return[...bad].map(([m,t])=>`${t.toFixed(2)}s  ${m}`)};
window.N=meta.n;window.FPS=FPS;window.ready=1;
