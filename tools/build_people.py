"""Builds the diver and the surface-crew figures as smooth-blended distance fields, meshes them,
decimates them and writes compact skinned binaries (public/models/*.bin).

Layout: uint32 headerLen, JSON header, then int16 pos*3 (mm*20), int8 nrm*3+pad, uint8 bone*4, uint8 weight*4, uint16 index*3
Rest pose: T-pose, metres, +Y up, facing +Z, character's left is +X."""
import json,struct,sys,numpy as np
from skimage.measure import marching_cubes
import fast_simplification as fs
f=np.float32
class Field:
    def __init__(s,lo,hi,h):
        s.lo=np.array(lo,f);s.h=h;n=np.ceil((np.array(hi)-lo)/h).astype(int)+1
        ax=[lo[i]+h*np.arange(n[i],dtype=f) for i in range(3)]
        s.x,s.y,s.z=[a.astype(f) for a in np.meshgrid(*ax,indexing='ij',sparse=True)]
        s.d=np.full(n,9.,f)
    def u(s,d,k=.0):
        if k<=0: s.d=np.minimum(s.d,d);return
        h=np.maximum(k-np.abs(s.d-d),0)/k; s.d=np.minimum(s.d,d)-h*h*k*.25
    def sub(s,d,k=.004):
        d=-d;h=np.maximum(k-np.abs(s.d-d),0)/k; s.d=np.maximum(s.d,d)+h*h*k*.25
    def ell(s,c,r):
        X=(s.x-c[0]);Y=(s.y-c[1]);Z=(s.z-c[2])
        k0=np.sqrt((X/r[0])**2+(Y/r[1])**2+(Z/r[2])**2); k1=np.sqrt((X/r[0]**2)**2+(Y/r[1]**2)**2+(Z/r[2]**2)**2)
        return (k0*(k0-1)/np.maximum(k1,1e-6)).astype(f)
    def cone(s,a,b,ra,rb,flat=None):
        a=np.array(a,f);b=np.array(b,f);ba=b-a;L=float(ba@ba)
        X=s.x-a[0];Y=s.y-a[1];Z=s.z-a[2]
        t=np.clip((X*ba[0]+Y*ba[1]+Z*ba[2])/L,0,1)
        dx=X-t*ba[0];dy=Y-t*ba[1];dz=Z-t*ba[2]
        if flat: dx=dx/flat[0];dy=dy/flat[1];dz=dz/flat[2]
        return (np.sqrt(dx*dx+dy*dy+dz*dz)-(ra+(rb-ra)*t)).astype(f)
    def mesh(s,target):
        v,t,n,_=marching_cubes(s.d,0,spacing=(s.h,)*3); v=v+s.lo
        v,t=fs.simplify(v.astype(f),t.astype(np.int32),target_count=target,agg=3)
        # normals from the field gradient: smoother than face normals
        g=np.gradient(s.d,s.h); q=np.clip((v-s.lo)/s.h,0,np.array(s.d.shape)-1.001);i=q.astype(int);r=q-i
        N=np.zeros_like(v)
        for c in range(8):
            o=np.array([c&1,c>>1&1,c>>2&1]);w=np.prod(np.where(o,r,1-r),1);j=i+o
            for k in range(3):N[:,k]+=w*g[k][j[:,0],j[:,1],j[:,2]]
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        e1=v[t[:,1]]-v[t[:,0]];e2=v[t[:,2]]-v[t[:,0]]
        if (np.cross(e1,e2)*N[t[:,0]]).sum()<0:t=t[:,::-1]
        return v,N,t
BONES=['hips','spine','chest','neck','head']
for s in 'LR':
    BONES+= [f'{n}{s}' for n in('clav','upper','fore','hand')]+[f'{n}{i}{s}' for n in('index','mid','ring','pinky') for i in(1,2)]+[f'thumb{i}{s}' for i in(1,2)]+[f'{n}{s}' for n in('thigh','shin','foot')]
