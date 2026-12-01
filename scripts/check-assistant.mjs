#!/usr/bin/env node
// Read-only, dependency-free checks for the documented Markdown format.
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, join, resolve, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const plain = (s) => s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, '$2$1').replace(/[*_`>#]/g, '').trim()
const key = (s) => plain(s).normalize('NFKC').replace(/[\p{P}\p{Z}\s\uFE0F]/gu, '')
const size = (s) => [...plain(s)].length
const body = (s) => s.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
const field = (s, k) => {
  const fm = s.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] || ''
  return (fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1] || '').trim().replace(/^["']|["']$/g, '')
}
function sections(s, level = 2) {
  const lines = body(s).replace(/\r/g, '').split('\n'), result = []
  let current
  for (const line of lines) {
    const h = line.match(/^(#{1,6})\s+(.+)$/)
    if (h && h[1].length <= level) {
      current = h[1].length === level ? { title: h[2], text: '' } : undefined
      if (current) result.push(current)
    } else if (current) current.text += `${line}\n`
  }
  return result
}
const section = (s, pattern, level = 2) => sections(s, level).find(x => pattern.test(x.title))?.text || ''
const catchphrases = (s) => [...s.matchAll(/(?:常说|常问|常挂在嘴边(?:的话)?|口头(?:禅|话))\s*[：:]?\s*[“「"]([^”」"\n]+)[”」"]/g)].map(m => m[1])
const traitRows = (s) => [...s.matchAll(/^\s*(?:[-*]|\d+[.、])\s+(?:\*\*([^*\n]+)\*\*|([^：:\n]{2,12}))[：:]\s*(.+)$/gm)].map(m => ({ name: m[1] || m[2], reaction: m[3] }))
const action = /讲|说|报|给|查|核|找|拆|写|记|列|问|读|看|打开|保留|交|标|改|分|排|比较|比对|收|补|整理|联系|确认|归|不把|不靠|不编|不只/
function traitOK(t) {
  return size(t.name) >= 2 && size(t.reaction) >= 16 && /[，,；;]/.test(t.reaction) && action.test(t.reaction)
}
function storyOK(s) {
  return size(s) >= 75 && /在|给|任职|供职/.test(s) && /公司|品牌|总部|门店|团队|机构|医院|学校|零售|工厂|事务所|工作室|平台/.test(s)
    && /做过|负责|管过|协调|任职|编辑|助理|运营|带过/.test(s) && /有一次|一次|有回|那年|曾经|曾把|当时|后来|结果|最终/.test(s) && action.test(s)
}
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name)).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.isFile() && e.name === 'IDENTITY.md' ? [join(dir, e.name)] : [])
}
export function listSamples(samplesRoot = join(repository, 'assistants')) {
  const samples = walk(samplesRoot).map(p => {
    const s = readFileSync(p, 'utf8')
    let portrait = ''
    try { portrait = readFileSync(join(dirname(p), '招募记录/画像.md'), 'utf8') } catch (e) { if (e.code !== 'ENOENT') throw e }
    return { path: p, names: [...new Set([field(s,'名字'), field(s,'名称'), dirname(p).split('/').at(-1).split('-').slice(1).join('-')].filter(Boolean))], motto: field(s,'信条'), avatar: field(s,'头像'), phrases: [...new Set(catchphrases(s + '\n' + portrait))] }
  })
  if (!samples.length) throw new Error('assistants/ 中没有可读的样例身份，不能跳过撞名检查')
  for (const s of samples) if (!s.names.length || !s.motto || !s.avatar || !s.phrases.length) throw new Error(`样例身份缺名字、信条、头像或口头禅：${s.path}`)
  return samples
}
function inside(root, path) {
  const rel = relative(root, path)
  return rel !== '..' && !rel.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && !isAbsolute(rel)
}

export function checkAssistant(directory, options = {}) {
  const errors = [], notes = ['通过只表示结构与来源引文核对通过；事实是否支持理解、故事是否贴合岗位仍需逐条阅读，不代表老板确认或真实招募验收。']
  const fail = (code, message) => errors.push({ code, message })
  const read = (file) => {
    try { return readFileSync(join(directory, file), 'utf8') } catch (e) { fail('FILE', `${file}：无法读取（${e.code || e.message}）`); return '' }
  }
  const id = read('IDENTITY.md'), portrait = read('招募记录/画像.md'), soul = read('SOUL.md'), book = read('参考/办事手册.md')
  for (const file of ['MEMORY.md','招募记录/岗位调研.md']) read(file)
  const name = field(id,'名字'), motto = field(id,'信条'), avatar = field(id,'头像')
  for (const [label, value] of [['名字',name],['信条',motto],['头像',avatar]]) if (!value || /[<>〈〉]|待定|待起|待选/.test(value)) fail('IDENTITY_FIELD', `IDENTITY：${label}缺少实际内容`)
  if (field(id,'名称') !== name || field(portrait,'名称') !== name || field(soul,'名称') !== name) fail('NAME_CONSISTENCY', 'IDENTITY 名称/名字、画像与 SOUL 的名称须一致')
  let samples = []
  try { samples = listSamples(options.samplesRoot) } catch (e) { fail('SAMPLES', e.message) }
  const who = section(id, /^我是谁$/), person = section(portrait, /^(?:1[.、]\s*)?这个人/)
  const phrases = [...new Set(catchphrases(person + '\n' + who))]
  for (const sample of samples) {
    for (const n of sample.names) if (key(name) === key(n)) fail('SAMPLE_NAME', `名字“${name}”与仓库样例重合；本次重新起名`)
    if (motto && key(motto) === key(sample.motto)) fail('SAMPLE_MOTTO', `信条与样例“${sample.names[0]}”重合；重新写这个岗位的信条`)
    if (avatar && key(avatar) === key(sample.avatar)) fail('SAMPLE_AVATAR', `头像 ${avatar} 与样例“${sample.names[0]}”重合；换一个贴合岗位的头像`)
    for (const phrase of phrases) if (sample.phrases.some(p => key(p) === key(phrase))) fail('SAMPLE_PHRASE', `口头禅“${phrase}”与样例“${sample.names[0]}”重合；重新写一句`)
  }
  for (const [label,s] of [['画像',portrait],['IDENTITY',id]]) if (/虚构履历设定为|人物设定是|人设设定为/.test(s)) fail('META_PERSON', `${label}：用元说明代替了人；删去“虚构履历设定为/人物设定是”式写法，补实际经历（可另标全部虚构）`)
  const blocks = sections(portrait)
  const patterns = [/这个人/,/来路/,/看家本领/,/接到活时/,/懂这一行/,/工具设想|会用的家伙/,/怎么跟.+配合/,/眼里/,/看齐谁/]
  for (let i=0;i<patterns.length;i++) {
    const b = blocks[i]
    if (!b || !patterns[i].test(b.title) || size(b.text)<15) fail('PORTRAIT_BLOCK', `画像第 ${i+1} 块缺失、顺序不对或无实际内容（应为${['这个人','来路','看家本领和招牌打法','接到活时先想什么','懂这一行','工具设想/会用的家伙','怎么跟我配合','他眼里的我','他看齐谁'][i]}）`)
  }
  if (blocks.length !== 9) fail('PORTRAIT_NINE', `画像应为九个二级章节，实际 ${blocks.length} 个`)
  const portraitMotto = portrait.match(/^>\s*\*\*信条[：:]\s*(.+?)\*\*\s*$/m)?.[1] || ''
  if (!portraitMotto || key(portraitMotto) !== key(motto)) fail('PORTRAIT_MOTTO', '画像须有“> **信条：……**”，并与 IDENTITY 信条一致')
  for (const [label,s] of [['画像“这个人”',person],['IDENTITY“我是谁”',who]]) {
    const intro = s.split(/^\s*(?:[-*]|\d+[.、])\s+\*\*/m)[0]
    if (!/男生|女生|男性|女性|男人|女人|非二元/.test(intro) || !/[\d一二三四五六七八九十两零〇百]+\s*岁/.test(intro)) fail('PERSON_AGE', `${label}：缺性别或具体年龄`)
    if (!/短发|长发|卷发|寸头|头发|马尾|眼镜|衬衫|外套|衣|裙|打扮|穿着|戴着|笑眼|眉|帆布包|身高|面容/.test(intro)) fail('PERSON_LOOK', `${label}：缺一点外观或打扮`)
    if (!catchphrases(s).length) fail('PERSON_PHRASE', `${label}：缺带引号的一句口头话（常说/常问/口头禅）`)
  }
  const traits = traitRows(person)
  if (traits.length < 3 || traits.length > 4 || new Set(traits.map(t=>t.name)).size !== traits.length) fail('TRAITS', `画像性格须有 3—4 条不同的“名字：碰到什么，第一反应做什么”，实际 ${traits.length} 条`)
  for (const t of traits) if (!traitOK(t)) fail('TRAIT_REACTION', `性格“${t.name}”：缺触发场景和具体反应，不只写形容词`)
  const idTraits = traitRows(who)
  for (const t of traits) if (!idTraits.some(x=>x.name === t.name && traitOK(x))) fail('IDENTITY_TRAIT', `IDENTITY：未完整保留性格“${t.name}”及具体反应`)
  if (idTraits.length < 3) fail('IDENTITY_TRAITS', 'IDENTITY“我是谁”：至少保留三条有名字的性格反应')
  for (const [label,s] of [['画像来路',section(portrait,/来路/)],['IDENTITY来路',section(id,/来路/,3)]]) if (!storyOK(s)) fail('STORY', `${label}：缺具体故事；补在哪类地方做过什么、一件出岔子或做成的事、留下的习惯`)
  if (JSON.stringify(sections(id).map(x=>x.title)) !== JSON.stringify(['我是谁','我怎么称呼你','我管什么，不管什么'])) fail('IDENTITY_HEADINGS', 'IDENTITY 三个固定标题必须是“我是谁 / 我怎么称呼你 / 我管什么，不管什么”')
  const first = who.split('\n').find(l=>l.trim()) || ''
  if (!/^(?:>\s*)?(?:\*\*)?(?:我的)?信条[：:]/.test(first) || key(first.replace(/^(?:>\s*)?(?:\*\*)?(?:我的)?信条[：:]/,'')) !== key(motto)) fail('IDENTITY_MOTTO', 'IDENTITY“我是谁”第一行须是与属性一致的信条')

  const chapters = sections(book)
  if (JSON.stringify(chapters.map(x=>x.title)) !== JSON.stringify(['看家本领','行业门道','示范'])) fail('BOOK_CHAPTERS', '办事手册须依次保留“看家本领 / 行业门道 / 示范”三章')
  for (const title of ['看家本领','行业门道','示范']) if (size(section(book,new RegExp(`^${title}$`)))<80) fail('BOOK_EMPTY', `办事手册“${title}”：缺实际内容，标题或指路不算`)
  const skills = section(book,/^看家本领$/)
  const methods = [...skills.matchAll(/^\s*\d+[.、]\s+\*\*([^*\n]+)\*\*[。．.]\s*([^\n]+)$/gm)]
  if (methods.length<5 || methods.length>8) fail('METHOD_COUNT', `看家本领须有 5—8 条具名方法，每条三句，实际 ${methods.length} 条`)
  for (const [,n,s] of methods) {
    const sentences = s.split(/[。！？]/).filter(x=>x.trim())
    if (sentences.length<2 || !/什么时候用|时使用|时用|用于/.test(sentences[0]||'') || !action.test(sentences[1]||'') || size(sentences[1]||'')<12) fail('METHOD_DETAIL', `本领“${n}”：补“叫什么。什么时候用。用了我会怎么做。”三句`)
  }
  const skillChapter = `## 看家本领\n${skills}`
  const routines = [...sections(skillChapter,3),...sections(skillChapter,4)].filter(x=>!/自查|本领|巡检/.test(x.title) && !/^#{4,6}\s/m.test(x.text))
    .filter(x=> (x.text.match(/^\d+[.、]\s/gm)||[]).length>=4 && (x.text.match(/^\d+[.、]\s/gm)||[]).length<=5)
  if (routines.length<2 || routines.length>3) fail('ROUTINES', '看家本领：须有 2—3 套各 4—5 步的招牌打法')
  const checklist = section(book,/自查/,3)
  const checkCount = (checklist.match(/^\s*(?:\d+[.、]|[-*])\s+\S/gm)||[]).length
  if (checkCount<6 || checkCount>10) fail('CHECKLIST', `看家本领：交活前自查须有 6—10 条，实际 ${checkCount} 条`)
  const demo = section(book,/^示范$/)
  const turns = [...demo.matchAll(/^\s*>?\s*\*\*([^*\n]+)\*\*\s*[：:]\s*([^\n]+)((?:\n>[^\n]+)*)/gm)]
  if (!turns.some((t,i)=>i>0 && t[1]===name && turns[i-1][1]!==name && size(turns[i-1][2])>=8 && size(t[2]+t[3])>=35)) fail('DIALOGUE', '示范：至少一段完整来回，老板有具体请求、助理有实质回应（不能只有表格或两句招呼）')
  if (/内容|小红书|抖音|文案/.test(field(id,'职责'))) {
    const outputs = sections(book,3).filter(x=>/示范产出|示范稿/.test(x.title))
    if (!outputs.some(x=>/标题/.test(x.text) && /正文|口播/.test(x.text) && /配图|画面建议/.test(x.text) && /自查/.test(x.text) && size(x.text)>=200)) fail('CONTENT_OUTPUT', '内容助理：缺完整示范产出（标题、正文或口播、配图或画面建议、自查）')
  }

  const eyes = section(soul,/我眼里/,3) || section(soul,/我眼里/)
  const facts = eyes.split('\n').filter(l=>/^\s*[-*]\s+/.test(l))
  if (facts.length<3) fail('BOSS_FACTS', `SOUL“我眼里的老板”：至少三条“老板怎样，所以我怎样”，实际 ${facts.length} 条`)
  let sourceRoot
  try { sourceRoot = realpathSync(options.sourceRoot || directory) } catch (e) { fail('SOURCE_ROOT', `来源根目录不可读：${e.code || e.message}`) }
  for (const [i,fact] of facts.entries()) {
    if (!/所以|因此|[，；]我/.test(fact)) fail('BOSS_REACTION', `老板事实第 ${i+1} 条：缺从老板特点落到我如何配合的具体反应`)
    const link = fact.match(/\[来源\]\(([^)]+)\)/) || fact.match(/\[\[([^\]]+)\]\]/)
    const quote = fact.match(/原文[：:]\s*[“「]([^”」]+)[”」]/)?.[1]
    if (!link || !quote || size(quote)<6) { fail('FACT_SOURCE', `老板事实第 ${i+1} 条：缺逐条来源链接和不少于六字的原文引文，不能用人设或样例自证`); continue }
    try {
      const [raw,anchor] = link[1].split('|')[0].split('#')
      if (/^[a-z]+:/i.test(raw)) throw new Error('只核已授权的本地来源，不抓外网')
      const target = resolve(link[0].startsWith('[[') ? (sourceRoot || directory) : directory, decodeURIComponent(raw.replace(/^<|>$/g,'')))
      const file = realpathSync(/\.md$/i.test(target) ? target : `${target}.md`)
      if (!sourceRoot || !inside(sourceRoot,file)) throw new Error('来源超出 --source-root，或未给知识库根目录')
      if (inside(realpathSync(directory),file)) throw new Error('不能用助理自己的档案证明老板事实')
      let source = body(readFileSync(file,'utf8'))
      if (anchor) {
        const heading = decodeURIComponent(anchor)
        source = [1,2,3,4,5,6].flatMap(l=>sections(source,l)).find(x=>x.title===heading)?.text || ''
        if (!source) throw new Error('来源章节不存在或为空')
      }
      if (!key(source).includes(key(quote))) throw new Error('引文在来源正文/指定章节中找不到')
    } catch (e) { fail('FACT_EVIDENCE', `老板事实第 ${i+1} 条：${e.code || e.message}`) }
  }
  if (options.preview) {
    let preview=''
    try { preview=readFileSync(options.preview,'utf8') } catch(e) { fail('PREVIEW_FILE', `过目/确认屏无法读取：${e.code || e.message}`) }
    if (/[〈<][^>〉\n]+[〉>]/.test(preview)) fail('PREVIEW_PLACEHOLDER', '过目/确认屏仍有未填的占位，必须检查实际要说的内容')
    const candidates=[...preview.matchAll(/^\s*-\s*候选\s*([^：:\s]+)\s*[：:]\s*(.+)$/gm)]
    if (candidates.length<2 || candidates.length>3 || new Set(candidates.map(c=>key(c[1]))).size!==candidates.length) fail('CANDIDATES', '过目/确认屏：须有 2—3 个不同的“候选名字：半句由来”，不是固定清单')
    for (const c of candidates) {
      if (size(c[2])<6) fail('CANDIDATE_ORIGIN', `名字候选“${c[1]}”：缺具体由来`)
      if (samples.some(s=>s.names.some(n=>key(n)===key(c[1])))) fail('CANDIDATE_SAMPLE', `名字候选“${c[1]}”与仓库样例重合`)
    }
    if (!candidates.some(c=>c[1]===name)) fail('PREVIEW_NAME', '过目/确认屏候选须包含本次档案里的实际名字')
    const origin=preview.match(/名字由来[：:]\s*(.+)/)?.[1] || ''
    if (!origin.includes(name) || size(origin)<12) fail('PREVIEW_ORIGIN','过目/确认屏：缺实际名字和名字由来')
    const story=preview.match(/来路[：:]\s*(.+)/)?.[1] || ''
    if (size(story)<35 || !/一次|当时|后来|结果|那年|有回|曾/.test(story) || !action.test(story)) fail('PREVIEW_STORY','过目/确认屏：缺来路的一两句具体故事')
    const reactions=traitRows(preview).filter(t=>traits.some(x=>x.name===t.name) && traitOK(t))
    if (new Set(reactions.map(t=>t.name)).size<3) fail('PREVIEW_TRAITS','过目/确认屏：须有至少三条与画像对应的性格名字和遇事反应')
  } else notes.push('未提供 --preview：本次没有核对给老板看的那一屏，不能据此进入过目或上岗。')
  return { ok: errors.length===0, name, errors, notes }
}

