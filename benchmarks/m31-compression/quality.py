import itertools, json
from pathlib import Path
import numpy as np
from PIL import Image
from encode import OUT, PLATES, ROOT
from PIL import ImageFilter
from math import cos,pi
names=['original','lossless','hybrid','control3','avif65','avif45','webp82','residual1','residual8']
overviewRA,dec=10.685,41.269
west=(overviewRA-6/cos(dec*pi/180))%360
coords=[(overviewRA,dec,3.2),(west,dec,12.8832),(11.0447921,41.534378,.05),(overviewRA,dec,12.8832),(0,45,2*np.tan(16*pi/180)*180/pi*3600/1536)]
sites=PLATES+['offline-sky/ring-6-0.jpg']
sources={r[0]:r[1:4] for f in json.loads((ROOT/'data/standalone/gaia-dr3-fields.json').read_bytes()) for r in f['rows']}
starrows=np.array(list(sources.values())); radec=np.deg2rad(starrows[:,:2])
lum=lambda a: np.uint8(np.rint(a[:,:,0]*.2126+a[:,:,1]*.7152+a[:,:,2]*.0722))
def luma_high(l):
    low=np.asarray(Image.fromarray(l).filter(ImageFilter.GaussianBlur(1.5)),dtype='float32')
    return l-low
def peakmask(l):
    p=np.pad(l,1,mode='edge')
    m=np.ones(l.shape,bool)
    for dy,dx in itertools.product(range(3),repeat=2):
        if (dy,dx)!=(1,1):m &= l>p[dy:dy+l.shape[0],dx:dx+l.shape[1]]
    m[:6]=m[-6:]=False;m[:,:6]=m[:,-6:]=False
    return m
def contrast(l,x,y):
    b=l[y-4:y+5,x-4:x+5].astype(float)
    return l[y,x]-np.median(np.r_[b[0],b[-1],b[1:-1,0],b[1:-1,-1]])
def xy(l,x,y):
    yy,xx=np.unravel_index(l[y-1:y+2,x-1:x+2].argmax(),(3,3))
    return x+int(xx)-1,y+int(yy)-1
def anchor(l,x,y):
    a=l[y-2:y+3,x-2:x+3].astype(float)
    b=a-np.median(np.r_[a[0],a[-1],a[1:-1,0],a[1:-1,-1]])
    b=np.maximum(0,b);s=b.sum()
    if not s:return (x,y)
    r=np.arange(-2,3)
    return (x+np.dot(b.sum(0),r)/s,y+np.dot(b.sum(1),r)/s)
def valley(l,x,y,u,v):
    m=max(abs(u-x),abs(v-y))
    xx=np.rint(np.linspace(x,u,m+1)).astype(int);yy=np.rint(np.linspace(y,v,m+1)).astype(int)
    return float(min(l[y,x],l[v,u]))-float(l[yy[1:-1],xx[1:-1]].min())
def make_refs(l,num,alpha):
    rng=np.random.default_rng(271+num);m=peakmask(l)&(alpha>=250)
    ys,xs=np.where(m); samp=rng.permutation(len(xs))
    faint=[];pairs=[]
    for i in samp:
        x,y=int(xs[i]),int(ys[i]);c=contrast(l,x,y)
        if len(faint)<1200 and 7<=c<=24:faint.append((x,y,c))
        if len(pairs)<500 and c>=12 and min(x,y,l.shape[1]-1-x,l.shape[0]-1-y)>12:
            for dy,dx in zip(*np.where(m[y-7:y+8,x-7:x+8])):
                a,b=int(dx)-7,int(dy)-7
                if not (b>0 or b==0 and a>0) or not 9<=a*a+b*b<=49:continue
                u,v=x+a,y+b
                if contrast(l,u,v)>=12 and valley(l,x,y,u,v)>=6:
                    pairs.append((x,y,u,v));break
        if len(faint)>=1200 and len(pairs)>=500:break
    ra,de,scale=coords[num];a,d=np.deg2rad([ra,de]);dr=radec[:,0]-a
    si,co=np.sin(radec[:,1]),np.cos(radec[:,1])
    depth=np.sin(d)*si+np.cos(d)*co*np.cos(dr)
    fx=l.shape[1]/2-.5-co*np.sin(dr)/depth/(scale*pi/648000)
    fy=l.shape[0]/2-.5-(np.cos(d)*si-np.sin(d)*co*np.cos(dr))/depth/(scale*pi/648000)
    good=(depth>0)&(fx>7)&(fx<l.shape[1]-8)&(fy>7)&(fy<l.shape[0]-8)
    catalogue={}
    for xx,yy,mag in zip(fx[good],fy[good],starrows[good,2]):
        x,y=int(round(xx)),int(round(yy));q=l[y-2:y+3,x-2:x+3]
        dy,dx=np.unravel_index(q.argmax(),q.shape);x+=int(dx)-2;y+=int(dy)-2
        if (x-xx)**2+(y-yy)**2<=4 and m[y,x] and contrast(l,x,y)>=10:
            dist=(x-xx)**2+(y-yy)**2
            if (x,y) not in catalogue or dist<catalogue[x,y][2]:catalogue[x,y]=(anchor(l,x,y),mag,dist)
    return faint,pairs,catalogue
