// The R-120 deck and the local road underneath share map coordinates but not
// vertices, collision planes or camera heights. The four ramps meet at grade.
export const span={x:-4590,z:-240,half:160,width:10}
export function rise(x){
 const t=Math.max(0,1-Math.abs(x-span.x)/span.half)
 return 7.6*t*t*(3-2*t)
}
export function upper(c){
 return c.deck??(Math.abs(c.z-span.z)<10&&Math.abs(Math.sin(c.yaw))>.7)
}
export function lift(c,x=c.x){
 return Math.abs(x-span.x)<160&&Math.abs(c.z-span.z)<12&&upper(c)?rise(x):0
}
export function approach(c,oldX,oldZ){
 const dx=Math.abs(c.x-span.x),dz=Math.abs(c.z-span.z)
 if(dx>=160||dz>14){c.deck=false;return}
 if(Math.abs(oldX-span.x)>=160&&dz<10)c.deck=true
 if(c.deck){
   if(dz>8.65){
     c.z=span.z+Math.sign(c.z-span.z)*8.65
     c.v*=.96;c.side=0
   }
 }else if(dz<11&&dx>12){
   if(Math.abs(oldZ-span.z)>=11)c.z=span.z+Math.sign(oldZ-span.z)*11
   else c.x=span.x+Math.sign(oldX-span.x)*12
   c.v*=.35;c.side=0
 }
}
export function buildSpan({box,neon,label}){
 for(let a=-160;a<160;a+=4){
   const x=span.x+a+2,z=span.z,y=(rise(x-2)+rise(x+2))/2
   const angle=Math.atan((rise(x+2)-rise(x-2))/4)
   const slab=(color,h,offset,w,d,len=4.05)=>box(color,x,y+h,z+offset,len,w,d,0,0,angle)
   slab(0x454449,-.31,0,.68,20)
   slab(0xf8e8bc,.048,0,.02,.22)
   if(Math.abs(a+2)>13)slab(0x777779,-y*.5-.26,0,y+.34,19.5)
   for(const k of [-1,1]){
    slab(0x90999f,.39,k*9.85,.76,.35)
    slab(0xe4ddca,.048,k*9,.02,.18)
    if(a%8===0)slab(0xefe9d8,.048,k*4.5,.02,.19,3.8)
    if(a%16===0)neon(0xf7b953,x,y+.82,z+k*9.8,.49,.11,.31)
   }
 }
 for(const s of [-1,1]){
   box(0x555e61,span.x+s*13,3.38,span.z,1.3,6.82,20)
   neon(0xffcc88,span.x+s*10,5.75,span.z,.31,.23,18)
   label(s>0?'РУДНЯ  ←':'СМОЛЕНСК  →','#194f85',span.x,5.48,span.z+s*10.1,10,s>0?0:Math.PI)
 }
}
