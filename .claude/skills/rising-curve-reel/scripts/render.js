#!/usr/bin/env node
// render.js WORK --qa | --sheet out.png ["t1,t2,..."] | --audio mix.wav --out film.mp4
const http=require('http'),fs=require('fs'),P=require('path'),{spawnSync}=require('child_process'),os=require('os');
const {chromium}=require('playwright');const work=P.resolve(process.argv[2]),A=process.argv.slice(3),opt=n=>{const i=A.indexOf('--'+n);return i<0?null:(A[i+1]||true)},eng=P.join(__dirname,'../engine');
const ty={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
let out;const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(q.method==='POST'){const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{fs.writeFileSync(P.join(out,P.basename(u)),Buffer.concat(c));r.end()});return}
 const base=u.startsWith('/work/')?work:eng,f=P.join(base,u.startsWith('/work/')?u.slice(6):u);if(!f.startsWith(base)){r.statusCode=403;return r.end()}fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',ty[P.extname(f)]||'');r.end(d)})});
const run=(c,a)=>{const r=spawnSync(c,a,{stdio:'inherit'});if(r.status)process.exit(r.status)};
srv.listen(0,async()=>{const br=[],page=async()=>{const b=await chromium.launch();br.push(b);const p=await b.newPage();p.on('pageerror',e=>{console.log('ERROR',e.message);process.exit(1)});await p.goto(`http://localhost:${srv.address().port}/index.html`);await p.waitForFunction('window.ready',null,{timeout:30000});return p};
 const shoot=async(p,L)=>{for(const i of L)await p.evaluate(async i=>{const b=await frame(i);await fetch('/o/'+String(i).padStart(5,'0')+'.jpg',{method:'POST',body:b})},i)};
 const p=await page(),N=await p.evaluate('N'),fps=await p.evaluate('FPS');
 if(opt('qa')){const q=await p.evaluate('qa()');console.log(q.length?q.join('\n'):'layout ok')}
 else{const sheet=opt('sheet');out=fs.mkdtempSync(P.join(work,sheet?'.sheet-':'.frames-'));let L=[...Array(N).keys()];
  if(sheet){const t=A[A.indexOf('--sheet')+2];L=(t&&!t.startsWith('--')?t.split(',').map(Number):[...Array(Math.floor(N/fps/.75))].map((_,i)=>.4+i*.75)).map(t=>Math.min(N-1,Math.round(t*fps)));L=[...new Set(L)]}
  const w=Math.min(4,os.cpus().length,L.length),ps=[p];while(ps.length<w)ps.push(await page());await Promise.all(ps.map((q,j)=>shoot(q,L.filter((_,i)=>i%w===j))));
  const miss=L.filter(i=>!fs.existsSync(P.join(out,String(i).padStart(5,'0')+'.jpg')));if(miss.length){console.log('missing frames',miss.length);process.exit(1)}
  if(sheet)run('ffmpeg',['-v','error','-y','-pattern_type','glob','-i',out+'/*.jpg','-vf',`scale=216:-1,tile=9x${Math.ceil(L.length/9)}:padding=4`,'-frames:v','1',sheet]);
  else run('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',out+'/%05d.jpg','-i',opt('audio')||P.join(work,'voice.wav'),'-vf','scale=1080:1920:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','slow','-crf','16','-maxrate','22M','-bufsize','44M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-movflags','+faststart','-c:a','aac','-b:a','256k','-t',String(N/fps),opt('out')||P.join(work,'film.mp4')]);
  fs.rmSync(out,{recursive:true})}
 await Promise.all(br.map(b=>b.close()));srv.close()});
