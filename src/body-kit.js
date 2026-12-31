import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Half-track to fender, hood Y, deck Y/Z, nose and exhaust mounting planes.
// Measured in the normalized Body frame of each GLB, before suspension travel.
const mounts={
 nsx:[.895,.699,.92,1.94,2.14,2.14,.47],
 mustang:[.865,.9,.9,1.96,2.19,2.21,.66],
 supra:[.913,.799,.972,1.89,2.103,2.19,.53],
 alfa155:[.85,.755,1.04,1.83,2.12,2.09,.38],
 giulia:[.921,.94,1.03,1.89,2.23,2.24,.56]
}
const material=(color,metalness=.5,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness})
const dark=material(0x161b23,.27,.39),steel=material(0xa6abb7,.83,.21)
export const lampColors=[0xfff3d9,0xa7ddff,0xffae33]
export function bodyKit(spec,body,hubs,deck,hood){
 const [width,h,top,z,nose,tail,pipe]=mounts[spec.id]??[.995,hood,deck,2.02,2.36,2.35,.73]
 const sporty=spec.height<1.32
 const paint=material(spec.color),wing=material(spec.color),alloy=material(0x999999)
 let prev=''
 const groups=[]
 function make(parent,build){
   const parts=new Map(),tmp=new T.Object3D()
   function shape(g,m,x,y,z,rx=0,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix()
    if(!parts.has(m))parts.set(m,[])
    const mesh=g.index?g.toNonIndexed():g
    mesh.applyMatrix4(tmp.matrix)
    parts.get(m).push(mesh)
   }
   const box=(m,x,y,z,a,b,c,...r)=>shape(new RoundedBoxGeometry(a,b,c,1,.012),m,x,y,z,...r)
   build(shape,box)
   for(const [m,list] of parts){
     const piece=new T.Mesh(mergeGeometries(list),m)
     parent.add(piece);groups.push(piece)
   }
 }
 return (b,colors,base)=>{
   paint.color.set(colors.kit??base)
   wing.color.set(colors.wing??base)
   alloy.color.set(colors.rims??0xbfc4c9)
   const stamp=[b.hood,b.arches,b.grille,b.pipes,b.trim,b.wing,b.front,b.rear,b.skirts,b.wheels].join('/')
   if(prev===stamp)return
   prev=stamp
   for(const g of groups){g.removeFromParent();g.geometry.dispose()}
   groups.length=0
   make(body,(shape,box)=>{
    const cap=spec.id==='nsx'?-.05:0
    if(b.hood===1)for(const s of [-1,1])for(let i=0;i<5;i++)
     box(dark,s*.38,h+.018+i*.009,-1.62+i*.071,.29,.042,.063,.22)
    if(b.hood===2){
     box(paint,0,h+.062,-1.47,.66,.126,.52,-.088)
     box(dark,0,h+.084,-1.733,.56,.056,.03)
    }
    if(b.grille){
     const y=spec.id==='mustang'?.59:.344+cap
     const w=spec.id==='giulia'?.42:.91
     box(dark,0,y,-nose,w,.172,.074)
     if(b.grille===1)for(let k=-2;k<=2;k++)box(steel,0,y+k*.03,-nose-.04,w,.009,.012)
     else for(let k=-7;k<=7;k++)box(steel,k*w/16,y,-nose-.04,.012,.16,.012)
    }
    if(b.trim===1)shape(new T.TorusGeometry(.065,.012,8,24),paint,.46,.262,-nose-.03)
    for(const s of [-1,1]){
     if(b.trim===2)for(let j=0;j<2;j++)box(dark,s*width,.27+j*.079,-nose+.19,.185,.021,.34,.19,-s*.2)
     if(b.pipes)for(let i=0;i<b.pipes;i++){
       const x=s*(pipe-i*.148)
       shape(new T.CylinderGeometry(.072,.066,.36,20),steel,x,.205,tail-.073,Math.PI/2)
       shape(new T.CircleGeometry(.058,20),dark,x,.205,tail+.109)
     }
     if(!spec.local)continue
     if(b.skirts)box(b.skirts===2?dark:paint,s*width,.134,-.02,.108,.096+b.skirts*.028,Math.abs(hubs[2].position.z-hubs[0].position.z)-.67)
     if(b.front)box(paint,s*(width-.108),.215,-nose+.125,.19,.15,.46,0,.19*s)
     if(b.rear)box(paint,s*(width-.09),.2,tail-.09,.21,.122,.39,0,-.17*s)
     if(b.wing===2){
       box(dark,s*width*.64,top+.138,z,.052,.4,.105,.27)
       box(wing,s*(width+.04),top+.315,z,.042,.21,.39,.06)
     }
    }
    if(b.arches)for(const hub of hubs){
     const r=hub.position.y+.04,s=Math.sign(hub.position.x)
     const path=new T.CatmullRomCurve3(Array.from({length:15},(_,j)=>{
       const a=.1+(Math.PI-.2)*j/14
       return new T.Vector3((width-.009)*s,hub.position.y+r*Math.sin(a),hub.position.z+r*Math.cos(a))
     }))
     shape(new T.TubeGeometry(path,24,b.arches===2?.066:.032,8,false),paint,0,0,0)
    }
    if(!spec.local)return
    if(b.wing)box(wing,0,top+(b.wing===2?.328:.02),z,width*2+.08,.067,b.wing===1?.146:.27,sporty?.11:.03)
    if(b.front)box(b.front===2?dark:paint,0,.127,-nose+.046,width*2+.03,.075,.22+b.front*.083)
    if(b.rear){
       box(paint,0,.146,tail-.041,width*2,.104,.25)
       for(let j=-b.rear;j<=b.rear;j++)box(dark,j*.195,.145,tail,.026,.172,.29,.12)
    }
   })
   if(spec.local&&b.wheels)for(const hub of hubs)make(hub,(shape,box)=>{
     const x=Math.sign(hub.position.x)*(width-Math.abs(hub.position.x)+.008)
     const r=hub.position.y*.674
     shape(new T.CylinderGeometry(r,r,.017,32),dark,x,0,0,0,0,Math.PI/2)
     for(let i=0;i<(b.wheels===1?5:12);i++){
       const a=i*Math.PI*2/(b.wheels===1?5:12)
       box(alloy,x+Math.sign(x)*.016,r*.48*Math.cos(a),r*.48*Math.sin(a),.024,r,.036,a+b.wheels*.095)
     }
     shape(new T.TorusGeometry(r,.012,6,30),alloy,x,0,0,0,Math.PI/2)
   })
 }
}
