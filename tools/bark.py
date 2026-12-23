from PIL import Image,ImageOps
from pathlib import Path
import json
sheet=Image.new('RGB',(1536,1536))
for j,key in enumerate(['trunk_a_diff','trunk_b_diff','trunk_c_diff','Diffuse']):
 ident='fir_tree_01' if j<3 else 'tree_small_02'
 files=json.loads(Path('raw/poly/'+ident+'.assets').read_text())
 t=Image.open(files[key]).convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
 sheet.paste(t,(j%2*768,j//2*768))
sheet.save('public/art/bark.jpg',quality=90,optimize=True)
sheet.resize((512,512)).save('reports/bark.jpg',quality=90)
