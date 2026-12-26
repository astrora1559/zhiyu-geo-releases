function hydrate() {
  document.querySelectorAll('img[data-fig]').forEach((im) => {
    const key = im.dataset.fig
    im.src = 'media/' + key.slice(0, 2) + '/' + key + '.webp'
    im.removeAttribute('data-fig')
  })
}
function closeLayer() {
  if (window.closeChoices?.()) return true
  if (!modal.open) return false
  modal.close()
  return true
}

function show(t, html, cls = '') {
  window.closeChoices?.(false)
  modal.className = cls
  modal.setAttribute('aria-label', t)
  modal.innerHTML =
    '<div class="row modalHead"><h2>' +
    esc(t) +
    '</h2>' +
    btn('close', '', 'x', 'square', '关闭') +
    '</div><div class="modalBody">' +
    html +
    '</div>'
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function figure(key) {
  show(
    '查看图表',
    '<div class="imageTools">' +
      btn('zoomOut', '', 'zoom-out', 'square', '缩小') +
      btn('zoomIn', '', 'zoom-in', 'square', '放大') +
      btn('zoomReset', '复位', 'rotate-ccw') +
      btn('pen', '批注', 'pen-line', 'outline') +
      btn('undo', '', 'undo-2', 'square', '撤销') +
      btn('clear', '', 'eraser', 'square', '清除批注') +
      '</div><div class="viewport"><div class="sheet"><img alt="图表" data-fig="' +
      key +
      '"><canvas></canvas></div></div>',
    'viewer',
  )
  hydrate()
  const vp = $('.viewport'),
    sheet = $('.sheet'),
    canvas = $('canvas'),
    ctx = canvas.getContext('2d')
  let scale = 1,
    x = 0,
    y = 0,
    pen = false,
    paths = [],
    drag
  const move = () => (sheet.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')')
  const zoom = (n) => {
    const old = scale
    scale = Math.max(1, Math.min(scale * n, 7))
    x *= scale / old
    y *= scale / old
    if (scale === 1) x = y = 0
    move()
  }
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#df3935'
    ctx.lineWidth = 5
    ctx.lineCap = ctx.lineJoin = 'round'
    paths.forEach((path) => {
      ctx.beginPath()
      path.forEach((p) => ctx.lineTo(...p))
      ctx.stroke()
    })
  }
  const size = () => {
    canvas.width = sheet.offsetWidth * 2
    canvas.height = sheet.offsetHeight * 2
    draw()
  }
  const graphic = $('.sheet img')
  const fit = () => {
    if (!graphic.naturalWidth) return
    const prevW = canvas.width, prevH = canvas.height
    const factor = Math.min(vp.clientWidth * 0.95 / graphic.naturalWidth,
      (vp.clientHeight - 6) / graphic.naturalHeight, 2.5)
    graphic.style.width = Math.floor(graphic.naturalWidth * factor) + 'px'
    const w = sheet.offsetWidth * 2, h = sheet.offsetHeight * 2
    if (prevW && prevH && w && h) paths = paths.map(path =>
      path.map(([px,py]) => [px * w / prevW, py * h / prevH]))
    size()
  }
  graphic.onload = fit
  fit()
  const resize = new ResizeObserver(fit)
  resize.observe(vp)
  modal.addEventListener('close', () => resize.disconnect(), {once:true})
  const point = (e) => {
    const r = canvas.getBoundingClientRect()
    return [((e.clientX - r.left) * 2) / scale, ((e.clientY - r.top) * 2) / scale]
  }
  vp.onpointerdown = (e) => {
    if (drag) return
    vp.setPointerCapture(e.pointerId)
    drag = [e.clientX - x, e.clientY - y, e.pointerId]
    if (pen) paths.push([point(e)])
  }
  vp.onpointermove = (e) => {
    if (!drag || drag[2] !== e.pointerId) return
    if (pen) {
      paths.at(-1).push(point(e))
      draw()
    } else {
      x = e.clientX - drag[0]
      y = e.clientY - drag[1]
      move()
    }
  }
  vp.onlostpointercapture = (e) => {
    if (drag?.[2] === e.pointerId) drag = null
  }
  vp.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.8 : 1.25)
  }
  $('.imageTools').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.act
    if (a === 'pen') {
      pen = !pen
      $('[data-act="pen"]').classList.toggle('chosen', pen)
      vp.style.cursor = pen ? 'crosshair' : 'grab'
    }
    if (a === 'zoomIn') zoom(1.4)
    if (a === 'zoomOut') zoom(0.714)
    if (a === 'zoomReset') zoom(0.01)
    if (a === 'undo') {
      paths.pop()
      draw()
    }
    if (a === 'clear') {
      paths = []
      draw()
    }
  }
}
function showSources() {
      show(
        '资料来源与缺题说明',
        '<div class="prose"><a href="#archive" class="outline">浏览原书、分卷与全部索引 →</a><p>整合《2017—2026 全国高考地理真题汇编》及《近十年高考地理真题研究》江西零基础扩充版。网页保留资料中的答案口径，核对结果仅供自学。配图已压缩。点来源可查看网址，复制到浏览器后可联网核对。</p><p>' +
          esc(notes) +
          '</p><details><summary>开源许可</summary><p>' +
          esc(license) +
          '</p></details></div>',
      )
}
// Both clients validate before asking for confirmation. Never expose the progress JSON in markup.
let pendingApproval = null
function finishImport(approved) {
  const done = pendingApproval
  pendingApproval = null
  done?.(approved)
}
function approveImport(incoming) {
  if (pendingApproval) return false
  const done = Object.keys(incoming.done).length
  const stars = Object.keys(incoming.stars).length
  const read = Object.keys(incoming.read).length
  return new Promise(resolve => {
    pendingApproval = resolve
    if (window.ZhiyuApp) {
      ZhiyuApp.requestImport(done, stars, read)
      return
    }
    show('导入学习记录', `<div class="actionBody">
      <div class="backupStats"><span><b>${done}</b>已练题项</span><span><b>${stars}</b>收藏</span><span><b>${read}</b>已学单元</span></div>
      <p>导入后，本机学习记录将被备份中的记录替换。应用偏好保持不变。</p>
      <div class="actionButtons">${btn('close','取消','','outline')}${btn('acceptImport','确认导入','download','solid')}</div>
    </div>`, 'smallPanel')
    modal.addEventListener('close', () => finishImport(false), { once: true })
  })
}
function showSource(url) {
  if (!/^https?:\/\//i.test(url)) return
  show('来源地址', `<div class="actionBody"><p>将下方地址复制到浏览器，可联网查阅原始资料。</p>
    <div class="urlText" tabindex="0">${esc(url)}</div>
    <div class="actionButtons">${btn('close','关闭','','outline')}${btn('copySource','复制地址','files','solid')}</div>
  </div>`, 'smallPanel')
}
async function copySource(button) {
  const text = modal.querySelector('.urlText')
  if (!text) return
  try {
    if (window.ZhiyuApp) ZhiyuApp.copyLink(text.textContent)
    else await navigator.clipboard.writeText(text.textContent)
    button.innerHTML = ic('check') + '已复制'
  } catch {
    const selection = window.getSelection()
    selection.selectAllChildren(text)
    button.textContent = '请手动复制'
  }
}

function exportData() {
  const a = document.createElement('a')
  a.download = '知屿地理-学习记录.json'
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, db })], { type: 'application/json' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function importData(file, notify = toast) {
  if (!file) return
  try {
    if (file.size > 16 * 1024 * 1024) throw Error()
    const { version, db: incoming } = JSON.parse((await file.text()).replace(/^\uFEFF/, ''))
    incoming.studied ??= {}
    incoming.gate ??= gates[0]
    if (version !== 1) throw Error()
    const valid = (k) => /^[lq]\d+$/.test(k) && !!(k[0] === 'q' ? Q : L)[+k.slice(1)]
    for (const k of Object.keys(blank())) {
      const v = incoming[k]
      if (k === 'gate') {
        if (!gates.includes(v)) throw Error()
        continue
      }
      if (k === 'studied') {
        if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(code => !textbooks.some(m => m[0] === code) || v[code] !== 1)) throw Error()
        continue
      }
      if (k === 'last') {
        if (v !== '' && !valid(v)) throw Error()
        continue
      }
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error()
      for (const [id, val] of Object.entries(v))
        if (
          !valid(['stars', 'recent'].includes(k) ? id : (k === 'read' ? 'l' : 'q') + id) ||
          !['number', 'string'].includes(typeof val)
        )
          throw Error()
    }
    if (!(await approveImport(incoming))) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(incoming))
    } catch {
      notify('存储空间不足，原记录已保留')
      return
    }
    db = incoming
    resetPractice()
    render()
    notify('已导入学习记录')
  } catch {
    notify('无法识别该记录文件')
  }
}
const route = () => {
  try {
    return decodeURIComponent(location.hash.slice(1) || 'home').split('/')
  } catch {
    return ['home']
  }
}
function navigate(hash) {
  if (route().join('/') === hash) render()
  else location.hash = hash
}
let typing
function debounce(fn) {
  clearTimeout(typing)
  typing = setTimeout(fn, 140)
}
let renderId = 0
async function render() {
  clearTimeout(typing)
  modal.close()
  const [page, a, b] = route(),
    id = ++renderId
  const savedTab = window.restoreTab?.path === route().join('/') ? window.restoreTab : null
  window.restoreTab = null
  const oldGroup = current === undefined ? null : Q[current]?.group
  const keepExercise = page === 'q' && oldGroup != null && oldGroup === Q[+a]?.group &&
    window.innerWidth <= 880 && scrollY > 100 && (main.querySelector('.exercise')?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.55
  try {
    await prepare(page, a, b)
  } catch (err) {
    if (id === renderId)
      main.innerHTML = empty(err.message) + '<a class="solid next" href="#home">返回首页</a>'
    return
  }
  if (id !== renderId) return
  const active = { lesson: 'learn', archive: 'learn', extra: 'learn', paper: 'bank', q: 'bank' }[page] || page
  header(active)
  limit = savedTab?.limit || 30
  current = undefined
  if (page === 'learn') learn(categories.includes(a) ? a : undefined)
  else if (page === 'lesson' && L[+a]) lesson(+a, b === undefined ? undefined : +b)
  else if (page === 'extra') expandPage(a)
  else if (page === 'archive') archive(a, b, route()[3] || 0)
  else if (page === 'jx') jx(a)
  else if (page === 'me') me(a)
  else if (page === 'paper' && B[a]) paper(a, b)
  else if (page === 'q' && Q[a]) question(+a, b)
  else if (page === 'bank') {
    bank()
    if (a === 'books') {
      history.replaceState(null, '', '#bank')
      bankPanel('books')
    }
  }
  else home()
  hydrate()
  // On a phone the same material can fill more than one screen. Only repeat it when the group changes.
  const exerciseTop = keepExercise && main.querySelector('.exercise')
  window.scrollTo(0, exerciseTop ? Math.max(0, scrollY + exerciseTop.getBoundingClientRect().top - $('header').offsetHeight - 12) : (savedTab?.top || 0))
  document.title = (main.querySelector('h1,.exercise h2')?.textContent || '高考地理研习室') + ' · 知屿地理'
  const side = $('.sidebar .chosen')
  if (side) side.parentElement.scrollLeft = side.offsetLeft - side.parentElement.offsetLeft - 10
}
addEventListener('hashchange', render)
document.addEventListener('click', (e) => {
  if (e.target.closest('a') && modal.open) modal.close()
  const tab = e.target.closest('nav a')
  if (tab && (tab.hash === location.hash || (!location.hash && tab.hash === '#home'))) {
    e.preventDefault()
    window.scrollTo(0, 0)
    return
  }
  const el = e.target.closest('[data-act]')
  if (!el) return
  const [a, v] = el.dataset.act.split(':')
  switch (a) {
    case 'board':
      board = !board
      try {
        localStorage.setItem('zhiyu-board', +board)
      } catch {}
      header(activeSection)
      break
    case 'full':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      )?.catch(() => toast('当前浏览器不支持全屏'))
      break
    case 'resume':
      navigate(db.last ? (db.last[0] === 'q' ? 'q/' : 'lesson/') + db.last.slice(1) : 'lesson/0')
      break
    case 'random':
      randomQ(all)
      break
    case 'randomPool':
      randomQ(pool)
      break
    case 'quick':
      filter = {
        year: $('[data-filter="quickYear"]').value,
        area: $('[data-filter="quickArea"]').value,
        topic: $('[data-filter="quickTopic"]').value,
      }
      if (filter.topic) filter.mode = '题项'
      navigate('bank')
      break
    case 'panel':
      bankPanel(v)
      break
    case 'unfilter':
      if (v === 'gate') {db.gate = gates[0]; save()}
      else delete filter[v]
      limit = 30
      bank()
      break
    case 'mode':
      filter.mode = v
      limit = 30
      bank()
      break
    case 'reset':
      filter = {}
      db.gate = gates[0]
      save()
      limit = 30
      bank()
      break
    case 'more':
      limit += 40
      if (route()[0] === 'bank') bankResults()
      else me(route()[1])
      break
    case 'studied':
      toggleBook(v)
      break
    case 'textbooks':
      if (modal.open && modal.classList.contains('sheet-books')) {
        const details=modal.querySelector('.ranges')
        if (details) details.remove()
        else modal.querySelector('.guidance').insertAdjacentHTML('afterend','<div class="ranges">'+textbooks.map(([k,t,d])=>'<b>'+esc(k+' · '+t)+'</b><p>'+esc(d)+'</p>').join('')+'</div>')
      } else textbookInfo()
      break
    case 'gate':
      db.gate = v
      save()
      filter.mode = '题项'
      limit = 30
      bank()
      break
    case 'sheetMore':
      sourceLimit += 60
      sheetRows()
      break
    case 'jx':
      navigate('jx/' + v)
      break
    case 'archive':
      navigate('archive/' + (v === '原书与分卷' ? 'docs' : 'sheets'))
      break

    case 'numbers':
      show(
        '本卷题号',
        numberGrid(
          B[Q[current].paper].questions.filter(
            (i) => !['filter', 'subset'].includes(context) || order.includes(i),
          ),
          current,
          ['filter', 'subset'].includes(context) ? context : 'paper',
        ),
      )
      break
    case 'choice':
      choose(v)
      break
    case 'reveal':
      reveal()
      break
    case 'assess':
      attempts.set(current, { picked, revealed: true, assessment: v })
      db.done[current] = v
      if (v === 'yes') delete db.errors[current]
      else db.errors[current] = 1
      save()
      updateError()
      $('#feedback').innerHTML =
        '<div class="notice">' + (v === 'yes' ? '已标记掌握' : '已加入错题本') + '</div>'
      break
    case 'error':
      if (db.errors[current]) delete db.errors[current]
      else db.errors[current] = 1
      save()
      updateError()
      break
    case 'star':
      if (db.stars[v]) delete db.stars[v]
      else db.stars[v] = 1
      save()
      el.outerHTML = star(v)
      break
    case 'read':
      if (db.read[v]) delete db.read[v]
      else db.read[v] = 1
      save()
      el.classList.toggle('chosen', !!db.read[v])
      el.innerHTML = ic('circle-check') + (db.read[v] ? '已学完' : '标记学完')
      break
    case 'outline':
      show('本节目录', window.currentOutline)
      break
    case 'part':
      modal.close()
      goPart(v)
      break
    case 'fig':
      figure(v)
      break
    case 'search':
      globalSearch()
      break
    case 'term':
      $('#global').value = searchText = v
      searchResults()
      break
    case 'allMatches':
      filter = { term: searchText, mode: '题项' }
      navigate('bank')
      break
    case 'close':
      modal.close()
      break
    case 'export':
      exportData()
      break
    case 'acceptImport':
      finishImport(true)
      modal.close()
      break
    case 'import':
      $('#upload').click()
      break
    case 'about':
      showSources()
      break
    case 'source':
      showSource(el.dataset.url)
      break
    case 'copySource':
      copySource(el)
      break
  }
})
document.addEventListener('change', (e) => {
  const k = e.target.dataset.filter,
    v = e.target.value
  if (k === 'chapter') {
    if (v) navigate(route().slice(0, 3).join('/') + '/' + v)
  } else if (k && !k.startsWith('quick')) {
    filter[k] = v
    if (['topic', 'module', 'level', 'type', 'record'].includes(k) && v) filter.mode = '题项'
    limit = 30
    bank()
  }
  if (e.target.id === 'upload') {
    const file = e.target.files[0]
    e.target.value = ''
    importData(file)
  }
})
document.addEventListener('input', (e) => {
  const v = e.target.value
  switch (e.target.id) {
    case 'draft':
      db.draft[current] = v
      save()
      break
    case 'bankSearch':
      filter.term = v
      limit = 30
      debounce(bankResults)
      break
    case 'global':
      searchText = v
      debounce(() => {
        if (modal.open && $('#matches')) searchResults()
      })
      break
    case 'sourceSearch':
      document.querySelectorAll('#sourceList a').forEach((a) => (a.hidden = !matches(a.textContent, v)))
      break
    case 'sheetSearch':
      sourceLimit = 40
      debounce(sheetRows)
      break
  }
})
document.addEventListener('keydown', (e) => {
  if (!modal.open && !$('.choiceLayer') && e.key === '/' && !e.target.matches('textarea,input,select')) {
    e.preventDefault()
    globalSearch()
  }
})
render()
