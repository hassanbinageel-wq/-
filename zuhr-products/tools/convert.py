"""ملف المنتجات xlsx -> CSV الاستيراد. الاستخدام: convert.py in.xlsx out.csv [ورقة]"""
import sys,csv
from openpyxl import load_workbook
K=['name','cat','otype','oval','price','sale','qty','top','heart','base','ingr','short','desc','use','fam','occ','whom']
HD='type sku parent_sku name category status price sale_price stock track_stock option1_name option1_value option2_name option2_value option3_name option3_value short_description description material care_instructions tags pieces_count prep_days_min prep_days_max'.split()
ws=load_workbook(sys.argv[1])[sys.argv[3] if len(sys.argv)>3 else 'المنتجات']
P={}
s=lambda v:'' if v is None else (str(int(v)) if isinstance(v,float) and v==int(v) else str(v).strip())
for row in ws.iter_rows(min_row=4,min_col=2,max_col=18,values_only=True):
    d=dict(zip(K,map(s,row)))
    if any(d.values()):
        if not d['name'] or not d['price']:sys.exit(f'سطر ناقص: {d}')
        P.setdefault(' '.join(d['name'].split()),[]).append(d)
out=[]
for i,(name,rs) in enumerate(P.items(),1):
    g=lambda k:next((r[k] for r in rs if r[k]),'')
    var=len(rs)>1 or bool(rs[0]['oval']);sku=f'ZR-{2000+i}'
    if var and (not all(r['oval'] for r in rs) or len({r['oval'] for r in rs})<len(rs)):sys.exit(f'خيارات ناقصة أو مكررة: {name}')
    notes=' — '.join(f'{l}: {g(k)}' for l,k in(('الافتتاحية','top'),('القلب','heart'),('القاعدة','base')) if g(k))
    mat=' — '.join(x for x in((f'المكونات: {g("ingr")}' if notes and g('ingr') else g('ingr')),notes) if x)
    track=any(r['qty'] for r in rs);base=min(rs,key=lambda r:float(r['price'])) if var else rs[0]
    o=dict(type='variable' if var else 'simple',sku=sku,name=name,category=g('cat'),status='draft',price=base['price'],sale_price='' if var else rs[0]['sale'],stock='' if var else rs[0]['qty'],track_stock=int(track),
      option1_name=(g('otype') or 'الحجم') if var else '',short_description=g('short'),description=g('desc'),material=mat,care_instructions=g('use'),tags='|'.join(x for x in(g('fam'),g('occ'),g('whom')) if x))
    out.append(o)
    if var:
        for j,r in enumerate(rs,1):out.append(dict(type='variant',sku=f'{sku}-{j:02}',parent_sku=sku,status='published',price=r['price'],sale_price=r['sale'],stock=r['qty'] or ('0' if track else ''),option1_name=o['option1_name'],option1_value=r['oval']))
with open(sys.argv[2],'w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,HD,restval='');w.writeheader();w.writerows(out)
print(len(P),'منتج،',len(out),'سطر')
