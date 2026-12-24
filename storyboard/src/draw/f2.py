import eng,re,json
from eng import *
def thin(s,k): return re.sub(r'stroke-width="([\d.]+)"',lambda m:f'stroke-width="{float(m[1])*k:.2f}"',s)
def robe(l,r,tone=1,dark=0):
    d=f'M{l+4} 440L{l-4} 505C{l-62} 590 {l-128} 700 {l-140} 830C{l-146} 930 {l-120} 1000 {l-110} 1400H{r+150}C{r+170} 1000 {r+190} 930 {r+170} 830C{r+140} 700 {r+62} 590 {r+4} 505L{r-4} 440Z'
    i=nid();o=f'<linearGradient id="g{i}" x1="0" y1="440" x2="0" y2="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="{i}" maskUnits="userSpaceOnUse" x="-600" y="0" width="2400" height="1500"><rect x="-600" width="2400" height="1500" fill="url(#g{i})"/></mask>'
    b=f'<path d="{d}" fill="{"#dedede" if dark else "#f7f7f7"}"/>'+hatch(d,8,-52,1.2,.3+.13*tone)+(hatch(d,9,-20,1.2,.4) if tone>1 else '')
    for a in(l,r):
        s=1 if a==l else -1
        b+=hatch(f'M{a-s*4} 505C{a-s*62} 590 {a-s*128} 700 {a-s*140} 830L{a-s*60} 860C{a-s*40} 740 {a+s*20} 640 {a+s*70} 560Z',6,-52+s*20,1.4,.6)
        b+=ln(f'M{a+s*92} 560C{a+s*70} 680 {a+s*20} 780 {a-s*20} 850',2.6)+ln(f'M{a+s*60} 600C{a+s*30} 700 {a-s*10} 760 {a-s*50} 800M{a+s*20} 560C{a-s*20} 640 {a-s*60} 700 {a-s*90} 780',1.6,op=.7)
        b+=ln(f'M{a-s*4} 500C{a-s*62} 590 {a-s*128} 700 {a-s*140} 830C{a-s*146} 930 {a-s*120} 1000 {a-s*110} 1400',3)
    m=(l+r)/2
    for k in range(6):
        x=l+120+k*(r-l-240)/5+R.randint(-25,25);c=(x-m)*.25
        b+=ln(f'M{x:.0f} {480+R.randint(0,60)}C{x+c*.2:.0f} 600 {x+c+R.randint(-14,14):.0f} 720 {x+c*1.4:.0f} {R.randint(820,1040)}',1.5,op=.6)
    return pen(o+f'<g mask="url(#{i})">{b}</g>')
def oudist(): return cut('elder')+robe(165,792,1)+pen(g(oud(),385,760,2.0,-13))+at(cut('armR'),(505,290),(752,675),.9,44)+at(cut('armL'),(360,285),(415,752),1.0,12)
def guitarist(): return cut('young')+robe(202,730,2)+pen(g(guitar(),385,775,1.75,-11))+at(cut('armR'),(505,290),(810,690),.85,46)+at(cut('armL'),(360,285),(425,765),.98,12)
def neyist(): return cut('farmer')+robe(262,850,1)+pen(g(ney(560),440,338,1.35,68))+at(cut('armR'),(505,290),(625,800),1.05,12)+at(cut('armL'),(370,275),(565,650),1.1,-6)
def drummer(): return cut('sailor')+robe(150,803,1)+pen(g(drum(),470,790,1.8,-8))+at(cut('armR'),(505,290),(640,750),1.0,8)+at(cut('armL'),(370,275),(345,690),1.0,8)
def bust(n,l,r,t=1): return cut(n)+robe(l,r,t)
def seated(): return cut('old_sit')+pen(g(oud(),312,325,.76,-14))+at(cut('armL'),(360,285),(322,320),.36,18)+at(cut('armR'),(505,290),(448,292),.3,-92)
def interior(op=.25):
    i=nid();t=f'<clipPath id="{i}"><rect x="402" y="0" width="284" height="350"/></clipPath><g clip-path="url(#{i})">{pic("s01b.0")}</g>'
    j=nid();t+=g(f'<clipPath id="{j}"><rect x="510" y="122" width="176" height="228"/></clipPath><g clip-path="url(#{j})">{pic("s01b.0")}</g>',-108,0)
    return at(t,(402,0),(0,0),1.6)+at(t,(686,0),(454,0),1.6,0,True)+white(op)
