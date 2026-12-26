const extraLabels = {
  X: '自然与区域案例',
  Z: '自然地理工具箱',
  Y: '人文地理进阶',
  G: '真实地貌图鉴',
  J: '生活地理小品',
  M: '月相与天象',
  L: '地质与地貌',
  Q: '大气与天气',
}

function expandPage(cat = 'X') {
  const list = extras.filter((e) => e.t[0] === cat)
  main.innerHTML =
    title(
      '拓展知识库',
      '按原书编号整理 ' + extras.length + ' 个知识点与案例，点击直达图文讲解。',

    ) +
    '<div class="studyLayout"><div class="panel sidebar">' +
    Object.entries(extraLabels)
      .map(
        ([k, t]) =>
          '<a href="#extra/' +
          k +
          '" class="' +
          (k === cat ? 'chosen' : '') +
          '">' +
          t +
          '<small>' +
          extras.filter((e) => e.t[0] === k).length +
          '</small></a>',
      )
      .join('') +
    '</div><section class="panel">' +
    section(extraLabels[cat]) +
    list.map((e) => rowLink('lesson/' + e.i + '/' + e.j, 'lightbulb', e.t, L[e.i].cat)).join('') +
    '</section></div>'
}
function linked(t, url) {
  return url.startsWith('#')
    ? '<a href="' + esc(url) + '">' + esc(t) + '</a>'
    : /^https?:\/\//i.test(url)
      ? '<button type="button" class="sourceLink" data-act="source" data-url="' +
        esc(url) +
        '">' +
        esc(t || '来源') +
        ic('external-link', 14) +
        '</button>'
      : esc(t)
}
const tableHtml = (rows) =>
  '<div tabindex="0" class="tableWrap"><table>' +
  rows
    .map(
      (r) =>
        '<tr>' +
        r.map((cell) => '<td>' + (Array.isArray(cell) ? linked(...cell) : esc(cell)) + '</td>').join('') +
        '</tr>',
    )
    .join('') +
  '</table></div>'
