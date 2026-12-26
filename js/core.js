const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('#modal')

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const ic = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`
const btn = (a, label, icon = '', cls = 'plain', title = '') =>
  `<button class="${cls}" data-act="${esc(a)}" ${title ? 'aria-label="' + esc(title) + '"' : ''}>${icon ? ic(icon) : ''}${label}</button>`
const pill = (t) => '<span class="pill">' + esc(t) + '</span>'
const unique = (a) => [...new Set(a.filter(Boolean))]
const paperName = (id) => B[id].year + ' 年 ' + B[id].name

const years = unique(Object.values(B).map((p) => p.year))
  .sort()
  .reverse()
const regions = [
  '江西',
  ...unique(Object.values(B).flatMap((p) => p.areas.split('、')))
    .filter((x) => x != '江西')
    .sort((a, b) => a.localeCompare(b, 'zh-CN')),
]
const papers = Object.keys(B)
  .filter((k) => B[k].questions.length)
  .sort((a, b) => B[b].year - B[a].year || rank(a) - rank(b))
function rank(id) {
  return id.endsWith('江西') ? 0 : id.includes('-N') ? 1 : 2
}
const all = papers.flatMap((k) => B[k].questions)

const blank = () => ({
  done: {},
  errors: {},
  stars: {},
  recent: {},
  read: {},
  draft: {},
  studied: {},
  gate: '全部进度',
  last: '',
})
let db = blank(),
  persistent = true,
  board = false,
  timer
const storageKey = 'zhiyu-study-v1'
try {
  Object.assign(db, JSON.parse(localStorage.getItem(storageKey)))
  board = localStorage.getItem('zhiyu-board') === '1'
} catch {
  persistent = false
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(db))
  } catch {
    persistent = false
    toast('浏览器未能保存，请在「我的学习」里导出进度')
  }
}
function visit(k) {
  db.last = k
  db.recent[k] = Date.now()
  save()
}
function toast(t) {
  $('#message').textContent = t
  $('#message').classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => $('#message').classList.remove('show'), 2600)
}
const routes = [
  ['home', '学习首页', 'house'],
  ['learn', '知识课堂', 'book-open'],
  ['bank', '真题题库', 'files'],
  ['jx', '江西专题', 'map-pin'],
  ['me', '我的学习', 'circle-user-round'],
]
let activeSection = 'home'
function header(active) {
  activeSection = active
  const navigation = window.ZhiyuApp ? '' : '<nav aria-label="主导航">' + routes.map(([id, t, i]) =>
    `<a href="#${id}" ${active === id ? 'class="active" aria-current="page"' : ''}><span class="tabIcon">${ic(i,23)}</span>${t}</a>`
  ).join('') + '</nav>'
  document.body.classList.toggle('board', board)
  $('header').innerHTML = `<div class="wrap head"><a class="brand" href="#home">${logo}知屿地理</a>
 ${navigation}
 <div class="actions">${btn('search', '<span>搜索知识点、真题</span><kbd>/</kbd>', 'search', 'searchBtn', '全站搜索')}
 ${window.ZhiyuApp ? '' : btn('board', '<span>' + (board ? '退出白板' : '白板模式') + '</span>', 'presentation', 'boardBtn ' + (board ? 'solid' : ''), '切换白板模式')}
 ${board ? btn('full', '', 'maximize', 'plain square', '切换全屏') : ''}</div></div>`
  window.syncNativeHeader?.(active, board)
  $('footer').innerHTML =
    `<div class="wrap foot"><span>知屿地理　·　${persistent ? '学习记录保存在本机' : '当前仅临时保存，请导出记录'}</span>${window.ZhiyuApp ? '' : btn('about', '资料来源与缺题说明', 'info')}</div>`
}
function title(name, sub = '', end = '') {
  return `<div class="row pageTitle"><div><h1>${esc(name)}</h1>${sub ? '<p>' + esc(sub) + '</p>' : ''}</div>${end}</div>`
}
function section(t, link = '', label = '查看全部') {
  return (
    '<div class="row section"><h2>' +
    esc(t) +
    '</h2>' +
    (link ? '<a class="more" href="#' + link + '">' + label + ic('chevron-right', 17) + '</a>' : '') +
    '</div>'
  )
}
function tabs(items, value, act) {
  return (
    '<div class="tabs">' +
    items.map((x) => btn(act + ':' + x, x, '', x === value ? 'tab on' : 'tab')).join('') +
    '</div>'
  )
}
function select(k, list, placeholder, selected) {
  const options = list.map((x) => Array.isArray(x) ? x : [x, x])
  if (k !== 'chapter') options.unshift(['', placeholder])
  const [value, label] = options.find(([v]) => String(v) === String(selected ?? '')) || options[0] || ['', placeholder]
  const name = placeholder.replace(/^全部/, '')
  return `<button type="button" class="select choiceTrigger" data-filter="${esc(k)}" value="${esc(value)}"
    data-choices="${esc(JSON.stringify(options))}" data-name="${esc(name)}"
    aria-label="${esc(name)}，${esc(label)}" aria-haspopup="listbox" aria-expanded="false">
    <span>${esc(label)}</span>${ic('chevron-down', 16)}</button>`
}
function empty(t = '没有符合条件的内容') {
  return '<div class="empty">' + ic('compass', 38) + '<p>' + esc(t) + '</p></div>'
}
const rowLink = (url, icon, t, sub, tail = '', cls = '') =>
  `<a class="item ${cls}" href="#${url}"><span class="tile">${ic(icon, 22)}</span><span class="grow"><strong>${esc(t)}</strong><small>${esc(sub)}</small></span>${tail}${ic('chevron-right', 18)}</a>`
function star(k) {
  return btn(
    'star:' + k,
    db.stars[k] ? '已收藏' : '收藏',
    db.stars[k] ? 'bookmark-check' : 'bookmark',
    'outline tiny ' + (db.stars[k] ? 'chosen' : ''),
  )
}
const isJx = (p) => p.areas.includes('江西')
function paperRow(id, matched = null) {
  const p = B[id],
    done = p.questions.filter((i) => db.done[i]).length
  const limited = Array.isArray(matched) && matched.length < p.questions.length
  return rowLink(
    'paper/' + id + (limited ? '/subset' : ''),
    'file-text',
    paperName(id),
    (limited ? '匹配 ' + matched.length + ' / ' : '') +
      p.questions.length +
      ' 个题项　·　' +
      (done ? '已练 ' + done + ' 题' : '未开始'),
    (p.status.includes('部分') ? pill('部分缺题') : '') + (isJx(p) ? pill('江西用卷') : ''),
    'paperRow',
  )
}
function lessonRow(i) {
  const l = L[i]
  return rowLink(
    'lesson/' + i,
    db.read[i] ? 'circle-check' : 'book-open',
    l.title,
    l.cat + (l.items.length ? '　·　关联 ' + l.items.length + ' 题' : ''),
    db.read[i] ? pill('已学') : '',
  )
}
function qRow(i, from = 'paper') {
  const q = Q[i]
  return rowLink(
    'q/' + i + '/' + from,
    db.errors[i] ? 'circle-x' : db.done[i] ? 'circle-check' : 'notebook-pen',
    q.no + '　' + q.name,
    paperName(q.paper) + '　·　' + q.level + '　·　' + readiness(q),
    pill(q.options ? '选择题' : '主观题'),
  )
}
const recent = () => Object.keys(db.recent).sort((a, b) => db.recent[b] - db.recent[a])
function historyRow(k) {
  return k[0] == 'l' ? lessonRow(+k.slice(1)) : qRow(+k.slice(1), 'review')
}
function counters(includeMetrics = true) {
  const n = Object.keys(db.done).length
  const percent = n * 100 / all.length
  const display = n && percent < 0.1 ? '&lt;0.1' : n < all.length && percent > 99.9 ? '&gt;99.9' : +percent.toFixed(1)
  return `<div class="progress"><div class="ring" style="--pct:${(n / all.length) * 360}deg"><b>${display}<small>%</small></b></div><div><strong>${n.toLocaleString()} <small>/ 4,010</small></strong><p>累计已练题项</p></div></div>
 ${includeMetrics ? `<div class="metrics">${[
   ['已学课程', 'learn', db.read],
   ['我的错题', 'errors', db.errors],
   ['我的收藏', 'stars', db.stars],
 ]
   .map(([t, k, o]) => '<a href="#me/' + k + '"><b>' + Object.keys(o).length + '</b>' + t + '</a>')
   .join('')}</div>` : ''}
  <a class="bookAccess" href="#bank/books">${ic('book-open-check')}已学教材 <b>${Object.keys(db.studied).length} / 5 册</b>${ic('chevron-right',16)}</a>`
}
function home() {
  const cards = [
    ['零基础入门', '6 课掌握读图基础', 'learn/初中衔接'],
    ['知识精讲', '梳理核心考点', 'learn/知识梳理'],
    ['历年真题', '按年份与地区选卷', 'bank'],
    ['江西专题', '十年用卷深度解析', 'jx'],
  ]
  main.innerHTML = `<section class="hero"><img class="scenery" src="assets/landscape.webp" alt=""><div class="intro"><div class="eyebrow">${ic('graduation-cap', 20)}2017 — 2026　全国高考</div><h1>高考地理研习室</h1><p>从读懂地图到独立解题，系统掌握地理知识与方法。</p>
 <div class="actions">${btn('resume', (db.last ? '继续学习' : '开始学习') + ic('arrow-right'), '', 'solid')}${btn('random', '随机练习', 'shuffle', 'white')}</div></div></section>
 ${section('学习入口', 'extra', '拓展知识库')}<div class="cards">${cards.map(([t, s, link], i) => `<a class="card c${i}" href="#${link}"><h3>${t}</h3><p>${s}</p><span>${ic('arrow-right', 17)}</span>${illustration(i)}</a>`).join('')}</div>
 <div class="columns"><section class="panel quick">${section('真题速查', 'bank', '全部试卷')}<div class="filters">${select('quickYear', years, '全部年份', '')}${select('quickArea', regions, '全部地区', '')}${select('quickTopic', tagList, '全部专题', '')}${btn('quick', '查找', 'search', 'solid')}</div><div id="quickRows">${papers.slice(0, 4).map(paperRow).join('')}</div></section>
 <aside class="panel">${section('学习进度', 'me', '学习记录')}${counters()}${db.last ? section('最近学习') + historyRow(db.last) : ''}</aside></div>`
}
