import re,sys
from PIL import Image,ImageDraw
src=open('/home/user/-/storyboard/src/board.py').read()
i=src.index("B={'s01b'");j=src.index("if os.path.exists(R+'boxes.json')")
C=(995,560);exec(src[i:j])
keys=[f'{s}.{k}' for s in B for k in range(4)]
def crop(key):
    s,k=key.split('.');k=int(k);im=Image.open(f'/home/user/-/storyboard/src/raw/{s}.jpg').convert('L');(w,h),xs,ys=B[s];x,y=xs[k%2],ys[k//2];fx,fy=im.width/w,im.height/h
    return im.crop((round(x[0]*fx),round(y[0]*fy),round(x[1]*fx),round(y[1]*fy)))
if __name__=='__main__':
    print(len(keys),{s:Image.open(f'/home/user/-/storyboard/src/raw/{s}.jpg').size for s in B})
    for n in range(0,len(keys),20):
        S=Image.new('L',(2000,1200),255);d=ImageDraw.Draw(S)
        for q,k in enumerate(keys[n:n+20]):
            c=crop(k).resize((395,222));S.paste(c,((q%5)*400,(q//5)*240+14));d.text(((q%5)*400+4,(q//5)*240),k,fill=0)
        S.save(f'cs{n//20}.png')
