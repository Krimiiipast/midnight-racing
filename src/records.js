import { eligibility } from './competition.js'
import { tuned, buildFor } from './profile.js'
import { findCar } from './fleet.js'
import { career as p, series, money, level, earned, challenges } from './profile.js'
import { courses } from './race.js'
import { fleet } from './fleet.js'
import { zones } from './navigation.js'
import { secrets, badges, barn } from './roads.js'

const $ = (s) => document.querySelector(s)
export function records(navigate, active) {
  const panel = $('#sheet')
  function heading(title) {
    const h = document.createElement('h3')
    h.textContent = title
    panel.append(h)
  }
  function row(label, value, go) {
    const el = document.createElement(go ? 'button' : 'div'),
      val = document.createElement('strong')
    val.textContent = value
    el.append(label, val)
    if (go) el.onclick = go
    panel.append(el)
  }
  function view(tab) {
    panel.replaceChildren()
    panel.scrollTop = 0
    for (const b of document.querySelectorAll('#recordTabs button')) b.classList.toggle('on', b === tab)
    if (tab.id === 'cup') {
      const raced = new Set()
      function link(c) {
        raced.add(c.id)
        const locked = eligibility(p, c, tuned(findCar(p.selected), buildFor(p, p.selected)))
        const state = p.done.includes(c.id) ? '✓ ' : !locked ? '' : locked + '  ·  '
        row(
          c.name + ' · ' + (c.total / 1000).toFixed(1) + ' км',
          state + (active ? '' : 'GPS ›'),
          active ? null : () => navigate(c),
        )
      }
      if (active) heading('Завершите событие для выбора маршрута')
      for (const [name, ids, bonus] of series) {
        const n = ids.filter((id) => p.wins.includes(id)).length
        heading(
          name +
            '　' +
            n +
            '/' +
            ids.length +
            '　' +
            (p.claimed.includes(name) ? '✓ Получено' : money(bonus)),
        )
        for (const id of ids) link(courses.find((c) => c.id === id))
      }
      heading('Дополнительные задания')
      for (const c of courses) if (!raced.has(c.id)) link(c)
    } else if (tab.id === 'awards') {
      heading('Достижения　·　300 ₽ за каждое')
      for (const [id, [title, goal, count]] of Object.entries(challenges))
        row(title, earned(p, id) ? '✓' : count(p) + ' / ' + goal)
      heading('Дорожные значки')
      for (const spot of badges) row(spot.name, p.tokens.includes(spot.name) ? '✓' : '◇')
      heading('Подсказка')
      row('Nevsky 67', 'Ищите тупик к западу от шоссе за АЗС')
    } else {
      const visited = zones.filter(([name]) => p.visited.includes(name)).length
      const done = courses.filter((c) => p.done.includes(c.id)).length
      heading('Карьера　·　' + completion(p) + '%')
      row('Баланс', money(p.cash))
      row('Репутация', 'Ур. ' + level(p) + '　' + (p.rep % 300) + ' / 300 REP')
      row(
        'За рулём',
        Math.floor(p.stats.seconds / 3600) +
          ' ч ' +
          Math.floor((p.stats.seconds / 60) % 60) +
          ' мин ' +
          Math.floor(p.stats.seconds % 60) +
          ' с',
      )
      row('Пробег', (p.stats.meters / 1000).toFixed(2) + ' км')
      row('Рекорд скорости', Math.round(p.stats.record) + ' км/ч')
      row('Победы / завершённые гонки', p.stats.wins + ' / ' + p.stats.races)
      row('Победы в дуэлях', p.stats.duels)
      row('Всего заработано', money(p.stats.income))
      row('Открыто автомобилей', fleet.filter((c) => earned(p, c.unlock)).length + ' / ' + fleet.length)
      row('В гараже', p.owned.length)
      row('Куплено деталей', p.purchases.length)
      row('Постоянные события', done + ' / ' + courses.length)
      row('Районы', visited + ' / ' + zones.length)
      row('Тайники', p.found.length + ' / ' + secrets.length)
      row('Значки', p.tokens.length + ' / ' + badges.length)
      row('Скрытый автомобиль', p.discoveries.includes(barn.name) ? 'Найден' : 'Не найден')
      heading('Исследование районов')
      for (const [name] of zones) row(name, p.visited.includes(name) ? '✓' : '—')
    }
  }
  for (const b of document.querySelectorAll('#recordTabs button')) b.onclick = () => view(b)
  view($('#summary'))
}

export function completion(p) {
  const visited = zones.filter(([name]) => p.visited.includes(name)).length
  const done = courses.filter((c) => p.done.includes(c.id)).length
  const score =
    done +
    visited +
    badges.filter((b) => p.tokens.includes(b.name)).length +
    secrets.filter((s) => p.found.includes(s.name)).length +
    Number(p.discoveries.includes(barn.name))
  const total = courses.length + zones.length + secrets.length + badges.length + 1
  return Math.floor((100 * score) / total)
}
