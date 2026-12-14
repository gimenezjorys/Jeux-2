import math, random, sys, bisect
P=dict(G=20.0,R=[1.2,1.6,2.0,2.5,3.0],VMIN=[13,14.5,16,17.5,19],MASS=[1,2,4,7,11],E=0.85,KT=0.97,PHI=20,DM=1.5,
 V0=18,DV=2,FJ=8,FX=1.5,VXMIN=5,RIC0=0,
 BIOMES=[(300,1),(420,2),(540,4),(660,7)],
 UP={'puissance':(40,1.75,8),'battements':(60,2.2,5),'ressort':(80,2.0,5),'chapeau':(70,2.0,5),'coque':(150,3.0,3),'recolte':(50,2.1,5)})
DT=1/60; SEED_R=0.35
START=[[(9,2),(18,2),(28,1)],[(10,2),(21,1)],[(10,2),(22,1)],[(10,2),(23,1)]]
def tier(m):
    t=0
    for i,x in enumerate(P['MASS']):
        if m>=x:t=i
    return t
def rad(m,lv): return P['R'][tier(m[1])]*(1+0.1*lv['chapeau'])
def hgt(m): return 1.0+0.4*tier(m[1])
def plant(ms,x,lv):
    best=None
    for m in ms:
        if abs(m[0]-x)<rad(m,lv)+P['DM'] and (best is None or abs(m[0]-x)<abs(best[0]-x)): best=m
    if best: best[1]+=1
    else: ms.append([x,1])
    ch=True
    while ch:
        ch=False; ms.sort()
        for a,b in zip(ms,ms[1:]):
            if b[0]-a[0]<rad(a,lv)+rad(b,lv):
                big,sm=(a,b) if a[1]>=b[1] else (b,a)
                big[1]+=sm[1]; ms.remove(sm); ch=True; break
def onm(ms,lv,gx,f=0.85):
    return any(abs(gx-m[0])<rad(m,lv)*f for m in ms)
def land_x(x,y,vx,vy):
    G=P['G']; tt=(vy+math.sqrt(vy*vy+2*G*max(y-1.5,0)))/G; return x+vx*tt
def launch(ms,lv,L,rng,skill):
    G=P['G']; vmax=P['V0']+P['DV']*lv['puissance']; flaps=1+lv['battements']; ric=P['RIC0']+lv['coque']
    # aim: best first landing on farthest mushroom
    best=None
    for a in (35,45,55):
        for i in range(10,21):
            p=i/20; ar=math.radians(a)
            gx=land_x(0,1.5,vmax*p*math.cos(ar),vmax*p*math.sin(ar))
            for m in ms:
                if abs(gx-m[0])<rad(m,lv)*0.5:
                    sc=m[0]+ (5 if a==45 else 0)
                    if best is None or sc>best[0]: best=(sc,a,p)
    if best is None or rng.random()>0.5+0.5*skill: a,p=45,1.0
    else: _,a,p=best
    sig=1.5/max(skill,0.2)
    ang=math.radians(a+rng.gauss(0,sig)); p=min(1,max(0.3,p*(1+rng.gauss(0,0.02/max(skill,0.2)))))
    x,y=0.0,1.5; vx,vy=vmax*p*math.cos(ang),vmax*p*math.sin(ang)
    t=0;b=0;cd=0;acc=0
    PHI=math.radians(P['PHI'])
    while True:
        vy-=G*DT; x+=vx*DT; y+=vy*DT; t+=DT; cd-=DT; acc+=DT
        if x>=L: return x,t,b,True
        if t>200: return x,t,b,False
        if vy<0 and y<6:
            for m in ms:
                if abs(x-m[0])>4.5: continue
                r=rad(m,lv); cy=hgt(m)
                if y>=cy and (x-m[0])**2+(y-cy)**2<(r+SEED_R)**2:
                    s=max(-1,min(1,(x-m[0])/r)); ph=s*PHI
                    nx,ny=math.sin(ph),math.cos(ph)
                    vn=vx*nx+vy*ny; vt=vx*ny-vy*nx
                    vn2=min(max(P['E']*abs(vn),P['VMIN'][tier(m[1])]+lv['ressort']),30); vt*=P['KT']
                    vx=max(P['VXMIN'],vt*ny+vn2*nx); vy=-vt*nx+vn2*ny; b+=1
                    y=cy+math.sqrt(max(0,(r+SEED_R)**2-(x-m[0])**2))+0.01
                    break
        if flaps>0 and cd<=0 and acc>0.1:
            acc=0
            if rng.random()<skill and not onm(ms,lv,land_x(x,y,vx,vy)):
                if onm(ms,lv,land_x(x,y,vx+P['FX'],max(vy,0)+P['FJ']),0.7) or (y<2.5 and vy<0):
                    vy=max(vy,0)+P['FJ']; vx+=P['FX']; flaps-=1; cd=0.25
        if y<=SEED_R:
            if ric>0 and abs(vy)>4:
                ric-=1; vy=-vy*0.5; vx*=0.8; y=SEED_R+0.01
            else: return x,t,b,False
def run(seed,skill=0.7):
    rng=random.Random(seed); UP=P['UP']
    lv={k:0 for k in UP}; sp=0; tot_t=0; tot_n=0; out=[]
    for bi,(L,mult) in enumerate(P['BIOMES']):
        ms=[list(z) for z in START[bi]]; n=0; ts=[]; earned=0
        while True:
            x,t,b,done=launch(ms,lv,L,rng,skill); n+=1; ts.append(t)
            gain=(x+2*b)*mult*(1+0.25*lv['recolte'])
            if done: gain+=200*mult
            sp+=gain; earned+=gain; tot_t+=t+9
            if not done: plant(ms,x,lv)
            while True:
                c=[(UP[k][0]*UP[k][1]**lv[k],k) for k in UP if lv[k]<UP[k][2]]
                c=[z for z in c if z[0]<=sp]
                if not c: break
                cost,k=min(c); sp-=cost; lv[k]+=1
            if done or n>300: break
        ts.sort()
        out.append((n,'moy %.0fs'%(sum(ts)/len(ts)),'med %.0fs'%ts[len(ts)//2],'max %.0fs'%ts[-1],'champ',len(ms),'gain',round(earned),''.join(str(v) for v in lv.values())))
        tot_n+=n
    return tot_n,tot_t/60,out
def report(tag,seeds=4,skills=(0.4,0.7,1.0)):
    print('==',tag)
    for sk in skills:
        res=[run(s,sk) for s in range(seeds)]
        ns=[r[0] for r in res]; tm=[r[1] for r in res]
        print(' skill',sk,'lancers %.0f [%d-%d]'%(sum(ns)/len(ns),min(ns),max(ns)),'minutes %.0f [%.0f-%.0f]'%(sum(tm)/len(tm),min(tm),max(tm)),flush=True)
        for o in res[0][2]: print('    ',o)
if __name__=='__main__':
    report('base')
