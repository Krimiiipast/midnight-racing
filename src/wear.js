import * as T from 'three'

// Copy on impact. Never deform a pooled vehicle's shared template or its neighbours.
const dirt=new T.Color(0x624337)
export function wear(model,c,far){
 const level=Math.ceil((c.damage||0)*12),dust=Math.floor((c.dirt||0)*8)
 const stamp=[level,dust,far,c.contact].join(':')
 if(model.wearKey===stamp)return
 model.wearKey=stamp
 if(!model.shellBackup&&!level&&!dust)return
 const pieces=model.shellBackup??=model.children.filter(m=>m.isMesh).map(mesh=>({mesh,geo:mesh.geometry,mat:mesh.material}))
 const half=c.type?c.length/2:2.33
 const front=c.front??(c.rear||c.sideDamage?0:level/12)
 for(const {mesh,geo,mat} of pieces){
   if(mesh.material===mat)mesh.material=mat.clone()
   mesh.material.color.copy(mat.color).lerp(dirt,Math.min(.7,dust*.055+level*.022))
   if(far||!level){
     if(mesh.geometry!==geo){mesh.geometry.dispose();mesh.geometry=geo}
     continue
   }
   if(mesh.geometry===geo)mesh.geometry=geo.clone()
   const pos=mesh.geometry.attributes.position,src=geo.attributes.position
   const colors=mesh.geometry.attributes.color
   for(let i=0;i<pos.count;i++){
    const x=src.getX(i),y=src.getY(i),z=src.getZ(i)
    const end=Math.max(0,Math.abs(z)-half+.74)*(z<0?front:c.rear??0)
    const dent=(c.sideDamage||0)*Math.max(0,1-Math.abs(z)/half)
    pos.setXYZ(i,x*(1-.145*dent),y+end*(.2+.08*Math.sin(16*x)),z-Math.sign(z)*end*.51)
    if(colors){
      const f=mat.isMeshBasicMaterial&&end>.14?.035:1
      for(let j=0;j<3;j++)colors.array[i*3+j]=geo.attributes.color.array[i*3+j]*f
    }
   }
   pos.needsUpdate=true
   if(colors)colors.needsUpdate=true
 }
 if(level&&!far&&!model.scars){
  const vertices=[]
  for(const s of [-1,1]){
   const w=c.type?1.2:1.005
   for(let i=0;i<6;i++)vertices.push(w*s,.58+i*.032,-.86+i*.1,w*s,.49+i*.035,.57+i*.04)
   for(let i=0;i<10;i++){
    const a=6.28*i/10,dx=.18*Math.sin(a),dy=.14*Math.cos(a)
    const h=c.type?1.84:1.1,z=c.type?half:1.065
    vertices.push(.38,h,-z,.38+dx,h+dy,-z+(c.type?0:dy*1.35))
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  model.scars=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xc2cbcd,transparent:true,opacity:.75}))
  model.add(model.scars)
 }
 if(model.scars)model.scars.visible=!far&&level>=2
}
