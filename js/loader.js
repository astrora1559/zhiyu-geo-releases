// Classic scripts also work from file:// where fetch and ES modules can be blocked.
const chunks = Object.create(null),
  pending = new Map()
const Q = [],
  G = [],
  counts = {}
const { bank: B, lessons: L, notes, modules, extras, topics: tagList, archive: archiveData } = catalog
async function chunk(key) {
  if (chunks[key]) return chunks[key]
  if (pending.has(key)) return pending.get(key)
  if (!/^(questions|search|(papers|lessons|sheets|docs)\/\d+)$/.test(key)) throw Error('无效目录')
  const request = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'data/' + key + '.js'
    script.onload = () => {
      script.remove()
      resolve(chunks[key])
    }
    script.onerror = () => {
      script.remove()
      reject(Error('未找到 ' + key + '，请检查离线文件夹是否完整'))
    }
    document.head.append(script)
  })
  pending.set(key, request)
  try {
    return await request
  } finally {
    pending.delete(key)
  }
}
function unpack(s) {
  const raw = atob(s),
    bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return JSON.parse(fflate.strFromU8(fflate.gunzipSync(bytes)))
}
async function loadQuestions() {
  if (Q.length) return
  const raw = await chunk('questions')
  if (Q.length) return
  for (const [paper, no, name, level, options, group, topic, module] of unpack(raw)) {
    Q.push({ paper, no, name, level, options, group, topic, module })
    counts[group] = (counts[group] || 0) + 1
  }
}
async function prepare(page, a, b) {
  if (
    ['bank', 'q', 'paper', 'me', 'archive'].includes(page) ||
    (page === 'lesson' &&
      L[a] &&
      (L[a].items.length ||
        ['课外拓展', '人文拓展', '地貌图鉴', '知识梳理', '专题图解'].includes(L[a].cat))) ||
    (page === 'home' && db.last.startsWith('q'))
  )
    await loadQuestions()
  if (page === 'q' && Q[a] && !Q[a].body) {
    const p = unpack(await chunk('papers/' + B[Q[a].paper].chunk))
    Object.assign(Q, p.questions)
    Object.assign(G, p.groups)
  }
  if (page === 'lesson' && L[a] && !L[a].body) L[a].body = unpack(await chunk('lessons/' + a))
  if (page === 'archive' && b !== undefined) await chunk(a + '/' + b)
  if (page === 'bank' && filter.term) await loadSearch()
}
let lessonSearch, questionSearch
async function loadSearch() {
  if (questionSearch) return
  const [s] = await Promise.all([chunk('search'), loadQuestions()])
  if (questionSearch) return
  const data = unpack(s)
  lessonSearch = data.lessons
  questionSearch = Q.map((q, i) =>
    [
      paperName(q.paper),
      B[q.paper].areas,
      '第' + q.no + '题',
      q.name,
      q.topic,
      q.module,
      data.questions[i],
      data.groups[q.group],
    ].join(' '),
  )
}
