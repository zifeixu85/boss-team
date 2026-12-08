#!/usr/bin/env node
// Read-only, dependency-free checks for the documented Markdown format.
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import path, { dirname, join, resolve, relative, isAbsolute, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Windows PowerShell 5 写出的文件开头带 BOM（\uFEFF），读进来先去掉，不然会被判成“开头缺项”
const readText = (file) => readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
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
// 开头里写成列表的一项（“能做什么:”下一行起“  - ……”），也认同一行逗号分开的写法
const listField = (s, k) => {
  const fm = s.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] || ''
  const m = fm.match(new RegExp(`^${k}:[ \\t]*(.*)((?:\\r?\\n[ \\t]+-[ \\t]*.+)*)`, 'm'))
  if (!m) return []
  return [...m[1].split(/[、,，]/), ...m[2].split(/\r?\n/).map(l => l.replace(/^[ \t]+-[ \t]*/, ''))].map(x => x.trim().replace(/^["']|["']$/g, '')).filter(x => x && !/^\[\s*\]$/.test(x))
}
// 内容助理 SOUL“定期要做的”里的一行：“上次盘点创作资料：2026-12-09”；写“还没盘”“先不用”的都算没盘过
// SOUL 最前面的“我跟你聊天时”：老助理没有时只提醒，给一句能直接对助理说的话
export const CHAT_TIP = '在你的 SOUL 最前面加一段“我跟你聊天时”：不超过十行，用“我”写你平时怎么跟我说话，有偏好直说，不说“好的”“没问题”，最后写三句你自己会说的话。'
// 正文里让助理跳出角色的话；样例只在开头属性写“示例: 是”
const OUT_OF_ROLE = /课堂虚构|以上是虚构|为何养成|虚构示例|虚构演练|全部虚构/
export const CREATION_STOCKTAKE = /上次盘点创作资料[：:]\s*\d{4}-\d{1,2}-\d{1,2}/
const SOUL_HEADINGS = ['我怎么想','我怎么说话','我会说的，和我绝不说的','什么时候我会反对你','每次开始先读什么','我能自己做的','要先问你的','我不做的','定期要做的']
const section = (s, pattern, level = 2) => sections(s, level).find(x => pattern.test(x.title))?.text || ''
// 口头禅：“常说“……””“口头禅是“……””“挂在嘴边的一句话：「……」”“总爱说『……』”都认；关键词和引号之间最多隔几个字（是、的一句话），不跨句。
const catchphrases = (s) => [...s.matchAll(/(?:常说|常问|爱说|爱问|总说|老说|常念叨|挂在嘴边|口头(?:禅|话|语))[^“「『"\n。；;！？]{0,8}?[：:]?\s*[“「『"]([^”」』"\n]+)[”」』"]/g)].map(m => m[1])
const traitRows = (s) => [...s.matchAll(/^\s*(?:[-*]|\d+[.、])\s+(?:\*\*([^*\n]+)\*\*|([^：:\n]{2,12}))[：:]\s*(.+)$/gm)].map(m => ({ name: m[1] || m[2], reaction: m[3] }))
const GENDER = /男生|女生|男性|女性|男人|女人|非二元/
const AGE = /[\d一二三四五六七八九十两零〇百]+\s*岁/
const LOOK = /短发|长发|卷发|寸头|头发|马尾|眼镜|衬衫|外套|衣|裙|打扮|穿着|戴着|笑眼|眉|帆布包|身高|面容/
const PLACEHOLDER = /[〈<][^>〉\n]+[〉>]/
// 聊天界面复制出来的是显示后的文字：列表符号、粗体、链接都没了。核对前两边都去掉这些格式，只按纯文字比。
export function toPlainText(s) {
  return s.replace(/\r/g, '')
    .replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (_, a, b) => b || a)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/^[ \t]*(?:>[ \t]?)+/gm, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*(?:[-*+•·▪◦]|\d+[.、)])[ \t]+/gm, '')
}
// 原稿里总有列表符号、粗体或链接；一样都没有，多半是从聊天界面复制出来的显示文字。
export const looksRendered = (s) => !/\*\*|\]\(|\[\[|^\s*#{1,6}\s|^\s*[-*+]\s/m.test(s)
const RENDERED_NOTE = '这一屏像是从聊天界面复制出来的显示文字（列表符号、粗体、链接都没了）：已按纯文字核对内容，格式不算错；档案位置能不能点开核不了，请在你写好的原稿里确认带着链接。'
const plainTraitRows = (s) => [...toPlainText(s).matchAll(/^\s*([^：:\n]{2,12})[：:]\s*(.+)$/gm)].map(m => ({ name: m[1].trim(), reaction: m[2] }))
const lineOf = (s, label) => s.match(new RegExp(`^\\s*(?:[-*]\\s*)?(?:${label})[：:]\\s*(.+)$`, 'm'))?.[1]?.trim() || ''
const action = /讲|说|报|给|查|核|找|拆|写|记|列|问|读|看|打开|保留|交|标|改|分|排|比较|比对|收|补|整理|联系|确认|归|不把|不靠|不编|不只/
function traitOK(t) {
  return size(t.name) >= 2 && size(t.reaction) >= 16 && /[，,；;]/.test(t.reaction) && action.test(t.reaction)
}
function storyOK(s) {
  return size(s) >= 75 && /在|给|任职|供职/.test(s) && /公司|品牌|总部|门店|团队|机构|医院|学校|零售|工厂|事务所|工作室|平台/.test(s)
    && /做过|负责|管过|协调|任职|编辑|助理|运营|带过/.test(s) && /有一次|一次|有回|那年|曾经|曾把|当时|后来|结果|最终/.test(s) && action.test(s)
}
// 样例文件夹叫“职责-名字”（总助-知秋）；只写职责的（总助）没有名字。按本机的路径分隔取文件夹名，Windows 也对。
export const nameFromFolder = (file, api = path) => api.basename(api.dirname(file)).split('-').slice(1).join('-')
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name)).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.isFile() && e.name === 'IDENTITY.md' ? [join(dir, e.name)] : [])
}
export function listSamples(samplesRoot = join(repository, 'assistants')) {
  const samples = walk(samplesRoot).map(p => {
    const s = readText(p)
    let portrait = ''
    try { portrait = readText(join(dirname(p), '招募记录/画像.md')) } catch (e) { if (e.code !== 'ENOENT') throw e }
    return { path: p, names: [...new Set([field(s,'名字'), field(s,'名称'), nameFromFolder(p)].filter(Boolean))], motto: field(s,'信条'), avatar: field(s,'头像'), phrases: [...new Set(catchphrases(s + '\n' + portrait))] }
  })
  if (!samples.length) throw new Error('assistants/ 中没有可读的样例身份，不能跳过撞名检查')
  for (const s of samples) if (!s.names.length || !s.motto || !s.avatar || !s.phrases.length) throw new Error(`样例身份缺名字、信条、头像或口头禅：${s.path}`)
  return samples
}
function inside(root, path) {
  const rel = relative(root, path)
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

// 三个人选那一屏：每位一个“### 1. 〈头像〉〈名字〉”小标题，下面几行固定标签。
const AVATAR = /^((?:\p{Extended_Pictographic}|️|‍|\p{Emoji_Modifier})+)\s*(.+)$/u
export function parseCandidates(text) {
  const lines = text.replace(/\r/g, '').split('\n'), people = []
  let current
  for (const line of lines) {
    const h = line.match(/^#{2,4}\s*([1-3一二三])\s*(?:[.、]|号)\s*(.+)$/)
    if (h) {
      const m = h[2].trim().match(AVATAR)
      const rest = (m?.[2] || h[2]).trim()
      current = { avatar: m?.[1] || '', name: rest.split(/[\s（(｜|]/)[0], label: rest.split(/[｜|]/)[1]?.trim() || '', text: '' }
      people.push(current)
    } else if (current) current.text += `${line}\n`
  }
  return people
}
function bigrams(s) {
  const k = [...key(s)], out = new Set()
  for (let i = 0; i + 1 < k.length; i++) out.add(k[i] + k[i + 1])
  return out
}
// 做事规矩三位共用、只说一次；三位差在个性和语气。下面这些词多半是流程动作，不是性情。
const PROCESS = /查|核|列|报|派|交|记|排|汇总|跟进|对一下|流程|节点|清单|负责人|先办|验收|出处/
const TEMPER = /笑|乐|急|慌|稳|静|耐心|热情|热乎|温和|和气|直爽|直接|冷静|淡定|好奇|心软|嘴硬|害羞|话多|话少|嗓门|语气|口气|玩笑|逗|夸|安慰|调侃|吐槽|感叹|哈哈|表情|客气|亲近|老朋友|拍拍|叹气|皱眉|眨眼|脸红|不急|不恼|不催|陪/
const SCHOOL = /([\p{Script=Han}A-Za-z]{2,14}(?:大学|学院))/u
// 院校表：references/院校与专业.md 里“| 学校 | 城市 | 校训 | …”那张表。写了校训就要和表一致。
export function loadSchools(file = join(repository, 'references/院校与专业.md')) {
  const rows = new Map()
  for (const m of readText(file).matchAll(/^\|\s*([^|\n]+?(?:大学|学院))\s*\|\s*[^|\n]+\|\s*([^|\n]+?)\s*\|/gm)) rows.set(key(m[1]), m[2])
  return rows
}
const reportOf = (s) => s.match(/^\s*(?:>\s*)?(?:[-*]\s*)?(?:她会这样说|他会这样说|它会这样说|这样跟你说|汇报|开口)[：:]\s*[“「"]([\s\S]+?)[”」"]\s*$/m)?.[1]?.trim() || ''
const numbers = (s) => [...s.normalize('NFKC').matchAll(/\d+/g)].map(m => m[0])
function overlap(a, b) {
  const x = bigrams(a), y = bigrams(b)
  return [...x].filter(g => y.has(g)).length / Math.max(1, Math.min(x.size, y.size))
}
const INTERNAL = /草案|派单入口|接单对话|待核实|派单分工/
const ROUTE_SCREEN = /分工就这样|我先这样分事|^\s*#{1,6}[^\n]*(?:分工|路由表|分事)|^\s*\|[^\n]*(?:交给谁|谁负责|负责人|归谁|谁管|分工|路由)[^\n]*\|/m
const EMOJI = /\p{Extended_Pictographic}/u
export function toneOf(report) {
  const t = report.replace(/^\s*>\s?/gm, '')
  return {
    length: size(t),
    warm: EMOJI.test(t) || (t.match(/[啦呀哦哈呢嘛～~]|！|!/g) || []).length >= 2,
    detail: /[一二三四五]\s*[，,、是：:]|分[两三四五]点|[①②③]|^\s*(?:[-*]|\d+[.、])\s/m.test(t) || /先.*再.*(?:最后|然后)/.test(t),
  }
}
export function checkCandidates(text, options = {}) {
  const errors = [], warnings = [], fail = (code, message) => errors.push({ code, message })
  const notes = ['通过只表示这一屏结构齐全、三段话的数字和关键词对得上、措辞不雷同；学校是否真实存在、该校有没有这个专业，脚本核不了，要自己确认；三位的语气是否一听就不同、结论和要老板定的事是否真的一样、有没有编老板没有的业务，仍要逐条读。']
  const twin = options.kind === '分身'
  if (looksRendered(text)) {
    fail('RENDERED_TEXT', '这一屏像是从聊天界面复制出来的显示文字（小标题、列表符号、粗体都没了），三个人选按原稿的格式才分得清每一位。请检查你写好的原稿（带“### 1.”小标题和“- **性情**：”的那份），不是格式写错了。')
    return { ok: false, names: [], errors, warnings, notes }
  }
  let samples = []
  try { samples = listSamples(options.samplesRoot) } catch (e) { fail('SAMPLES', e.message) }
  if (PLACEHOLDER.test(text)) fail('CANDIDATE_PLACEHOLDER', '三个人选这一屏仍有未填的占位')
  const event = lineOf(text, '同一件(?:事|纠结的事)')
  if (size(event) < 8) fail('CANDIDATE_EVENT', '开头缺“同一件事：老板资料里的一件真事（带出处）”，三个人要对同一件事各说一遍')
  const rules = text.match(/^.*(?:不管选谁|不管选哪(?:位|种)|做事的规矩都一样).*$/m)?.[0] || ''
  if (size(rules) < 20) fail('CANDIDATE_RULES', '要有一行“不管选谁，做事的规矩都一样：……”，把接单、谁负责、哪些要你定说一次；三位不在做事规矩上分高下')
  const people = parseCandidates(text)
  if (people.length !== 3) fail('CANDIDATE_COUNT', `须正好三个人选（“### 1. 头像名字”），实际 ${people.length} 个`)
  const eventGrams = bigrams(event)
  let processHeavy = 0
  for (const [i, p] of people.entries()) {
    const who = `第 ${i + 1} 位“${p.name}”`
    if (!p.avatar) fail('CANDIDATE_AVATAR', `${who}：小标题缺头像`)
    if (samples.some(s => s.names.some(n => key(n) === key(p.name)))) fail('CANDIDATE_SAMPLE', `${who}：名字与仓库样例重合`)
    if (p.avatar && samples.some(s => key(s.avatar) === key(p.avatar))) fail('CANDIDATE_SAMPLE_AVATAR', `${who}：头像与仓库样例重合`)
    if (!twin && size(p.label) < 2) fail('CANDIDATE_LABEL', `${who}：标题行名字后面缺一句语气标签（“｜三句话说完”这种）`)
    else if (/催|步骤|跟进|派|核|查|盯|推进|流程|负责/.test(p.label)) fail('CANDIDATE_LABEL', `${who}：语气标签“${p.label}”写的是做事方式；只写说话方式（三句话说完、热乎带表情、分点讲细）`)
    if (twin) {
      if (size(lineOf(p.text, '它是谁')) < 8) fail('CANDIDATE_TWIN', `${who}：缺“它是谁：”这一种像你的方式（和你是什么关系、用什么口气跟你说话）`)
    } else {
      if (size(lineOf(p.text, '名字由来')) < 6) fail('CANDIDATE_ORIGIN', `${who}：缺名字由来`)
      const look = lineOf(p.text, '样子(?:和学历)?')
      if (!GENDER.test(look) || !AGE.test(look) || !LOOK.test(look)) fail('CANDIDATE_LOOK', `${who}：“样子：”要有性别、具体年龄和一点外观`)
      const edu = lineOf(p.text, '学历') || look
      p.school = edu.match(SCHOOL)?.[1] || ''
      if (!p.school || /^(?:某|一所|一家)/.test(p.school) || /某|一所|一家/.test(edu.split(p.school)[0]) || !/本科|硕士|博士|研究生|专科/.test(edu) || size(edu.replace(p.school, '').replace(/本科|硕士|博士|研究生|专科|读的是|专业/g, '')) < 2) fail('CANDIDATE_EDU', `${who}：“学历：”要写真实存在的具体学校名、专业和学位（比如“浙江大学 工商管理 本科”），不写“某财经类本科”`)
      p.major = (edu.split(p.school)[1] || '').replace(/^[\s，,]+/, '').match(/^([^\s，,。；;（(]+)/)?.[1]?.replace(/专业$/, '') || ''
      const motto = edu.match(/校训[是为：:]?\s*[“「‘'"]([^”」’'"]+)[”」’'"]/)?.[1]
      if (motto && p.school) {
        let table
        try { table = options.schools || loadSchools() } catch (e) { fail('CANDIDATE_MOTTO', `读不到院校表，不能核校训：${e.code || e.message}`) }
        const official = table?.get(key(p.school))
        if (table && !official) fail('CANDIDATE_MOTTO', `${who}：${p.school} 不在院校表里，不写校训（校训不凭记忆写）`)
        else if (official && /无正式校训/.test(official)) fail('CANDIDATE_MOTTO', `${who}：${p.school} 没有正式校训，不写`)
        else if (official && key(official) !== key(motto)) fail('CANDIDATE_MOTTO', `${who}：校训“${motto}”和院校表里 ${p.school} 的“${official}”不一致`)
      }
      const story = lineOf(p.text, '来路')
      if (size(story) < 35 || !/一次|当时|后来|结果|那年|有回|曾/.test(story) || !action.test(story)) fail('CANDIDATE_STORY', `${who}：“来路：”要两三句具体经历，不是履历标签`)
    }
    const traits = [...p.text.matchAll(/^\s*[-*]\s+\*\*([^*\n]+)\*\*[：:]\s*(.+)$/gm)].map(m => ({ name: m[1], reaction: m[2] }))
    p.traits = traits.map(t => t.name)
    if (traits.length !== 3 || new Set(p.traits).size !== 3) fail('CANDIDATE_TRAITS', `${who}：须有三条不同的“**性情**：碰到什么，第一反应怎样”，实际 ${traits.length} 条`)
    for (const t of traits) if (size(t.reaction) < 12 || !/[，,；;]/.test(t.reaction)) fail('CANDIDATE_TRAITS', `${who}：性情“${t.name}”缺碰到什么和第一反应`)
    if (traits.filter(t => PROCESS.test(t.reaction) && !TEMPER.test(t.reaction)).length >= 2) processHeavy++
    p.report = reportOf(p.text)
    if (size(p.report) < 20) fail('CANDIDATE_REPORT', `${who}：缺“她会这样说：”加引号的两三句，说同一件事`)
    else if ([...eventGrams].filter(g => key(p.report).includes(g)).length < 2) fail('CANDIDATE_REPORT', `${who}：说的不是开头那同一件事`)
    else for (const n of numbers(event.replace(/[（(][^）)]*(?:出处|来源)[^）)]*[）)]/g, ''))) if (!numbers(p.report).includes(n)) { fail('CANDIDATE_POINTS', `${who}：开头那件事里的“${n}”没说到；三位要点（事实、结论、要你定的事）要一样，只换语气`); break }
    p.fit = lineOf(p.text, '适合')
    if (size(p.fit) < 6 || !/你/.test(p.fit)) fail('CANDIDATE_FIT', `${who}：缺“适合：你喜欢……”（按喜欢的说话方式写）`)
  }
  if (processHeavy >= 2) warnings.push('提醒：有两位以上的性情写的多是查、核、列、报这类做事动作。做事规矩三位共用，只写在“不管选谁”那一行；三位要差在性情和语气上。')
  const distinct = (label, values) => { if (new Set(values.map(key)).size !== values.length) fail('CANDIDATE_SAME', `三个人选的${label}有重复；要真的不一样，不能只换名字`) }
  if (people.length === 3) {
    if (!twin) distinct('专业', people.map((p, i) => p.major || `未写专业${i}`));
    if (!twin) distinct('学校', people.map((p, i) => p.school || `未写学校${i}`));
    distinct('名字', people.map(p => p.name)); distinct('头像', people.map(p => p.avatar)); distinct('那段话', people.map(p => p.report)); distinct('“适合”', people.map(p => p.fit))
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      if (people[a].traits.filter(t => people[b].traits.includes(t)).length >= 2) fail('CANDIDATE_SAME', `第 ${a + 1}、${b + 1} 位性情大半相同；要在说话的温度、亲近、详略、表情这些地方真的不同`)
      if (people[a].report && people[b].report && overlap(people[a].report, people[b].report) > 0.75) fail('CANDIDATE_SAME', `第 ${a + 1}、${b + 1} 位那段话措辞几乎一样；要点相同，语气和说法要一听就不同`)
    }
  }
  // 只是提到“路由表”（比如做事规矩里说“先照路由表查谁负责”）不算；真放了分工：表格、分工小标题、“我先这样分事”“分工就这样”才拦。
  if (ROUTE_SCREEN.test(text) || /派单/.test(text)) fail('CANDIDATE_ROUTE', '挑人这一屏只挑人：分工表放到上岗那一屏最后再确认')
  if (INTERNAL.test(text)) fail('PLAIN_WORDS', '对老板不说“草案”“派单入口”“接单对话待核实”这类内部话，换成大白话')
  if (people.length === 3 && people.every(p => p.report)) {
    const tones = people.map(p => toneOf(p.report)), lens = tones.map(t => t.length)
    const shortOne = tones.some(t => !t.warm && !t.detail && t.length <= 0.7 * Math.max(...lens))
    if (!shortOne || !tones.some(t => t.warm) || !tones.some(t => t.detail)) fail('CANDIDATE_TONE', `三段话的语气没拉开：要有一位明显短（无表情、无分点，长度不到最长的七成）${shortOne ? '✓' : '✗'}、一位明显热（表情或语气词）${tones.some(t => t.warm) ? '✓' : '✗'}、一位明显细（分点或按顺序讲）${tones.some(t => t.detail) ? '✓' : '✗'}`)
  }
  if (!/混搭/.test(text) || !/重出|都不像/.test(text) || !/序号|点选|回\s*[123一二三]/.test(text)) fail('CANDIDATE_CHOICE', '末尾要告诉老板怎么选：回序号或点选、可以混搭、都不像就重出')
  return { ok: errors.length === 0, names: people.map(p => p.name), errors, warnings, notes }
}

export function checkAssistant(directory, options = {}) {
  const errors = [], warnings = [], notes = ['通过只表示结构与来源引文核对通过；事实是否支持理解、故事是否贴合岗位仍需逐条阅读，不代表老板确认或真实招募验收。']
  const fail = (code, message) => errors.push({ code, message })
  const read = (file) => {
    try { return readText(join(directory, file)) } catch (e) { fail('FILE', `${file}：无法读取（${e.code || e.message}）`); return '' }
  }
  const id = read('IDENTITY.md'), portrait = read('招募记录/画像.md'), soul = read('SOUL.md'), book = read('参考/办事手册.md')
  for (const file of ['MEMORY.md','招募记录/岗位调研.md']) read(file)
  const name = field(id,'名字'), motto = field(id,'信条'), avatar = field(id,'头像')
  for (const [label, value] of [['名字',name],['信条',motto],['头像',avatar]]) if (!value || /[<>〈〉]|待定|待起|待选/.test(value)) fail('IDENTITY_FIELD', `IDENTITY：${label}缺少实际内容`)
  if (field(id,'名称') !== name || field(portrait,'名称') !== name || field(soul,'名称') !== name) fail('NAME_CONSISTENCY', 'IDENTITY 名称/名字、画像与 SOUL 的名称须一致')
  if (id) {
    if (field(id,'类型') !== '角色') fail('IDENTITY_FIELD', 'IDENTITY：开头“类型”须是“角色”')
    for (const k of ['职责','管什么','不管什么','怎么叫','更新','确认','隐私']) if (!field(id,k) || PLACEHOLDER.test(field(id,k))) fail('IDENTITY_FIELD', `IDENTITY：开头缺“${k}”或仍是占位`)
    if (!listField(id,'能做什么').length) fail('IDENTITY_FIELD', 'IDENTITY：开头缺“能做什么”列表（读知识库、写知识库、派活给别的对话、用工作台某个模块，或只写“只讨论”）')
    if (!/^[是否]$/.test(field(id,'总协调'))) fail('IDENTITY_FIELD', 'IDENTITY：开头“总协调”只写“是”或“否”')
  }
  if (soul) {
    if (field(soul,'类型') !== '角色') fail('SOUL_FIELD', 'SOUL：开头“类型”须是“角色”')
    for (const k of ['职责','更新','确认','隐私']) if (!field(soul,k)) fail('SOUL_FIELD', `SOUL：开头缺“${k}”`)
    const titles = sections(soul).map(x => x.title.trim()), missing = SOUL_HEADINGS.filter(h => !titles.includes(h))
    if (missing.length) fail('SOUL_HEADINGS', `SOUL 九个固定标题一字不改，缺：${missing.join('、')}`)
  }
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
  const othersLine = portrait.match(/^>?\s*另外两位候选[：:]\s*(.+)$/m)?.[1] || ''
  const others = [...othersLine.matchAll(/(?:(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+\s*)?([^\s；;，,、（(：:]+)\s*[（(]([^）)]+)[）)]/gu)].map(m => ({ name: m[1], note: m[2] }))
  if (others.length !== 2 || others.some(o => !/没选/.test(o.note) || size(o.note) < 10)) fail('OTHER_CANDIDATES', '画像开头须留一行“另外两位候选：名字（是谁；没选：为什么）；名字（……）”')
  for (const o of others) {
    if (key(o.name) === key(name)) fail('OTHER_CANDIDATES', `另外两位候选里不能再写选中的“${name}”`)
    if (samples.some(s => s.names.some(n => key(n) === key(o.name)))) fail('CANDIDATE_SAMPLE', `候选“${o.name}”与仓库样例重合`)
  }
  if (options.candidates) {
    let shown = []
    try { shown = parseCandidates(readText(options.candidates)).map(p => p.name) } catch (e) { fail('CANDIDATES_FILE', `三个人选那一屏无法读取：${e.code || e.message}`) }
    if (shown.length && !shown.some(n => key(n) === key(name))) fail('CANDIDATES_PICK', `档案名字“${name}”不在老板看过的三个人选里；混搭也要用其中一位的名字，否则重出一屏`)
    const rest = shown.filter(n => key(n) !== key(name)).map(key).sort()
    if (shown.length && JSON.stringify(rest) !== JSON.stringify(others.map(o => key(o.name)).sort())) fail('CANDIDATES_PICK', '“另外两位候选”要和三个人选那一屏里没选中的两位对上')
  }
  for (const [label,s] of [['画像“这个人”',person],['IDENTITY“我是谁”',who]]) {
    const intro = s.split(/^\s*(?:[-*]|\d+[.、])\s+\*\*/m)[0]
    if (!GENDER.test(intro) || !AGE.test(intro)) fail('PERSON_AGE', `${label}：缺性别或具体年龄`)
    if (!LOOK.test(intro)) fail('PERSON_LOOK', `${label}：缺一点外观或打扮`)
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
  // 每条“**名字**。什么时候用：……。用了我会：……。”；老板自己的方法（《角色文件写法》“写画像的三条规矩”）可在名字里或名字后标明“（这是老板自己的）”，
  // 也可以拆成核心想法、做事原则、适用于哪类活、用到的工具四样来写，并排在调研来的通用方法前面。
  const methods = [...skills.matchAll(/^\s*\d+[.、]\s+\*\*([^*\n]+)\*\*\s*(?:[（(]([^）)\n]{1,24})[）)])?\s*[。．.]\s*([^\n]+)$/gm)]
  if (methods.length<5 || methods.length>8) fail('METHOD_COUNT', `看家本领须有 5—8 条具名方法，每条三句，实际 ${methods.length} 条`)
  const own = methods.map(([,n,tag]) => /自己的/.test(`${n}${tag || ''}`))
  for (const [i,[,n,,s]] of methods.entries()) {
    const sentences = s.split(/[。！？]/).filter(x=>x.trim())
    const three = sentences.length>=2 && /什么时候用|时使用|时用|用于/.test(sentences[0]||'') && action.test(sentences[1]||'') && size(sentences[1]||'')>=12
    const four = own[i] && /核心想法/.test(s) && /原则/.test(s) && /适用|什么时候用|用于/.test(s) && /工具/.test(s) && action.test(s)
    if (!three && !four) fail('METHOD_DETAIL', own[i] ? `本领“${n}”（老板自己的）：补“什么时候用。用了我会怎么做。”，或拆成核心想法、做事原则、适用于哪类活、用到的工具四样` : `本领“${n}”：补“叫什么。什么时候用。用了我会怎么做。”三句`)
  }
  if (own.some((x,i) => x && own.slice(0,i).includes(false))) fail('METHOD_ORDER', '看家本领：老板自己的方法排在最前面，调研来的通用方法放在后面')
  const skillChapter = `## 看家本领\n${skills}`
  const routines = [...sections(skillChapter,3),...sections(skillChapter,4)].filter(x=>!/自查|本领|巡检/.test(x.title) && !/^#{4,6}\s/m.test(x.text))
    .filter(x=> (x.text.match(/^\d+[.、]\s/gm)||[]).length>=4 && (x.text.match(/^\d+[.、]\s/gm)||[]).length<=5)
  if (routines.length<2 || routines.length>3) fail('ROUTINES', '看家本领：须有 2—3 套各 4—5 步的招牌打法')
  const checklist = section(book,/自查/,3)
  const checkCount = (checklist.match(/^\s*(?:\d+[.、]|[-*])\s+\S/gm)||[]).length
  if (checkCount<6 || checkCount>10) fail('CHECKLIST', `看家本领：交活前自查须有 6—10 条，实际 ${checkCount} 条`)
  const demo = section(book,/^示范$/)
  // 一轮话可以接着几行“>”；下一行“> **某某**：”是新的一轮，不并进上一轮。
  const turns = [...demo.matchAll(/^\s*>?\s*\*\*([^*\n]+)\*\*\s*[：:]\s*([^\n]+)((?:\n>(?!\s*\*\*[^*\n]+\*\*\s*[：:])[^\n]+)*)/gm)]
  if (!turns.some((t,i)=>i>0 && t[1]===name && turns[i-1][1]!==name && size(turns[i-1][2])>=8 && size(t[2]+t[3])>=35)) fail('DIALOGUE', '示范：至少一段完整来回，老板有具体请求、助理有实质回应（不能只有表格或两句招呼）')
  if (/内容|小红书|抖音|文案/.test(field(id,'职责'))) {
    const outputs = sections(book,3).filter(x=>/示范产出|示范稿/.test(x.title))
    if (!outputs.some(x=>/标题/.test(x.text) && /正文|口播/.test(x.text) && /配图|画面建议/.test(x.text) && /自查/.test(x.text) && size(x.text)>=200)) fail('CONTENT_OUTPUT', '内容助理：缺完整示范产出（标题、正文或口播、配图或画面建议、自查）')
    // 老用户的内容助理可能从没盘过创作资料：只提醒，不算失败
    if (!CREATION_STOCKTAKE.test(soul)) warnings.push(`提醒：${name || '这位内容助理'}的档案里还没有“上次盘点创作资料”的日期（还没盘过，或老板说过先不用）。可以跟老板说一句：想让她把你的定位、说话方式、写法、发过的东西都找齐、以后写稿用上，就对她说“盘一下我的创作资料”。`)
  }

  const chat = sections(soul).find(x=>x.title.trim()==='我跟你聊天时')
  const chatLines = chat ? chat.text.split('\n').filter(l=>l.trim()) : []
  const chatExamples = chatLines.filter(l=>/^\s*[-*]?\s*例[：:]\s*[“「"]/.test(l)).length
  const chatFirst = sections(soul)[0]?.title.trim()
  if (!chat) warnings.push(`提醒：${name || '这位助理'}的 SOUL 还没有“我跟你聊天时”，跟你聊天时容易像在念档案。可以直接对她说：${CHAT_TIP}`)
  else if (chatExamples<3 || chatLines.length>10 || chatFirst!=='我跟你聊天时') warnings.push(`提醒：${name || '这位助理'}的“我跟你聊天时”要放在 SOUL 最前面、不超过十行、带三句“例：“……””（现在 ${chatLines.length} 行、${chatExamples} 句例句${chatFirst!=='我跟你聊天时'?'、不在最前面':''}）。可以直接对她说：${CHAT_TIP}`)
  for (const [label,s] of [['IDENTITY',id],['SOUL',soul],['画像',portrait],['MEMORY',read('MEMORY.md')]]) {
    const hit = body(s).match(OUT_OF_ROLE)
    if (hit) warnings.push(`提醒：${label} 正文里有“${hit[0]}”这类话，助理读到会跳出角色；删掉，样例只在开头属性写“示例: 是”。`)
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
      let source = body(readText(file))
      if (anchor) {
        const heading = decodeURIComponent(anchor)
        source = [1,2,3,4,5,6].flatMap(l=>sections(source,l)).find(x=>x.title===heading)?.text || ''
        if (!source) throw new Error('来源章节不存在或为空')
      }
      if (!key(source).includes(key(quote))) throw new Error('引文在来源正文/指定章节中找不到')
    } catch (e) { fail('FACT_EVIDENCE', `老板事实第 ${i+1} 条：${e.code || e.message}`) }
  }
  if (options.preview) {
    // 给老板看这个人的那一屏：内容要是档案里的原话，不另写一份摘要。
    let preview=''
    try { preview=readText(options.preview) } catch(e) { fail('PREVIEW_FILE', `给老板看的那一屏无法读取：${e.code || e.message}`) }
    const rendered = looksRendered(preview), source = preview
    if (rendered) notes.push(RENDERED_NOTE)
    preview = toPlainText(preview)
    if (PLACEHOLDER.test(preview)) fail('PREVIEW_PLACEHOLDER', '给老板看的那一屏仍有未填的占位，必须检查实际要说的内容')
    for (const c of preview.matchAll(/^\s*(?:-\s*)?候选\s*([^：:\s]+)\s*[：:]\s*(.+)$/gm)) {
      if (size(c[2])<6) fail('CANDIDATE_ORIGIN', `名字候选“${c[1]}”：缺具体由来`)
      if (samples.some(s=>s.names.some(n=>key(n)===key(c[1])))) fail('CANDIDATE_SAMPLE', `名字候选“${c[1]}”与仓库样例重合`)
    }
    const corpus = key(toPlainText([id, soul, portrait].join('\n')))
    const verbatim = (label, text) => {
      for (const piece of text.split(/……|…|\.\.\.|。|；|;/)) if (size(piece) >= 6 && !corpus.includes(key(piece))) { fail('PREVIEW_VERBATIM', `${label}：“${piece.trim().slice(0,24)}”不是档案里的原话；用 IDENTITY、SOUL 或画像里的句子，不另写摘要`); return }
    }
    const pre='(?:她|他|它)?'
    const mottoLine=lineOf(preview,'信条')
    if (!mottoLine || key(mottoLine)!==key(motto)) fail('PREVIEW_MOTTO','给老板看的那一屏：缺“信条：”或与档案信条不一致')
    const origin=lineOf(preview,'名字由来')
    if (!origin.includes(name) || size(origin)<12) fail('PREVIEW_ORIGIN','给老板看的那一屏：缺实际名字和名字由来')
    const story=lineOf(preview,'来路')
    if (size(story)<35 || !/一次|当时|后来|结果|那年|有回|曾/.test(story) || !action.test(story)) fail('PREVIEW_STORY','给老板看的那一屏：缺来路的一两句具体故事')
    else verbatim('来路', story)
    const reactions=plainTraitRows(preview).filter(t=>traits.some(x=>x.name===t.name) && traitOK(t))
    if (new Set(reactions.map(t=>t.name)).size<3) fail('PREVIEW_TRAITS','给老板看的那一屏：须有至少三条与画像对应的性格名字和遇事反应')
    for (const t of reactions) verbatim(`性格“${t.name}”`, t.reaction)
    for (const [label, pattern] of [['是谁',`${pre}是谁`],['怎么说话',`${pre}怎么说话`],['管',`${pre}管`],['不管',`${pre}不管`],['眼里的你',`${pre}眼里的你`]]) {
      const text = lineOf(preview, pattern)
      if (size(text) < 8) fail('PREVIEW_PERSONA', `给老板看的那一屏：缺“${label}：”这一行`)
      else verbatim(label, text)
    }
    if ((rendered ? size(lineOf(preview,'档案在')) < 4 : !/\]\([^)]+\)|\[\[[^\]]+\]\]/.test(source)) || !/哪里不像/.test(preview)) fail('PREVIEW_LINK', '给老板看的那一屏：末尾要给能点开的档案位置，并说“哪里不像，直接告诉我改”')
    const edu = lineOf(preview, '学历')
    if (size(edu) < 6) fail('PREVIEW_PERSONA', '给老板看的那一屏：缺“学历：”这一行')
    else verbatim('学历', edu)
    if (!/置顶|Pin/.test(preview)) fail('PREVIEW_NEXT', '给老板看的那一屏：要说已经置顶，或教他右键这个对话选“置顶”，以后找她就点这一条')
    if (!/试一句|试试/.test(preview)) fail('PREVIEW_NEXT', '给老板看的那一屏：要给一句能马上试她的话')
    if (!/下一步/.test(preview) || !/工作台/.test(preview) || !/招一个|招一位/.test(preview)) fail('PREVIEW_NEXT', '给老板看的那一屏：要说下一步可以说什么（搭工作台或让她用上工作台、再招一个助理）')
    if (INTERNAL.test(preview)) fail('PLAIN_WORDS', '给老板看的那一屏：不说“草案”“派单入口”“接单对话待核实”这类内部话')
  } else notes.push('未提供 --preview：本次没有核对给老板看的那一屏，不能据此进入过目或上岗。')
  return { ok: errors.length===0, name, errors, warnings, notes }
}

function main(args) {
  if (args.length===1 && args[0]==='--list-samples') {
    for (const s of listSamples()) console.log(`${s.names.join(' / ')}｜${s.avatar}｜信条：${s.motto}｜口头禅：${s.phrases.join('；')}`)
    return
  }
  if (!args.length || args.includes('--help')) {
    console.log('用法：node scripts/check-assistant.mjs --candidates <三个人选.md> [--kind 分身]\n      node scripts/check-assistant.mjs <助理文件夹> [--source-root <已选项目或知识库>] [--candidates <三个人选.md>] [--preview <给老板看这个人的那一屏.md>]\n      node scripts/check-assistant.mjs --list-samples\n只读；通过退出 0，不通过退出 1，用法或运行失败退出 2。给老板看三个人选前跑第一条；写档案前后跑第二条，必须带 --preview。')
    process.exitCode=args.length ? 0 : 2; return
  }
  if (args[0]==='--candidates') {
    if (!args[1] || args[1].startsWith('--') || (args.length>2 && !(args.length===4 && args[2]==='--kind' && ['分身','助理'].includes(args[3])))) throw new Error('用法：--candidates <三个人选.md> [--kind 分身]')
    const result=checkCandidates(readText(args[1]),{kind:args[3]})
    console.log(`${result.ok ? '通过' : '不通过'}：三个人选 ${result.names.join('、') || '（未认出）'}（${result.errors.length} 项问题）`)
    for (const e of result.errors) console.log(`- [${e.code}] ${e.message}`)
    for (const w of result.warnings) console.log(w)
    for (const n of result.notes) console.log(`说明：${n}`)
    process.exitCode=result.ok ? 0 : 1; return
  }
  const directory=args[0], options={}, flags={'--source-root':'sourceRoot','--preview':'preview','--candidates':'candidates'}
  for (let i=1;i<args.length;i+=2) {
    if (!flags[args[i]] || !args[i+1] || args[i+1].startsWith('--')) throw new Error(`不支持或缺值的参数：${args[i]}`)
    options[flags[args[i]]]=args[i+1]
  }
  if (directory.startsWith('--')) throw new Error('缺助理文件夹')
  const result=checkAssistant(resolve(directory),options)
  console.log(`${result.ok ? '通过' : '不通过'}：${result.name || '未命名助理'}（${result.errors.length} 项问题）`)
  for (const e of result.errors) console.log(`- [${e.code}] ${e.message}`)
  for (const w of result.warnings) console.log(w)
  for (const n of result.notes) console.log(`说明：${n}`)
  process.exitCode=result.ok ? 0 : 1
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)) } catch(e) { console.error(`检查未完成：${e.message}`); process.exitCode=2 }
}
