import json, re
from encode import HTML, IMAGES, OUT, SETTINGS, info
import gzip,hashlib
s=info()
mod=re.search(rb'<script type="module">([\s\S]*?)</script>',HTML).group(1)
s['moduleExcluding13StarTableStrings']=len(mod)-s['compressedCatalogueBytes']-s['catalogueBase64Overhead']
s['markupStylesLicencesAndDataURLHeaders']=s['viewerMarkupAndOtherData']-s['moduleExcluding13StarTableStrings']
summary={}
for k in ['lossless','hybrid','control3',*SETTINGS,'residual1','residual8']:
    data=(OUT/(k+'.html')).read_bytes();raw=data.split(b'type="application/octet-stream">',1)[1].split(b'</script>',1)[0]
    raw=raw.replace(b'\xff\1',b'\0').replace(b'\xff\2',b'\r').replace(b'\xff\3',b'<').replace(b'\xff\4',b'\xff')
    h=gzip.decompress(raw)
    osrc={m[2]:m[4] for m in IMAGES.finditer(HTML)}
    imgs={m[2]:m[4] for m in IMAGES.finditer(h)}
    assert set(osrc)==set(imgs) and len(imgs)==109
    identical=sum(osrc[n]==v for n,v in imgs.items())
    if k=='lossless':assert h==HTML
    if k=='hybrid':assert all(imgs[n]==osrc[n] for n in imgs if not n.startswith((b'dss-sky/sky-',b'offline-sky/ring-')))
    summary[k]=dict(originalEncodedImagesUntouched=identical,images=len(imgs),allHTMLBytesIdentical=h==HTML,innerSha256=hashlib.sha256(h).hexdigest())
print(s,summary['hybrid'])
(OUT/'inventory.json').write_text(json.dumps(dict(original=s,checks=summary),indent=2))
