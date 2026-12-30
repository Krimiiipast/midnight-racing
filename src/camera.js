import { clamp, damp } from './drive.js'

// Intersect the actual camera boom with the expanded footprint of each obstacle.
export function boom(x, z, dx, dz, length, boxes) {
  for (const box of boxes) {
    if (!box.building && box.w < 0.18 && box.d < 0.18) continue
    let enter = 0,
      exit = length
    for (const [delta, dir, radius] of [
      [box.x - x, dx, box.w + 0.32],
      [box.z - z, dz, box.d + 0.32],
    ]) {
      if (Math.abs(dir) < 1e-6) {
        if (Math.abs(delta) > radius) {
          exit = -1
          break
        }
      } else {
        const a = (delta - radius) / dir,
          b = (delta + radius) / dir
        enter = Math.max(enter, Math.min(a, b))
        exit = Math.min(exit, Math.max(a, b))
      }
    }
    if (enter <= exit) length = enter
  }
  return length
}

export function chase(){
  let yaw=0,offset=0,pitch=0,tilt=0,view=0,distance=6.35,zoom=1
  return {
    reset(angle){yaw=angle;offset=pitch=tilt=0;zoom=1},
    change(){view=(view+1)%3;offset=pitch=0;zoom=1},
    drag(dx,dy){offset-=dx*.009;pitch=clamp(pitch+dy*.013,-2.8,9)},
    zoom(delta){zoom=clamp(zoom*Math.exp(delta*.001),.5,2.1)},
    update(camera,p,world,dt){
      tilt=damp(tilt,pitch,13,dt)
      yaw=damp(yaw,p.yaw+offset,13,dt)
      const dx=-Math.sin(yaw),dz=Math.cos(yaw)
      const desired=clamp(([6.35,8.65,4.87][view]+Math.abs(p.v)*.019)*zoom,3.8,17)
      const clear=boom(p.x,p.z,dx,dz,desired,world.near(p.x,p.z))
      distance=Math.min(clear,damp(distance,clear,8,dt))
      const ground=world.height??(()=>0)
      const y=ground(p.x,p.z)
      let h=y+Math.max(.7,[2.5,3.98,1.63][view]+tilt)+Math.max(0,4.3-distance)*.95
      for(let f=.15;f<1.01;f+=.05){
        const floor=ground(p.x+dx*distance*f,p.z+dz*distance*f)+.44
        h=Math.max(h,y+.8+(floor-y-.8)/f)
      }
      camera.position.set(p.x+dx*distance,h,p.z+dz*distance)
      const lead=4.3*clamp((distance-3.8)/2,0,1)*Math.pow(Math.max(0,Math.cos(offset)),8)
      camera.lookAt(p.x-dx*lead,y+.84+lead*.042,p.z-dz*lead)
      camera.fov=damp(camera.fov,58+Math.abs(p.v)*.23+(p.boost?12:0),5,dt)
      camera.updateProjectionMatrix()
    }
  }
}
