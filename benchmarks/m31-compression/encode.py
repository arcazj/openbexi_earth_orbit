from pathlib import Path
import io,base64,re,concurrent.futures
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'artifacts/m31-compression'
OUT.mkdir(parents=True,exist_ok=True)
HTML=(ROOT/'M31-standalone.html').read_bytes()
IMAGES=re.compile(rb'(<script type="application/octet-stream" id="survey/([^"]+)">)data:image/(\w+);base64,([A-Za-z0-9+/=]+)(</script>)')
PLATES=['m31/dss2-inner.jpg','offline-sky/andromeda-1-0.jpg','m31/phat-disk-stars.webp','m31/dss2-overview.jpg']
SETTINGS={'avif45':('AVIF',45),'avif65':('AVIF',65),'webp82':('WEBP',82)}
def file(key,name):return OUT/'encoded'/key/(name+'.bin')
def encode(name):
    orig=ROOT/'textures'/name
    im=Image.open(orig)
    for key,(fmt,q) in SETTINGS.items():
        dest=file(key,name)
        dest.parent.mkdir(parents=True,exist_ok=True)
        opts=dict(quality=q)
        if fmt=='AVIF':opts.update(speed=6,max_threads=1,subsampling='4:4:4',range='full')
        else:opts.update(method=6,exact=True)
        temp=io.BytesIO()
        im.save(temp,fmt,**opts)
        # Keep the original whenever transcoding only increases size.
        dest.write_bytes(min([orig.read_bytes(),temp.getvalue()],key=len))
def info():
    imgs=list(IMAGES.finditer(HTML))
    cats=re.findall(rb'"(H4sI[A-Za-z0-9+/=]+)"',HTML)
    ib=sum(len(base64.b64decode(m[4])) for m in imgs)
    it=sum(len(m[4]) for m in imgs)
    cb=sum(len(base64.b64decode(c)) for c in cats)
    ct=sum(map(len,cats))
    return dict(total=len(HTML),imageCount=len(imgs),imageBytes=ib,imageBase64Overhead=it-ib,compressedCatalogueBytes=cb,catalogueBase64Overhead=ct-cb,viewerMarkupAndOtherData=len(HTML)-it-ct)
if __name__=='__main__':
    print(info(),flush=True)
    names=[m[2].decode() for m in IMAGES.finditer(HTML)]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for i,_ in enumerate(pool.map(encode,names),1):
            if i%10==0: print(i,'of',len(names),flush=True)
