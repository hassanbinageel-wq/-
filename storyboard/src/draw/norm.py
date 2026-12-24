from cs import *
import numpy as np
from PIL import ImageFilter
for k in keys:
    im=crop(k);w,h=im.size;a=16/9
    if w/h>a:n=round(h*a);im=im.crop(((w-n)//2,0,(w-n)//2+n,h))
    else:n=round(w/a);im=im.crop((0,(h-n)//2,w,(h-n)//2+n))
    im=im.resize((900,506),Image.LANCZOS);q=np.asarray(im).astype(float);lo,hi=np.percentile(q,.5),np.percentile(q,93)
    Image.fromarray((np.clip((q-lo)/(hi-lo),0,1)*237+18).astype('uint8')).save(f'N/{k}.png')
L="s01b.0 s02b.1 s02a.3 s02a.2 s02a.0 s02a.1 s05c.2 s02b.0 s02d.3 s05b.0 s03a.2 s01b.1 s04a.1 s05c.1 s01c.0 s01b.2".split()
for n in range(4):
    S=Image.new('L',(1810,1022),255)
    for q,k in enumerate(L[n*4:n*4+4]):
        c=Image.open(f'N/{k}.png').convert('L');d=ImageDraw.Draw(c)
        for x in range(0,900,50): d.line((x,0,x,506),fill=0 if x%100==0 else 150);d.text((x+2,1),str(x),fill=0)
        for y in range(0,506,50): d.line((0,y,900,y),fill=0 if y%100==0 else 150);d.text((1,y+1),str(y),fill=0)
        S.paste(c,((q%2)*910,(q//2)*516))
    S.save(f'g{n}.png')