// Only turn explicit paper citations into practice links. Leave ambiguous references as text.
function citations(s) {
  const links = []
  for (const m of s.matchAll(
    /(20[12]\d)年?(全国Ⅰ|全国乙|江西|北京|山东|重庆)卷?第?(\d{1,2}(?:[–—-]\d{1,2})?(?:、\d{1,2}(?!\d)(?:[–—-]\d{1,2})?)*)/g,
  )) {
    const id = 'G' + m[1] + '-' + ({ 全国Ⅰ: 'N1', 全国乙: 'NB' }[m[2]] || m[2])
    const p = B[id]
    if (!p) continue
    for (const range of m[3].split('、')) {
      const [a, b] = range.split(/[–—-]/).map(Number)
      const first = p.questions.find((i) => parseInt(Q[i].no) === a)
      if (first !== undefined)
        links.push(
          '<a class="cite" href="#q/' +
            first +
            '">' +
            ic('notebook-pen', 16) +
            m[1] +
            m[2] +
            ' 第' +
            range +
            '题</a>',
        )
    }
  }
  return links.length ? '<div class="actions">' + links.join('') + '</div>' : ''
}
function renderBlock(b, j) {
  if (typeof b === 'string') return '<p>' + esc(b).replace(/^(.{1,16}?)  +/, '<b>$1</b>　') + '</p>'
  if (b.img)
    return (
      '<button class="figure" data-act="fig:' +
      b.img +
      '" aria-label="放大图片或批注"><img loading="lazy" ' +
      (b.w ? 'width="' + b.w + '" height="' + b.height + '"' : '') +
      ' alt="' +
      esc(b.alt || '资料配图') +
      '" data-fig="' +
      b.img +
      '"><span>' +
      ic('zoom-in', 19) +
      '</span></button>'
    )
  if (b.table) return tableHtml(b.table)
  if (b.h) return '<h3 id="part' + j + '">' + esc(b.h) + '</h3>'
  let caption = esc(b.s)
  for (const [text, url] of b.links) {
    const label = esc(text)
    if (label && caption.includes(label)) caption = caption.replace(label, () => linked(text, url))
    else caption += ' ' + linked(text, url)
  }
  return '<p class="caption">' + caption + '</p>'
}
function blocks(body) {
  return body.map(renderBlock).join('')
}
function backBar(link, label, actions = '') {
  return (
    '<div class="row backbar"><a href="#' +
    link +
    '">' +
    ic('chevron-left', 18) +
    esc(label) +
    '</a><div class="actions">' +
    actions +
    '</div></div>'
  )
}
function lesson(i, j) {
  const l = L[i]
  visit('l' + i)
  const next = L.findIndex((a, k) => a.cat === l.cat && k > i)
  const outline = l.body.map((b, k) => (b.h ? btn('part:' + k, esc(b.h), '', 'outlineLink') : '')).join('')
  const pair = l.items.length
    ? '<div class="notice">关联真题　' +
      esc(paperName(Q[l.items[0]].paper)) +
      ' ' +
      numberGrid(l.items, -1, 'paper') +
      '</div>'
    : ''
  const fold = l.body.findIndex((b) =>
    /逐问精解|参考作答与训练自评|^参考答案与复习路线|^三道图题｜答案与自评|^对照结果，选你的起点/.test(
      b.h || '',
    ),
  )
  const content =
    fold < 0
      ? l.body
          .map(
            (b, k) =>
              renderBlock(b, k) +
              (typeof b === 'string' &&
              ['课外拓展', '人文拓展', '地貌图鉴', '知识梳理', '专题图解'].includes(l.cat)
                ? citations(b)
                : ''),
          )
          .join('')
      : blocks(l.body.slice(0, fold)) +
        '<details><summary>展开答案与讲解</summary>' +
        l.body
          .slice(fold)
          .map((b, k) => renderBlock(b, k + fold))
          .join('') +
        '</details>'
  main.innerHTML =
    '<div class="reader">' +
    backBar(
      j >= 0 || (j == -1 && extraLabels[l.title[0]])
        ? 'extra/' + (l.body[j]?.h || l.title)[0]
        : 'learn/' + l.cat,
      l.cat,
      star('l' + i) + btn('outline', '目录', 'list', 'outline tiny'),
    ) +
    '<article class="panel prose"><h1>' +
    esc(l.title) +
    '</h1>' +
    pair +
    content +
    '<div class="actions bottom">' +
    btn(
      'read:' + i,
      db.read[i] ? '已学完' : '标记学完',
      'circle-check',
      'outline ' + (db.read[i] ? 'chosen' : ''),
    ) +
    (next >= 0
      ? '<a class="solid" href="#lesson/' + next + '">下一节 ' + ic('arrow-right') + '</a>'
      : '<a class="solid" href="#learn/' + l.cat + '">返回目录</a>') +
    '</div></article></div>'
  window.currentOutline =
    (outline || '') + section('同类课程') + L.map((a, k) => (a.cat === l.cat ? lessonRow(k) : '')).join('')
  if (j >= 0) requestAnimationFrame(() => goPart(j))
}
function goPart(j) {
  const el = $('#part' + j)
  if (el) {
    const d = el.closest('details')
    if (d) d.open = true
    el.scrollIntoView({ block: 'start' })
  }
}
let sourceRows, sourceLimit
function archive(type = 'sheets', id, chapter = 0) {
  const items = archiveData[type]
  const nav = tabs(['索引工作表', '原书与分卷'], type === 'docs' ? '原书与分卷' : '索引工作表', 'archive')
  if (id === undefined) {
    main.innerHTML =
      title('资料总览', '保留原书顺序、卷首说明、表格与来源。页码及书签沿用原文件。') +
      nav +
      '<section class="panel">' +
      findBox('sourceSearch', '', '输入文件名或表名筛选') +
      '<div id="sourceList">' +
      items
        .map(([t], i) => rowLink('archive/' + type + '/' + i, type === 'docs' ? 'book-open' : 'list', t, ''))
        .join('') +
      '</div></section>'
    return
  }
  const [name] = items[id],
    a = unpack(chunks[type + '/' + id])
  if (type === 'docs') {
    main.innerHTML =
      backBar('archive/docs', '原书与分卷') +
      title(name) +
      '<div class="filters">' +
      select(
        'chapter',
        a.map(([t], i) => [String(i), t]),
        '跳转章节',
        String(chapter),
      ) +
      '</div><article class="panel prose">' +
      blocks(a[chapter][1]) +
      '</article>'
  } else {
    const head = ['Word定位', '综合训练', '细考点覆盖'].includes(name) ? 3 : 2
    sourceRows = {
      name,
      header: a.slice(0, head + 1),
      data: a.slice(head + 1).map((r) =>
        r.map((cell) => {
          if (typeof cell !== 'string' || !cell.startsWith('=')) return cell
          if (cell.startsWith('="')) return cell.slice(2, -1)
          const needed = [...cell.matchAll(/\$D\$(\d+)/g)].map((m) => modules[+m[1] - 5][0])
          return needed.every((k) => db.studied[k]) ? '可练' : cell.split('"').at(-2)
        }),
      ),
    }
    main.innerHTML =
      backBar('archive/sheets', '索引工作表') +
      title(name) +
      '<section class="panel prose">' +
      findBox('sheetSearch', '', '输入关键词筛选本表') +
      '<div id="sheet"></div></section>'
    sourceLimit = 40
    sheetRows()
  }
}
function sheetRows() {
  const { header, data, name } = sourceRows,
    term = $('#sheetSearch').value
  const rows = data.filter((r) => !term || matches(r.join(' '), term))
  const linkedRows = rows.slice(0, sourceLimit).map((r) => {
    if (name === '学习进度' && modules.slice(0, 5).some((m) => m[0] === r[0]))
      r[3] = db.studied[r[0]] ? '已学' : '未学'
    const k = r.findIndex((v) => typeof v === 'string' && B[v])
    if (k < 0) return r
    const p = B[r[k]],
      i = p.questions.find((i) => Q[i].no === r[k + 1] || (Q[i].no === r[k + 2] && r[k + 1] === p.name))
    const ref = i !== undefined ? 'q/' + i : p.questions.length ? 'paper/' + r[k] : null
    return r.map((v, j) => (j === k && ref ? [v, '#' + ref] : v))
  })
  $('#sheet').innerHTML =
    (name === '学习进度'
      ? '<div class="notice">点击切换已学教材，逐题筛选和综合训练表将据此更新。<div class="actions">' +
        modules
          .slice(0, 5)
          .map(([k, t]) =>
            btn(
              'studied:' + k,
              k + ' ' + t.split('｜')[0],
              db.studied[k] ? 'circle-check' : 'book-open',
              'outline ' + (db.studied[k] ? 'chosen' : ''),
            ),
          )
          .join('') +
        '</div></div>'
      : '') +
    '<p class="summary">匹配 ' +
    rows.length +
    ' 行 · 点击绿色试卷编号跳转</p>' +
    header
      .slice(0, -1)
      .map((r) => '<p>' + esc(r.join(' ')) + '</p>')
      .join('') +
    tableHtml([header.at(-1), ...linkedRows]) +
    (rows.length > sourceLimit ? btn('sheetMore', '继续加载', 'chevron-down', 'outline next') : '')
}
