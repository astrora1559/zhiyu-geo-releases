const categories = [
  '初中衔接',
  '读图起步',
  '备考指南',
  '知识梳理',
  '专题图解',
  '江西精讲',
  '全国精讲',
  '江西研究',
  '江西图册',
  '人文实战',
  '综合训练',
  '课外拓展',
  '地貌图鉴',
  '人文拓展',
  '资料来源',
]
let filter = {},
  pool = [],
  limit = 30,
  searchText = '',
  review = []
const queryText = (s) => s.toLowerCase().replace(/\s+/g, '')
const matches = (s, term) =>
  term
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => queryText(s).includes(word))

const findBox = (id, value = '', placeholder = '搜索知识点、材料、年份或地区') =>
  `<div class="input">${ic('search')}<input type="search" id="${id}" value="${esc(value)}" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off"></div>`
function learn(cat = '初中衔接') {
  const ids = L.map((_, i) => i).filter((i) => L[i].cat === cat)
  main.innerHTML =
    title(
      '知识课堂',
      '从地图与地球仪开始，按专题阅读或配合真题练习。',
      '<div class="actions"><a class="outline" href="#archive">资料总览</a><a class="solid" href="#extra">拓展知识库</a></div>',
    ) +
    '<div class="studyLayout"><div class="panel sidebar">' +
    categories
      .map(
        (c) =>
          '<a href="#learn/' +
          c +
          '" class="' +
          (cat === c ? 'chosen' : '') +
          '">' +
          c +
          '<small>' +
          L.filter((l) => l.cat === c).length +
          '</small></a>',
      )
      .join('') +
    '</div><section class="panel">' +
    section(cat) +
    (cat === '初中衔接'
      ? '<div class="notice">先做读图摸底，再学 6 节基础课。完成自测后，进入「读图起步」练习 8 道精选真题。</div>'
      : '') +
    ids.map(lessonRow).join('') +
    (cat === '初中衔接' ? '<a href="#learn/读图起步" class="solid next">练习 8 道读图题 →</a>' : '') +
    '</section></div>'
}
function jx(tab = '历年用卷') {
  const content =
    tab === '历年用卷'
      ? papers
          .filter((k) => isJx(B[k]))
          .map(paperRow)
          .join('')
      : L.map((l, i) => (l.cat === tab ? lessonRow(i) : '')).join('')
  main.innerHTML =
    title('江西专题', '2017–2020 全国Ⅰ卷　·　2021–2023 全国乙卷　·　2024–2026 江西卷') +
    tabs(['历年用卷', '江西精讲', '江西研究', '江西图册'], tab, 'jx') +
    '<section class="panel"><div class="notice">2025 年第 8–10 题、2026 年第 7–9 题在汇编中待补，已保留原题号。江西研究中的年度表可查核对说明。</div>' +
    content +
    '</section>'
}
function listMore(list, render) {
  return (
    list.slice(0, limit).map(render).join('') +
    (list.length > limit
      ? btn('more', '加载更多（剩余 ' + (list.length - limit) + '）', 'chevron-down', 'outline next')
      : '')
  )
}
function bankPanel(kind) {
  const books = kind === 'books'
  const previous = modal.open ? modal.scrollTop : 0
  const content = books ? main.querySelector('.curriculum').outerHTML : main.querySelector('.controls .filters').outerHTML
  const link = books ? '<a class="more" href="#archive/sheets/2">查看学习进度原表 →</a>' : ''
  const other = books ? btn('panel:filters','更多筛选','sliders-horizontal','plain') : btn('panel:books','已学教材','book-open-check','plain')
  show(books ? '已学教材' : '筛选真题', content + link +
    '<div class="row filterDone">'+other+btn('close','查看 '+pool.length+' 题','','solid')+'</div>', 'bankSheet sheet-'+kind)
  modal.scrollTop = previous
}

