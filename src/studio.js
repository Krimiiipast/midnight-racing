import { Color, SRGBColorSpace } from 'three'
import { design, layer, layerLimit, patterns, sides, zones, pigments, valid, hex } from './design.js'

function append(parent, tag, text = '') {
  const e = document.createElement(tag)
  e.textContent = text
  parent.append(e)
  return e
}
function button(parent, name, fn) {
  const b = append(parent, 'button', name)
  b.onclick = fn
  return b
}
function field(parent, name, type, value, min, max) {
  const l = append(parent, 'label', name)
  const input = append(l, 'input')
  input.type = type
  if (min != null) Object.assign(input, { min, max })
  input.value = value
  return input
}
function select(parent, name, options, value, fn) {
  const s = append(append(parent, 'label', name), 'select')
  for (const [k, v] of Object.entries(options)) s.add(new Option(v, k))
  s.value = value
  s.onchange = () => fn(s.value)
  return s
}

export function styleEditor(sheet, look, base, refresh) {
  let zone = 'body',
    index = 0
  const history = []
  function save() {
    history.push(design(look))
    if (history.length > 50) history.shift()
    for (const b of sheet.querySelectorAll('.undo')) b.disabled = false
  }
  function change(fn) {
    save()
    fn()
    draw()
    refresh()
  }
  function reset(b) {
    b.className = 'undo'
    b.disabled = !history.length
  }
  const palette = append(sheet, 'section'),
    vinyl = append(sheet, 'section')
  palette.dataset.key = 'palette'
  vinyl.dataset.key = 'vinyl'
  function draw() {
    palette.replaceChildren()
    vinyl.replaceChildren()
    function undo() {
      if (!history.length) return
      Object.assign(look, history.pop())
      draw()
      refresh()
    }
    select(palette, 'Покрытие', pigments, look.finish, (v) => change(() => (look.finish = +v)))
    select(palette, 'Деталь', zones, zone, (v) => {
      zone = v
      draw()
    })
    const picker = field(palette, 'Цвет', 'color', '#000000'),
      code = field(palette, 'HEX', 'text', '')
    code.maxLength = 7
    const row = append(palette, 'div')
    row.className = 'swatches'
    for (const color of [
      '#fbfbf6',
      '#8c9295',
      '#151923',
      '#e33328',
      '#ff861a',
      '#ffce46',
      '#39f4b4',
      '#0486fb',
      '#932ee9',
      '#eb2d8e',
    ]) {
      const b = button(row, '', () => change(() => (look.colors[zone] = color)))
      b.style.background = color
      b.title = color
      b.setAttribute('aria-label', color)
    }
    const channels = append(palette, 'div')
    channels.className = 'channels'
    const rgb = ['R', 'G', 'B'].map((c) => field(channels, c, 'number', 0, 0, 255))
    const sat = field(palette, 'Насыщенность', 'range', 0, 0, 100),
      light = field(palette, 'Яркость', 'range', 0, 0, 100)
    const c = new Color(),
      hsl = {}
    function sync(value, source) {
      c.set(value)
      if (!source) {
        c.getHSL(hsl, SRGBColorSpace)
        sat.value = 100 * hsl.s
        light.value = 100 * hsl.l
      }
      code.value = picker.value = value
      rgb.forEach((f, i) => (f.value = parseInt(value.slice(1 + i * 2, 3 + i * 2), 16)))
    }
    sync(look.colors[zone] ?? hex(base(zone)))
    function modify(value, slider) {
      if (!valid(value)) return
      if (look.colors[zone] !== value) save()
      look.colors[zone] = value
      sync(value, slider)
      refresh()
    }
    code.onchange = () => (valid(code.value) ? modify(code.value) : (code.value = picker.value))
    picker.oninput = () => modify(picker.value)
    for (const f of rgb)
      f.onchange = () =>
        modify(
          '#' +
            rgb
              .map((v) =>
                Math.max(0, Math.min(255, Math.round(+v.value)))
                  .toString(16)
                  .padStart(2, '0'),
              )
              .join(''),
        )
    sat.oninput = light.oninput = () =>
      modify('#' + c.setHSL(hsl.h, sat.value / 100, light.value / 100, SRGBColorSpace).getHexString(), true)
    const actions = append(palette, 'div')
    button(actions, 'Сброс детали', () => change(() => delete look.colors[zone]))
    reset(button(actions, 'Отменить', undo))
    const stack = look.layers
    index = Math.max(0, Math.min(index, stack.length - 1))
    const bar = append(vinyl, 'div')
    button(bar, '+ Слой  ' + stack.length + ' / ' + layerLimit, () =>
      change(() => {
        index = stack.push(layer()) - 1
      }),
    ).disabled = stack.length >= layerLimit
    reset(button(bar, 'Отменить', undo))
    if (!stack.length) {
      append(vinyl, 'p', 'Добавьте рисунок на борта или верх кузова. Последний слой будет сверху.')
      return
    }
    select(
      vinyl,
      'Слой',
      stack.map((v, i) => i + 1 + ' · ' + patterns[v.pattern]),
      index,
      (v) => {
        index = +v
        draw()
      },
    )
    const current = stack[index]
    select(vinyl, 'Рисунок', patterns, current.pattern, (v) => change(() => (current.pattern = +v)))
    select(vinyl, 'Проекция', sides, current.side, (v) => change(() => (current.side = +v)))
    for (const [key, name, min, max] of [
      ['color', 'Цвет'],
      ['number', 'Номер', 0, 999],
      ['size', 'Масштаб', 5, 170],
      ['x', 'Вдоль', 0, 100],
      ['y', 'Поперёк', 0, 100],
      ['angle', 'Поворот', -180, 180],
      ['alpha', 'Непрозрачность', 1, 100],
    ]) {
      if (key === 'number' && current.pattern !== 8) continue
      const f = field(
        vinyl,
        name,
        key === 'color' ? 'color' : key === 'number' ? 'number' : 'range',
        current[key],
        min,
        max,
      )
      let started = false
      f.oninput = () => {
        if (!started) save()
        started = true
        current[key] = key === 'color' ? f.value : layer({ [key]: +f.value })[key]
        f.title = current[key]
        refresh()
      }
      f.onchange = () => (started = false)
    }
    button(vinyl, 'На передний план', () =>
      change(() => {
        stack.push(...stack.splice(index, 1))
        index = stack.length - 1
      }),
    )
    button(vinyl, 'Удалить', () => change(() => stack.splice(index, 1)))
  }
  draw()
  return draw
}