def door(x,y,w,h):
    o=sh(f'M{x-26} {y-26}H{x+w+26}V{y+h}H{x-26}Z',3,0,3)+sh(f'M{x} {y}H{x+w}V{y+h}H{x}Z',2,88,2.6)
    for a in(0,1):
        for b in range(3):
            X=x+14+a*(w/2);Y=y+14+b*(h/3);W=w/2-28;H=h/3-24;cx,cy=X+W/2,Y+H/2
            o+=sh(f'M{X} {Y}H{X+W}V{Y+H}H{X}Z',1,40,2.2)+sh(f'M{cx} {Y+10}L{X+W-9} {cy}L{cx} {Y+H-10}L{X+9} {cy}Z',3,20,1.8)+sh(el(cx,cy,W*.2,W*.2),1,0,1.6)+''.join(ln(f'M{cx} {cy}L{cx+W*.2*math.cos(k*.785):.1f} {cy+W*.2*math.sin(k*.785):.1f}',1.2) for k in range(8))
    o+=ln(f'M{x+w/2} {y}V{y+h}',4)+sh(el(x+w/2+20,y+h*.55,12,12),4,0,2)+ln(el(x+w/2+20,y+h*.55+20,13,17),3.4)
    return o
def bricks(seed=1):
    q=random.Random(seed);o=hatch('M0 0H900V506H0Z',9,-48,1.1,.35)
    for r in range(8):
        y=r*66+q.randint(-5,5);o+=ln(f'M0 {y}C200 {y+q.randint(-6,6)} 600 {y+q.randint(-6,6)} 900 {y+q.randint(-4,4)}',1.5,op=.5)
        for c in range(8):
            x=c*130+(r%2)*62+q.randint(-14,14);o+=ln(f'M{x} {y}C{x+4} {y+22} {x-4} {y+44} {x+q.randint(-3,3)} {y+66}',1.5,op=.5)
            if q.random()<.35:o+=hatch(f'M{x} {y}H{x+128}V{y+64}H{x}Z',7,-40,1.2,.45)
    return pen(o)
def boyback(): # local 400x600
    o=sh('M170 215C170 250 150 272 100 292C40 312 20 360 6 470L0 700H400L394 470C380 360 360 312 300 292C250 272 230 250 230 215Z',1,-50,3)
    o+=hatch('M250 285C360 310 380 360 394 470L400 700H290Z',7,-40,1.3,.6)+ln('M120 300C170 330 230 330 282 300M80 420C90 520 84 600 90 690M320 410C312 520 318 600 312 690M200 340C204 460 196 560 202 690',1.8,op=.7)
    o+=sh('M162 190L160 262C180 292 222 292 240 262L238 190Z',2,-30,2.4)
    o+=sh(el(105,138,15,27),1,0,2.4)+sh(el(295,138,15,27),1,0,2.4)
    h='M106 150C96 60 140 20 200 20C262 20 304 60 294 150C290 190 268 222 240 232C216 222 184 222 160 232C132 222 110 190 106 150Z'
    o+=sh(h,4,-70,3)
    q=random.Random(3)
    for k in range(120):
        t=q.uniform(-2.9,-.2);r=q.uniform(20,86);x=200+math.cos(t)*r;y=118+math.sin(t)*r*1.05+q.uniform(0,70);o+=ln(f'M{x:.0f} {y:.0f}q{(x-200)*.08:.1f} {q.uniform(8,16):.1f} {(x-200)*.1:.1f} {q.uniform(18,28):.1f}',1.8,'#111',.7)
    return pen(o)
def person_top(x,y,s,who='walker'):
    a=(440,490) if who=='walker' else (680,400);return f'<g transform="translate({x} {y})"><path d="M0 0L{95*s} {52*s}L{120*s} {40*s}L{10*s} {-8*s}Z" fill="#333" opacity=".4"/><g transform="scale({s} {s*.72}) translate({-a[0]} {-a[1]})">{cut(who)}</g></g>'
def ground(seed=2,n=140):
    q=random.Random(seed);o=''
    for k in range(n):
        x,y=q.randint(0,900),q.randint(0,506);o+=f'<path d="M{x} {y}q{q.randint(8,30)} {q.randint(-6,6)} {q.randint(20,60)} {q.randint(-5,5)}" fill="none" stroke="#333" stroke-width="1" opacity=".45"/>'
    return pen(hatch('M0 0H900V506H0Z',10,-60,1,.35)+o)
def palms(op=.3,z=1.2,x=-90,y=-40,f=False):
    i=nid();h=f'<clipPath id="{i}"><rect width="376" height="506"/></clipPath><g clip-path="url(#{i})">{pic("s02d.2")}</g>';z=max(z,1.25);cx=x+450*z
    return at(h,(375,0),(cx,y),z)+at(h,(375,0),(cx,y),z,0,True)+white(op)
