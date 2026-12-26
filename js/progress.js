// Mirrors the workbook's D5:D9 prerequisites. Extension modules do not gate practice.
const textbooks = modules.slice(0, 5)
const gates = ['全部进度', '现在可练', '未满足前置']
const missingModules = (q) =>
  q.module === '材料自足' ? [] : q.module.split('+').filter((code) => !db.studied[code])
// A small bitmask avoids splitting the same module list on every filter pass.
const moduleBits = Object.fromEntries(textbooks.map(([code], i) => [code, 1 << i]))
const requirements = new Map([['材料自足', 0]])
function studyMask() {
  return Object.keys(db.studied).reduce((mask, code) => mask | moduleBits[code], 0)
}
function available(q, mask) {
  if (!requirements.has(q.module)) {
    requirements.set(q.module, q.module.split('+').reduce((bits, code) => bits | (moduleBits[code] || 32), 0))
  }
  return (requirements.get(q.module) & ~mask) === 0
}
const isReady = q => available(q, studyMask())
function readiness(q) {
  const needed = missingModules(q)
  return needed.length
    ? '先补 ' + needed.join('、')
    : q.module === '材料自足'
      ? '材料自足 · 可练'
      : '可练 · ' + q.module
}
function progressPanel(ready = Q.filter(isReady).length) {
  const checkboxes = textbooks
    .map(([code, title, info]) => {
      const on = !!db.studied[code]
      return (
        '<button type="button" class="bookChoice ' +
        (on ? 'chosen' : '') +
        '" role="checkbox" aria-checked="' +
        on +
        '" data-act="studied:' +
        code +
        '" aria-description="' +
        esc(info) +
        '"><span class="checkBox">' +
        (on ? ic('check', 15) : '') +
        '</span><span>' +
        code +
        ' · ' +
        title.split('｜')[0] +
        '</span></button>'
      )
    })
    .join('')
  return (
    '<section class="panel curriculum"><div class="row"><div><h2>已学教材</h2><small>已学 ' +
    Object.keys(db.studied).length +
    ' / 5 册　·　全库可练 <b>' +
    ready.toLocaleString() +
    '</b> 题</small></div>' +
    tabs(gates, db.gate, 'gate') +
    '</div><div class="books">' +
    checkboxes +
    '</div><div class="row guidance"><small>勾选已学完的教材。必需模块全部学完才可练，材料自足题始终可练。</small>' +
    btn('textbooks', '教材范围', 'info') +
    '</div></section>'
  )
}
function toggleBook(code) {
  if (db.studied[code]) delete db.studied[code]
  else db.studied[code] = 1
  if (db.gate === '全部进度') db.gate = '现在可练'
  save()
  if (route()[0] === 'bank') {
    filter.mode = '题项'
    limit = 30
    bank()
    const area = modal.open ? modal : main
    area.querySelector('[data-act="studied:' + code + '"]')?.focus({ preventScroll: true })
  } else sheetRows()
}
function textbookInfo() {
  show(
    '学习进度与教材范围',
    '<div class="prose"><p>按《省份与知识点索引》里的学习进度判断。整册尚未学完时保持未勾选，可以切到全部进度再按专题找题。拓展模块不计入前置要求。</p>' +
      textbooks.map(([k, t, d]) => '<h3>' + esc(k + ' · ' + t) + '</h3><p>' + esc(d) + '</p>').join('') +
      '<a href="#archive/sheets/2" class="outline">打开原表</a></div>',
  )
}
