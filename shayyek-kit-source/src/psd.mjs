import { createRequire } from "module"; import fs from "fs"; import path from "path";
const req = createRequire("/opt/node22/lib/node_modules/"); const { chromium } = req("playwright"); const r2=createRequire(import.meta.url); const {PNG}=r2('pngjs'); const {writePsdBuffer,readPsd,initializeCanvas}=r2('ag-psd');
import * as D from './designs.mjs'; import {page} from './lib.mjs';
initializeCanvas(()=>{throw Error('canvas')},(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}));
const K='../K/'; const sets=[['posts','02-Posts'],['stories','03-Stories'],['highlights','01-Profile/highlights'],['profile','01-Profile']];
const q=[];for(const [e,dir] of sets){fs.mkdirSync(K+dir+'/PSD',{recursive:true});for(const d of D[e])if(!process.argv[2]||d.id.match(process.argv[2]))q.push([d,dir])}
const crop=(buf)=>{const p=PNG.sync.read(buf);let x0=p.width,y0=p.height,x1=-1,y1=-1;for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(p.data[(y*p.width+x)*4+3]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<0)return null;const w=x1-x0+1,h=y1-y0+1,o=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)o.set(p.data.subarray(((y+y0)*p.width+x0)*4,((y+y0)*p.width+x0+w)*4),y*w*4);return{left:x0,top:y0,right:x1+1,bottom:y1+1,imageData:{width:w,height:h,data:o}}};
const b=await chromium.launch();let n=0,worst=0;const all=q.length;
await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage();while(q.length){const [d,dir]=q.shift();const f=path.resolve('.psd-'+d.id+'.html');fs.writeFileSync(f,page(d));await p.setViewportSize({width:d.w,height:d.h});await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
 const vis=k=>p.evaluate(k=>document.querySelectorAll('.l').forEach(e=>e.style.visibility=(Array.isArray(k)?k.includes(+e.dataset.i):+e.dataset.i===k)?'visible':'hidden'),k);
 const shown=d.layers.map((l,i)=>l.guide?-1:i).filter(i=>i>=0);await vis(shown);const full=await p.screenshot({path:`${K}${dir}/${d.id}.png`});
 const children=[],live=[];for(let i=0;i<d.layers.length;i++){const l=d.layers[i];await vis(i);const c=crop(await p.screenshot({omitBackground:true}));if(!c)continue;children.push({name:l.name,...c,hidden:!!l.guide});
  if(l.live){const bx=await p.evaluate(i=>{const e=document.querySelector(`[data-i="${i}"]`),r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}},i);const al=l.al||'right';const X=al==='center'?bx.x+bx.w/2:bx.x+bx.w;const head=l.name!=='Subtitle';const lh=l.fs*(head?1.24:1.55);
   l.live.forEach((t,j)=>live.push({name:l.name+' text '+(j+1),text:{text:t.replace(/<[^>]+>/g,''),transform:[1,0,0,1,X,bx.y+lh*(j+.78)],style:{font:{name:'IBMPlexSansArabic-'+(head?'Bold':'Medm')},fontSize:l.fs,fillColor:head?(j===l.live.length-1?{r:219,g:39,b:119}:{r:22,g:18,b:43}):{r:91,g:86,b:119}},paragraphStyle:{justification:al}}}))}}
 if(live.length)children.push({name:'EDITABLE TEXT (hidden - turn on to edit)',hidden:true,opened:false,children:live});
 const fp=PNG.sync.read(full);const psd={width:d.w,height:d.h,children,imageData:{width:d.w,height:d.h,data:new Uint8ClampedArray(fp.data)}};
 const buf=writePsdBuffer(psd,{invalidateTextLayers:true,compress:false});const out=`${K}${dir}/PSD/${d.id}.psd`;fs.writeFileSync(out,buf);
 // تحقق: نفتح الملف، نركّب طبقاته، ونقارنه بالصورة النهائية
 const R=readPsd(buf,{useImageData:true});const A=new Float32Array(d.w*d.h*3);for(const c of R.children){if(c.hidden||!c.imageData)continue;const I=c.imageData;for(let y=0;y<I.height;y++)for(let x=0;x<I.width;x++){const s=(y*I.width+x)*4,a=I.data[s+3]/255;if(!a)continue;const t=((y+c.top)*d.w+x+c.left)*3;for(let k=0;k<3;k++)A[t+k]=A[t+k]*(1-a)+I.data[s+k]*a}}
 let e=0;for(let i=0;i<d.w*d.h;i++)for(let k=0;k<3;k++)e+=Math.abs(A[i*3+k]-fp.data[i*4+k]);e/=d.w*d.h*3;worst=Math.max(worst,e);if(e>1)console.log('DIFF',d.id,e.toFixed(2));n++;fs.unlinkSync(f)}}));
await b.close();console.log('psd',n,'/',all,'worst mean diff',worst.toFixed(3));
