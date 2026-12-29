import { Reflector } from 'three/addons/objects/Reflector.js'
import { PlaneGeometry } from 'three'

// A low-resolution mirrored pass, broken up with the grain of the asphalt.
export function puddles(grain) {
  const water = new Reflector(new PlaneGeometry(1250, 1250), {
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
