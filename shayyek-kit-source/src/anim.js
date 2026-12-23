const EZ={lin:x=>x,out:x=>1-Math.pow(1-x,4),in:x=>x*x*x,io:x=>x<.5?8*x*x*x*x:1-Math.pow(-2*x+2,4)/2,
 back:x=>1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2),spr:x=>x>=1?1:1-Math.exp(-6.2*x)*Math.cos(9.5*x),soft:x=>x<.5?2*x*x:1-2*(1-x)*(1-x)};
const DEF={x:0,y:0,s:1,sx:1,sy:1,r:0,rx:0,ry:0,o:1,b:0,z:0,w:null,cl:null};
window.setup=S=>{window.S=S;for(const sc of S){const root=document.getElementById(sc.id);sc.root=root;sc.tr=new Map();
 for(const [sel,t0,d,pr,ez='out',st=0] of sc.a||[]){const els=[...root.querySelectorAll(sel)];if(!els.length)throw Error(sc.id+' no '+sel);els.forEach((el,i)=>{if(!sc.tr.has(el))sc.tr.set(el,{});const T=sc.tr.get(el);for(const k in pr)(T[k]??=[]).push({t:t0+i*st,d,a:pr[k][0],b:pr[k][1],e:EZ[ez]})})}
 for(const T of sc.tr.values())for(const k in T)T[k].sort((p,q)=>p.t-q.t);
 for(const [sel] of sc.type||[]){const el=root.querySelector(sel);el.dataset.t=el.textContent}}};
window.seek=(id,t)=>{for(const sc of S){const on=sc.id===id;sc.root.style.display=on?'block':'none';if(!on)continue;
 for(const [el,T] of sc.tr){const v={...DEF};for(const k in T){const L=T[k];let c=L[0];for(const a of L)if(a.t<=t)c=a;const x=c.d?Math.min(1,Math.max(0,(t-c.t)/c.d)):(t>=c.t?1:0);v[k]=c.a+(c.b-c.a)*c.e(x)}
  el.style.transform=`translate3d(${v.x}px,${v.y}px,${v.z}px) rotateX(${v.rx}deg) rotateY(${v.ry}deg) rotate(${v.r}deg) scale(${v.s*v.sx},${v.s*v.sy})`;el.style.opacity=Math.max(0,Math.min(1,v.o));el.style.filter=v.b>.2?`blur(${v.b}px)`:'';if(v.w!=null)el.style.width=v.w+'%';if(v.cl!=null)el.style.clipPath=`inset(-60px ${0}% -60px ${v.cl}%)`}
 for(const [sel,t0,cps] of sc.type||[]){const el=sc.root.querySelector(sel),x=el.dataset.t,n=Math.max(0,Math.min(x.length,Math.floor((t-t0)*cps)));el.innerHTML='';el.append(x.slice(0,n));const r=document.createElement('span');r.style.color='transparent';r.textContent=x.slice(n);el.append(r)}
 for(const [sel,t0,d,a,b,pre='',suf=''] of sc.count||[]){const x=EZ.out(Math.min(1,Math.max(0,(t-t0)/d)));sc.root.querySelector(sel).textContent=pre+Math.round(a+(b-a)*x).toLocaleString('en')+suf}
 if(sc.fn)(new Function('t','root','EZ',sc.fn))(t,sc.root,EZ)}};
