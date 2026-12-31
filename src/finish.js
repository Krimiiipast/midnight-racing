import * as T from 'three'
import { design } from './design.js'

// One transparent atlas, three projections. Bake only on edits, independent
// of the car's UV islands. Positions and normals are local to the painted mesh.
function draw(c, l) {
  const poly = (points) => {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  c.fillStyle = c.strokeStyle = l.color
  c.globalAlpha = l.alpha / 100
  c.lineWidth = 4
  c.lineCap = 'round'
  switch (l.pattern) {
    case 0:
      for (const y of [-12, 3, 16]) c.fillRect(-94, y, 188, y === 16 ? 2 : 9)
      break
    case 1:
      for (let i = 0; i < 5; i++) {
        const x = i * 33 - 84
        poly([
          [x, 22],
          [x + 19, 22],
          [x + 39, -22],
          [x + 20, -22],
        ])
      }
      break
    case 2:
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(-92, 0)
        c.bezierCurveTo(10, 48 * d, -18, -46 * d, 92, 0)
        c.stroke()
      }
      break
    case 3:
      c.transform(1, -0.12, -0.32, 1, 0, 0)
      c.font = '900 48px sans-serif'
      c.textAlign = 'center'
      c.fillText('DRIVE', 0, 14)
      for (let i = 0; i < 9; i++) c.fillRect(i * 14 - 60, 9, 2, 7 + ((i * 13) % 18))
      break
    case 4:
      c.fill(
        new Path2D(
          'M-100 0 Q-50 -40 16 -18 Q-28 -19 -32 -6 Q8 -18 98 -9 Q51 -9 14 2 Q32 -1 77 19 Q18 6 -29 17 Q-13 18 2 28 Q-70 31 -100 0',
        ),
      )
      break
    case 5:
      for (let i = 0; i < 4; i++) {
        c.globalAlpha = l.alpha * 0.01 * (1 - i * 0.17)
        c.beginPath()
        c.moveTo(-96, 24 - i * 9)
        c.lineTo(24, 24 - i * 9)
        c.lineTo(80 - i * 10, -19)
        c.stroke()
      }
      break
    case 6:
      c.beginPath()
      c.arc(-6, -6, 26, 0, Math.PI * 2)
      c.fill()
      poly([
        [-94, 26],
        [-47, -5],
        [-29, 11],
        [22, -14],
        [50, 9],
        [65, -1],
        [94, 26],
      ])
      break
    case 7:
      poly([
        [-95, 6],
        [66, -5],
        [95, -4],
        [57, 4],
      ])
      break
    case 8:
      c.font = 'italic 1000 65px sans-serif'
      c.textAlign = 'center'
      c.fillText(String(l.number).padStart(2, '0'), 0, 22)
      break
    case 9:
      poly([
        [-60, 20],
        [-38, -20],
        [-4, -20],
        [-13, -5],
        [-29, -5],
        [-42, 20],
      ])
      poly([
        [-26, 20],
        [-4, -20],
        [21, -20],
        [12, -5],
        [44, -20],
        [28, 9],
        [6, 9],
        [0, 20],
      ])
  }
}
function bake(map, layers) {
  const canvas = map.image,
    c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height / 3
  c.clearRect(0, 0, w, h * 3)
  for (let face = 1; face <= 3; face++)
    for (const l of layers) {
      if (!(face === l.side || (!l.side && face !== 3))) continue
      c.save()
      c.translate(0, h * (face - 1))
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      c.translate((w * l.x) / 100, (h * l.y) / 100)
      c.scale((w * l.size) / 20000, (h * l.size) / (face === 3 ? 9000 : 6000))
      c.rotate((l.angle * Math.PI) / 180)
      draw(c, l)
      c.restore()
    }
  map.needsUpdate = true
}
// roughness, metallic, lacquer, iridescence
const finishes = [
  [0.26, 0.24, 0.92, 0],
  [0.88, 0.04, 0.02, 0],
  [0.51, 0.3, 0.2, 0],
  [0.23, 0.73, 0.68, 0],
  [0.28, 0.45, 0.9, 0.6],
  [0.085, 0.99, 1, 0],
  [0.26, 0.41, 0.8, 0],
  [0.2, 0.64, 0.85, 1],
  [0.32, 0.68, 0.96, 0.2],
]
const uniform = (value) => ({ value })
export function paintSurface(spec, materials) {
  const u = {
    sizeCar: uniform(new T.Vector2(spec.local ? spec.length : 4.7, spec.height)),
    finishType: uniform(0),
    grime: uniform(0),
    decals: uniform(null),
    hasMarks: uniform(false),
  }
  for (const k of ['roof', 'hood', 'mirrors', 'accent']) u[k + 'Tone'] = uniform(new T.Color())
  let stamp = ''
  for (const m of materials) {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      const decl = 'varying vec3 mrPos; varying vec3 mrNormal;\n'
      shader.vertexShader =
        decl +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n mrPos=position; mrNormal=normal;',
        )
      shader.fragmentShader =
        decl +
        `
       uniform vec3 roofTone,hoodTone,mirrorsTone,accentTone;
       uniform vec2 sizeCar;
       uniform float finishType,grime;
       uniform sampler2D decals;
       uniform bool hasMarks;
     ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       vec3 n=normalize(mrNormal);
       float u=.5+mrPos.z/sizeCar.x;
       float h=mrPos.y/sizeCar.y;
       float x=abs(mrPos.x);
       if(finishType==6. && h>.52)diffuseColor.rgb=accentTone;
       if(h>.87&&u>.26&&u<.86)diffuseColor.rgb=roofTone;
       if(u<.34&&h>.32&&x<.81&&n.y>.38)diffuseColor.rgb=hoodTone;
       if(x>.875&&h>.5&&u>.25&&u<.49)diffuseColor.rgb=mirrorsTone;
       float flake=fract(sin(dot(floor(mrPos*224.),vec3(12.99,76.4,49.05)))*12534.);
       if(finishType==8.)diffuseColor.rgb+=.32*step(.91,flake)*max(.0,1.-length(fwidth(mrPos))*110.);
       if(finishType==7.||finishType==4.){
         float f=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),1.65);
         diffuseColor.rgb=mix(diffuseColor.rgb,accentTone,clamp(f*(finishType==7.?1.5:.58),0.,1.));
       }
       if(hasMarks){
        bool upper=abs(n.y)>abs(n.x);
        float band=upper?2.:(mrPos.x<0.?0.:1.);
        float y=upper?.5+mrPos.x*.49:1.-h;
        float weight=upper?smoothstep(.43,.75,n.y)*step(.3,h):smoothstep(.42,.78,abs(n.x))*smoothstep(.56,.8,x);
        vec4 mark=texture2D(decals,vec2(u,(band+clamp(y,.005,.995))/3.));
        diffuseColor.rgb=mix(diffuseColor.rgb,mark.rgb,weight*mark.a);
       }
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.098,.044),grime*(.46+flake*.54)*(1.-smoothstep(.3,1.3,mrPos.y)));
     `,
        )
    }
    m.customProgramCacheKey = () => 'carbon-coat-7'
  }
  return {
    apply(raw, base) {
      const { colors, finish, layers } = design(raw)
      const [roughness, metalness, clearcoat, iridescence] = finishes[finish]
      u.finishType.value = finish
      for (const m of materials) {
        m.color.set(colors.body ?? base)
        if (!!m.iridescence !== !!iridescence) m.needsUpdate = true
        Object.assign(m, { roughness, metalness, clearcoat, iridescence, clearcoatRoughness: 0.14 })
      }
      u.accentTone.value.set(colors.accent ?? '#37c6ff')
      for (const k of ['roof', 'hood', 'mirrors'])
        u[k + 'Tone'].value.set(
          colors[k] ?? (finish === 6 && k !== 'hood' ? u.accentTone.value : (colors.body ?? base)),
        )
      u.hasMarks.value = layers.length > 0
      const key = JSON.stringify(layers)
      if (layers.length && key !== stamp) {
        if (!u.decals.value) {
          const canvas = document.createElement('canvas')
          canvas.width = 1024
          canvas.height = 1152
          const map = (u.decals.value = new T.CanvasTexture(canvas))
          map.flipY = false
          map.colorSpace = T.SRGBColorSpace
          map.anisotropy = 4
        }
        bake(u.decals.value, layers)
        stamp = key
      }
    },
    soil(v) {
      u.grime.value = v ?? 0
    },
  }
}
