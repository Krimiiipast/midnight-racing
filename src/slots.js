import {
  career,
  profile,
  legacy,
  selectSlot,
  storeSlot,
  readSlot,
  removeSlot,
  slots,
  active,
  money,
  parse,
  save,
} from './profile.js'
import { catalog } from './fleet.js'
import { completion } from './records.js'

export function download(p) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }))
  link.download = 'Midnight-Racing-' + p.name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

export function profiles(panel, enter, leave) {
  const button = (el, label, fn) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      try {
        fn()
      } catch (e) {
        alert(e.message)
      }
    }
    el.append(b)
  }
  const free = () =>
    slots.find((i) => {
      try {
        return !readSlot(i)
      } catch {
        return false
      }
    })
  function load(i) {
    if (selectSlot(i)) enter()
  }
  function create(p, i = free()) {
    if (!i || readSlot(i)) throw Error('Нет свободного слота')
    storeSlot(i, p)
    load(i)
  }
  const fresh = (i = free()) => {
    if (!i) return list()
    const body = panel('Новая игра', list)
    body.innerHTML =
      '<form><label>Имя пилота <input id="pilot" required maxlength="30" autocomplete="off"></label><button>Создать профиль</button></form>'
    const field = body.querySelector('input')
    field.value = 'Пилот ' + i
    field.select()
    body.querySelector('form').onsubmit = (e) => {
      e.preventDefault()
      try {
        if (field.value.trim()) create(profile({ name: field.value }), i)
      } catch (e) {
        alert(e.message)
      }
    }
  }
  const file = document.querySelector('#file')
  file.onchange = async () => {
    const f = file.files[0]
    file.value = ''
    if (!f) return
    try {
      if (f.size > 500000) throw Error('Слишком большой файл')
      create(parse(await f.text()))
    } catch (e) {
      alert(e.message)
    }
  }
  function list() {
    const root = panel('Сохранения', leave)
    if (!free()) root.append('Все слоты заняты. Для импорта нужен свободный слот.')
    else {
      button(root, 'Импорт JSON', () => file.click())
      if (hasLegacy())
        button(root, 'Перенести карьеру 0.4', () => {
          create(legacy())
          localStorage.setItem('mr-migrated', '1')
        })
    }
    for (const i of slots) {
      const el = document.createElement('article')
      root.append(el)
      let p
      try {
        p = readSlot(i)
      } catch (e) {
        el.textContent = i + ' / ' + e.message
        continue
      }
      if (!p) {
        button(el, i + '　＋ Создать профиль', () => fresh(i))
        continue
      }
      if (i === active) p = career
      const minutes = Math.floor(p.stats.seconds / 60)
      const title = document.createElement('strong')
      title.textContent = i + ' / ' + p.name + '　' + completion(p) + '%　' + (i === active ? '●' : '')
      el.append(
        title,
        '　' + new Date(p.savedAt).toLocaleString('ru-RU'),
        document.createElement('br'),
        Math.floor(minutes / 60) +
          ' ч ' +
          (minutes % 60) +
          ' мин · ' +
          money(p.cash) +
          ' · ' +
          p.rep +
          ' REP · Гонки ' +
          p.stats.races +
          ' · Авто ' +
          p.owned.length +
          ' · ' +
          catalog.find((c) => c.id === p.selected)?.name,
        document.createElement('br'),
      )
      button(el, 'Загрузить', () => load(i))
      button(el, 'Переименовать', () => {
        const name = prompt('Имя профиля', p.name)?.trim().slice(0, 30)
        if (name) {
          storeSlot(i, { ...p, name })
          p.name = name
          list()
        }
      })
      button(el, 'Экспорт', () => download(p))
      if (i === active)
        button(el, 'Сохранить', () => {
          if (!save()) throw Error('Не удалось сохранить')
          list()
        })
      button(el, 'Удалить', () => {
        if (!confirm('Удалить профиль «' + p.name + '»?')) return
        const current = active === i
        removeSlot(i)
        if (current) enter()
        else list()
      })
    }
  }
  return { list, fresh }
}
export function hasLegacy() {
  try {
    return (
      !localStorage.getItem('mr-migrated') &&
      !!(localStorage.getItem('mr-career-v4') || localStorage.getItem('mr-career-v4-backup'))
    )
  } catch {
    return false
  }
}