def flour():
    q=random.Random(5);return ''.join(f'<circle cx="{q.gauss(430,190):.0f}" cy="{q.gauss(425,22):.0f}" r="{q.uniform(.8,2.4):.1f}" fill="#333" opacity=".6"/>' for _ in range(260))
def dust(cx,cy,n=170,s=9):
    q=random.Random(s);o=''
    for _ in range(n):
        t=q.uniform(-3.0,-.14);r=abs(q.gauss(150,80));o+=f'<circle cx="{cx+math.cos(t)*r*1.7:.0f}" cy="{cy+math.sin(t)*r:.0f}" r="{q.uniform(.8,3):.1f}" fill="#333" opacity="{q.uniform(.3,.8):.2f}"/>'
    return o
F={}
eng_h=eng.hatch
def fine(fn,k): # finer hatching and lines for instruments drawn large
    eng.hatch=lambda d,sp=7,a=-50,w=1.1,op=.55,bb=None:eng_h(d,sp*k,a,w*k,op)
    o=thin(fn(),1);eng.hatch=eng_h;return o
def thinln(fn,k):
    old=eng.ln;eng.ln=lambda d,w=2,c='#1c1c1c',op=1:old(d,w*k,c,op)
    o=fine(fn,k);eng.ln=old;return o
F['m1.0']=pen(g(thinln(oud,.42),390,300,4.3,-10)+hatch('M0 0H900V506H0Z',7,-55,1.1,.35)+hatch('M0 330C300 420 600 330 900 250V506H0Z',7,-20,1.2,.45))+at(cut('handP'),(400,350),(400,292),1.05,4)
F['m1.1']=g(pic('s02c.3'),0,-60,1.12)+white(.3)+pen(hatch('M60 430L600 430L760 506H0Z',6,86,1.3,.6))+at(seated(),(350,447),(300,484),1.05)
F['m1.2']=g(pic('s06c.3'),0,-10,1.35)+white(.35)+at(guitarist(),(450,0),(450,12),.52)
F['m1.3']=palms()+at(neyist(),(500,0),(450,46),.5)
F['m2.0']=pic('s04a.2')+white(.25)+at(drummer(),(470,0),(450,30),.5)
F['m2.1']=g(pic('s02c.3'),900,-40,1.1,0,True)+white(.35)+at(oudist(),(450,0),(205,60),.45)+at(guitarist(),(450,0),(705,50),.45,0,True)
F['m2.2']=pen(g(thinln(guitar,.42),240,330,4.0,-14)+hatch('M0 0H900V506H0Z',7,-55,1.1,.3)+hatch('M0 380L900 170V506H0Z',7,-15,1.2,.45))+at(cut('armR'),(505,290),(640,215),1.05,20)+at(cut('armL'),(360,285),(330,325),1.1,6)
F['m2.3']=pen(hatch('M0 0H900V506H0Z',7,-50,1.3,.5)+sh('M70 330C80 520 90 560 130 640H770C810 560 820 520 830 330Z',3,80,3)+''.join(ln(f'M{90+k*60} 400L{120+k*60} 520L{150+k*60} 400',3.4) for k in range(13))+sh(el(450,325,390,140),1,-20,3.6)+ln(el(450,322,360,122),1.8)+hatch(el(450,350,340,95),7,-10,1.1,.5))+dust(450,300)+pen(sh('M40 300C-20 380 -90 440 -160 480L40 680C120 600 200 520 262 452Z',1,-60,3)+sh('M-30 390C20 440 90 510 130 570L20 700L-160 480Z',2,-40,3)+sh('M870 300C920 380 990 440 1400 480L860 680C780 600 700 520 648 452Z',1,60,3)+sh('M930 390C880 440 810 510 770 570L880 700L1400 480Z',2,40,3))+at(cut('palm'),(400,280),(285,290),.72,38)+at(cut('palm'),(400,280),(625,285),.72,-38,True)
def band(gs,y=60,s=.4,xs=(120,340,560,780)): return ''.join(reversed([at(b,(450 if k!='n' else 510,0),(x,y+(34 if k=='n' else 0)),s*(.8 if k=='n' else 1)) for n,((k,b),x) in enumerate(zip(gs,xs))]))
F['m3.0']=pic('s08b.1')
F['m3.0']=g(pic('s05a.3'),-60,-60,1.15)+white(.3)+band([('n',neyist()),('d',drummer()),('g',guitarist()),('o',oudist())],165,.33,(105,330,560,780))
viol=cut('smile')+robe(345,640,2,1)+pen(sleeve((420,620),(230,745),74,60,2))+at(cut('armR'),(505,290),(-70,545),.85,2)+pen(g(violin(),255,440,1.85,163)+g(bow(),350,720,1.35,-109))+at(cut('armR'),(505,290),(355,720),.95,10)
F['m3.1']=g(pic('s06c.2'),0,0,1.25)+white(.35)+at(viol,(400,0),(500,20),.53)
F['m3.2']=g(pic('s05a.0'),900,-60,1.3,0,True)+white(.25)+at(cut('boystand'),(680,400),(690,440),1.0)+pen(hatch('M600 430H760L800 452H620Z',5,86,1.2,.6))+at(seated(),(350,447),(330,492),1.02)
F['m3.3']=palms(.2,1.5,-330,-190)+pen(hatch('M100 440H800L860 506H40Z',6,86,1.3,.6))+at(seated(),(350,447),(450,496),1.1)
F['w1.0']=g(pic('s02c.2'),1395,-130,1.55,0,True)
quern=sh('M110 330C110 470 250 540 450 540C650 540 790 470 790 330Z',3,80,3.4)+sh(el(450,330,340,110),1,-20,3)+sh('M190 240C190 340 300 385 450 385C600 385 710 340 710 240Z',3,84,3.2)+sh(el(450,240,260,84),1,-30,3.2)+hatch(el(450,240,260,84),9,20,1.2,.4)+sh(el(430,236,46,16),4,0,2.4)+sh('M588 80C590 70 622 70 624 80L620 240C614 248 598 248 592 240Z',3,86,2.8)
F['w1.1']=pen(hatch('M0 0H900V506H0Z',7,-50,1.3,.55)+hatch('M0 0H900V170H0Z',7,-15,1.4,.55)+quern)+flour()+at(cut('armR'),(505,290),(588,150),.95,4)+at(cut('armL'),(370,275),(392,232),1.0,10)
F['w1.2']=g(pic('s02c.2'),1000,-110,1.75,0,True)+at(g(robe(330,800,1),0,-115)+cut('kid'),(560,150),(730,175),.85)+pen(g(plate(),500,410,.95))+at(cut('armR'),(505,290),(585,418),.6,6)+at(cut('armL'),(360,285),(415,425),.68,0)
F['w1.3']=g(pic('s05a.0'),-108,-70,1.15)+white(.2)+at(cut('boy')+robe(180,702,1)+pen(g(plate(),440,760,2.2))+at(cut('armL'),(360,285),(300,800),1.0,14)+at(cut('armR'),(505,290),(600,810),.9,24),(450,0),(450,50),.52)
F['w2.0']=bricks(2)+pen(door(190,50,300,470))+at(cut('armR'),(495,290),(455,225),.68,18)+at(boyback(),(200,0),(705,130),.85)
F['w2.1']=bricks(3)+pen(door(520,-40,330,560))+at(bust('elder',165,792),(450,0),(560,30),.62)+pen(g(plate(),440,400,.95))+at(cut('armR'),(505,290),(520,405),.6,10)+at(cut('armL'),(360,285),(365,420),.5,-6)+at(boyback(),(200,0),(190,190),.85)
F['w2.2']=bricks(4)+pen(door(560,-60,300,600))+white(.25)+at(bust('smile',345,640,2),(400,0),(690,85),.68)+at(bust('sailor',150,803),(470,0),(320,35),.86)
F['f1.0']=g(pic('s02d.2'),-330,-350,1.75)+pen(g(hoe(),503,235,.82,76))
F['f1.1']=palms(.35,1.5,-200,-100,True)+at(g(robe(330,800,1),0,-115)+cut('kid'),(530,249),(560,300),1.12)+at(cut('handO'),(345,250),(505,305),.98,-4)+at(cut('armR'),(505,290),(520,440),.85,4)
F['f1.2']=palms(.35,1.4,-250,-60)+at(bust('boy',180,702),(450,8),(500,95),.9)+pen(sleeve((-90,-10),(120,30),95,82,2))+at(cut('handP'),(400,340),(500,150),1.0,6)
F['f1.3']=palms(.3,1.3,-100,-60)+at(bust('boy',180,702),(450,8),(660,25),.62)+at(bust('farmer',262,850),(500,0),(320,95),.74,0,True)
q=random.Random(11)
def field(n,rmin,rmax,seed,avoid=None):
    q=random.Random(seed);L=[]
    for _ in range(n*40):
        x,y,r=q.uniform(-40,940),q.uniform(-40,546),q.uniform(rmin,rmax)
        if avoid and math.hypot(x-avoid[0],y-avoid[1])<avoid[2]+r*.8: continue
        if all(math.hypot(x-a,y-b)>(r+c)*.8 for a,b,c in L): L.append((x,y,r))
        if len(L)>=n:break
    return pen(''.join(palmtop(x,y,r,17,i,1.9 if r>60 else 1.3) for i,(x,y,r) in enumerate(sorted(L,key=lambda t:t[2]))))
