let current,
  order = [],
  context = '',
  picked = '',
  revealed = false
// Session state keeps unsubmitted picks and revealed answers while paging.
const attempts = new Map()
let randomTrail = []
function resetPractice() {
  attempts.clear()
  randomTrail = []
  filter = {}
  pool = []
  review = []
  order = []
  current = undefined
}
function stepQuestion(delta) {
  const index = order.indexOf(current)
  if (index < 0 || route()[0] !== 'q') return
  const target = order[index + delta]
  if (target !== undefined) navigate('q/' + target + '/' + context)
  else if (delta > 0 && context === 'random') randomQ(all)
  else toast(delta > 0 ? '已经是最后一题' : '已经是第一题')
}
function numberGrid(ids, here, from) {
  return (
    '<div class="numbers">' +
    ids
      .map(
        (i) =>
          '<a class="' +
          (i === here ? 'solid' : db.errors[i] ? 'error' : db.done[i] ? 'chosen' : '') +
          '" href="#q/' +
          i +
          '/' +
          from +
          '">' +
          esc(Q[i].no) +
          '</a>',
      )
      .join('') +
    '</div>'
  )
}
function question(i, from = 'paper') {
  current = i
  const q = Q[i],
    p = B[q.paper],
    g = G[q.group]
  if (from === 'random' && !randomTrail.includes(i)) randomTrail = [i]
  order =
    { filter: pool, search: found, review, subset: pool.filter((k) => Q[k].paper === q.paper), random: randomTrail }[
      from
    ] || p.questions
  if (!order.includes(i)) {
    order = p.questions
    from = 'paper'
  }
  context = from
  picked = ''
  revealed = false
  visit('q' + i)
  const pos = order.indexOf(i)
  const linkedLessons = L.map((l, n) => (l.items.includes(i) ? lessonRow(n) : '')).join('')
  const prev = pos
    ? '<a class="outline" href="#q/' +
      order[pos - 1] +
      '/' +
      from +
      '">' +
      ic('chevron-left', 18) +
      '上一题</a>'
    : ''
  const next =
    from === 'random' && pos === order.length - 1
      ? btn('random', '再来一题', 'shuffle', 'solid')
      : pos + 1 < order.length
        ? '<a class="solid" href="#q/' +
          order[pos + 1] +
          '/' +
          from +
          '">下一题' +
          ic('chevron-right', 18) +
          '</a>'
        : '<a class="solid" href="#me">学习记录</a>'
  main.innerHTML =
    backBar(
      from === 'filter'
        ? 'bank'
        : from === 'review'
          ? 'me'
          : 'paper/' + q.paper + (from === 'subset' ? '/subset' : ''),
      from === 'filter' ? '筛选结果' : from === 'review' ? '我的学习' : paperName(q.paper),
      star('q' + i) + btn('numbers', '题号', 'list', 'outline tiny'),
    ) +
    '<div class="question"><article class="panel prose material"><div class="row"><h2>图文材料</h2>' +
    pill('同组 ' + counts[q.group] + ' 题') +
    '</div>' +
    blocks(g.content) +
    '<details><summary>题源与说明</summary>题目由汇编改述，答案为资料参考。点来源可复制核对地址。' +
    unique(g.refs)
      .map((u, k) => linked('来源 ' + (k + 1), u))
      .join('　') +
    '</details></article>' +
    '<div><article class="panel prose exercise"><div class="meta">' +
    pill(q.options ? (q.key?.length === 2 ? '双选题' : '选择题') : '主观题') +
    pill(q.level) +
    '<small>' +
    esc(readiness(q) + '　' + q.heading.split('｜').slice(1).join('｜')) +
    '</small></div>' +
    '<h2>' +
    esc(paperName(q.paper)) +
    ' · 第 ' +
    esc(q.no) +
    ' 题</h2>' +
    blocks(q.body) +
    (q.options
      ? q.options
          .map((text, k) => {
            const a = 'ABCD'[k]
            return btn('choice:' + a, '<b>' + a + '</b><span>' + esc(text) + '</span>', '', 'option')
          })
          .join('')
      : '<textarea id="draft" placeholder="写下作答要点，也可以先在纸上作答…" aria-label="我的作答">' +
        esc(db.draft[i] || '') +
        '</textarea>') +
    '<div id="feedback"></div><div class="actions bottom">' +
    btn('reveal', q.options ? '核对答案' : '查看解析', 'eye', 'solid') +
    btn('error', db.errors[i] ? '移出错题' : '加入错题', 'flag', 'outline') +
    '</div><div id="explanation"></div></article>' +
    '<div class="questionNav">' +
    prev +
    '<small>' +
    (from === 'random' ? '随机 · ' + (pos + 1) : pos + 1 + ' / ' + order.length) +
    '</small>' +
    next +
    '</div>' +
    (linkedLessons ? '<section class="panel">' + section('关联精讲') + linkedLessons + '</section>' : '') +
    '</div></div>'
  const attempt = attempts.get(i)
  if (attempt) {
    picked = attempt.picked
    markChoices()
    if (attempt.revealed) reveal(true)
  }
}
function choose(a) {
  if (revealed) return
  if (Q[current].key?.length === 2) {
    if (!picked.includes(a) && picked.length === 2) {
      toast('双选题最多选择两项')
      return
    }
    picked = picked.includes(a) ? picked.replace(a, '') : (picked + a).split('').sort().join('')
  } else picked = picked === a ? '' : a
  attempts.set(current, { picked })
  markChoices()
}
function markChoices() {
  document.querySelectorAll('.option').forEach((el) => {
    const on = picked.includes(el.dataset.act.at(-1))
    el.classList.toggle('selected', on)
    el.setAttribute('aria-pressed', on)
  })
}
function reveal(restore = false) {
  if (revealed) {
    attempts.delete(current)
    question(current, context)
    hydrate()
    return
  }
  const q = Q[current],
    auto = picked && q.key,
    correct = auto && picked === q.key
  if (auto && picked.length !== q.key.length) {
    toast('请选满两项')
    return
  }
  revealed = true
  if (!restore) attempts.set(current, { picked, revealed: true })
  if (auto) {
    if (!restore) {
      if (correct) delete db.errors[current]
      else db.errors[current] = 1
      db.done[current] = picked
    }
    document.querySelectorAll('.option').forEach((el) => {
      const a = el.dataset.act.at(-1)
      el.classList.add(q.key.includes(a) ? 'right' : picked.includes(a) ? 'error' : 'muted')
    })
  }
  $('#feedback').innerHTML = auto
    ? '<div class="notice ' +
      (correct ? '' : 'error') +
      '">' +
      (correct ? '回答正确' : db.errors[current] ? '已加入错题本' : '回答有误') +
      '　参考答案 ' +
      q.key +
      '</div>'
    : '<div class="notice">' +
      (q.options && !q.key ? '资料答案存在异文或需结合说明，请自行核对。' : '请对照解析自评。') +
      '<div class="actions">' +
      btn('assess:yes', '已掌握', 'check', 'outline') +
      btn('assess:no', '需复习', 'flag', 'outline') +
      '</div></div>'
  const assessment = attempts.get(current)?.assessment
  if (assessment) $('#feedback').innerHTML = '<div class="notice">' + (assessment === 'yes' ? '已标记掌握' : '已标记需复习') + '</div>'
  const mainAnswer = q.analysis.find((s) => typeof s === 'string' && s.startsWith('参考作答'))
  $('#explanation').innerHTML =
    section('参考解析') +
    '<div class="notice">' +
    esc(mainAnswer) +
    '</div>' +
    blocks(q.analysis.filter((s) => s !== mainAnswer)) +
    '<p class="caption">' +
    esc(q.stage + '　·　' + q.module + '　·　先补 ' + q.prep) +
    '</p>'
  $('[data-act="reveal"]').innerHTML = ic('rotate-ccw') + '重做'
  updateError()
  if (restore) return
  save()
  hydrate()
  $('#feedback').scrollIntoView({ block: 'nearest' })
}
function updateError() {
  $('[data-act="error"]').innerHTML = ic('flag') + (db.errors[current] ? '移出错题' : '加入错题')
}
async function randomQ(ids) {
  if (ids === all && db.gate === gates[1]) {
    await loadQuestions()
    ids = ids.filter((i) => isReady(Q[i]))
  }
  if (!ids.length) {
    toast('当前没有可练题目')
    return
  }
  let i = ids[Math.floor(Math.random() * ids.length)]
  if (i === current && ids.length > 1) i = ids[(ids.indexOf(i) + 1) % ids.length]
  if (ids !== pool) {
    if (route()[0] !== 'q' || context !== 'random') randomTrail = []
    // A short, unique history lets "previous" retrace actual random draws.
    if (randomTrail.includes(i)) {
      const unused = ids.filter(id => !randomTrail.includes(id))
      if (unused.length) i = unused[Math.floor(Math.random() * unused.length)]
      else randomTrail = []
    }
    randomTrail.push(i)
    if (randomTrail.length > 100) randomTrail.shift()
  }
  navigate('q/' + i + '/' + (ids === pool ? 'filter' : 'random'))
}
