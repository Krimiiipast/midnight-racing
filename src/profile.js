const key = 'mr-career-v3'
export const challenges = {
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
  return {
    wins: list('wins'),
    found: list('found'),
    done: list('done'),
    achievements: list('achievements'),
    builds: data.builds ?? {},
    selected: data.selected,
  }
}
export const earned = (p, id) => !id || challenges[id][2](p) >= challenges[id][1]
export function condition(p, id) {
  if (!id) return ''
  const [label, goal, count] = challenges[id]
  return label + ' · ' + Math.min(goal, count(p)) + '/' + goal
}
export function load() {
  try {
    return profile(JSON.parse(localStorage.getItem(key)) ?? {})
  } catch {
    return profile()
  }
}
export const career = load()
export function save(p = career, storage) {
  try {
    ;(storage ?? localStorage).setItem(key, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
export function award(p, id, category) {
  const list = p[category]
  if (!list.includes(id)) list.push(id)
  if (category === 'wins' && !p.done.includes(id)) p.done.push(id)
  const gained = Object.keys(challenges).filter((k) => !p.achievements.includes(k) && earned(p, k))
  p.achievements.push(...gained)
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
  ],
  wheels: ['Диски', ['Заводские'], ['Звезда', 'courier'], ['Турбина', 'series']],
  wing: ['Спойлер', ['Нет'], ['Лип', 'first'], ['Высокий', 'series']],
  front: ['Передний бампер', ['Заводской'], ['Сплиттер', 'courier'], ['Гран туризмо', 'drift']],
  rear: ['Задний бампер', ['Заводской'], ['Диффузор', 'first'], ['Трек', 'master']],
  skirts: ['Пороги', ['Заводские'], ['Аэро', 'clock'], ['Карбон', 'series']],
  nitro: ['Нитро', ['Нет'], ['Баллон 4 с', 'first'], ['Баллон 6 с', 'series']],
}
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
