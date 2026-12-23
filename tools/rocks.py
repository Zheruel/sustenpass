"""One atlas for scaled and rotated granite, scree and mossy river boulders."""
from PIL import Image
import json
from pathlib import Path
src=Path('raw/poly')
sheet=Image.new('RGB',(2048,2048))
for i,k in enumerate(['rock_moss_set_01','rock_moss_set_02','boulder_01','rock_07']):
 p=json.loads((src/(k+'.assets')).read_text())['Diffuse']
 im=Image.open(p).convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
 sheet.paste(im,(1024*(i%2),1024*(i//2)))
sheet.save('public/art/stones.jpg',quality=90,optimize=True)
sheet.resize((440,440)).save('reports/stones.jpg')

