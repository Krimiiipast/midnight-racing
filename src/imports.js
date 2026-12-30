import { extras } from './fleet.js'

function database() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mr-carbon', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('cars')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}
function inspect(buffer) {
  const view = new DataView(buffer)
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== buffer.byteLength
  )
    throw Error('Нужен GLB 2.0')
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, view.getUint32(12, true))))
  if (
    [...header.buffers, ...(header.images ?? [])].some((item) => item.uri) ||
    !['Body', 'FL', 'FR', 'RL', 'RR'].every((key) =>
      header.nodes.some((node) => node.name === key && node.mesh != null),
    )
  )
    throw Error('Нужен подготовленный GLB с кузовом и четырьмя колёсами')
}
export async function installModels(files) {
  const models = []
  for (const file of files) {
    const entry = extras.find((c) => c.id + '.glb' === file.name.toLowerCase())
    if (!entry || file.size > 32 * 1024 * 1024) throw Error('Неподдерживаемый файл ' + file.name)
    const data = await file.arrayBuffer()
    inspect(data)
    models.push([entry.id, data])
  }
  const db = await database()
  try {
    const ids = await new Promise((resolve, reject) => {
      const tx = db.transaction('cars', 'readwrite'),
        store = tx.objectStore('cars')
      for (const [id, data] of models) store.put(data, id)
      const keys = store.getAllKeys()
      tx.oncomplete = () => resolve(keys.result)
      tx.onabort = () => reject(tx.error)
    })
    localStorage.setItem('carbon-models', JSON.stringify(ids))
  } finally {
    db.close()
  }
}
export async function modelBytes(id) {
  const data = globalThis.carbonPack?.[id]
  if (data) {
    const encoded = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    return new Response(
      new Blob([encoded]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer()
  }
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction('cars').objectStore('cars').get(id)
      req.onsuccess = () => (req.result ? resolve(req.result) : reject(Error('Подключите GLB заново')))
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}
