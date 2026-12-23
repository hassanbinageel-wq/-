import sqlite3,sys,random,time,json,base64
random.seed(7)
c=sqlite3.connect(sys.argv[1],timeout=20); c.execute("pragma foreign_keys=off")
now=int(time.time()*1000); D=86400000; H=3600000; T=2
def ins(t,**k):
    return c.execute(f"insert into {t} ({','.join(k)}) values ({','.join('?'*len(k))})",list(k.values())).lastrowid
def img(e,a,b):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><text x="200" y="255" font-size="170" text-anchor="middle">{e}</text></svg>'
    return 'data:image/svg+xml;base64,'+base64.b64encode(s.encode()).decode()
cup='data:image/svg+xml;base64,'+base64.b64encode(b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#8b5e3c"/><g transform="translate(4.2 4.2) scale(.65)" fill="none" stroke="#fff6ea" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3c0 1.2 1 1.2 1 2.4M12 3c0 1.2 1 1.2 1 2.4"/></g></svg>').decode()
for t in "instagram_accounts campaigns participants conversation_flows webhook_events action_jobs messages media_cache link_clicks stores store_products store_orders scheduled_posts wheels wheel_spins draws draw_entries draw_winners campaign_media campaign_keywords media_insights account_insights follow_checks".split(): c.execute(f"delete from {t}")
A=ins('instagram_accounts',ig_user_id='178400001',app_scoped_id='99001',username='finjan.store',name='فنجان',profile_picture_url=cup,account_type='BUSINESS',token_ciphertext='x',token_iv='x',token_key_version=1,token_expires_at=now+50*D,scopes='["instagram_business_basic","instagram_business_manage_messages","instagram_business_manage_comments","instagram_business_content_publish","instagram_business_manage_insights"]',webhook_fields='["comments","messages","messaging_postbacks"]',webhook_status='subscribed',last_webhook_at=now-60000,status='active',connected_at=now-40*D,created_at=now-40*D,updated_at=now,tenant_id=T)
med=[('m1','☕','#c4a484','#6f4e37','عرض اليوم على القهوة الباردة ☕'),('m2','🫘','#a1887f','#4e342e','بن إثيوبي محمّص طازج 🫘'),('m3','🎁','#f9a8d4','#7c3aed','بوكس الهدايا وصل 🎁'),('m4','🧊','#93c5fd','#1d4ed8','وصفة الآيس لاتيه 🧊'),('m5','🍰','#fde68a','#f97316','حلا القهوة الجديد 🍰'),('m6','🌙','#a5b4fc','#312e81','جلسة المساء 🌙')]
for i,(m,e,a,b,cap) in enumerate(med): ins('media_cache',account_id=A,media_id=m,kind='media',media_type='IMAGE',media_product_type='REELS' if i%3==1 else 'FEED',caption=cap,permalink='https://instagram.com/p/x',thumbnail_url=img(e,a,b),posted_at=now-(i*3+1)*D,fetched_at=now)
camps=[('عرض القهوة الباردة','comment','m1',.42),('رابط بوكس الهدايا','comment','m3',.26),('كود خصم المتابعين','comment','m2',.18),('رد الستوري — المنيو','story_reply',None,.14)]
ids=[]
for i,(n,t,m,w) in enumerate(camps):
    k=ins('campaigns',account_id=A,name=n,type=t,status='active',scope='selected' if m else 'all',final_text='أهلين {{username}} 👋 هذا رابط المنتج وكود خصمك FINJAN10',final_url='https://finjan.example/cold',public_reply_enabled=1,public_reply_text='أرسلنا لك الرابط في الخاص 💌',activated_at=now-30*D,created_at=now-30*D+i,updated_at=now-i*H,track_clicks=1,tenant_id=T,store_coupon='FINJAN10' if i==0 else ('GIFT15' if i==1 else None),unify_alef=1)
    ids.append(k)
    if m: ins('campaign_media',campaign_id=k,media_id=m)
    cols=[x[1] for x in c.execute('pragma table_info(campaign_keywords)')]
    for w_ in (['بكم','الرابط','السعر'] if i==0 else ['هدية','بوكس'] if i==1 else ['كود','خصم'] if i==2 else ['منيو']):
        kw=dict(campaign_id=k)
        for x,v in (('keyword',w_),('normalized',w_),('match_type','contains'),('kind','include'),('is_exclusion',0),('text',w_),('value',w_)):
            if x in cols: kw[x]=v
        ins('campaign_keywords',**kw)
names="noura.sa abdullah.m reem.design sara.alq khalid_99 lama.s fahad.k huda.art majed.ph dana_store yousef.r maha.q turki.m asma.b omar.s ghada.w saad.h jood.k nasser.f rana.z".split()
parts=[]
for i in range(1700):
    u=names[i] if i<20 else f"{random.choice(names).split('.')[0].split('_')[0]}{random.randint(10,999)}"
    parts.append(ins('participants',account_id=A,igsid=f'ig{i}',username=u,last_user_message_at=now-i*600000,created_at=now-30*D,updated_at=now-i*60000))
def when():
    d=random.choices(range(30),[1.9-.045*x+(.5 if x%7 in(1,2) else 0) for x in range(30)])[0]
    return now-int((d+random.random()*.9)*D)-120000
txt=['بكم؟','أبي الرابط 😍','السعر لو سمحت','وين الرابط؟','كم سعره؟','الرابط 🙏']
for n in range(1650):
    ci=random.choices(range(4),[x[3] for x in camps])[0]; p=n; t=when(); m=camps[ci][2]
    ok=random.random()<.965
    ev=ins('webhook_events',dedup_key=f'e{n}',account_ig_id='178400001',event_type=camps[ci][1],sender_id=f'ig{p}',sender_username=None,media_id=m,text=random.choice(txt),payload='{}',event_time=t,received_at=t,status='processed',campaign_id=ids[ci])
    f=ins('conversation_flows',account_id=A,campaign_id=ids[ci],participant_id=parts[p],trigger_event_id=ev,trigger_type=camps[ci][1],source_media_id=m,source_comment_id=f'c{n}',state='content_sent' if ok else 'awaiting_user_interaction',start_token=f's{n}',verify_token=f'v{n}',content_delivered_at=t+3000 if ok else None,created_at=t,updated_at=t+3000,link_token=f'l{n}',link_url='https://finjan.example')
    if m: ins('action_jobs',account_id=A,kind='public_reply',flow_id=f,campaign_id=ids[ci],dedup_key=f'pr{n}',status='accepted',run_at=t,created_at=t+800,updated_at=t+900)
    if ok:
        ins('action_jobs',account_id=A,kind='send_message',purpose='content',flow_id=f,campaign_id=ids[ci],dedup_key=f'sm{n}',status='accepted',run_at=t,created_at=t+1500,updated_at=t+1900)
        if random.random()<.47: ins('link_clicks',flow_id=f,account_id=A,clicked_at=min(now-1000,t+random.randint(1,60)*60000),os=random.choice(['ios','ios','android'])); c.execute("update conversation_flows set link_clicks=1 where id=?",(f,))
S=ins('stores',tenant_id=T,platform='salla',merchant_id='555',name='فنجان',domain='finjan.example',avatar_url=cup,status='active',products_synced_at=now-H,connected_at=now-35*D,created_at=now-35*D,updated_at=now,default_cost_pct=45,token_ciphertext='x',token_iv='x')
prods=[('p1','قهوة مقطرة باردة',18,0),('p2','بن إثيوبي محمّص 250جم',62,1),('p3','بوكس الهدايا',149,2),('p4','قهوة سعودية بالهيل',44,3)]
for p,n,pr,i in prods: ins('store_products',store_id=S,product_id=p,name=n,url='https://finjan.example/'+p,image_url=img(med[i][1],med[i][2],med[i][3]),price=pr,currency='SAR',status='sale',updated_at=now,cost=pr*.45,stock_status='in',quantity=40)
ref=100245
for n in range(310):
    p=random.choices(prods,[5,3,3,2])[0]; q=random.choice([1,1,2,3]); t=when(); tot=p[2]*q
    cp=random.choices(['FINJAN10','GIFT15',None],[4,3,2])[0]
    ins('store_orders',store_id=S,order_id=str(n),reference=str(ref+n),status=random.choice(['completed','completed','shipped','in_progress','delivered']),total=tot,currency='SAR',coupon=cp,items=json.dumps([dict(product_id=p[0],name=p[1],qty=q,amount=tot)],ensure_ascii=False),ordered_at=t,updated_at=t,subtotal=tot,discount=0,shipping=0,tax=0,customer_hash=f'h{random.randrange(220)}',city=random.choice(['الرياض','جدة','الدمام']))
conv=[[('in','user','بكم القهوة الباردة؟ 😍'),('out','bot','أهلين نورة 👋 القهوة الباردة بـ 18 ريال، وهذا الرابط وكود خصمك FINJAN10'),('in','user','يعطيكم العافية، طلبت 💜')],[('in','user','وين طلبي؟ 100245'),('out','bot','📦 طلبك رقم 100245 تم شحنه، وبيوصلك قريب.')],[('in','user','عندكم توصيل لجدة؟'),('out','manual','إيه نوصل لكل المدن 🚚')],[('in','user','أبي رابط البوكس 🎁'),('out','bot','تفضلي رابط بوكس الهدايا 🎁')],[('in','user','المنيو لو سمحت'),('out','bot','هذا المنيو كامل ☕')],[('in','user','متى السحب؟'),('out','manual','الخميس الساعة 9 مساءً 🏆')],[('in','user','كود الخصم؟'),('out','bot','كودك FINJAN10 ✨')]]
for i,cv in enumerate(conv):
    t=now-(i*17+6)*60000
    for j,(d,s,x) in enumerate(cv): t2=t+j*40000; ins('messages',account_id=A,participant_id=parts[i],direction=d,source=s,kind='text',text=x,mid=f'mm{i}-{j}',created_at=t2)
    c.execute("update participants set last_message_at=?,last_user_message_at=?,inbox_read_at=? where id=?",(t2,t2,0 if i in(0,3) else now,parts[i]))
import datetime
base=(now//D)*D
for i,(dd,h,k,cap,m) in enumerate([(0,18,'REELS','وصفة الآيس لاتيه',3),(1,17,'IMAGE','عرض نهاية الأسبوع',0),(2,18,'STORY','صباح القهوة',5),(3,17,'CAROUSEL','طرق التحضير',1),(5,18,'REELS','جولة في المحمصة',4),(6,16,'IMAGE','بوكس الهدايا',2),(8,18,'IMAGE','حلا القهوة',4)]):
    ins('scheduled_posts',tenant_id=T,account_id=A,kind=k,caption=cap,publish_at=base+dd*D+h*H,status='scheduled',created_at=now,updated_at=now,campaign_id=ids[0] if i==1 else None)
pz=[dict(label='خصم 10%',code='FINJAN10',weight=40,color='#7c3aed'),dict(label='شحن مجاني',code='SHIPFREE',weight=25,color='#f97316'),dict(label='خصم 15%',code='FINJAN15',weight=15,color='#c026d3'),dict(label='حظ أوفر',code='',weight=20,color='#64748b',lose=True)]
W=ins('wheels',tenant_id=T,campaign_id=ids[2],enabled=1,title='لف وجرّب حظك!',message='لف العجلة واربح 🎡',prizes=json.dumps(pz,ensure_ascii=False),shop_url='https://finjan.example',created_at=now,updated_at=now)
for i in range(64):
    pi=random.choices(range(4),[40,25,15,20])[0]; ins('wheel_spins',wheel_id=W,tenant_id=T,participant_id=parts[i+10],token=f'tok{i}'*4,prize_index=pi,prize_label=pz[pi]['label'],code=pz[pi]['code'],opened_at=now-i*H,spun_at=now-i*H,created_at=now-i*H)
for i in range(6): ins('wheel_spins',wheel_id=W,tenant_id=T,participant_id=parts[200+i],token=f'demotokendemotokendemotoken{i}',created_at=now)
dr=ins('draws',campaign_id=ids[1],name='سحب بوكس الهدايا',source_type='media',media_id='m3',media_caption='بوكس الهدايا وصل 🎁',media_thumb=img('🎁','#f9a8d4','#7c3aed'),media_comments_count=340,winners_count=1,entry_mode='per_person',status='draft',fetch_status='complete',fetched_count=340,eligible_count=312,unique_people=312,created_at=now-D,updated_at=now,tenant_id=T,exclude_own=1,excluded_accounts='[]')
for i in range(340): ins('draw_entries',draw_id=dr,comment_id=f'dc{i}',author_id=f'ig{i}',author_username=names[i] if i<20 else f'user{i}',text='مشاركة 🎁',created_time=now-D-i*1000,source='comment',eligible=1 if i<312 else 0,exclude_reason=None if i<312 else 'duplicate_person')
c.execute("insert or replace into app_settings select * from app_settings where 0")
c.commit(); print('ok',ids,A,dr)
