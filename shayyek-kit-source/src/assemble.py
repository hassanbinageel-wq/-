import json,os,subprocess as sp,sys,urllib.parse
from concurrent.futures import ThreadPoolExecutor
R=json.load(open('reels.json')); K='../K/04-Reels'; FPS=30
def run(a): 
    p=sp.run(a,capture_output=True,text=True)
    if p.returncode: raise SystemExit(' '.join(a)[:400]+p.stderr[-1500:])
names={'s':0}
def slug(s): return s.lower().replace(' + ','-').replace(' ','-')
def scenes(r):
    out=[]
    for i,s in enumerate(r['scenes']): n=round(s['dur']*FPS); out.append(dict(i=i,n=n,start=round(s['start']*FPS),src=f"../frames/{r['id']}/{s['id']}/%04d.png",file=f"{i+3:02d}-{slug(s['name'])}.mov",name=s['name']))
    return out
def work(r):
    d=f"{K}/{r['id']}"; L=d+'/layers'; os.makedirs(L,exist_ok=True); S=scenes(r); N=max(s['start']+s['n'] for s in S); D=N/FPS
    for s in S: 
        assert len(os.listdir(os.path.dirname(s['src'])))>=s['n'],s
        run(['ffmpeg','-v','error','-y','-framerate','30','-i',s['src'],'-frames:v',str(s['n']),'-c:v','prores_ks','-threads','2','-profile:v','4444','-pix_fmt','yuva444p10le','-alpha_bits','8','-qscale:v','24','-vendor','apl0',f"{L}/{s['file']}"])
    run(['ffmpeg','-v','error','-y','-stream_loop','-1','-framerate','30','-i','../frames/bg/%04d.jpg','-frames:v',str(N),'-c:v','libx264','-crf','14','-preset','fast','-pix_fmt','yuv420p',f'{L}/01-background.mp4'])
    for k in('music','sfx'): run(['cp',f"../audio/{r['id']}-{k}.wav",f'{L}/audio-{k}.wav'])
    run(['cp','../frames/logo.png',f'{L}/02-logo.png'])
    a=['ffmpeg','-v','error','-y','-i',f'{L}/01-background.mp4']; f='[0:v]null[v0];'
    for k,s in enumerate(S):
        a+=['-framerate','30','-i',s['src']]; f+=f"[{k+1}:v]setpts=PTS+{s['start']/FPS}/TB,format=rgba[s{k}];[v{k}][s{k}]overlay=eof_action=pass:format=gbrp[v{k+1}];"
    n=len(S); a+=['-i',f'{L}/02-logo.png','-i',f"../audio/{r['id']}-mix.wav"]
    f+=f"[v{n}][{n+1}:v]overlay=format=gbrp,format=yuv420p[o]"
    run(a+['-filter_complex',f,'-map','[o]','-map',f'{n+2}:a','-frames:v',str(N),'-c:v','libx264','-crf','15','-preset','medium','-profile:v','high','-r','30','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-t',str(D),f"{d}/{r['id']}.mp4"])
    run(['ffmpeg','-v','error','-y','-ss',str(r['cover']['t']),'-i',f"{d}/{r['id']}.mp4",'-frames:v','1',f"{d}/{r['id']}-cover.png"])
    # Premiere (FCP7 XML)
    base='file://localhost/C:/Shayyek-Instagram-Kit/04-Reels/'+r['id']+'/layers/'
    rate='<rate><timebase>30</timebase><ntsc>FALSE</ntsc></rate>'; c=[0]
    def clip(file,st,n,kind,label,still=False,ch=None):
        c[0]+=1; fid=f"file-{file}"; aud='<audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>'; vid=f'<video><samplecharacteristics>{rate}<width>1080</width><height>1920</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></video>'
        fx=f'<file id="{fid}"/>' if fid in seen else f'<file id="{fid}"><name>{file}</name><pathurl>{base}{urllib.parse.quote(file)}</pathurl>{rate}<duration>{n}</duration><media>{aud if kind=="a" else vid}</media></file>'; seen.add(fid)
        return f'<clipitem id="clip-{c[0]}"><name>{label}</name><enabled>TRUE</enabled><duration>{n}</duration>{rate}<start>{st}</start><end>{st+n}</end><in>0</in><out>{n}</out>{"<alphatype>straight</alphatype>" if file.endswith(("mov","png")) else ""}{fx}{f"<sourcetrack><mediatype>audio</mediatype><trackindex>{ch}</trackindex></sourcetrack>" if ch else ""}</clipitem>'
    seen=set(); tr=lambda x:f'<track>{x}<enabled>TRUE</enabled><locked>FALSE</locked></track>'
    V=tr(clip('01-background.mp4',0,N,'v','Background'))+tr(''.join(clip(s['file'],s['start'],s['n'],'v',s['name']) for s in S[::2]))+tr(''.join(clip(s['file'],s['start'],s['n'],'v',s['name']) for s in S[1::2]))+tr(clip('02-logo.png',0,N,'v','Logo'))
    A=''.join(tr(clip(f'audio-{k}.wav',0,N,'a',l,ch=ch)) for k,l in(('music','Music'),('sfx','SFX')) for ch in (1,2))
    open(f"{d}/{r['id']}-premiere.xml",'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="{r["id"]}"><name>{r["id"]}</name><duration>{N}</duration>{rate}<media><video><format><samplecharacteristics>{rate}<width>1080</width><height>1920</height><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>{V}</video><audio><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>{A}</audio></media><timecode>{rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode></sequence></xmeml>')
    print(r['id'],D,flush=True)
sel=[r for r in R if len(sys.argv)<2 or any(r['id'].startswith(x) for x in sys.argv[1:])]
with ThreadPoolExecutor(2) as ex: list(ex.map(work,sel))
