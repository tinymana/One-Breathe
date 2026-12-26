"""Generates the tiling textures: caustics (photon-mapped), water normals, rock and sand detail, noise."""
import numpy as np
from PIL import Image
rng=np.random.default_rng(7)
def spectrum(n,lo,hi,p,seed,aniso=0.0):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; kx,ky=np.meshgrid(f,f); k=np.hypot(kx,ky); k[0,0]=1
    amp=np.where((k>=lo)&(k<=hi),k**-p,0)
    if aniso: amp*= (1-aniso)+aniso*(kx/k)**2
    h=np.fft.ifft2(amp*np.exp(2j*np.pi*r.random((n,n)))).real; return h/np.abs(h).std()/1.0
def grad(h,s=1.0): return ((np.roll(h,-1,1)-np.roll(h,1,1))*.5*s,(np.roll(h,-1,0)-np.roll(h,1,0))*.5*s)
def u8(x): return np.clip(x*255+.5,0,255).astype('uint8')
# --- caustics: refract a grid of photons through a wavy surface and splat onto the floor
N=512; S=2048
h=spectrum(N,3,18,1.9,11)
H=np.array(Image.fromarray(np.tile(h,(3,3)).astype('float32')).resize((S*3,S*3),Image.BICUBIC))[S:2*S,S:2*S]
gx,gy=grad(H,S/N)
X,Y=np.meshgrid(np.arange(S),np.arange(S)); best=None
D=30.0
px=(X/S*N-gx*D)%N; py=(Y/S*N-gy*D)%N
ix=px.astype(int); iy=py.astype(int); fx=px-ix; fy=py-iy
acc=np.zeros(N*N)
for ox,oy,w in((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)):
    acc+=np.bincount((((iy+oy)%N)*N+(ix+ox)%N).ravel(),w.ravel(),minlength=N*N)
c=acc.reshape(N,N)/(S*S/N/N); print('caustic',c.min(),c.mean(),c.max())
c=np.clip(c/5.0,0,1)**.75
Image.fromarray(u8(c)).save('public/tex/caustics.webp',quality=88)
# --- water: rg normal, b height
w=spectrum(N,2,60,2.1,5,.35); w=np.sign(w)*np.abs(w)**1.0; gx,gy=grad(w,9.0)
nz=1/np.sqrt(1+gx**2+gy**2)
hh=(w-w.min())/(w.max()-w.min())
Image.fromarray(np.dstack([u8(-gx*nz*.5+.5),u8(-gy*nz*.5+.5),u8(hh)])).save('public/tex/water.webp',quality=95,method=6)
# --- tiling worley
def worley(n,cells,seed):
    r=np.random.default_rng(seed); p=r.random((cells,cells,2)); y,x=np.mgrid[0:n,0:n]/n*cells
    d1=np.full((n,n),9.);d2=d1.copy(); cx=x.astype(int);cy=y.astype(int)
    for i in(-1,0,1):
        for j in(-1,0,1):
            q=p[(cy+j)%cells,(cx+i)%cells]; d=np.hypot(cx+i+q[...,0]-x,cy+j+q[...,1]-y)
            d2=np.where(d<d1,d1,np.minimum(d2,d)); d1=np.minimum(d1,d)
    return d1,d2
def pack(name,h,alb,s):
    h=(h-h.min())/(h.max()-h.min()); gx,gy=grad(h,s); nz=1/np.sqrt(1+gx**2+gy**2)
    alb=(alb-alb.min())/(alb.max()-alb.min())
    Image.fromarray(np.dstack([u8(-gx*nz*.5+.5),u8(-gy*nz*.5+.5),u8(alb)])).save(f'public/tex/{name}.webp',quality=90,method=6)
b=spectrum(N,1,160,1.95,21); rid=-np.abs(spectrum(N,2,90,1.8,22)); d1,d2=worley(N,9,3); e1,e2=worley(N,26,4)
crack=np.minimum(d2-d1,.25)*3; pits=np.minimum(e1,.4)
hr=b*.55+rid*.62+crack*.22+pits*.35
pack('rock',hr,hr*.5+spectrum(N,2,90,1.2,24)*.35+crack*.12,40)
y,x=np.mgrid[0:N,0:N]/N; warp=spectrum(N,1,6,1.6,31)*.035
rip=1-np.abs(np.sin((y*14+warp*14+.0)*np.pi)); hs=rip**1.4+spectrum(N,4,60,1.2,32)*.07+spectrum(N,100,256,.2,33)*.03
pack('sand',hs,hs*.3+spectrum(N,2,250,.9,34)*.4,16)
# coral/encrusting growth: bumpy cells
d1,d2=worley(N,22,41); f1,f2=worley(N,60,42); hc=np.exp(-(d1*1.7)**2)+.35*np.exp(-(f1*1.8)**2)+spectrum(N,2,40,1.6,43)*.12
pack('coral',hc,hc*.7+spectrum(N,2,30,1.3,44)*.4,22)
M=256
Image.fromarray(np.dstack([u8(spectrum(M,1,90,p,s)*.17+.5) for p,s in((1.9,51),(1.7,52),(1.4,53))])).save('public/tex/noise.webp',quality=92,method=6)
