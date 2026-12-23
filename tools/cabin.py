"""Paired images for visual inspection. These are kept outside the distribution."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys
dir=Path('reports/comparisons')/sys.argv[1]
for n in [19,98]:
 p=dir/('render-'+str(n)+'.jpg')
 if not p.exists():continue
 photo=Image.open('raw/refhi/'+str(n)+'.jpg').convert('RGB')
 game=Image.open(p).convert('RGB')
 w,h=game.size
 cropped=Image.new('RGB',(w,h*2+16),(25,28,30))
 cropped.paste(photo.resize((w,h),Image.Resampling.LANCZOS))
 cropped.paste(game,(0,h+16))
 cropped.save(dir/('comparison-'+str(n)+'.jpg'),quality=94)

