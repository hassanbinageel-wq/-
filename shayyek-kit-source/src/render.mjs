import { createRequire } from "module"; import fs from "fs"; import path from "path";
const require = createRequire("/opt/node22/lib/node_modules/"); const { chromium } = require("playwright");
import {page} from './lib.mjs';
const [mod,exp,outdir,filter]=process.argv.slice(2); const D=(await import(mod))[exp].filter(d=>!filter||d.id.match(filter));
fs.mkdirSync(outdir,{recursive:true}); const b=await chromium.launch(); let q=[...D];
await Promise.all([0,1,2,3].map(async k=>{const p=await b.newPage();while(q.length){const d=q.shift();const f=path.resolve(`.tmp-${exp}-${d.id}.html`);fs.writeFileSync(f,page(d));await p.setViewportSize({width:d.w,height:d.h});await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);if(!process.env.GUIDE)await p.evaluate(i=>i.forEach(k=>document.querySelector(`[data-i="${k}"]`).style.display='none'),d.layers.map((l,i)=>l.guide?i:-1).filter(i=>i>=0));await p.screenshot({path:`${outdir}/${d.id}.png`});
 // فحص التداخل والخروج عن الحدود
 const bad=await p.evaluate(({w,h})=>{const o=[];const T=[...document.querySelectorAll('.l')].filter(e=>e.innerText.trim());for(const e of T){const r=e.getBoundingClientRect();for(const x of e.querySelectorAll('*')){if(x.closest('.ph,.lap,svg'))continue;if([...x.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())){const c=x.getBoundingClientRect();if(c.left<30||c.right>w-30||c.bottom>h-20||c.top<20)o.push('EDGE '+x.textContent.trim().slice(0,24))}}}return o},{w:d.w,h:d.h});
 if(bad.length)console.log(d.id,bad);fs.unlinkSync(f)}}));await b.close();
