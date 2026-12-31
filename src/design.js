export const pigments = [
  'Глянец',
  'Матовая',
  'Сатин',
  'Металлик',
  'Перламутр',
  'Хром',
  'Два тона',
  'Хамелеон',
  'Искры',
]
export const zones = {
  body: 'Кузов',
  roof: 'Крыша',
  hood: 'Капот',
  mirrors: 'Зеркала',
  rims: 'Диски',
  wing: 'Спойлер',
  kit: 'Обвес',
  accent: 'Второй тон',
}
export const patterns = [
  'Полосы',
  'Геометрия',
  'Импульс',
  'Граффити',
  'Пламя',
  'Ретро',
  'Восход',
  'Минимализм',
  'Номер',
  'Эмблема',
]
export const sides = ['Оба борта', 'Слева', 'Справа', 'Сверху']
export const layerLimit = 8
export const hex = (n) => '#' + n.toString(16).padStart(6, '0')
export const valid = (s) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s)
const range = (v, lo, hi, fallback) =>
  Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback
export function layer(l = {}) {
  return {
    pattern: range(l?.pattern, 0, patterns.length - 1, 0),
    color: valid(l?.color) ? l.color : '#f6bf49',
    side: range(l?.side, 0, 3, 0),
    size: range(l?.size, 5, 170, 65),
    x: range(l?.x, 0, 100, 50),
    y: range(l?.y, 0, 100, 60),
    angle: range(l?.angle, -180, 180, 0),
    alpha: range(l?.alpha, 1, 100, 100),
    number: range(l?.number, 0, 999, 67),
  }
}
export function design(raw) {
  const colors = {}
  for (const key of Object.keys(zones)) if (valid(raw?.colors?.[key])) colors[key] = raw.colors[key]
  return {
    finish: range(raw?.finish, 0, pigments.length - 1, 0),
    colors,
    layers: Array.isArray(raw?.layers) ? raw.layers.slice(0, layerLimit).map(layer) : [],
  }
}
export function designPrice(before, after) {
  if (!after) return 0
  const a = design(before),
    b = design(after)
  const changed = Object.keys(b.colors).filter((k) => a.colors[k] !== b.colors[k]).length
  return (
    (a.finish === b.finish ? 0 : [0, 230, 260, 350, 490, 850, 560, 940, 690][b.finish]) +
    changed * 120 +
    b.layers.filter((l, i) => JSON.stringify(a.layers[i]) !== JSON.stringify(l)).length * 90
  )
}