J={'hips':(0,.95,0),'spine':(0,1.07,0),'chest':(0,1.22,0),'neck':(0,1.475,-.012),'head':(0,1.565,.0)}
PAR={'spine':'hips','chest':'spine','neck':'chest','head':'neck'}
FING={'index':(.795,.030,.074,.0088,.05),'mid':(.800,.0095,.082,.0092,.0),'ring':(.796,-.0115,.076,.0086,-.05),'pinky':(.786,-.031,.060,.0076,-.12)}
for s,m in(('L',1),('R',-1)):
    J.update({f'clav{s}':(.03*m,1.43,0),f'upper{s}':(.178*m,1.425,-.008),f'fore{s}':(.455*m,1.425,-.012),f'hand{s}':(.705*m,1.425,0),
      f'thigh{s}':(.088*m,.915,0),f'shin{s}':(.098*m,.50,.012),f'foot{s}':(.10*m,.085,-.018),
      f'thumb1{s}':(.735*m,1.417,.034),f'thumb2{s}':(.772*m,1.409,.060)})
    PAR.update({f'clav{s}':'chest',f'upper{s}':f'clav{s}',f'fore{s}':f'upper{s}',f'hand{s}':f'fore{s}',f'thigh{s}':'hips',f'shin{s}':f'thigh{s}',f'foot{s}':f'shin{s}',f'thumb1{s}':f'hand{s}',f'thumb2{s}':f'thumb1{s}'})
    for n,(x,z,L,r,a) in FING.items():
        J[f'{n}1{s}']=(x*m,1.425,z);J[f'{n}2{s}']=((x+L*.47*np.cos(a))*m,1.424,z+L*.47*np.sin(a))
        PAR[f'{n}1{s}']=f'hand{s}';PAR[f'{n}2{s}']=f'{n}1{s}'
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def torso(F,k=.05,cloth=False):
    g=.012 if cloth else 0
    F.u(F.ell((0,1.275,-.004),(.158+g,.20,.108+g)))
    F.u(F.ell((0,1.09,.004),(.128+g*1.6,.16,.088+g*1.4)),.08)
    F.u(F.ell((0,.945,-.004),(.158+g,.11,.108+g)),.08)
    for m in(1,-1):
        F.u(F.ell((.072*m,1.345,.066),(.085,.062,.048)),.05)
        F.u(F.ell((.105*m,1.27,-.055),(.075,.13,.052)),.05)
        F.u(F.ell((.072*m,.905,-.058),(.082,.085,.075)),.045)
        F.u(F.cone((.03*m,1.485,-.025),(.15*m,1.445,-.012),.045,.05),.05)
        F.u(F.ell((.186*m,1.422,-.006),(.075+g,.070+g,.066+g)),.045)
    # spine groove and abdominal line
    if not cloth:
        F.sub(F.cone((0,1.36,-.128),(0,1.02,-.112),.012,.012),.03);F.sub(F.cone((0,1.30,.118),(0,1.02,.105),.007,.006),.025)
def arm(F,m,cloth=False,x1=.708):
    F.u(F.cone((.17*m,1.424,-.006),(.455*m,1.425,-.012),.051,.0385),.04)
    F.u(F.ell((.305*m,1.437,.006),(.095,.030,.034)),.03);F.u(F.ell((.31*m,1.415,-.026),(.10,.034,.030)),.03)
    F.u(F.cone((.455*m,1.425,-.012),(x1*m,1.425,0),.0395,.0285),.025)
    F.u(F.ell((.525*m,1.426,-.004),(.085,.040,.037)),.03)
def legs(F,m,cloth=False):
    F.u(F.cone((.085*m,.90,-.004),(.098*m,.505,.010),.085,.052),.045)
    F.u(F.ell((.088*m,.73,.030),(.062,.17,.055)),.05);F.u(F.ell((.10*m,.72,-.032),(.055,.15,.05)),.05)
    F.u(F.ell((.098*m,.505,.026),(.040,.06,.036)),.05)
    F.u(F.cone((.098*m,.50,.006),(.10*m,.10,-.014),.050,.0335),.03)
    F.u(F.ell((.103*m,.375,-.030),(.050,.115,.050)),.04)
