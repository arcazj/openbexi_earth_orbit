from PIL import Image
from encode import OUT
for p in sorted(OUT.glob('residual*-*.png')):
    im=Image.open(p).convert('RGB')
    im.save(p.with_suffix('.webp'),'WEBP',lossless=True,method=6,exact=True)
    print(p.name,p.with_suffix('.webp').stat().st_size,flush=True)
