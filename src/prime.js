import {Scene,Mesh,ShaderMaterial} from 'three'

/** The car first writes its depth alone. Its paint is the most expensive
 * shader of the game and a million small triangles lie behind each other, from
 * the wing to the seats. After this only what can be seen gets painted, and the
 * picture stays the same. */
export function primer(vehicle){
 const scene=new Scene(),pairs=[],cache=new Map()
 scene.matrixWorldAutoUpdate=false
 const depth=mat=>{
  let m=cache.get(mat);if(m)return m
  // Grilles, brake lettering and the legends in the cabin have holes.
  const at='gl_Position=projectionMatrix*eye;',vertexShader=mat.vertexShader.replace(at,'if(abs(kind-8.)<.5||abs(kind-23.)<.5||abs(kind-33.)<.5)gl_Position=vec4(3.,3.,3.,1.);else '+at)
  if(vertexShader===mat.vertexShader)return
  // A few steps deeper, so that rounding never hides the surface itself.
  m=new ShaderMaterial({uniforms:mat.uniforms,vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:mat.side,colorWrite:false,polygonOffset:true,polygonOffsetFactor:.25,polygonOffsetUnits:4})
  cache.set(mat,m);return m
 }
 vehicle.traverse(source=>{
  if(!source.isMesh||source.material.transparent||!source.material.defines?.PLAYER_BODY||!source.layers.isEnabled(0))return
  const material=depth(source.material);if(!material)return
  const mesh=new Mesh(source.geometry,material)
  mesh.matrixAutoUpdate=false;mesh.matrixWorld=source.matrixWorld;mesh.frustumCulled=source.frustumCulled
  scene.children.push(mesh);pairs.push({source,mesh,plain:material,grouped:[material]})
 })
 const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
 return (renderer,camera)=>{
  // The cabin may be cut into the ranges in view: use the same ones.
  for(const {source,mesh,plain,grouped} of pairs){
   mesh.visible=source.layers.isEnabled(0)&&shown(source);mesh.geometry=source.geometry
   mesh.material=Array.isArray(source.material)?grouped:plain
  }
  renderer.render(scene,camera)
 }
}