F['f2.0']=ground(2)+person_top(440,290,.5)+person_top(485,300,.32,'boystand')+field(12,105,150,4,(465,262,80))
F['f2.1']=ground(3,200)+pen(ln('M-10 300C250 270 600 250 910 190M-10 322C250 292 600 272 910 212',1.6,op=.6))+person_top(456,272,.17)+person_top(472,275,.115,'boystand')+field(70,38,56,8,(465,264,16))
def far():
    q=random.Random(21);o='';i=nid()
    o+=f'<clipPath id="{i}"><path d="M0 0H900V200H0Z"/></clipPath><g clip-path="url(#{i})">{g(pic("s06c.1"),0,-55,1.0)}</g>'
    L=[]
    for _ in range(1000):
        t=q.random()**1.3;y=150+t*350;r=4+t*27;L.append((q.uniform(-20,920),y,r))
    b=white(1,'M0 146C300 138 600 142 900 144V506H0Z')+hatch('M0 148H900V506H0Z',9,86,1,.3)
    b+=ln('M430 175C440 260 300 380 240 506M446 175C470 260 380 400 340 506',1.4,op=.6)
    for n,(x,y,r) in enumerate(sorted(L,key=lambda t:t[1])):
        rx=430-(y-175)*.45
        if abs(x-rx)<8+(y-175)*.14: continue
        b+=f'<g transform="translate({x:.0f} {y:.0f}) scale(1 .58)">'+palmtop(0,0,r,11 if r<18 else 15,n,.7 if r<14 else 1.0)+'</g>'
    return o+pen(b)