def foot(F,m,shoe=0):
    F.u(F.cone((.10*m,.045,-.035),(.104*m,.032,.13),.036+shoe,.026+shoe,(1.25,.85,1)),.035)
    F.u(F.ell((.10*m,.06,.02),(.037+shoe,.045,.07)),.03)
def face(F):
    F.u(F.ell((0,1.675,-.008),(.0755,.098,.094)));F.u(F.ell((0,1.605,.030),(.054,.060,.056)),.045)
    F.u(F.ell((0,1.572,.062),(.020,.017,.016)),.03)                       # chin
    F.u(F.cone((0,1.672,.083),(0,1.640,.101),.0085,.0125),.018)            # nose
    for m in(1,-1):
        F.u(F.ell((.010*m,1.6365,.093),(.0085,.007,.010)),.008)
        F.u(F.ell((.030*m,1.688,.078),(.024,.0075,.012)),.014)              # brow
        F.sub(F.ell((.031*m,1.668,.096),(.018,.012,.014)),.014)
        F.u(F.ell((.031*m,1.668,.073),(.0128,.0125,.0128)),.003)            # eye
        F.u(F.ell((.044*m,1.640,.058),(.022,.018,.020)),.03)                # cheek
    F.u(F.ell((0,1.6105,.0875),(.0235,.0052,.0105)),.006);F.u(F.ell((0,1.6005,.0850),(.0205,.0060,.0105)),.006)
def cuts(F,v):return v
def weights(v):
    W=np.zeros((len(v),len(BONES)),f);I={b:i for i,b in enumerate(BONES)}
    x,y,z=v.T;ax=np.abs(x);arm=ss(.10,.205,ax)*ss(1.16,1.36,y+ss(.17,.24,ax)*.3)
    # torso chain
    a=ss(1.00,1.07,y);b=ss(1.11,1.24,y);c=ss(1.445,1.50,y);d=ss(1.525,1.585,y)
    T={'hips':1-a,'spine':a*(1-b),'chest':b*(1-c),'neck':c*(1-d),'head':d}
    leg=1-ss(.84,.945,y+ax*.12)
    for k,w in T.items():W[:,I[k]]+=w*(1-arm)*(1-leg)
    for s,m in(('L',1),('R',-1)):
        side=ss(-.012,.012,x*m)
        u=ss(.125,.215,ax);e=ss(.425,.487,ax);h=ss(.680,.722,ax)
        A=arm*(x*m>0)
        W[:,I['clav'+s]]+=A*(1-u);W[:,I['upper'+s]]+=A*u*(1-e);W[:,I['fore'+s]]+=A*e*(1-h);W[:,I['hand'+s]]+=A*h
        kn=ss(.545,.455,y) if False else 1-ss(.455,.548,y);an=1-ss(.06,.118,y)
        L=leg*side
        W[:,I['thigh'+s]]+=L*(1-kn);W[:,I['shin'+s]]+=L*kn*(1-an);W[:,I['foot'+s]]+=L*an
    return W
