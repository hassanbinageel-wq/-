import { createRequire } from "module"; import fs from "fs"; import path from "path";
const require = createRequire("/opt/node22/lib/node_modules/"); const { chromium } = require("playwright");
import {reels} from './reels.mjs';
const [mode,filter]=process.argv.slice(2); const FPS=30; const RS=reels.filter(r=>!filter||r.id.match(filter));
const html=r=>`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><link rel="stylesheet" href="base.css"><style>body{width:1080px;height:1920px;overflow:hidden}.sc,.cam,.dr{position:absolute;inset:0;transform-origin:50% 46%}.sc{overflow:hidden}.a{position:absolute}</style>${r.scenes.map(s=>`<div class="sc" id="${s.id}">${s.html}</div>`).join('')}<script src="anim.js"></script><script>setup(${JSON.stringify(r.scenes.map(({html,...x})=>x))})</script></html>`;
const b=await chromium.launch(); const jobs=[];
for(const r of RS){const f=path.resolve(`.reel-${r.id}.html`);fs.writeFileSync(f,html(r));r.f=f;
 if(mode==='sheet'){for(const s of r.scenes)for(const q of [.3,.62,.86])jobs.push({r,s,ts:[q*s.dur],out:()=>`../prev/reels/${r.id}-${s.id}-${q}.jpg`,bg:true})}
 else for(const s of r.scenes.filter(s=>!process.env.SC||s.id===process.env.SC)){const n=Math.round(s.dur*FPS);const dir=`../frames/${r.id}/${s.id}`;fs.mkdirSync(dir,{recursive:true});for(let k=0;k<n;k+=30)jobs.push({r,s,ts:Array.from({length:Math.min(30,n-k)},(_,i)=>(k+i)/FPS),out:i=>`${dir}/${String(k+i).padStart(4,'0')}.png`})}}
fs.mkdirSync('../prev/reels',{recursive:true}); const N=+process.env.W||4;const t0=Date.now();
await Promise.all(Array.from({length:N},async()=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.log('ERR',e.message));let cur='';
 while(jobs.length){const j=jobs.shift();if(cur!==j.r.f){await p.goto('file://'+j.r.f);await p.evaluate(()=>document.fonts.ready);cur=j.r.f;if(j.bg)await p.evaluate(()=>document.body.classList.add('bg'))}
  for(let i=0;i<j.ts.length;i++){await p.evaluate(([a,t])=>seek(a,t),[j.s.id,j.ts[i]]);await p.screenshot(j.bg?{path:j.out(i),type:'jpeg',quality:85}:{path:j.out(i),omitBackground:true})}
  if(j.bg){const bad=await p.evaluate(id=>[...document.querySelectorAll('#'+id+' .h, #'+id+' .card')].filter(e=>{const r=e.getBoundingClientRect();return e.offsetParent&&getComputedStyle(e).opacity>.5&&(r.left<20||r.right>1060||r.bottom>1640)}).map(e=>e.innerText.slice(0,20)),j.s.id);if(bad.length)console.log(j.out(0),bad)}}}));
await b.close();console.log('sec',(Date.now()-t0)/1000);for(const r of RS)if(mode==='sheet')fs.unlinkSync(r.f);
