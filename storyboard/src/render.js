// node render.js <workdir> <out.pdf>
const {chromium}=require('playwright');(async()=>{const[w,o]=process.argv.slice(2);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:850}});
await p.goto('file://'+w+'/board.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.p.i')].map((e,i)=>{const t=e.getBoundingClientRect().top,f=e.querySelector('.ft').getBoundingClientRect().top;const m=Math.max(...[...e.querySelectorAll('.sn span,.pn,aside')].map(x=>x.getBoundingClientRect().bottom));const bad=[...e.querySelectorAll('.sn span,aside')].filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).map(x=>x.innerText.slice(0,30));return[i+2,Math.round(f-m),bad]}))));
await p.pdf({path:o,preferCSSPageSize:true,printBackground:true});await b.close()})()
