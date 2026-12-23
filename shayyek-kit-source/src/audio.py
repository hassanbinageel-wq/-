# صوت أصلي مولّد بالكود بالكامل — بدون عينات خارجية ولا حقوق
import numpy as np, json, sys, wave
SR=48000; rng=np.random.default_rng(4)
R=json.load(open('reels.json'))
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def T(d): return np.arange(int(d*SR))/SR
def lp(x,c):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(f/c)**4),len(x))
def bp(x,lo,hi):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X*np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/np.log(hi/lo)*2)**2),len(x))
def add(buf,x,t,g=1,pan=0):
    i=int(t*SR); 
    if i>=len(buf): return
    x=x[:len(buf)-i]; buf[i:i+len(x),0]+=x*g*(1-max(0,pan)); buf[i:i+len(x),1]+=x*g*(1+min(0,pan))
def sfx(k,L=0):
    if k=='pop': t=T(.16); return np.sin(2*np.pi*np.cumsum(320+520*np.exp(-t*38))/SR)*env(len(t),.002,.035)*.7
    if k=='whoosh':
        t=T(.62); n=rng.standard_normal(len(t)); a=bp(n,250,1400); b=bp(n,1200,6000); w=np.clip(t/.35,0,1); e=np.sin(np.pi*np.clip(t/.62,0,1))**2.2; x=(a*(1-w)+b*w)*e; return x/np.abs(x).max()*.38
    if k=='send': t=T(.3); return (np.sin(2*np.pi*(700*t+900*t*t))*env(len(t),.004,.07)+.4*np.sin(2*np.pi*1568*t)*env(len(t),.02,.09))*.4
    if k=='recv':
        x=np.zeros(int(.5*SR))
        for f,o in((880,0),(1318.5,.075)): t=T(.5-o); x[int(o*SR):int(o*SR)+len(t)]+=np.sin(2*np.pi*f*t)*env(len(t),.003,.1)
        return x*.32
    if k=='ding': t=T(1.2); return sum(g*np.sin(2*np.pi*f*t)*env(len(t),.002,d) for f,g,d in((1318.5,.5,.3),(2637,.2,.16),(3955,.08,.08)))*.6
    if k=='cash': 
        x=np.zeros(int(1.3*SR))
        for i,f in enumerate((1046.5,1318.5,1568,2093)): t=T(1.3-i*.065); x[int(i*.065*SR):int(i*.065*SR)+len(t)]+=np.sin(2*np.pi*f*t)*env(len(t),.002,.25)
        return x*.24
    if k=='tap': t=T(.07); return (lp(rng.standard_normal(len(t)),2500)*env(len(t),.0008,.008)*1.1+np.sin(2*np.pi*190*t)*env(len(t),.001,.018))*.7
    if k=='hit': t=T(.8); return (np.sin(2*np.pi*np.cumsum(48+110*np.exp(-t*28))/SR)*env(len(t),.002,.2)+lp(rng.standard_normal(len(t)),900)*env(len(t),.001,.04)*.5)*.85
    if k=='down': t=T(.6); return np.sin(2*np.pi*np.cumsum(420-260*t/.6)/SR)*env(len(t),.01,.2)*.35
    if k=='rise': t=T(.5); x=bp(rng.standard_normal(len(t)),800,5000)*(t/.5)**2; return x/np.abs(x).max()*.25
    if k in('type','tick','wheel'):
        x=np.zeros(int((L+.15)*SR)); 
        if k=='type': ts=np.arange(0,L,.075)+rng.uniform(-.012,.012,len(np.arange(0,L,.075)))
        elif k=='tick': ts=L*(1-(1-np.linspace(0,1,22))**.5)
        else: ts=L*(1-(1-np.linspace(0,1,34))**(1/3.2))
        for q in ts:
            q=max(0,q); t=T(.05); f={'type':1700,'tick':1250,'wheel':900}[k]*rng.uniform(.94,1.06)
            y=(np.sin(2*np.pi*f*t)*env(len(t),.0008,.007)+.6*lp(rng.standard_normal(len(t)),4500)*env(len(t),.0005,.004))*.4; i=int(q*SR); y=y[:len(x)-i]; x[i:i+len(y)]+=y
        return x
    if k=='win':
        x=np.zeros(int(2*SR))
        for i,f in enumerate((523.25,659.25,784,1046.5,1318.5)): t=T(2-i*.09); s=np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t); x[int(i*.09*SR):int(i*.09*SR)+len(t)]+=s*env(len(t),.004,.45)
        return x*.2