def handweights(v,s,m):
    W=np.zeros((len(v),len(BONES)),f);I={b:i for i,b in enumerate(BONES)}
    x=v[:,0]*m;y=v[:,1];z=v[:,2];ds=[];nm=[]
    for n,(fx,fz,L,r,a) in FING.items():
        ds.append(np.abs((z-fz)*np.cos(a)-(x-fx)*np.sin(a)));nm.append(n)
    t0=np.array((.735,1.417,.034));t1=np.array((.806,1.400,.082));D=t1-t0
    p=np.stack([x,y,z],1)-t0;tt=(p@D)/(D@D);dth=np.linalg.norm(p-np.clip(tt,0,1)[:,None]*D,axis=1)
    k=np.argmin(np.stack(ds,1),1);isth=(dth<.0165)&(z>.036)&(tt>.0)
    base=ss(.700,.712,x);W[:,I['fore'+s]]=1-base
    fw=np.zeros(len(v))
    for i,n in enumerate(nm):
        fx,fz,L,r,a=FING[n];q=(k==i)&~isth
        w1=ss(fx-.013,fx+.011,x)*q;w2=ss(fx+L*.47-.007,fx+L*.47+.007,x)*q
        W[:,I[n+'1'+s]]+=w1*(1-w2);W[:,I[n+'2'+s]]+=w1*w2;fw+=w1
    w1=ss(-.12,.22,tt)*isth;w2=ss(.42,.62,tt)*isth
    W[:,I['thumb1'+s]]+=w1*(1-w2);W[:,I['thumb2'+s]]+=w1*w2;fw+=w1
    W[:,I['hand'+s]]+=np.clip(base-fw,0,1)
    return W
def hand(m,target,h=.0017):
    F=Field((min(.672*m,.90*m),1.375,-.055),(max(.672*m,.90*m),1.455,.100),h)
    F.u(F.cone((.66*m,1.425,0),(.735*m,1.425,0),.0245,.0255,(1,.82,1.08)))
    for n,(x,z,L,r,a) in FING.items():
        F.u(F.cone((.735*m,1.425,z*.62),((x-.002)*m,1.4255,z),.0155,.0122,(1,.82,1)),.013)
    F.u(F.ell((.762*m,1.417,.0),(.036,.0115,.034)),.014)
    F.u(F.ell((.748*m,1.413,.026),(.030,.013,.015)),.014)
    for n,(x,z,L,r,a) in FING.items():
        c,s_=np.cos(a),np.sin(a);P=lambda t,dy=0:((x+L*t*c)*m,1.425+dy,z+L*t*s_)
        F.u(F.cone(P(-.05),P(.47,-.001),r*1.08,r*.95),.006);F.u(F.cone(P(.47,-.001),P(.75,-.003),r*.96,r*.86),.004);F.u(F.cone(P(.75,-.003),P(.96,-.005),r*.88,r*.74),.004)
        F.u(F.ell(P(.47,.0022),(r*.95,r*.80,r*.92)),.005);F.u(F.ell(P(0,.003),(r*1.1,r*.85,r*1.0)),.006)
        F.sub(F.ell(P(.93,r*.86-.004),(r*.85,r*.22,r*.62)),.0012)
    F.u(F.cone((.735*m,1.417,.030),(.772*m,1.409,.060),.0135,.0108),.014);F.u(F.cone((.772*m,1.409,.060),(.806*m,1.400,.082),.0106,.0082),.005)
    v,n,t=F.mesh(target);k=v[t].mean(1)[:,0]*m>.6985;return v,n,t[k]
def write(name,parts):
    V=[];N=[];T=[];W=[];groups=[];o=0;ti=0
    for gname,v,n,t,w in parts:
        used=np.unique(t);mp=np.zeros(len(v),int);mp[used]=np.arange(len(used));v,n,w,t=v[used],n[used],w[used],mp[t]
        V.append(v);N.append(n);W.append(w);T.append(t+o);groups.append([gname,ti,len(t)*3]);o+=len(v);ti+=len(t)*3
    v=np.concatenate(V);n=np.concatenate(N);t=np.concatenate(T);w=np.concatenate(W)
    ix=np.argsort(-w,1)[:,:4];wt=np.take_along_axis(w,ix,1);wt/=wt.sum(1,keepdims=True)+1e-9
    wq=np.round(wt*255).astype(int);wq[:,0]+=255-wq.sum(1)
    nq=np.zeros((len(v),4),np.int8);nq[:,:3]=np.round(n*127)
    head=json.dumps({'verts':len(v),'tris':len(t),'groups':groups,'bones':[[b,BONES.index(PAR[b]) if b in PAR else -1,*[round(float(c),4) for c in J[b]]] for b in BONES]}).encode()
    head+=b' '*((4-(len(head)+4)%4)%4)
    pq=np.zeros((len(v),4),'<i2');pq[:,:3]=np.round(v*16000)
    assert len(v)<65536
    open(f'public/models/{name}.bin','wb').write(struct.pack('<I',len(head))+head+pq.tobytes()+nq.tobytes()+ix.astype(np.uint8).tobytes()+wq.astype(np.uint8).tobytes()+t.astype('<u2').tobytes())
    print(name,len(v),len(t))
    return v,n,t
