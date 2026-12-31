import { Reflector } from 'three/addons/objects/Reflector.js'
import { PlaneGeometry } from 'three'

// A low-resolution mirrored pass, broken up with the grain of the asphalt.
export function puddles(grain) {
  const water = new Reflector(new PlaneGeometry(1152, 1152), {
    textureWidth: 640,
    textureHeight: 360,
    multisample: 0,
    shader: {
      uniforms: { ...Reflector.ReflectorShader.uniforms, grain: { value: null } },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec2 roadUv;
        void main(){
          roadUv = uv * 78.;
          projected = textureMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D grain, tDiffuse;
        varying vec4 projected;
        varying vec2 roadUv;
        void main(){
          float grit = texture2D(grain,roadUv).g;
          float wet = 1. - smoothstep(.046,.082,texture2D(grain,roadUv*.34).g);
          vec2 ripple = vec2(.08,.38)*(grit-.065);
          vec3 reflected = texture2D(tDiffuse,projected.xy/projected.w+ripple).rgb;
          gl_FragColor = vec4(reflected, (.13 + .35*wet) * (1.-smoothstep(27.,92.,projected.w)));
          #include <colorspace_fragment>
        }`,
    },
  })
  water.material.uniforms.grain.value = grain
  water.material.transparent = true
  water.material.depthWrite = false
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.008
  water.renderOrder = -1
  return water
}

import { AdditiveBlending, MeshBasicMaterial, InstancedMesh, Object3D, Color } from 'three'
import { haze } from './textures.js'
import { elevation } from './roads.js'

// Project nearby lights onto the road in one draw. Keep the rear lights
// behind the vehicle even on slopes and during reverse manoeuvres.
export function lightTrails(scene) {
  const mat = new MeshBasicMaterial({
    map: haze(),
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
  })
  const lights = new InstancedMesh(new PlaneGeometry(1, 1), mat, 96)
  lights.frustumCulled = false
  scene.add(lights)
  const pose = new Object3D(),
    white = new Color(0xffe6bc),
    red = new Color(0xff3021)
  return (player, cars, q, setting, auto) => {
    lights.visible = setting !== 0 && player.wet > 0.08
    if (!lights.visible) return
    mat.opacity = 0.62 * player.wet
    let n = 0
    for (const c of [player, ...cars]) {
      if (
        !(c === player ? c.lit : auto) ||
        c.model === null ||
        c.finish != null ||
        (c.x - player.x) ** 2 + (c.z - player.z) ** 2 > [40, 56, 78][q] ** 2
      )
        continue
      const { yaw } = c,
        s = Math.sin(yaw),
        b = Math.cos(yaw)
      for (const front of [-1, 1])
        for (const side of [-0.68, 0.68]) {
          const along = front * ((c.length ?? 4.6) / 2 + (front > 0 ? 2 : 1))
          const x = c.x + s * along + b * side,
            z = c.z - b * along + s * side
          pose.position.set(x, elevation(x, z) + 0.08, z)
          const slope = Math.atan((elevation(x + s, z - b) - elevation(x - s, z + b)) / 2)
          pose.rotation.set(-Math.PI / 2 + slope, -yaw, 0, 'YXZ')
          pose.scale.set(front > 0 ? 1.42 : 0.84, front > 0 ? 8 : 4, 1)
          pose.updateMatrix()
          lights.setColorAt(n, front > 0 ? white : red)
          lights.setMatrixAt(n++, pose.matrix)
        }
      if (n >= lights.instanceMatrix.count) break
    }
    lights.visible = n > 0
    lights.count = n
    lights.instanceMatrix.needsUpdate = true
    if (n) lights.instanceColor.needsUpdate = true
  }
}
