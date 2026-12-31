import * as T from 'three'
import { randomSeed } from './drive.js'

export function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
export function haze() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.24, '#ffffff8a')
    g.addColorStop(0.55, '#ffffff29')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

const rand = randomSeed(234)
export function asphalt() {
  const map = paint(1024, 1024, (c, w, h) => {
    const data = c.createImageData(w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const v = 72 + rand() * 35 - 18
      data.data.set([v - 7, v, v + 7, 255], i)
    }
    c.putImageData(data, 0, 0)
    for (let i = 0; i < 4600; i++) {
      c.fillStyle = rand() < 0.5 ? '#b0baca0b' : '#1513260c'
      c.beginPath()
      c.ellipse(rand() * w, rand() * h, rand() * 38, rand() * 13, rand() * 6.28, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 14; i++) {
      const a = rand() * w,
        b = rand() * h
      c.fillStyle = i % 2 ? '#151d251b' : '#a7acb111'
      c.fillRect(a, b, 24 + rand() * 128, 2 + rand() * 44)
    }
    for (let i = 0; i < 45; i++) {
      c.beginPath()
      let x = rand() * w,
        y = rand() * h
      c.moveTo(x, y)
      for (let j = 0; j < 20; j++) c.lineTo((x += rand() * 15 - 6), (y += rand() * 14 - 4))
      c.strokeStyle = '#12172299'
      c.lineWidth = rand() * 1.7
      c.stroke()
    }
  })
  map.repeat.set(78, 78)
  map.anisotropy = 8
  return map
}

export function facade() {
  const map = paint(1024, 1024, (c, w, h) => {
    c.fillStyle = '#ded9cf'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 8) {
      c.fillStyle = '#6550431a'
      c.fillRect(0, y, w, 1)
      for (let x = 0; x < w; x += 24) c.fillRect(x + (y % 16), y, 1, 8)
    }
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = '#4033280a'
      c.fillRect(rand() * w, rand() * h, rand() * 6, rand() * 35)
    }
    for (let x = 0; x < w; x += 128)
      for (let y = 0; y < h; y += 128) {
        c.fillStyle = '#29232026'
        c.fillRect(x, y + 124, 128, 4)
        c.fillStyle = '#33271e66'
        c.fillRect(x + 23, y + 17, 82, 92)
        c.fillStyle = '#eee6cf'
        c.fillRect(x + 27, y + 21, 77, 88)
        const lit = rand() < 0.32
        const glass = c.createLinearGradient(0, y, 0, y + 110)
        glass.addColorStop(0, lit ? '#ffcd76' : rand() < 0.55 ? '#596b7c' : '#38495b')
        glass.addColorStop(1, lit ? '#ffa142' : '#142030')
        c.fillStyle = glass
        c.fillRect(x + 31, y + 24, 69, 80)
        c.fillStyle = '#10152266'
        c.fillRect(x + 31, y + 24, 69, 4 + rand() * 25)
        c.fillRect(x + 31, y + 24, rand() * 20, 80)
        c.fillStyle = '#c2b9a5'
        c.fillRect(x + 64, y + 23, 4, 82)
        c.fillRect(x + 31, y + 48, 70, 3)
        c.fillStyle = '#130e0a77'
        c.fillRect(x + 22, y + 110, 87, 7)
        c.fillStyle = '#fffaea'
        c.fillRect(x + 22, y + 107, 87, 5)
      }
  })
  const mat = new T.MeshLambertMaterial({ map })
  // Tile the same facade across whole buildings, retaining complete floors.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vMapUv=uv*floor(vec2(mix(size.x,size.z,abs(normal.x))/3.35,size.y/3.3)+0.5)/8.0;
    `,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      if(texture2D(map,vMapUv).b > texture2D(map,vMapUv).r*1.12) diffuseColor.rgb=texture2D(map,vMapUv).rgb;
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 pane=texture2D(map,vMapUv).rgb;
      if(pane.r>0.84 && pane.b<0.24)outgoingLight+=pane*1.2;
      #include <opaque_fragment>
    `,
      )
  }
  return mat
}

export function sign(title, color) {
  return paint(512, 96, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 512, 96)
    c.font = 'bold 57px sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#ffebc1'
    c.fillText(title, 256, 69, 475)
  })
}

export function maple() {
  const shape = new T.Shape()
  const outline = [
    [0, 0.6],
    [0.14, 0.24],
    [0.39, 0.36],
    [0.34, 0.08],
    [0.57, 0.05],
    [0.21, -0.23],
    [0.29, -0.34],
    [0.035, -0.3],
    [0, -0.55],
    [-0.04, -0.3],
    [-0.29, -0.34],
    [-0.21, -0.23],
    [-0.57, 0.05],
    [-0.34, 0.08],
    [-0.39, 0.36],
    [-0.14, 0.24],
  ]
  shape.setFromPoints(outline.map(([x, y]) => new T.Vector2(x, y)))
  return new T.ShapeGeometry(shape)
}