def body_diver():
    F=Field((-.74,-.01,-.19),(.74,1.83,.19),.0052)
    torso(F)
    for m in(1,-1):arm(F,m);legs(F,m);foot(F,m,.004)
    F.u(F.cone((0,1.42,-.014),(0,1.60,-.002),.066,.058),.05)
    # hood shell with a raised rim round the face opening
    H=Field((-.74,-.01,-.19),(.74,1.80,.19),.0052) if False else None
    skull=np.minimum(F.ell((0,1.675,-.010),(.0850,.108,.104)),9)
    G=F.d.copy();F.d=skull;F.u(F.ell((0,1.602,.022),(.067,.074,.068)),.05)
    oval=((F.x/.053)**2+((F.y-1.640)/.066)**2);hood=np.maximum(F.d,(1-oval)*.03*(F.z>.02));F.d=G;F.u(hood.astype(f),.035)
    v,n,t=F.mesh(15000)
    # drop the end caps hidden inside the cuffs
    k=np.abs(v[t].mean(1)[:,0])<.728;return v,n,t[k]
def headskin(target=5200,hair=False):
    F=Field((-.10,1.50,-.12),(.10,1.80,.13),.0026);face(F)
    if hair:
        F.u(F.cone((0,1.46,-.012),(0,1.60,-.004),.054,.052),.03)
        for m in(1,-1):F.u(F.ell((.077*m,1.655,-.008),(.009,.029,.018)),.008)
    v,n,t=F.mesh(target)
    if not hair:
        c=v[t].mean(1);t=t[(c[:,2]>.018)&((c[:,0]/.060)**2+((c[:,1]-1.640)/.073)**2<1)]
    return v,n,t
def rigid(v,b):
    W=np.zeros((len(v),len(BONES)),f);W[:,BONES.index(b)]=1;return W
def crew():
    F=Field((-.74,-.01,-.20),(.74,1.62,.20),.0062);torso(F,cloth=True)
    for m in(1,-1):
        arm(F,m);legs(F,m);foot(F,m,.008)
        F.u(F.cone((.18*m,1.42,-.006),(.37*m,1.420,-.01),.066,.060),.012)       # sleeve
        F.u(F.cone((.085*m,.90,-.004),(.10*m,.56,.008),.098,.084),.02)           # shorts
    F.u(F.cone((0,1.40,-.014),(0,1.452,-.008),.066,.060),.03)
    v,n,t=F.mesh(6500);k=np.abs(v[t].mean(1)[:,0])<.728;return v,n,t[k]
if __name__=='__main__':
    hands={m:hand(m,3000) for m in(1,-1)}
    v,n,t=body_diver();h=headskin()
    parts=[('suit',v,n,t,weights(v)),('face',*h,rigid(h[0],'head'))]
    for m,s in((1,'L'),(-1,'R')):parts.append(('hands',*hands[m],handweights(hands[m][0],s,m)))
    write('diver',parts)
    v,n,t=crew();h=headskin(3000,True);W=weights(h[0])
    parts=[('cloth',v,n,t,weights(v)),('face',*h,W)]
    for m,s in((1,'L'),(-1,'R')):
        q=hand(m,700,.003);parts.append(('hands',*q,handweights(q[0],s,m)))
    write('crew',parts)