def detected(l,x,y,threshold):
    u,v=xy(l,x,y);n=l[v-1:v+2,u-1:u+2]
    return (int(n.max())==l[v,u] and contrast(l,u,v)>=threshold),u,v
def main():
 result={}
 for num,name in enumerate(sites):
    def raster(k):return np.array(Image.open(OUT/'raster'/k/(Path(name).name+'.png')).convert('RGBA'))
    rgb=raster('original');l=lum(rgb);hp=luma_high(l);mask=rgb[:,:,3]>=250
    faint,pairs,cat=make_refs(l,num,rgb[:,:,3]);rows={}
    for k in names:
        arr=raster(k);t=lum(arr);other=luma_high(t)
        # Normalized high-frequency error uses the source structure energy as denominator.
        mse=float(np.mean((rgb[:,:,:3][mask].astype('float32')-arr[:,:,:3][mask])**2))
        f=sum(bool(detected(t,x,y,max(4,c*.5))[0]) for x,y,c in faint)
        p=0
        for x,y,u,v in pairs:
            ok,a,b=detected(t,x,y,6);ok2,c,d=detected(t,u,v,6)
            if ok and ok2 and max(abs(a-c),abs(b-d))>=2 and valley(t,a,b,c,d)>=3:p+=1
        shifts=[]; lost=0; faintGaia=[]
        cut=float(np.median([v[1] for v in cat.values()])) if cat else None
        for (x,y),(ref,mag,dist) in cat.items():
            ok,a,b=detected(t,x,y,5)
            if mag>=cut:faintGaia.append(bool(ok))
            if ok:
                cent=anchor(t,a,b);shifts.append(float(np.hypot(cent[0]-ref[0],cent[1]-ref[1])))
            else:lost+=1
        rows[k]=dict(rgbaByteExact=bool(np.array_equal(rgb,arr)),maxRGBError=int(np.abs(rgb[:,:,:3].astype('int16')-arr[:,:,:3]).max()),PSNRdB=round(-10*np.log10(mse/255**2),2) if mse else None,
            highFrequencyRelativeRMSE=round(float(np.sqrt(np.mean((hp[mask]-other[mask])**2)/np.mean(hp[mask]**2))),4),
            faintPeaks=[f,len(faint)],closePairs=[p,len(pairs)],gaiaMatches=len(cat),fainterGaiaMagnitudeCutoff=round(cut,2) if cut is not None else None,fainterGaiaRetained=[sum(faintGaia),len(faintGaia)],gaiaRetained=len(shifts),medianGaiaCentroidShiftPx=round(float(np.median(shifts)),4) if shifts else None,
            p95GaiaCentroidShiftPx=round(float(np.percentile(shifts,95)),4) if shifts else None)
    result[name]=rows
    print(name,len(faint),len(pairs),len(cat),flush=True)
 (OUT/'quality.json').write_text(json.dumps(result,indent=2))
if __name__=='__main__':main()