function bank() {
  const f = filter,
    byQ = f.mode === '题项'
  const controls =
    select('year', years, '全部年份', f.year) +
    select('area', regions, '全部地区', f.area) +
    select('topic', tagList, '全部专题', f.topic) +
    select('level', ['D1 基础', 'D2 应用', 'D3 综合', 'D4 挑战'], '全部难度', f.level) +
    select(
      'module',
      modules.slice(0, 5).map((m) => [m[0], m[1]]),
      '教材模块',
      f.module,
    ) +
    select('type', ['选择题', '主观题'], '全部题型', f.type) +
    select('record', ['未练习', '已练习', '错题', '收藏'], '练习记录', f.record)
  const mask = studyMask()
  const ready = Q.reduce((n,q) => n + Number(available(q,mask)),0)
  const tags = ['year','area','topic','level','module','type','record'].filter(k=>f[k])
  const selected = tags.map(k => btn('unfilter:'+k,esc(f[k])+ic('x',14),'','chip','移除 '+f[k])).join('')
  const gate = db.gate === gates[0] ? '' : btn('unfilter:gate',esc(db.gate)+ic('x',14),'','chip','移除进度限制')
  main.innerHTML =
    title(
      '真题题库',
      '2017–2026 年 · 152 套试卷 · 4,010 个题项',

    ) +
    progressPanel(ready) +
    '<section class="panel controls"><div class="row bankBar">' +
    findBox('bankSearch', f.term || '', '搜考点、题目或地区') +
    btn('panel:filters','筛选'+(tags.length?' · '+tags.length:''),'sliders-horizontal','outline compactFilter') +
    '</div><button class="bookAccess compactFilter" data-act="panel:books">'+ic('book-open-check')+'已学教材 '+
    Object.keys(db.studied).length+'/5 册<b>可练 '+ready.toLocaleString()+' 题</b>'+ic('chevron-right',16)+'</button>'+
    (gate||selected?'<div class="chips compactFilter">'+gate+selected+'</div>':'') +
    '<div class="filters">' +
    controls +
    btn('reset', '重置', 'rotate-ccw') +
    '</div></section><div class="row split">' +
    tabs(['试卷', '题项'], byQ ? '题项' : '试卷', 'mode') +
    btn('randomPool', '随机练习', 'shuffle', 'solid') +
    '</div><section class="panel" id="results"></section>'
  bankResults()
}
async function bankResults() {
  const f = filter
  if (f.term && !questionSearch) {
    await loadSearch()
    if (!$('#results')) return
  }
  const mask = studyMask()
  pool = all.filter((i) => {
    const q = Q[i],
      p = B[q.paper]
    const status =
      !f.record ||
      { 未练习: !db.done[i], 已练习: !!db.done[i], 错题: !!db.errors[i], 收藏: !!db.stars['q' + i] }[f.record]
    return (
      status &&
      (db.gate === gates[0] || available(q, mask) === (db.gate === gates[1])) &&
      (!f.year || p.year === f.year) &&
      (!f.area || p.areas.includes(f.area)) &&
      (!f.topic || q.topic.includes(f.topic)) &&
      (!f.level || q.level === f.level) &&
      (!f.module || q.module.includes(f.module)) &&
      (!f.type || (q.options ? '选择题' : '主观题') === f.type) &&
      (!f.term || matches(questionSearch[i], f.term))
    )
  })
  const byPaper = new Map()
  for (const i of pool) {
    const paper = Q[i].paper
    if (!byPaper.has(paper)) byPaper.set(paper, [])
    byPaper.get(paper).push(i)
  }
  const keys = Array.from(byPaper.keys())
  if (modal.open && modal.classList.contains('bankSheet')) bankPanel(modal.classList.contains('sheet-books') ? 'books' : 'filters')
  $('#results').innerHTML =
    '<p class="summary">找到 ' +
    keys.length +
    ' 套试卷，匹配 ' +
    pool.length +
    ' 个题项</p>' +
    (pool.length
      ? f.mode === '题项'
        ? listMore(pool, (i) => qRow(i, 'filter'))
        : listMore(keys, (k) =>
            paperRow(
              k,
              byPaper.get(k),
            ),
          )
      : empty(f.area === '上海' ? '汇编中上海各年整卷待补，可查看资料说明。' : '无匹配项，请调整筛选条件'))
}
function paper(id, scope) {
  const p = B[id],
    subset = pool.filter((i) => Q[i].paper === id)
  const limited = scope === 'subset' && subset.length > 0,
    ids = limited ? subset : p.questions
  const mode = limited ? 'subset' : 'paper'
  const links = L.map((l, i) => (l.items.some((j) => Q[j].paper === id) ? lessonRow(i) : '')).join('')
  main.innerHTML =
    backBar('bank', '真题题库') +
    title(
      paperName(id),
      p.areas + '　·　' + ids.length + (limited ? ' 个匹配题项' : ' 个收录题项'),
      '<a class="solid" href="#q/' +
        (ids.find((i) => !db.done[i]) ?? ids[0]) +
        '/' +
        mode +
        '">' +
        ic('play') +
        '开始练习</a>',
    ) +
    (p.status.includes('部分')
      ? '<p class="notice">' + esc(notes.split('\n').find((s) => s.includes(id)) || p.status) + '</p>'
      : '') +
    (limited ? '<a class="more" href="#paper/' + id + '">查看整卷 →</a>' : '') +
    '<div class="columns"><section class="panel">' +
    section('逐题目录') +
    ids.map((i) => qRow(i, mode)).join('') +
    '</section><aside class="panel">' +
    section('题号导航') +
    numberGrid(ids, -1, mode) +
    (links ? section('关联精讲') + links : '') +
    '</aside></div>'
}
function me(mode = 'history') {
  const lists = { history: '最近学习', errors: '错题本', stars: '我的收藏', learn: '已学课程' }
  const keys =
    mode === 'history'
      ? recent()
      : Object.keys(mode === 'errors' ? db.errors : mode === 'stars' ? db.stars : db.read)
          .reverse()
          .map((k) => (mode === 'stars' ? k : (mode === 'learn' ? 'l' : 'q') + k))
  review = keys.filter((k) => k.startsWith('q')).map((k) => +k.slice(1))
  main.innerHTML =
    title(
      '我的学习',
      window.ZhiyuApp ? '学习记录保存在本机，可在右上角设置中备份。' : '换设备前请先导出学习记录，在新设备上导入。',
      window.ZhiyuApp ? '' : '<div class="actions">' +
        btn('export', '导出', 'download', 'outline') +
        btn('import', '导入', 'upload', 'outline') +
        '<input type="file" id="upload" accept=".json" hidden></div>',
    ) +
    '<div class="columns reverse"><aside class="panel">' +
    section('学习进度') +
    counters(false) +
    '</aside><section class="panel">' +
    '<div class="tabs studyTabs">' +
    Object.entries(lists)
      .map(([k, t]) => '<a class="tab ' + (mode === k ? 'on' : '') + '" href="#me/' + k + '">' + t + '</a>')
      .join('') +
    '</div>' +
    (keys.length ? listMore(keys, historyRow) : empty('这里还没有记录')) +
    '</section></div>'
}
function globalSearch(val = '') {
  searchText = val
  show('全站搜索', findBox('global', val) + '<div id="matches"></div>')
  $('#global').focus()
  searchResults()
}
let found = []
async function searchResults() {
  const t = searchText.trim()
  if (!t) {
    $('#matches').innerHTML =
      section('常用关键词') +
      '<div class="tabs">' +
      ['江西', '地球运动', '等高线', '水循环', '天气系统', '农业区位', '工业区位', '月相', '2026']
        .map((k) => btn('term:' + k, k, '', 'tab'))
        .join('') +
      '</div>'
    return
  }
  if (!questionSearch) {
    $('#matches').innerHTML = '<p class="summary">正在加载本地索引…</p>'
    await loadSearch()
    if (!modal.open || !$('#matches') || searchText.trim() !== t) return
  }
  const direct = extras.filter((e) => matches(e.t, t))
  const directLessons = new Set(direct.filter(e=>e.j===-1).map(e=>e.i))
  const ls = L.map((_, i) => i)
    .filter((i) => !directLessons.has(i) && matches(lessonSearch[i], t))
    .sort((a, b) => Number(matches(L[b].title, t)) - Number(matches(L[a].title, t)))
  found = all.filter((i) => matches(questionSearch[i], t))
  $('#matches').innerHTML =
    (direct.length
      ? section('拓展知识 · ' + direct.length) +
        direct
          .map((e) => rowLink('lesson/' + e.i + '/' + e.j, 'lightbulb', e.t, extraLabels[e.t[0]]))
          .join('')
      : '') +
    (ls.length ? section('课程与精讲 · ' + ls.length) + ls.map(lessonRow).join('') : '') +
    (found.length
      ? section('真题 · ' + found.length) +
        (found.length > 12 ? btn('allMatches','在题库中查看全部匹配题目','arrow-right','outline resultsLink') : '') +
        found
          .slice(0, 12)
          .map((i) => qRow(i, 'search'))
          .join('')
      : '') +
    (!ls.length && !found.length && !direct.length ? empty() : '')
}
