import { design, designPrice } from './design.js'
import { catalog, fleet } from './fleet.js'
const key = 'mr-career-v4'
export const series = [
  ['Городской кубок', ['sprint0', 'sprint1', 'sprint2'], 5500],
  ['Ночной чемпионат', ['sprint3', 'sprint4', 'sprint5', 'circuit'], 8500],
  ['За городом', ['bridges', 'south', 'return'], 11000],
  ['Лига дуэлей', ['duel1', 'duel2', 'duel3'], 12000],
  ['Кубок CARBON', ['r120', 'deluge', 'block', 'duel4', 'autodrome'], 15000],
  ['Финал', ['ring', 'final'], 17000],
]
export const level = (p) => 1 + Math.floor(p.rep / 300)
export const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽'
export const starters = ['coupe', 'sedan', 'hatch']
export const carPrices = {
  ...Object.fromEntries(catalog.filter((c) => c.local).map((c) => [c.id, c.price])),
  sport: 3700,
  tourer: 4200,
  mini: 3500,
  retro: 5800,
  arrow: 13000,
  pony: 7500,
  classic: 6000,
  kaido: 8200,
  blitz: 12500,
  phantom: 20000,
}
export const costs = {
  body: [0, 200, 250, 450, 650, 800],
  metal: [0, 180, 360, 600],
  wheels: [0, 750, 1200],
  wing: [0, 520, 960],
  front: [0, 420, 820],
  rear: [0, 420, 820],
  skirts: [0, 400, 700],
  hood: [0, 420, 710],
  arches: [0, 380, 660],
  grille: [0, 230, 390],
  pipes: [0, 320, 580],
  stance: [0, 240, 410],
  tint: [0, 180, 270],
  lights: [0, 260, 480],
  trim: [0, 220, 330],
  nitro: [0, 900, 1750],
  engine: [0, 1850, 4200],
  brakes: [0, 760, 1650],
  suspension: [0, 960, 1800],
}