F['f2.2']=far()
def majlis(flip,yy=20,z=1.0):
    i=nid();s=f'<clipPath id="{i}"><path d="M0 0H900V148H0Z"/></clipPath>'
    c=g(pic('s05b.3'),900 if flip else 0,yy,1,0,flip)
    return c+s+f'<g clip-path="url(#{i})">{interior(0)}</g>'+pen(''.join(sh(f'M{x} 0H{x+34}V150H{x}Z',3,88,2.4)+sh(f'M{x-14} 0H{x+48}L{x+34} 30H{x}Z',3,10,2) for x in(8,280,590,858))+ln('M0 149H900',4))
F['f2.3']=majlis(True)
mini=lambda ins,x,y,s,r,a=1:pen(g(ins,x,y,s,r))
arms=lambda x1,y1,x2,y2,s=.2:at(cut('armL'),(360,285),(x1,y1),s,14)+at(cut('armR'),(505,290),(x2,y2),s,30)
m=majlis(False)+mini(thin(oud(),1.4),262,300,.4,-14)+arms(266,298,335,282)+mini(thin(drum(),1.3),384,312,.36,-8)+arms(364,292,412,300)+mini(thin(guitar(),1.4),582,306,.34,-12)+arms(590,302,664,288)+pen(g(thin(ney(),1.5),492,226,.23,72))+arms(494,262,504,288,.17)
F['w2.3']=g(m,-90,-60,1.2)
sit3=lambda L:''.join(at(b,(c,0),(x,y),s) for b,c,x,y,s in L)
F['j1.0']=interior(.2)+sit3([(bust('sailor',150,803),470,165,90,.55),(bust('scholar',98,752),435,735,85,.55),(bust('bedouin',160,706,2),405,455,120,.55)])
F['j1.1']=interior(.2)+sit3([(bust('elder',165,792),470,235,45,.72),(bust('smile',345,640,3) if 0 else cut('smile')+robe(345,640,3,1),420,655,40,.78)])
F['j1.2']=interior(.3)+sit3([(cut('scholar')+robe(98,752,1),435,450,30,.98)])
F['j1.3']=interior(.3)+sit3([(cut('jacket')+robe(105,640,3,1),360,450,10,.98)])
F={k:v for k,v in F.items()}
json.dump({k:PAGE%v for k,v in F.items()},open('fr.json','w'));print(len(F))