CH={'A':[(57,60,64,67),(53,57,60,64),(48,55,60,64),(55,59,62,67)],'B':[(50,57,60,65),(55,58,62,65),(48,55,58,64),(53,57,60,65)],'C':[(52,59,62,67),(48,55,59,64),(55,59,62,66),(50,57,62,66)]}
mf=lambda m:440*2**((m-69)/12)
def music(k,D):
    b=np.zeros((int((D+3)*SR),2)); bpm=108; q=60/bpm; bars=int(D/(4*q))+2; rng2=np.random.default_rng(9)
    for n in range(bars):
        c=CH[k][n%4]; t0=n*4*q; t=T(4*q+.4); e=np.clip(t/.35,0,1)*np.clip((4*q+.4-t)/.5,0,1)
        for j,m in enumerate(c): 
            f=mf(m+12); x=sum(np.sin(2*np.pi*f*dt*t+j)*g for dt,g in((1,.5),(1.004,.35),(2.001,.1))); add(b,x*e,t0,.05,(-.4,.4,-.2,.2)[j])
        for s in range(16):
            if (s*5+n)%16<9:
                m=c[(s*3+n)%4]+24; t=T(.5); x=(np.sin(2*np.pi*mf(m)*t)+.25*np.sin(6*np.pi*mf(m)*t)*np.exp(-t*30))*env(len(t),.002,.12); g=.055*(1.25 if s%4==0 else .85); add(b,x,t0+s*q/4,g,.5*(-1)**s); add(b,x,t0+s*q/4+q*.75,g*.35,-.5*(-1)**s)
        if n>=1:
            for s in range(4):
                add(b,sfx('hit')[:int(.3*SR)],t0+s*q,.24)
                t=T(.05); h=rng2.standard_normal(len(t)); h=h-lp(h,6000); add(b,h*env(len(t),.001,.012),t0+(s+.5)*q,.05)
            for s in (1,3): t=T(.16); add(b,bp(rng2.standard_normal(len(t)),900,5000)*env(len(t),.001,.045),t0+s*q,.3)
        for s in (0,1.5,2.5): t=T(q*.95); f=mf(c[0]-12); add(b,(np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*env(len(t),.006,.22),t0+s*q,.17)
    b=b[:int(D*SR)]; f=int(1.1*SR); b[-f:]*=np.linspace(1,0,f)[:,None]**1.3; b[:int(.02*SR)]*=np.linspace(0,1,int(.02*SR))[:,None]; return b
def save(p,x): 
    w=wave.open(p,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
import os
os.makedirs('../audio',exist_ok=True)
for r in R:
    D=r['dur']; s=np.zeros((int(D*SR),2))
    for sc in r['scenes']:
        for e in sc.get('sfx',[]): add(s,sfx(e[1],e[3] if len(e)>3 else 0),sc['start']+e[0],e[2],rng.uniform(-.25,.25))
    m=music(r['music'],D); s*=.8/max(.8,np.abs(s).max()); m*=.42/np.abs(m).max()
    mix=s*.85+m; mix=np.tanh(mix*1.25)/np.tanh(1.25); mix*=.89/np.abs(mix).max()
    save(f"../audio/{r['id']}-sfx.wav",s*.85); save(f"../audio/{r['id']}-music.wav",m); save(f"../audio/{r['id']}-mix.wav",mix); print(r['id'],round(D,2))
