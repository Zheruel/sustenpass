/** What is carved, cast and painted along the road, drawn once at load into
 * the picture that the flag shares. Texts as they stand on the real ones
 * (Inventar historischer Verkehrswege der Schweiz, BE 1508). */
const N=1024
/** Kilometres from Innertkirchen that still fall on open road. */
export const KILOMETRES=[12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27]
/** The stone with 12. The one with 24 stands at the tunnel with the open roof. */
export const FIRST=358
function shield(c,x,y,w,h,fill){
 c.save();c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h*.55);c.quadraticCurveTo(x+w,y+h*.9,x+w/2,y+h);c.quadraticCurveTo(x,y+h*.9,x,y+h*.55);c.closePath()
 c.fillStyle=fill;c.fill();c.lineWidth=w*.035;c.strokeStyle='#1b1712';c.stroke();c.clip()
}
const poly=(c,p,x,y,k,fill)=>{c.fillStyle=fill;c.beginPath();p.forEach(([a,b],i)=>i?c.lineTo(x+a*k,y+b*k):c.moveTo(x+a*k,y+b*k));c.closePath();c.fill()}
function bern(c,x,y,w,h){
 shield(c,x,y,w,h,'#c4161a');c.save();c.translate(x+w*.5,y+h*.47);c.rotate(-.72)
 c.fillStyle='#e8b80e';c.fillRect(-w,-h*.2,w*2,h*.4)
 // The bear walks up the bend.
 c.fillStyle='#12100e';c.beginPath();c.ellipse(-w*.03,-h*.015,w*.29,h*.085,0,0,7);c.fill()
 c.beginPath();c.ellipse(w*.30,-h*.055,w*.115,h*.062,-.15,0,7);c.fill();c.beginPath();c.ellipse(w*.40,-h*.035,w*.07,h*.03,.1,0,7);c.fill()
 c.beginPath();c.arc(w*.25,-h*.115,w*.035,0,7);c.fill()
 for(const [a,b] of [[-.27,-.10],[-.13,.02],[.13,.09],[.22,.20]]){c.lineWidth=w*.075;c.strokeStyle='#12100e';c.lineCap='round';c.beginPath();c.moveTo(a*w,h*.03);c.lineTo((a+b*.35)*w,h*.155);c.stroke()}
 c.fillStyle='#d32018';c.fillRect(w*.43,-h*.02,w*.07,h*.02);c.restore();c.restore()
}
function uri(c,x,y,w,h){
 shield(c,x,y,w,h,'#e9bd12');const k=w,X=x+w*.5,Y=y+h*.42
 c.strokeStyle='#14110f';c.lineCap='round'
 for(const s of [-1,1]){c.lineWidth=k*.085;c.beginPath();c.moveTo(X+s*k*.14,Y-k*.16);c.quadraticCurveTo(X+s*k*.40,Y-k*.16,X+s*k*.33,Y-k*.40);c.stroke()
  poly(c,[[s*.17,-.10],[s*.38,-.09],[s*.33,.03],[s*.18,.02]],X,Y,k,'#14110f')}
 poly(c,[[-.19,-.20],[.19,-.20],[.20,.02],[.12,.24],[.13,.36],[.08,.43],[-.08,.43],[-.13,.36],[-.12,.24],[-.20,.02]],X,Y,k,'#14110f')
 for(const s of [-1,1]){c.fillStyle='#d8d2c4';c.beginPath();c.ellipse(X+s*k*.105,Y-k*.02,k*.026,k*.019,0,0,7);c.fill()}
 c.fillStyle='#c4161a';c.fillRect(X-k*.045,Y+k*.37,k*.09,k*.07)
 c.lineWidth=k*.035;c.strokeStyle='#c4161a';c.beginPath();c.arc(X,Y+k*.45,k*.095,0,7);c.stroke();c.restore()
}
/** Letters with a set width, so that a line fills its plate. */
function line(c,text,x,y,wide,size,font,weight='700'){
 c.font=`${weight} ${size}px ${font}`;const w=c.measureText(text).width
 c.save();c.translate(x,y);c.scale(Math.min(1.25,wide/w),1);c.textAlign='center';c.fillText(text,0,0);c.restore()
}
export function inscriptions(c){
 const at={},cell=(name,x,y,w,h)=>{at[name]=[(x+1)/N,1-(y+h-1)/N,(w-2)/N,(h-2)/N]}
 c.textBaseline='middle'
 // The Polish soldiers' plate: raised letters on cast bronze.
 const sans='"Avenir Next","Futura","Gill Sans","Trebuchet MS",Arial,sans-serif'
 c.fillStyle='#4a4a4a';c.fillRect(256,0,512,290);c.strokeStyle='#a9a9a9';c.lineWidth=5;c.strokeRect(262,6,500,278)
 c.fillStyle='#f2f2f2'
 ;['TU ŻOŁNIERZ POLSKI TĘSKNIŁ ZA OJ-','CZYZNĄ·BŁOGOSŁAW BOŻE SZWAJ-','CARII TO KRAJ WOLNOŚCI·BŁOGO-','SŁAW POLSCE TO KRAJ CIERPIEŃ','ZA WOLNOŚĆ.'].forEach((s,i)=>line(c,s,512,27+i*18.5,i===4?160:430,17,sans,'800'))
 ;['ICI UN SOLDAT POLONAIS PENSA A SA','PATRIE·QUE DIEU BENISSE LA SUISSE','PAYS DE LIBERTE·QUE DIEU BENISSE','LA POLOGNE PAYS DE SOUFFRANCES','POUR LA LIBERTE.'].forEach((s,i)=>line(c,s,512,128+i*18.5,i===4?210:452,17,sans,'800'))
 c.fillStyle='#d0d0d0';c.fillRect(330,218,364,2.5);line(c,'A.D. MCMXL',512,246,170,20,sans,'500')
 const small=(x,draw)=>{shield(c,x,206,58,66,'#6c6c6c');c.fillStyle='#ececec';draw(x+29,236);c.restore()}
 small(272,(x,y)=>{c.fillRect(x-7,y-20,14,40);c.fillRect(x-20,y-7,40,14)})
 small(694,(x,y)=>{c.beginPath();c.ellipse(x,y+2,6,14,0,0,7);c.fill();for(const s of [-1,1])for(let k=0;k<5;k++){c.lineWidth=3;c.strokeStyle='#ececec';c.beginPath();c.moveTo(x+s*4,y-4+k*2);c.lineTo(x+s*(22-k*2.6),y-15+k*8);c.stroke()}c.beginPath();c.arc(x,y-15,5,0,7);c.fill();c.fillRect(x-7,y+14,14,4)})
 cell('plaque',256,0,512,290)
 // Himmelrank: cut into sandstone.
 c.fillStyle='#bdbdbd';c.fillRect(0,790,508,226);c.strokeStyle='#8a8a8a';c.lineWidth=4;c.strokeRect(14,804,480,198)
 c.fillStyle='#2c2c2c';const serif='"Optima","Palatino","Book Antiqua",Georgia,serif'
 line(c,'1938 – 1945',254,842,250,46,serif);line(c,'IN ERNSTER ZEIT',254,900,390,46,serif);line(c,'DEM FRIEDEN GEWEIHT',254,958,440,46,serif)
 cell('himmel',0,790,508,226)
 // The border in the middle of the summit tunnel.
 c.fillStyle='#b9b4a6';c.fillRect(768,0,256,256);c.strokeStyle='#7d786c';c.lineWidth=5;c.strokeRect(776,8,240,240)
 bern(c,792,34,96,116);uri(c,904,34,96,116);c.fillStyle='#2b2822';line(c,'BERN',840,186,76,28,serif);line(c,'URI',952,186,56,28,serif)
 c.fillRect(894,30,4,170);c.font='600 21px '+serif;c.textAlign='center';c.fillText('2224 m ü. M.',896,226)
 cell('arms',768,0,256,256)
 // Kilometre stones.
 KILOMETRES.forEach((k,i)=>{
  const x=(i%8)*128,y=296+(i>>3)*164
  c.fillStyle='#e7e5de';c.fillRect(x,y,128,164);c.fillStyle='#191816';c.textAlign='center'
  c.font='700 74px "Helvetica Neue",Helvetica,Arial,sans-serif';c.fillText(k,x+64,y+68);c.font='700 40px "Helvetica Neue",Helvetica,Arial,sans-serif';c.fillText('km',x+64,y+124);cell('km'+k,x,y,128,164)
 })
 // Boards of the market on the pass, and a fingerpost.
 const board=(name,text,x,y,w,bg,ink,font)=>{c.fillStyle=bg;c.fillRect(x,y,w,64);c.fillStyle=ink;line(c,text,x+w/2,y+34,w*.86,38,font);cell(name,x,y,w,64)}
 const hand='"Georgia","Palatino",serif'
 board('cheese','Alpkäse · Hobelkäse',512,628,320,'#5a3a20','#f0e2c0',hand);board('honey','Honig & Kräuter',512,696,320,'#2f4a2a','#f3e9cf',hand)
 board('bells','Glocken · Souvenirs',512,764,320,'#8b1c1a','#f6efe0',hand);board('sausage','Trockenwurst',512,832,320,'#4b2a1c','#f3dfb8',hand)
 board('hut','Tierberglihütte SAC   3 h 45',512,900,384,'#f2b705','#141311','"Helvetica Neue",Arial,sans-serif')
 return at
}
