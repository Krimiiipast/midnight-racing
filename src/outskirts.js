import * as T from 'three'
import {border, bridges,river,circles,workshops,lots,secrets,elevation,segments,closest,inCore} from './roads.js'
import {randomSeed} from './drive.js'
import {sign} from './textures.js'

export function outskirts({world,add,box,pole,detail,block,lit,bright,roof,dome,walls,forest,species,lamp}){
 const rand=randomSeed(821)
 world.height=elevation
 const labels=new Map()
 function label(text,bg,x,y,z,w,a=0){
  if(!labels.has(text))labels.set(text,new T.MeshBasicMaterial({map:sign(text,bg)}))
  add(block,labels.get(text),0xffffff,x,y,z,w,w*.205,.13,a)
 }
 const steel=0x465059,white=0xeedbc1,brick=0xad5443
 const neon=(...args)=>add(block,bright,...args)
 function solid(color,x,y,z,w,h,d){
   box(color,x,y,z,w,h,d)
   world.add(x,z,w,d,true)
 }
 for(const s of [-1,1]){
   world.add(s*border.x,0,2,3000,true)
   world.add(0,s*border.z,3500,2,true)
   for(let i=-1720;i<=1720;i+=12){
     for(const [x,z,w,d] of [[i,s*border.z,12,.8],[s*border.x,i,.8,12]])
       box(steel,x,elevation(x,z),z,w,3,d)
   }
   for(let z=-1460;z<1460;z+=4){
     if(bridges.some(v=>Math.abs(v-z)<10))continue
     const x=river(z)+s*64
     box(0x80766b,x,-1.7,z,2,4,4.2)
     box(steel,x,.96,z,.17,.14,4.3,Math.atan((river(z+2)-river(z-2))/4))
     pole(steel,x,.43,z,.17,1,.17)
     world.add(x,z,2,4.2)
   }
 }
 for(const z of bridges){
   const x=river(z)
   box(steel,x,-.62,z,152,1.25,18)
   for(const s of [-1,1]){
     solid(0xa6a196,x,.46,z+s*8.64,151,.91,.62)
     neon(0xffbd64,x,.95,z+s*8.64,151,.08,.28)
     for(let i=-60;i<=60;i+=30){
       lamp(x+i,z+s*8.6,1,s)
       pole(steel,x+i,-2.5,z+s*6,2.4,5,2.4)
     }
     for(const a of [-38,38]){
       const px=x+a,pz=z+s*8.64
       box(white,px,10,pz,1.15,21,1)
       for(let n=-3;n<=3;n++)if(n){
         const len=Math.hypot(n*10,18)
         detail(white,px+n*5,10,pz,.14,len,.14,0,0,Math.atan(n*10/18))
       }
     }
   }
   for(let i=-72;i<76;i+=8)detail(white,x+i,.023,z,4,.02,.22)
 }
 for(const [x,z] of circles){
   const y=elevation(x,z)
   pole(0x707030,x,y-1,z,32,3,32)
   pole(white,x,y+2,z,7,5,7)
   for(let i=0;i<10;i++){
     const a=i*Math.PI/5
     pole(brick,x+3*Math.sin(a),y+9,z+3*Math.cos(a),1.2,15,1.2)
   }
   add(dome,lit,0xe7ac4b,x,y+16,z,8,7,8)
   world.add(x,z,26,26,true)
 }
 for(const {site:[x,z]} of workshops){
   if(x!==18)solid(steel,x+8,3,z,16,6,23)
   solid(0x252b37,x,2.4,z,1.2,4.8,11)
   for(let k=0;k<11;k++)detail(0x71777a,x-.62,.28+k*.34,z,.15,.29,7.8)
   for(const s of [-1,1]) neon(0x54f6d2,x-.8,2,z+s*4.2,.23,4,.22)
   label('СЕРВИС','#08755f',x-.75,4.85,z,9,-Math.PI/2)
 }
 for(const l of lots.filter(l=>l.w>100)){
   const x=l.x,z=l.z
   solid(0xb7babe,x,6,z-43,87,12,23)
   box(0x2d4559,x,5,z-31,84,8,.95)
   for(let i=-40;i<=40;i+=4)detail(white,x+i,5,z-30.5,.19,8,.23)
   box(steel,x,5,z-29,52,.52,6)
   label(l.name.slice(4,-1).toUpperCase(),'#2d3850',x,10,z-30,26)
   solid(0xca4230,x+40,2.4,z+41,25,4.8,14)
   box(0x212933,x+40,2.1,z+34,23,3,.2)
   for(const i of [-10,-5,0,5,10])detail(white,x+40+i,2,z+34,.24,3,.45)
   neon(0xffb025,x+40,4,z+41,26,.42,15)
   label('БУЛКА','#bd2617',x+40,5,z+33,12,Math.PI)
   for(const a of [-56,56])lamp(x+a,z,0,Math.sign(a))
 }
 secrets.forEach(({x:a,z},i)=>{
   const x=a+(i===2?-15:15),y=elevation(x,z)
   if(i===3){
     const n=river(z)-64
     for(let j=696;j<n;j++)box(0x94613c,j,.09,z,.96,.2,6)
     for(const s of [-1,1])for(let j=696;j<n;j+=5)pole(steel,j,.6,z+3*s,.32,1.3,.32)
     return
   }
   const h=[29,12,9][i],w=[8,18,8][i]
   pole(white,x,y+h/2-2,z,w,h+4,w)
   world.add(x,z,w,w,true)
   for(let j=0;j<h-3;j+=6)pole(i===0?brick:steel,x,y+j+2,z,w*1.03,1,w*1.03)
   pole(steel,x,y+h,z,w*1.26,.74,w*1.26)
   if(i===0){
     add(dome,bright,0xffd480,x,y+h+2,z,5,5,5)
     add(roof,lit,brick,x,y+h+5,z,6,3,6)
   }else if(i===1){
     add(dome,lit,steel,x,y+h,z,19,18,19)
     box(0x242536,x,y+h+5,z-9,3,3,14,0,.33)
   }else{
     add(roof,lit,0x356958,x,y+h+4,z,10,9,10)
     pole(white,x,y+h+9,z,.22,4,.22)
     box(white,x,y+h+10,z,2,.19,.19)
   }
 })
 // Spatial bins avoid testing every tree against the whole road network.
 const bins=new Map()
 for(const seg of segments){
   for(let i=Math.floor((Math.min(seg.a,seg.b)-50)/100);i<=Math.floor((Math.max(seg.a,seg.b)+50)/100);i++)
   for(let j=Math.floor((Math.min(seg.c,seg.d)-50)/100);j<=Math.floor((Math.max(seg.c,seg.d)+50)/100);j++){
     const key=i*100+j
     if(!bins.has(key))bins.set(key,[])
     bins.get(key).push(seg)
   }
 }
 for(let a=-1840;a<1840;a+=21)for(let b=-1550;b<1550;b+=21){
   const x=a+rand()*6,z=b+rand()*6
   if(inCore(x,z)||Math.max(Math.abs(x),Math.abs(z))<588||Math.abs(x-river(z))<70||
     lots.some(l=>Math.abs(x-l.x)<l.w/2+7&&Math.abs(z-l.z)<l.d/2+7)||
     secrets.some(l=>Math.hypot(x-l.x,z-l.z)<29)||circles.some(([u,v])=>Math.hypot(x-u,z-v)<38))continue
   const r=closest(x,z,bins.get(Math.floor(x/100)*100+Math.floor(z/100))??[])
   const clear=r.dist-r.w/2
   if(clear<5)continue
   const y=elevation(x,z)
   if(clear>12&&clear<39&&x<-595&&z>-750&&rand()<.72){
     const color=[0xeedcb6,0xa7bab5,0xc08668,0x957457][Math.floor(rand()*4)]
     solid(color,x,y+.55,z,12,6,9)
     for(const s of [-1,1]){
       box(s>0?brick:0x783c32,x,y+4.75,z+s*2.35,13,.4,5.8,0,s*.51)
       for(const dx of [-4,0,4]){
          detail(white,x+dx,y+2,z+s*4.54,2.1,2.1,.18)
          detail(0x283544,x+dx,y+2,z+s*4.64,1.7,1.74,.15)
          detail(white,x+dx,y+2,z+s*4.75,.1,1.8,.12)
       }
     }
     box(brick,x+3,y+5.9,z,1.1,3,1)
     continue
   }
   if(clear>14&&clear<42&&x>1020&&z<-230&&rand()<.5){
     const h=10+rand()*18
     add(block,walls,0xbda48e,x,y+h/2-2,z,14,h+4,13)
     world.add(x,z,15,14,true)
     box(steel,x,y+h,z,15,.8,14)
     if(rand()<.4){
       pole(brick,x,y+h+9,z,3,19,3)
       for(let i=0;i<3;i++)pole(white,x,y+h+10+3*i,z,3.1,1.4,3.1)
     }
     continue
   }
   const h=8+rand()*15
   if(rand()<.25){
     pole(0x5a3727,x,y+1,z,.5,4,.5)
     for(let j=0;j<3;j++)add(roof,lit,[0x244439,0x325343,0x46654a][j],x,y+h*(.38+j*.21),z,h*(.42-j*.08),h*.51,h*(.42-j*.08))
   }else{
     const k=species[Math.floor(rand()*3)]
     for(const angle of [0,Math.PI/2])add(k,forest,0xffe6c6,x,y+h/2-.16,z,h*.58,h,1,angle)
   }
   world.add(x,z,.58,.58)
 }
}
