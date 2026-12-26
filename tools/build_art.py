"""Converts the supplied ONE BREATH artwork into web assets. Usage: python3 tools/build_art.py <logo.png>"""
import sys, numpy as np
from PIL import Image, ImageDraw
im=Image.open(sys.argv[1]).convert('RGBA'); a=np.array(im)
al=a[...,3].astype(float); al=np.clip((al-60)/160,0,1)*255; a[...,3]=al.astype('uint8')
im=Image.fromarray(a); im=im.crop(im.getchannel('A').point(lambda v:255 if v>100 else 0).getbbox())
print(im.size); im.resize((1200,int(1200*im.height/im.width)),Image.LANCZOS).save('public/art/logo.webp',quality=90,method=6)
k=Image.open('public/art/keyart.webp').convert('RGB')
c=k.crop((1240-330,150,1240+330,810))
for s in (512,192,180): c.resize((s,s),Image.LANCZOS).save(f'public/art/icon-{s}.png')
Image.open('public/art/title.webp').resize((1200,675),Image.LANCZOS).save('public/art/og.jpg',quality=85)
