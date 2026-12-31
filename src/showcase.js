import { badge, grade, grades, rating } from './performance.js'
import { career, carPrices, earned, buildFor, money, tuned } from './profile.js'
import { sprint } from './fleet.js'

const pictures = import.meta.glob('./thumbnails/*.webp', { query: '?inline', import: 'default', eager: true })
const $ = (s) => document.querySelector(s)
const price = (c) => carPrices[c.id] ?? 0
const status = (c) =>
  career.owned.includes(c.id) ? 'В гараже' : earned(career, c.unlock) ? 'Открыто' : 'Закрыто'
const equipped = (c) => tuned(c, buildFor(career, c.id))

export function showcase(select) {
  const localPictures = new Map()
  const filter = $('#filters'),
    rail = $('#modelsList')
  let rows = [],
    focus
  const specs = new Map()
  function option(el, text, value = text) {
    el.add(new Option(text, value))
  }
  function group(title, values) {
    const el = document.createElement('select')
    el.setAttribute('aria-label', title)
    option(el, title, '')
    for (const v of values) option(el, v)
    el.onchange = apply
    filter.append(el)
    return el
  }
  const cost = group('Цена', ['До 5 000 ₽', 'До 10 000 ₽', 'Дороже 10 000 ₽']),
    body = group('Кузов', []),
    access = group('Статус', ['В гараже', 'Открыто', 'Закрыто']),
    rank = group('Рейтинг', ['От 400', 'От 600', 'От 750', 'Сначала мощные'])
  let tier = ''
  for (const g of ['', ...grades]) {
    const el = document.createElement('button')
    el.textContent = g || 'Все'
    el.dataset.grade = g
    el.onclick = () => {
      tier = g
      apply()
    }
    $('#grades').append(el)
  }
  function apply() {
    for (const el of $('#grades').children) el.setAttribute('aria-pressed', String(tier === el.dataset.grade))
    const list = rows.filter((c) => {
      const n = specs.get(c.id).rating
      return (
        (!tier || tier === grade(n)) &&
        (!body.value || body.value === c.type) &&
        (!access.value || access.value === status(c)) &&
        [true, price(c) <= 5000, price(c) <= 10000, price(c) > 10000][cost.selectedIndex] &&
        n >= [0, 400, 600, 750, 0][rank.selectedIndex]
      )
    })
    if (rank.selectedIndex === 4) list.sort((a, b) => specs.get(b.id).rating - specs.get(a.id).rating)
    rail.replaceChildren()
    list.forEach((c, i) => {
      const card = document.createElement('button')
      card.dataset.id = c.id
      card.style.setProperty('--swatch', '#' + c.color.toString(16).padStart(6, '0'))
      const tag = document.createElement('small')
      tag.textContent =
        badge(specs.get(c.id)) + '  /  ' + (career.owned.includes(c.id) ? 'Куплено' : money(price(c)))
      const src = localPictures.get(c.id) ?? pictures['./thumbnails/' + c.id + '.webp']
      if (src) {
        const image = document.createElement('img')
        image.src = src
        image.alt = ''
        image.draggable = false
        card.append(image)
      }
      card.title = c.name + ' · ' + status(c) + ' · ' + badge(specs.get(c.id))
      card.append(tag, c.name)
      card.onclick = () => {
        focus = c.id
        select(list, i)
      }
      rail.append(card)
    })
    if (!list.length) {
      const reset = document.createElement('button')
      reset.textContent = 'Нет совпадений · Сбросить фильтры'
      reset.onclick = clear
      rail.append(reset)
    }
    select(
      list,
      Math.max(
        0,
        list.findIndex((c) => c.id === focus),
      ),
    )
  }
  function clear() {
    tier = ''
    for (const el of filter.querySelectorAll('select')) el.selectedIndex = 0
    apply()
  }
  return {
    thumbnail(id, canvas) {
      if (localPictures.has(id)) return
      const thumb = document.createElement('canvas')
      thumb.width = 192
      thumb.height = 96
      const side = Math.min(canvas.width, canvas.height * 1.65)
      thumb
        .getContext('2d')
        .drawImage(
          canvas,
          (canvas.width - side) / 2,
          (canvas.height - side / 2) / 2,
          side,
          side / 2,
          0,
          0,
          192,
          96,
        )
      const src = thumb.toDataURL('image/webp', 0.84)
      localPictures.set(id, src)
      const card = rail.querySelector('button[data-id="' + id + '"]')
      if (card) {
        const image = new Image()
        image.alt = ''
        image.src = src
        image.draggable = false
        card.prepend(image)
      }
    },
    open(all, id, service) {
      $('#showcase').hidden = !!service
      if (service) return
      rows = all
      focus = id
      specs.clear()
      for (const c of rows) {
        const car = equipped(c)
        car.rating = rating(car)
        specs.set(c.id, car)
      }
      body.length = 1
      for (const type of new Set(rows.map((c) => c.type))) option(body, type)
      clear()
    },
    focus(c) {
      focus = c.id
      for (const card of rail.children) {
        const on = card.dataset.id === focus
        card.setAttribute('aria-pressed', String(on))
        if (on) card.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      const current = specs.get(career.selected) ?? specs.get(rows[0].id)
      const delta = (a, b) => {
        const d = Math.round((a - b) * 10) / 10
        return (d > 0 ? '+' : '') + d
      }
      $('#comparison').textContent =
        c.id === current.id
          ? 'Текущая машина'
          : 'К ' +
            current.name +
            '　' +
            delta(rating(c), current.rating) +
            ' PI　·　' +
            delta(c.power, current.power) +
            ' л. с.　·　' +
            delta(sprint(c), sprint(current)) +
            ' с'
      $('#ownership').textContent = status(c) + '　·　' + (price(c) ? money(price(c)) : 'Стартовая')
    },
  }
}
