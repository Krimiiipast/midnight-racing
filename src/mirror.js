import { lift } from './overpass.js'
import * as T from 'three'
import { elevation } from './roads.js'

export function rearView(renderer, scene) {
  const rear = new T.PerspectiveCamera(29, 4, 0.2, 125)
  const quadScene = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const texture = new T.WebGLRenderTarget(320, 80)
  texture.texture.repeat.x = -1
  texture.texture.offset.x = 1
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: texture.texture, depthTest: false, depthWrite: false }),
  )
  quad.position.z = -1
  quadScene.add(quad)
  let age = Infinity
  return (p, model, water, dt, quality) => {
    const width = Math.round(Math.min(innerHeight * 0.43, innerWidth * 0.42))
    age += dt
    if (age >= 1 / [10, 16, 24][quality]) {
      age = 0
      const res = [256, 384, 512][quality]
      texture.setSize(res, res / 4)
      rear.far = [70, 110, 155][quality]
      rear.updateProjectionMatrix()
      const s = -Math.sin(p.yaw),
        c = Math.cos(p.yaw),
        x = p.x + s * 16,
        z = p.z + c * 16
      rear.position.set(p.x + s, elevation(p.x, p.z) + lift(p) + 1.55, p.z + c)
      rear.lookAt(x, elevation(x, z) + lift(p, x) + 0.84, z)
      const wet = water.visible
      model.visible = water.visible = false
      renderer.setRenderTarget(texture)
      renderer.render(scene, rear)
      renderer.setRenderTarget(null)
      model.visible = true
      water.visible = wet
    }
    renderer.autoClear = false
    renderer.setViewport((innerWidth - width) / 2, innerHeight * 0.975 - width / 4, width, width / 4)
    renderer.render(quadScene, screen)
    renderer.setViewport(0, 0, innerWidth, innerHeight)
    renderer.autoClear = true
  }
}