function main(args) {
  if (args.length===1 && args[0]==='--list-samples') {
    for (const s of listSamples()) console.log(`${s.names.join(' / ')}｜${s.avatar}｜信条：${s.motto}｜口头禅：${s.phrases.join('；')}`)
    return
  }
  if (!args.length || args.includes('--help')) {
    console.log('用法：node scripts/check-assistant.mjs <助理文件夹> [--source-root <已选项目或知识库>] [--preview <本次过目或确认屏.md>]\n      node scripts/check-assistant.mjs --list-samples\n只读；通过退出 0，不通过退出 1，用法或运行失败退出 2。过目、上岗必须带 --preview。')
    process.exitCode=args.length ? 0 : 2; return
  }
  const directory=args[0], options={}
  for (let i=1;i<args.length;i+=2) {
    if (!['--source-root','--preview'].includes(args[i]) || !args[i+1] || args[i+1].startsWith('--')) throw new Error(`不支持或缺值的参数：${args[i]}`)
    options[args[i]==='--source-root' ? 'sourceRoot' : 'preview']=args[i+1]
  }
  if (directory.startsWith('--')) throw new Error('缺助理文件夹')
  const result=checkAssistant(resolve(directory),options)
  console.log(`${result.ok ? '通过' : '不通过'}：${result.name || '未命名助理'}（${result.errors.length} 项问题）`)
  for (const e of result.errors) console.log(`- [${e.code}] ${e.message}`)
  for (const n of result.notes) console.log(`说明：${n}`)
  process.exitCode=result.ok ? 0 : 1
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)) } catch(e) { console.error(`检查未完成：${e.message}`); process.exitCode=2 }
}
