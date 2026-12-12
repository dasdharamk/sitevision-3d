import * as T from 'three'
import {OrbitControls} from '../vendor/OrbitControls.js'

const $=id=>document.getElementById(id)
const steel=0xa6bed1, white=0xd3e1e9, dark=0x34495e, blue=0x267bc2, gold=0xffad28
const colors={normal:0x32d49b,check:0xffbd41,alarm:0xff606d}
const pi=Math.PI

// Models use local coordinates. Moving a group moves all its parts together.
function part(group,geometry,color,x,y,z){
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,metalness:.27,roughness:.48}))
 mesh.position.set(x,y,z)
 mesh.castShadow=mesh.receiveShadow=true
 group.add(mesh)
 return mesh
}
function box(g,c,x,y,z,w,h,d){
 return part(g,new T.BoxGeometry(w,h,d),c,x,y,z)
}
function cyl(g,c,x,y,z,r,h,axis='y'){
 const m=part(g,new T.CylinderGeometry(r,r,h,32),c,x,y,z)
 if(axis==='x')m.rotation.z=pi/2
 if(axis==='z')m.rotation.x=pi/2
 return m
}
function ring(g,c,x,y,z,r,t){
 const m=part(g,new T.TorusGeometry(r,t,8,48),c,x,y,z)
 m.rotation.x=pi/2
 return m
}
// Clip straight segments before each corner and join them with rounded elbows.
function pipe(g,c,r,points){
 const path=new T.CurvePath()
 const pts=points.map(p=>new T.Vector3(...p))
 let start=pts[0]
 for(let i=1;i<pts.length-1;i++){
   const p=pts[i],end=p.clone().lerp(pts[i-1],Math.min(.4,.32/p.distanceTo(pts[i-1])))
   const next=p.clone().lerp(pts[i+1],Math.min(.4,.32/p.distanceTo(pts[i+1])))
   path.add(new T.LineCurve3(start,end))
   path.add(new T.QuadraticBezierCurve3(end,p,next))
   start=next
 }
 path.add(new T.LineCurve3(start,pts.at(-1)))
 part(g,new T.TubeGeometry(path,64,r,12,false),c,0,0,0)
}
function machine(g,a){
 const lamp=colors[a.status]
 box(g,dark,0,.09,0,3.7,.18,2.55)
 box(g,steel,0,.21,0,3.55,.09,2.42)
 if(a.type==='tank'){
   cyl(g,dark,0,.39,0,1.26,.27)
   cyl(g,white,0,2.05,0,1.16,3.2)
   const dome=part(g,new T.SphereGeometry(1.16,40,20),steel,0,3.6,0)
   dome.scale.y=.28
   for(const y of [.59,1.53,2.59,3.59])ring(g,steel,0,y,0,1.16,.037)
   cyl(g,blue,0,2.89,0,1.17,.29)
   cyl(g,dark,0,3.95,0,.36,.14)
   for(const y of [4.02,4.32])ring(g,gold,0,y,0,1.14,.026)
   for(let j=0;j<12;j++)cyl(g,gold,1.14*Math.sin(j*pi/6),3.96,1.14*Math.cos(j*pi/6),.028,.76)
   for(const x of [-.22,.22])cyl(g,dark,x,2.25,1.2,.036,4)
   for(let j=0;j<13;j++)cyl(g,gold,0,.48+j*.3,1.2,.026,.47,'x')
   pipe(g,steel,.115,[[0,3.96,0],[0,4.6,0],[-1.52,4.6,0],[-1.52,.4,0],[-1.52,.4,-2.2]])
   return 4.65
 }
 if(a.type==='unit'){
   box(g,white,0,1.33,0,3.21,2.1,2)
   for(let i=0;i<10;i++)box(g,dark,0,.62+i*.15,1.01,2.85,.085,.05)
   for(const x of [-.76,.76]){
     cyl(g,dark,x,2.4,0,.63,.08)
     for(let j=1;j<=5;j++)ring(g,steel,x,2.46,0,.11*j,.016)
     cyl(g,steel,x,2.48,0,.15,.08)
   }
   box(g,blue,0,2.24,1.02,3.2,.21,.07)
   return 2.55
 }
 const pump=a.type==='pump',x=pump?.57:0, c=pump?0x148f9d:blue
 box(g,dark,x,.43,0,1.66,.37,1.23)
 cyl(g,c,x,1.06,0,.64,1.87,'x')
 for(let j=0;j<18;j++){
   const angle=j*pi/9
   box(g,c,x,1.06+.65*Math.cos(angle),.65*Math.sin(angle),1.36,.115,.055).rotation.x=angle
 }
 for(const s of [-1,1])cyl(g,dark,x+s*.86,1.06,0,.66,.09,'x')
 cyl(g,steel,x+.96,1.06,0,.5,.1,'x')
 cyl(g,dark,x+1.02,1.06,0,.34,.04,'x')
 box(g,c,x,1.76,0,.7,.23,.65)
 box(g,lamp,x,1.78,.335,.34,.09,.03)
 if(pump){
   cyl(g,blue,-.98,1,0,.72,.82,'x')
   cyl(g,steel,-1.45,1,0,.41,.14,'x')
   pipe(g,steel,.19,[[-1.47,1,0],[-2,1,0],[-2,1,-1.56],[-2,.26,-1.56]])
   pipe(g,blue,.18,[[-.98,1,0],[-.98,1.99,0],[-.98,1.99,-1.68],[-.98,.36,-1.68]])
   cyl(g,steel,-.98,1.78,0,.29,.09)
 }else{
   cyl(g,steel,-1.23,1.06,0,.2,.62,'x')
   cyl(g,gold,-1.1,1.06,0,.4,.28,'x')
 }
 return 2.04
}
function platform(g,depth){
 box(g,0x33485e,0,-.24,0,16,.42,depth)
 box(g,0x576e82,0,-.035,0,15.93,.07,depth-.07)
 for(const x of [-7.7,7.7])box(g,gold,x,.01,0,.07,.02,depth-.5)
 for(const z of [-1,1])box(g,gold,0,.01,z*(depth/2-.28),15.4,.02,.07)
 // Pipe bridges between the rows.
 for(let z=-depth/2+.72;z<depth/2-1;z+=4.8){
   for(const x of [-6.8,-2.55,2.55,6.8]){
     box(g,dark,x,.32,z,.14,.64,.72)
     box(g,steel,x,.58,z,.24,.09,1.1)
   }
   for(let i=0;i<3;i++){
     const dz=z+(i-1)*.37
     pipe(g,[blue,steel,gold][i],.127,[[-7.26,0,dz],[-7.26,.79,dz],[7.26,.79,dz],[7.26,0,dz]])
     for(const x of [-6.7,-2.5,2.5,6.7])cyl(g,dark,x,.79,dz,.156,.085,'x')
   }
   for(let j=0;j<23;j++)box(g,white,j*.64-7,.012,z-.67,.37,.015,.048)
 }
 for(const x of [-7.38,7.38]){
   pipe(g,steel,.15,[[x,0,-depth/2+.48],[x,1.23,-depth/2+.48],[x,1.23,depth/2-.62],[x,0,depth/2-.62]])
   for(let z=-depth/2+1;z<depth/2-.8;z+=2.4){
     box(g,dark,x,.57,z,.15,1.15,.15)
     cyl(g,gold,x,1.23,z,.19,.13,'z')
   }
 }
}
export function viewer(select){
 const stage=$('stage'),labels=$('labels'),scene=new T.Scene()
 const camera=new T.OrthographicCamera(-10,10,10,-10,.1,500)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const canvas=renderer.domElement
 stage.prepend(canvas)
 const controls=new OrbitControls(camera,canvas)
 controls.maxPolarAngle=pi*.49
 controls.minZoom=.45
 controls.maxZoom=6
 scene.add(new T.HemisphereLight(0xf3faff,0x869fcd,1.65))
 const sun=new T.DirectionalLight(0xfff6e8,2.55)
 sun.position.set(-7,16,9)
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18})
 sun.shadow.normalBias=.025
 scene.add(sun)
 const grid=new T.GridHelper(150,150,0x44607b,0x38516b)
 grid.material.transparent=true
 grid.material.opacity=.43
 grid.position.y=-.47
 scene.add(grid)
 let model=new T.Group(),pins=[],depth=14.4
 function render(){
   renderer.render(scene,camera)
   // Project each equipment anchor from world space to screen pixels.
   for(const {el,anchor} of pins){
     const p=anchor.clone().project(camera)
     el.style.left=(1+p.x)*50+'%'
     el.style.top='calc('+(1-p.y)*50+'% - 14px)'
   }
 }
 function resize(){
   const w=stage.clientWidth,h=stage.clientHeight
   if(!w||!h)return
   const height=Math.max(7+depth*.61,(18+depth*.39)*h/w)
   camera.top=height/2
   camera.bottom=-height/2
   camera.right=height*w/h/2
   camera.left=-camera.right
   camera.updateProjectionMatrix()
   renderer.setSize(w,h)
   render()
 }
 function reset(){
   camera.position.set(10,17,24).multiplyScalar(Math.max(1,depth/30))
   camera.zoom=1
   controls.target.set(0,1.15,0)
   controls.update()
   resize()
 }
 controls.addEventListener('change',render)
 new ResizeObserver(resize).observe(stage)
 $('reset').onclick=reset
 for(const [key,factor] of [['plus',1.25],['minus',.8]])$(key).onclick=()=>{
   camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.45,6)
   camera.updateProjectionMatrix()
   render()
 }
 $('tags').onclick=()=>{
   labels.hidden=!labels.hidden
   $('tags').setAttribute('aria-pressed',String(!labels.hidden))
 }
 // A short click selects the closest mesh. Dragging only changes the camera.
 const ray=new T.Raycaster()
 let down
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY])
 canvas.addEventListener('click',e=>{
   if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
   ray.setFromCamera({x:e.offsetX/canvas.clientWidth*2-1,y:1-e.offsetY/canvas.clientHeight*2},camera)
   const hit=ray.intersectObject(model)[0]?.object.parent.userData.id
   if(hit)select(hit)
 })
 function update(items){
   // Keep the operator's view when saving notes, photos, or status changes.
   const refit = pins.length !== items.length || !model.children.length
   scene.remove(model)
   model.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
   model=new T.Group()
   scene.add(model)
   labels.replaceChildren()
   pins=[]
   depth=Math.max(3,Math.ceil(items.length/3))*4.8
   platform(model,depth)
   items.forEach((a,i)=>{
     const g=new T.Group()
     g.userData.id=a.id
     g.position.set((i%3-1)*4.96,0,Math.floor(i/3)*4.8-depth/2+2.75)
     model.add(g)
     const height=machine(g,a)
     const bar=box(g,colors[a.status],0,.12,1.28,2.3,.12,.04)
     bar.material.emissive.setHex(colors[a.status])
     const el=document.createElement('button')
     el.className='pin'
     el.style.setProperty('--c','var(--'+a.status+')')
     el.append(document.createElement('i'),a.code)
     el.title=a.name
     el.onclick=()=>select(a.id)
     labels.append(el)
     pins.push({el,anchor:g.position.clone().add(new T.Vector3(0,height,0))})
   })
   if(refit) reset()
   else render()
 }
 return {update}
}
