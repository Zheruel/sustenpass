"""Contact sheet: sheet.py out.jpg cols width img..."""
import sys
from PIL import Image,ImageDraw
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);files=sys.argv[4:]
h=w*9//16;rows=-(-len(files)//cols)
s=Image.new('RGB',(cols*w,rows*h))
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS);ImageDraw.Draw(im).text((8,6),f.split('/')[-1][:-4],fill='yellow')
    s.paste(im,(i%cols*w,i//cols*h))
s.save(out,quality=90)
