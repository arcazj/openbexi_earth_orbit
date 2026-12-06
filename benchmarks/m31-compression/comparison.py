from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from encode import OUT, PLATES

fields=PLATES[:3]
fieldnames=["M31 core","Western overlap","Hubble PHAT disk"]
w=184;gap=12;left=150;top=38
sheet=Image.new('RGB',(left+4*(w+gap),top+3*(w+gap)),(246,247,249))
draw=ImageDraw.Draw(sheet);font=ImageFont.load_default(size=15)
for j,title in enumerate(['Original','Preserve Andromeda','Smallest AVIF','AVIF error x6']):draw.text((left+j*(w+gap),10),title,font=font,fill='black')
for i,field in enumerate(fields[:3]):
    draw.text((4,top+i*(w+gap)+8),fieldnames[i],font=font,fill='black')
    for j,k in enumerate(['original','hybrid','avif45','avif45']):
        im=Image.open(OUT/'raster'/k/(Path(field).name+'.png')).convert('RGB');cx,cy=im.width//2,im.height//2
        if i==0:cx+=135
        im=im.crop((cx-46,cy-46,cx+46,cy+46))
        if j==0:ref=np.asarray(im).astype('int16')
        if j==3:im=Image.fromarray(np.uint8(np.minimum(255,6*np.abs(np.asarray(im).astype('int16')-ref))))
        sheet.paste(im.resize((w,w),Image.Resampling.NEAREST),(left+j*(w+gap),top+i*(w+gap)))
sheet.save(OUT/'comparison.png')
print('Wrote', OUT/'comparison.png')
