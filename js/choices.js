// One transient in-page list for every filter, including copies inside the mobile filter sheet.
;(() => {
  // Measure before first render, independent of the current page's length.
  // A scrollbar may be hidden even in an engine supporting scrollbar-gutter.
  function reserveScrollbar() {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;visibility:hidden;width:80px;height:80px;overflow:scroll'
    document.body.append(probe)
    const gap = probe.offsetWidth - probe.clientWidth
    probe.remove()
    document.documentElement.classList.toggle('classicScroll', gap > 0)
    document.documentElement.style.setProperty('--scroll-gap', gap + 'px')
  }
  reserveScrollbar()

  let active = null

  function closeChoices(restore = true) {
    if (!active) return false
    const { button, layer, host } = active
    active = null
    layer.remove()
    host.classList.remove('choiceHost')
    document.documentElement.classList.remove('choosing')
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-controls')
    if (restore && button.isConnected) button.focus({ preventScroll: true })
    window.dispatchEvent(new CustomEvent('choiceschange', { detail: false }))
    return true
  }
  window.closeChoices = closeChoices

  // The visual viewport shrinks separately when a phone's software keyboard appears.
  function position() {
    if (!active) return
    const { layer, menu, button, host } = active
    if (!button.isConnected || !button.getClientRects().length) return closeChoices(false)
    const viewport = window.visualViewport
    const width = viewport?.width || innerWidth
    const height = viewport?.height || innerHeight
    const left = viewport?.offsetLeft || 0
    const top = viewport?.offsetTop || 0
    const anchor = button.getBoundingClientRect()
    const below = top + height - anchor.bottom - 16
    const above = anchor.top - top - 16
    const sheet = width < 620 || height < 470 || host === modal
    layer.classList.toggle('choiceSheet', sheet)
    Object.assign(layer.style, {
      top: top + 'px', left: left + 'px',
      width: width + 'px', height: height + 'px',
    })
    if (sheet) {
      menu.removeAttribute('style')
      return
    }
    const upwards = below < Math.min(340, height * .5) && above > below
    const w = Math.min(width - 24, Math.max(anchor.width, active.preferredWidth))
    Object.assign(menu.style, {
      width: w + 'px',
      maxHeight: Math.max(100, upwards ? above : below) + 'px',
      left: Math.min(width - w - 12, Math.max(12, anchor.left - left)) + 'px',
      top: upwards ? 'auto' : anchor.bottom - top + 6 + 'px',
      bottom: upwards ? top + height - anchor.top + 6 + 'px' : 'auto',
    })
  }

  function highlight(index, keyboard) {
    const a = active
    const { list, search, visible } = a
    a.current?.classList.remove('pointed')
    a.current = visible[Math.max(0,Math.min(index, visible.length - 1))]
    for (const node of [list,search]) {
      if (!node) continue
      if (a.current) node.setAttribute('aria-activedescendant', a.current.id)
      else node.removeAttribute('aria-activedescendant')
    }
    if (!a.current) return
    a.current.classList.toggle('pointed', keyboard)
    const bounds = list.getBoundingClientRect()
    const option = a.current.getBoundingClientRect()
    if (option.top < bounds.top) list.scrollTop -= bounds.top - option.top
    else if (option.bottom > bounds.bottom) list.scrollTop += option.bottom - bounds.bottom
  }

  function choose(option) {
    if (!option || !active) return
    const { button, host } = active
    const value = option.dataset.value
    const text = option.textContent.trim()
    const changed = value !== button.value
    button.value = value
    button.querySelector('span').textContent = text
    button.setAttribute('aria-label', button.dataset.name + '，' + text)
    closeChoices(false)
    if (changed) button.dispatchEvent(new Event('change', { bubbles: true }))
    // Changing a bank filter can rebuild the whole bank or the parent sheet.
    const replacement = host.querySelector('button[data-filter="' + button.dataset.filter + '"]')
    replacement?.focus({ preventScroll: true })
  }

  function open(button, keyboard) {
    closeChoices(false)
    const { name, filter } = button.dataset
    const options = JSON.parse(button.dataset.choices)
    const host = button.closest('dialog[open]') || document.body
    const area = /area$/i.test(filter)
    const year = /year$/i.test(filter)
    const wide = area || /topic|chapter/i.test(filter)
    const title = filter === 'chapter' ? name : '选择' + name
    const layer = document.createElement('div')
    layer.className = 'choiceLayer'
    layer.innerHTML = `<section class="choiceMenu" role="dialog" aria-modal="true" aria-labelledby="choiceTitle">
      <div class="choiceHead"><h2 id="choiceTitle">${esc(title)}</h2>
        <button type="button" class="choiceClose" aria-label="关闭选项">${ic('x')}</button>
      </div>
      ${options.length >= 12 ? `<div class="choiceQuery">${ic('search',18)}
        <input id="choiceSearch" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list"
          aria-controls="choiceList" aria-label="搜索${esc(name)}" placeholder="搜索${esc(name)}" autocomplete="off" />
        <button type="button" class="choiceErase" aria-label="清空搜索" hidden>${ic('x',17)}</button>
      </div>` : ''}
      <div id="choiceList" class="${area ? 'regions' : year ? 'years' : ''}" tabindex="0" role="listbox" aria-labelledby="choiceTitle">
        ${options.map(([v, label],i) => `<div id="choice-${i}" role="option" data-value="${esc(v)}"
          aria-selected="${String(v)===button.value}"><span>${esc(label)}</span>${ic('check',18)}</div>`).join('')}
      </div>
      <div class="choiceEmpty" role="status" hidden>没有匹配项，请换个关键词</div>
    </section>`
    host.append(layer)
    host.classList.add('choiceHost')
    document.documentElement.classList.add('choosing')
    button.setAttribute('aria-expanded', 'true')
    button.setAttribute('aria-controls', 'choiceList')
    const list = layer.querySelector('#choiceList')
    const search = layer.querySelector('#choiceSearch')
    const erase = layer.querySelector('.choiceErase')
    const items = Array.from(list.children)
    active = {
      button, host, layer, list, search, visible: items,
      preferredWidth: (wide ? 360 : 224) * (document.body.classList.contains('board') ? 1.1 : 1),
      menu: layer.querySelector('.choiceMenu'),
    }
    position()
    if (!active) return
    function update() {
      const query = search.value.trim().toLowerCase()
      // Keep the input under the pointer as a long list narrows to a few matches.
      if (query && !layer.classList.contains('searching')) {
        layer.style.setProperty('--choice-height', active.menu.offsetHeight + 'px')
      }
      layer.classList.toggle('searching', !!query)
      erase.hidden = !query
      active.visible = items.filter(node => {
        node.hidden = !node.textContent.toLowerCase().includes(query) && !node.dataset.value.toLowerCase().includes(query)
        return !node.hidden
      })
      list.scrollTop = 0
      layer.querySelector('.choiceEmpty').hidden = active.visible.length > 0
      highlight(0,true)
    }
    if (search) {
      search.oninput = update
      erase.onclick = () => {
        search.value = ''
        update()
        search.focus({ preventScroll: true })
      }
    }
    layer.onclick = event => {
      event.stopPropagation()
      if (event.target === layer || event.target.closest('.choiceClose')) closeChoices()
      else choose(event.target.closest('[role="option"]'))
    }
    // Do not pop up the on-screen keyboard as soon as a finger taps a filter.
    ;(keyboard && search ? search : list).focus({ preventScroll: true })
    highlight(items.findIndex(node => node.getAttribute('aria-selected') === 'true'),keyboard)
    window.dispatchEvent(new CustomEvent('choiceschange', { detail: true }))
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button.choiceTrigger')
    if (!button) return
    event.stopPropagation()
    open(button, event.detail === 0)
  })

  document.addEventListener('keydown', event => {
    const { key, target } = event
    if (!active) {
      if ((key === 'ArrowDown' || key === 'ArrowUp') && target.matches('button.choiceTrigger')) {
        event.preventDefault()
        open(target,true)
      }
      return
    }
    if (event.isComposing) return
    const { list, search, current, visible, layer } = active
    event.stopPropagation()
    if (key === 'Escape') {
      event.preventDefault()
      closeChoices()
    } else if (key === 'Tab') {
      event.preventDefault()
      const controls = [...layer.querySelectorAll('button:not([hidden]),input,[tabindex="0"]')]
      const next = controls.indexOf(target) + (event.shiftKey ? -1 : 1)
      controls[(next + controls.length) % controls.length].focus({ preventScroll: true })
    } else if (target === list || target === search) {
      if (key === 'Enter' || (key === ' ' && target === list)) {
        event.preventDefault()
        choose(current)
      } else {
        if (target === search && key !== 'ArrowDown' && key !== 'ArrowUp') return
        const cols = Math.max(1, getComputedStyle(list).gridTemplateColumns.split(' ').length)
        const i = visible.indexOf(current)
        const moves = {
          ArrowDown: i+cols, ArrowUp: i-cols, ArrowRight: i+1, ArrowLeft: i-1,
          Home: 0, End: visible.length-1,
        }
        if (Object.hasOwnProperty.call(moves,key)) {
          event.preventDefault()
          highlight(moves[key],true)
        } else if (key === '/' && search) {
          event.preventDefault()
          search.focus()
        }
      }
    }
  },true)
  modal.addEventListener('cancel', event => {
    if (closeChoices()) event.preventDefault()
  })
  modal.addEventListener('close', () => {
    if (active?.host === modal) closeChoices(false)
  })
  window.addEventListener('hashchange', () => closeChoices(false))
  window.addEventListener('resize', position)
  window.visualViewport?.addEventListener('resize',position)
  window.visualViewport?.addEventListener('scroll',position)
})()