export const challenges = {
  rival: ['Победить Искру', 1, (p) => Number(p.wins.includes('duel1'))],
  veteran: ['Победить Гранита', 1, (p) => Number(p.wins.includes('duel2'))],
  champion: ['Победить Вьюгу', 1, (p) => Number(p.wins.includes('duel3'))],
  known: ['Репутация', 300, (p) => p.rep],
  pro: ['Репутация', 900, (p) => p.rep],
  legend: ['Репутация', 1800, (p) => p.rep],
  hidden: ['Найти машину у старого ангара', 1, (p) => Number(p.discoveries.includes('Ангар'))],
  stamps: ['Собрать дорожные значки', 5, (p) => p.tokens.length],
  first: ['Первая победа', 1, (p) => p.wins.length],
  series: ['Выиграть разные гонки', 3, (p) => p.wins.length],
  courier: ['Миссия «Экспресс»', 1, (p) => Number(p.done.includes('express'))],
  drift: ['Пройти «Боковой ход»', 1, (p) => Number(p.done.includes('slide'))],
  explore: ['Найти тайники', 2, (p) => p.found.length],
  clock: ['Пройти «Северное время»', 1, (p) => Number(p.done.includes('timed'))],
  master: ['Завершить разные события', 6, (p) => p.done.length],
}
export function profile(data = {}) {
  const list = (k) =>
    Array.isArray(data[k]) ? [...new Set(data[k].filter((x) => typeof x === 'string'))] : []
  const value = (n, def = 0) => (Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER ? n : def)
  const stats = {}
  for (const name of ['seconds', 'meters', 'wins', 'races', 'duels', 'income', 'record'])
    stats[name] = value(data.stats?.[name])
  const builds = {},
    designs = {}
  for (const car of catalog) {
    const raw = data.builds?.[car.id]
    if (data.designs?.[car.id]) designs[car.id] = design(data.designs[car.id])
    if (raw && typeof raw === 'object')
      builds[car.id] = Object.fromEntries(
        Object.entries(raw).filter(
          ([k, v]) => Object.hasOwn(costs, k) && Number.isInteger(v) && costs[k][v] != null,
        ),
      )
  }
  return {
    version: 5,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 30) : 'Пилот',
    savedAt: value(data.savedAt),
    dirt: Object.fromEntries(catalog.map((c) => [c.id, Math.min(1, value(data.dirt?.[c.id]))])),
    fuel: Object.fromEntries(catalog.map((c) => [c.id, Math.min(1, value(data.fuel?.[c.id], 1))])),
    panels: Object.fromEntries(
      catalog.map((c) => [
        c.id,
        ['front', 'rear', 'sideDamage'].map((k, i) =>
          Math.min(1, value(data.panels?.[c.id]?.[i], i ? 0 : value(data.damage?.[c.id]))),
        ),
      ]),
    ),
    cash: Math.floor(value(data.cash, 1800)),
    rep: Math.floor(value(data.rep)),
    stats,
    owned: [...new Set([...starters, ...list('owned').filter((id) => catalog.some((c) => c.id === id))])],
    purchases: list('purchases'),
    claimed: list('claimed'),
    discoveries: list('discoveries'),
    tokens: [...new Set(list('tokens').map((v) => new Map(Object.entries({ Днепр: 'Сквер' })).get(v) ?? v))],
    visited: [
      ...new Set(
        list('visited').map(
          (v) =>
            new Map(
              Object.entries({
                Заднепровье: 'Заднепровский район',
                Ленинский: 'Ленинский район',
                Промышленный: 'Промышленный район',
                Заречный: 'Северная промзона',
                Набережная: 'Восточный бульвар',
              }),
            ).get(v) ?? v,
        ),
      ),
    ],
    damage: Object.fromEntries(catalog.map((c) => [c.id, Math.min(1, value(data.damage?.[c.id]))])),
    wins: list('wins'),
    found: [
      ...new Set(
        list('found').map((v) => new Map(Object.entries({ Причал: 'Смотровая площадка' })).get(v) ?? v),
      ),
    ],
    done: list('done'),
    achievements: list('achievements'),
    builds,
    designs,
    selected: catalog.some((c) => c.id === data.selected) ? data.selected : 'coupe',
  }
}
export const earned = (p, id) => !id || challenges[id][2](p) >= challenges[id][1]
export function condition(p, id) {
  if (!id) return ''
  const [label, goal, count] = challenges[id]
  return label + ' · ' + Math.min(goal, count(p)) + '/' + goal
}
export function parse(raw) {
  const data = JSON.parse(raw)
  if (
    ![4, 5].includes(data?.version) ||
    !Number.isSafeInteger(data.cash) ||
    data.cash < 0 ||
    !Array.isArray(data.owned) ||
    !Array.isArray(data.done) ||
    !data.stats
  )
    throw new Error('Неверный формат сохранения')
  const p = profile(data)
  for (const [id, b] of Object.entries(p.builds))
    for (const [k, n] of Object.entries(b)) if (n && !p.purchases.includes(item(id, k, n))) delete b[k]
  if (!p.owned.includes(p.selected)) p.selected = 'coupe'
  return p
}
export function legacy(storage) {
  try {
    const db = storage ?? localStorage
    for (const k of [key, key + '-backup']) {
      const raw = db.getItem(k)
      if (raw)
        try {
          return parse(raw)
        } catch {}
    }
    const old = JSON.parse(db.getItem('mr-career-v3'))
    if (old) {
      const p = profile(old)
      p.stats.wins = p.stats.races = p.wins.length
      p.rep = p.done.length * 90 + p.found.length * 35
      for (const c of fleet.slice(3, 8)) if (earned(p, c.unlock)) p.owned.push(c.id)
      for (const [id, b] of Object.entries(p.builds))
        for (const [k, n] of Object.entries(b)) if (n) p.purchases.push(item(id, k, n))
      for (const [name, ids] of series) if (ids.every((id) => p.wins.includes(id))) p.claimed.push(name)
      return p
    }
  } catch {}
  return profile()
}
const slotKey = (i) => 'mr-carbon-slot-' + i
export const slots = [1, 2, 3, 4, 5]
export let active = 0
let revision
export function readSlot(i, db = localStorage) {
  const k = slotKey(i)
  const raw = db.getItem(k)
  if (raw === null) return null
  try {
    return parse(raw)
  } catch (error) {
    try {
      if (JSON.parse(raw)?.version > 5) throw new RangeError('Более новая версия профиля')
    } catch (e) {
      if (e instanceof RangeError) throw e
    }
    const backup = db.getItem(k + '-backup')
    if (!backup) throw error
    return parse(backup)
  }
}
export function selectSlot(i, db = localStorage) {
  const next = readSlot(i, db)
  if (!next || !slots.includes(i)) return false
  db.setItem('mr-active', String(i))
  active = i
  revision = db.getItem(slotKey(i))
  Object.assign(career, next)
  return true
}
export function storeSlot(i, p, db = localStorage) {
  if (!slots.includes(i)) throw Error('Слот не выбран')
  const k = slotKey(i),
    old = db.getItem(k)
  if (i === active && old !== revision) throw Error('Профиль изменён в другой вкладке')
  if (old) {
    readSlot(i, db)
    let valid = false
    try {
      valid = !!parse(old)
    } catch {}
    if (valid) db.setItem(k + '-backup', old)
  }
  const written = Date.now(),
    raw = JSON.stringify({ ...p, savedAt: written })
  db.setItem(k, raw)
  if (i === active) revision = raw
  p.savedAt = written
}
export function removeSlot(i, db = localStorage) {
  if (i === active) {
    db.removeItem('mr-active')
    active = 0
    revision = null
    Object.assign(career, profile())
  }
  db.removeItem(slotKey(i) + '-backup')
  db.removeItem(slotKey(i))
}
export function save(p = career, storage) {
  try {
    if (!active) return false
    storeSlot(active, p, storage)
    return true
  } catch {
    return false
  }
}
export const item = (id, k, n) => [id, k, n].join('/')
export function buyCar(p, id) {
  const c = fleet.find((c) => c.id === id)
  if (!c || !earned(p, c.unlock)) return false
  if (!p.owned.includes(id)) {
    const price = carPrices[id]
    if (!price || p.cash < price) return false
    p.cash -= price
    p.owned.push(id)
  }
  p.selected = id
  return true
}
export const repairCost = (p, id) => Math.ceil(600 * p.damage[id])
export function quote(p, id, draft, fix = false, appearance) {
  if (!p.owned.includes(id)) return Infinity
  let total = (fix ? repairCost(p, id) : 0) + designPrice(p.designs?.[id], appearance)
  for (const [k, n] of Object.entries(draft)) {
    if (
      !Object.hasOwn(costs, k) ||
      !Number.isInteger(n) ||
      costs[k][n] == null ||
      !earned(p, parts[k][1 + n][1])
    )
      return Infinity
    if (!p.purchases.includes(item(id, k, n))) total += costs[k][n]
  }
  return total
}
export function install(p, id, draft, fix = false, appearance) {
  const total = quote(p, id, draft, fix, appearance)
  if (!Number.isFinite(total) || total > p.cash) return false
  p.cash -= total
  if (fix) {
    p.damage[id] = 0
    p.panels[id] = [0, 0, 0]
  }
  for (const [k, n] of Object.entries(draft))
    if (n && !p.purchases.includes(item(id, k, n))) p.purchases.push(item(id, k, n))
  if (appearance) (p.designs ??= {})[id] = design(appearance)
  p.builds[id] = { ...draft }
  return true
}
export function prize(c, difficulty, rank = 1) {
  const base = c.duel ? 3100 : c.total > 2400 ? 5100 : c.total > 1000 ? 2450 : 1150
  return Math.round(
    base *
      [0.8, 1, 1.3][difficulty] *
      (rank === 1 ? 1 : !c.race || c.duel ? 0 : rank === 2 ? 0.55 : rank === 3 ? 0.28 : 0),
  )
}
export function pay(p, c, difficulty, rank) {
  let cash = c ? prize(c, difficulty, rank) : 0,
    rep = cash ? Math.round(cash / 18) + 20 : 0
  if (c?.race) {
    p.stats.races++
    if (rank === 1) {
      p.stats.wins++
      if (c.duel) p.stats.duels++
    }
  }
  const bonuses = []
  for (const [name, ids, bonus] of series)
    if (!p.claimed.includes(name) && ids.every((id) => p.wins.includes(id))) {
      p.claimed.push(name)
      cash += bonus
      rep += 200
      bonuses.push(name)
    }
  p.rep += rep
  const keys = Object.keys(challenges).filter((k) => !p.achievements.includes(k) && earned(p, k))
  p.achievements.push(...keys)
  cash += keys.length * 300
  p.cash += cash
  p.stats.income += cash
  return { cash, rep, keys, bonuses }
}
export function award(p, id, category) {
  const list = p[category]
  if (!list.includes(id)) list.push(id)
  if (category === 'wins' && !p.done.includes(id)) p.done.push(id)
  const gained = Object.keys(challenges).filter((k) => !p.achievements.includes(k) && earned(p, k))
  p.achievements.push(...gained)
  p.cash += gained.length * 300
  p.stats.income += gained.length * 300
  return gained
}
export const parts = {
  body: [
    'Кузов',
    ['Заводской'],
    ['Графит', null, 0x354351],
    ['Лёд', null, 0xd3e0ef],
    ['Коралл', 'first', 0xd33324],
    ['Электрик', 'explore', 0x513ad5],
    ['Лайм', 'drift', 0xbded28],
  ],
  metal: [
    'Цвет дисков',
    ['Серебро', null, 0xa7abb6],
    ['Антрацит', null, 0x333949],
    ['Бронза', 'clock', 0xbf8144],
    ['Хром', 'stamps', 0xf3ffff],
  ],
  wheels: ['Диски', ['Заводские'], ['Звезда', 'courier'], ['Турбина', 'series']],
  wing: ['Спойлер', ['Нет'], ['Лип', 'first'], ['Высокий', 'series']],
  front: ['Передний бампер', ['Заводской'], ['Сплиттер', 'courier'], ['Гран туризмо', 'drift']],
  rear: ['Задний бампер', ['Заводской'], ['Диффузор', 'first'], ['Трек', 'master']],
  skirts: ['Пороги', ['Заводские'], ['Аэро', 'clock'], ['Карбон', 'series']],
  hood: ['Капот', ['Заводской'], ['Жабры'], ['Воздухозаборник']],
  arches: ['Арки', ['Заводские'], ['Кромка'], ['Расширение']],
  grille: ['Решётка', ['Заводская'], ['Ламели'], ['Вертикальная']],
  pipes: ['Выхлоп', ['Заводской'], ['Двойной'], ['Квадро']],
  trim: ['Акцент', ['Нет'], ['Буксирное кольцо'], ['Канарды']],
  stance: ['Клиренс', ['Заводской'], ['−25 мм'], ['−50 мм']],
  tint: ['Тонировка', ['Заводская'], ['Дымчатая'], ['Ночная']],
  lights: ['Оптика', ['Заводская'], ['Лёд'], ['Янтарь']],
  engine: ['Двигатель', ['Штатный'], ['Впуск', 'first'], ['Турбо', 'pro']],
  brakes: ['Тормоза', ['Штатные'], ['Вентилируемые', 'courier'], ['Керамика', 'known']],
  suspension: ['Подвеска', ['Штатная'], ['Спорт', 'first'], ['Трек', 'veteran']],
  nitro: ['Нитро', ['Нет'], ['Баллон 4 с', 'first'], ['Баллон 6 с', 'series']],
}
export const career = profile()
try {
  const id = Number(localStorage.getItem('mr-active'))
  if (slots.includes(id)) selectSlot(id)
} catch {}
export function buildFor(p, id) {
  const saved = p.builds[id] ?? {}
  return Object.fromEntries(
    Object.entries(parts).map(([name, options]) => {
      const n = saved[name],
        value = options[n + 1]
      return [name, Number.isInteger(n) && n >= 0 && value && earned(p, value[1]) ? n : 0]
    }),
  )
}

export function tuned(spec, b) {
  const e = b.engine ?? 0,
    t = b.brakes ?? 0,
    s = b.suspension ?? 0
  return {
    ...spec,
    power: Math.round(spec.power * (1 + e * 0.12)),
    top: Math.round(spec.top * (1 + e * 0.038)),
    launch: spec.launch * (1 + e * 0.086),
    braking: spec.braking * (1 + t * 0.11),
    grip: spec.grip * (1 + s * 0.08),
    turn: spec.turn * (1 + s * 0.04),
    suspension: s,
    nitroLevel: b.nitro ?? 0,
  }
}
