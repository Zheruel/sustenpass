"""Private, same-camera design reviews. The reference material stays out of dist."""
from pathlib import Path
import cv2,numpy as np,sys,json
from scipy.spatial import cKDTree
out=Path('reports/comparisons')
# Independent silhouette checks at the feature-rich edges of the real car.
# Pixel pairs on the photos at 1250 px width. Tyre contact, shadow and light
# transitions and the thin swan-neck mounts have an uncertainty of a few px.
check={
 2: [(121,585),(134,569),(150,554),(145,520),(157,514),(202,519),(225,516),(282,496),
 (327,479),(387,463),(450,445),(521,433),(585,429),(645,431),(700,444),(752,467),
 (805,492),(852,516),(889,518),(945,524),(974,529),(1003,542),(1041,547),
 (1075,558),(1101,575),(1134,593),(1165,618),(1171,628),(1170,646),(1165,664),(1166,689),(1173,698),
 (1152,707),(1110,714),(1064,713),(1039,712),(1009,736),(977,746),(958,746),(924,734),
 (878,723),(811,718),(694,717),(574,717),(469,722),(431,727),(400,747),(366,752),(344,750),
 (307,731),(265,715),(205,709),(151,700),(133,685),(119,654),(126,625),(122,598),
 (139,475),(162,469),(189,457),(241,456),(258,463),(280,489),(219,508),(185,505),(161,495)],
 123:[(111,392),(132,372),(171,353),(214,334),(252,317),(282,305),(339,299),(400,291),
 (442,290),(506,261),(568,233),(609,214),(652,203),(709,200),(781,205),(866,219),(926,235),
 (985,253),(1042,271),(1070,240),(1085,236),(1142,238),(1153,253),(1185,253),
 (1151,268),(1114,281),(1072,281),(1144,303),(1175,298),(1173,309),(1160,319),
 (1175,330),(1177,343),(1200,365),(1198,377),(1183,396),(1191,426),
 (1199,436),(1187,462),(1163,481),(1097,488),(1046,489),(1014,489),(980,513),(946,518),
 (900,507),(850,489),(746,486),(615,484),(458,479),(415,484),(374,507),(352,508),(309,498),
 (278,476),(250,477),(172,474),(112,469),(133,452),(127,422),(111,414)],
 3:[(628,160),(568,160),(508,163),(437,171),(409,187),(393,205),(373,239),(351,274),
 (330,308),(306,307),(305,272),(293,263),(258,270),(237,285),(243,301),(273,311),
 (252,323),(223,344),(198,366),(188,400),(183,437),(181,474),(183,513),
 (185,577),(181,637),(175,669),(177,678),(213,689),(295,696),(406,700),(627,706)],
 38:[(624,357),(562,359),(493,364),(476,359),(404,376),(405,414),(420,394),(458,392),
 (444,425),(425,442),(395,446),(378,455),(357,478),(350,495),(347,531),(343,584),
 (341,627),(344,681),(355,708),(396,710),(436,708),(456,675),(506,681),(585,681)],
 34:[(560,283),(490,286),(444,292),(424,301),(412,317),(394,351),(373,348),(342,362),
 (358,376),(384,376),(369,391),(337,399),(310,414),(295,432),(290,461),
 (288,513),(290,573),(295,615),(305,628),(360,633),(531,631),(745,635),(795,632),(803,599),
 (806,558),(805,490),(804,449),(790,421),(764,407),(731,393),(750,378),(786,380),(795,364),
 (759,351),(726,355),(710,322),(695,299),(674,290),(620,286)],
 8:[(99,468),(103,404),(121,382),(151,341),(177,330),(224,327),(265,327),(300,322),
 (332,316),(357,309),(401,275),(449,255),(502,245),(565,242),(623,245),(688,252),(744,265),
 (809,294),(836,293),(884,297),(948,290),(992,293),(1020,302),(1018,318),(975,330),
 (954,354),(1003,357),(994,380),(1000,391),(1021,403),(1032,419),(1028,446),(1036,485),
 (1024,516),(988,531),(903,542),(789,548),(728,551),(685,568),(640,580),(590,561),
 (554,532),(421,515),(264,496),(219,515),(181,514),(148,478)],
 90:[(329,498),(343,564),(385,632),(448,629),(491,635),(528,638),(571,625),(639,597),
 (717,575),(766,586),(800,547),(852,536),(919,525),(962,506),(1007,476),(1025,447),(1041,410),
 (1031,353),(1012,296),(947,241),(881,238),(835,247),(766,280),(729,289),(686,270),
 (700,291),(618,317),(552,338),(510,339),(440,356),(373,401),(334,417),(328,446)]
}
check[3]+= [(1257-x,y+3) for x,y in check[3][1:]]
check[38]+= [(1246-x,y+1) for x,y in check[38][1:]]
def compare(n,r='current'):
 d=out/r
 cfg=views[str(n)]
 w,h=cfg['size']
 im=cv2.imread(f'raw/refhi/{n}.jpg')
 mask=cv2.imread(str(d/f'mask-{n}.png'),0)>125
 car=cv2.imread(str(d/f'render-{n}.jpg'))
 im=cv2.resize(im,(w*2,h*2),interpolation=cv2.INTER_LANCZOS4)
 cont=cv2.findContours(mask.astype('uint8'),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)[0]
 edge=im.copy()
 cv2.drawContours(edge,cont,-1,(247,222,10),3,cv2.LINE_AA)
 xy=np.array(list(cfg['observations'].values()))[:,0,:]*2
 x,y,X,Y=cv2.boundingRect(np.vstack((np.vstack(cont)[:,0,:],xy)).astype('int32'))
 m=52
 a,b,c,e=max(0,x-m),max(0,y-m),min(2*w,x+X+m),min(2*h,y+Y+m)
 ps=check.get(n,[])
 stats={}
 if ps:
  tree=cKDTree(np.vstack(cont)[:,0,:]*.5)
  delta,pt=tree.query(ps)
  stats={'count':len(ps),'medianPx':round(float(np.median(delta)),2),'p90Px':round(float(np.percentile(delta,90)),2),'meanPx':round(float(delta.mean()),2),'maxPx':round(float(delta.max()),2)}
  print(n,stats,'outliers',[(ps[i],round(delta[i]))for i in delta.argsort()[-5:]])
  for p,dist,j in zip(ps,delta,pt):
   xy=np.round(np.array(p)*2).astype(int)
   p2=np.round(tree.data[j]*2).astype(int)
   if dist>=4:
    cv2.line(edge,tuple(xy),tuple(p2),(55,68,251),2,cv2.LINE_AA)
   cv2.circle(edge,tuple(xy),3,(76,231,247),-1,cv2.LINE_AA)
 panels=[im[b:e,a:c],car[b:e,a:c],edge[b:e,a:c]]
 titles=['PORSCHE   /   Press photograph   %03d'%n,'SUSTEN   /   '+r+'     %.1f deg vertical'%cfg['fov'],'REGISTER   /   Cyan model outline   +   gold reference points']
 wd=max(900,min(1780,c-a));ht=round((e-b)*wd/(c-a))
 tile=ht+40
 page=np.full((tile*3,wd,3),(34,30,26),dtype='uint8')
 for i,(pic,title)in enumerate(zip(panels,titles)):
  y=i*tile
  cv2.putText(page,title,(15,y+27),cv2.FONT_HERSHEY_DUPLEX,.61,(233,229,226),1,cv2.LINE_AA)
  page[y+40:y+tile]=cv2.resize(pic,(wd,ht),interpolation=cv2.INTER_AREA)
 cv2.imwrite(str(d/f'comparison-{n}.jpg'),page,[1,94])
 return stats
if __name__=='__main__':
 views=json.loads((out/'measurements.json').read_text())['views']
 revision=sys.argv[1] if len(sys.argv)>1 else 'current'
 results={}
 for f in (out/revision).glob('render-*.jpg'):
  n=int(f.stem.split('-')[1])
  results[n]=compare(n,revision)
 (out/revision/'errors.json').write_text(json.dumps(results,indent=2))

