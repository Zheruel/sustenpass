// What the main pass spends on each kind of thing. `hide` leaves out the group:
// the cost of everything it does, minus whatever it was covering.
{const kind=q=>{const d=q.userData,a=q.geometry?.attributes||{},m=[q.material].flat()[0]
 return d.land?'terrain':d.meadow?'meadow':a.driven?'asphalt':a.kind?'car':d.roadStyle!=null?'road':a.shelter&&a.origin?'stands':a.iMood?'forest':a.waterline?'stream':m?.defines?.NEARBY?'branches':q.renderOrder===10?'sky':'rest'}
lab.kind=kind
for(const k of ['terrain','meadow','asphalt','car','road','stands','forest','branches','stream','sky','rest'])lab.variants[k]=lab.hide(q=>kind(q)===k)}
