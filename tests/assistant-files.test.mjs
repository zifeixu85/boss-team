import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf8')
const walk = (p) => readdirSync(p, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(p, e.name)) : e.name.endsWith('.md') ? [join(p, e.name)] : [])

for (const role of ['总助-知秋', '内容助理-橙子']) {
  test(`${role}：主档完整，参考合并，招募记录独立；每轮读已配工具`, () => {
    const base = `assistants/然姐/助理/${role}`
    for (const name of ['IDENTITY.md', 'SOUL.md', 'MEMORY.md', '会用的家伙.md', '参考/办事手册.md', '招募记录/画像.md', '招募记录/岗位调研.md']) assert.ok(existsSync(join(root, base, name)), name)
    for (const name of ['画像.md', '岗位调研.md', '看家本领.md', '行业门道.md', '示范.md', '起名规则.md']) assert.ok(!existsSync(join(root, base, name)), `不应平铺 ${name}`)
    const id = read(`${base}/IDENTITY.md`), soul = read(`${base}/SOUL.md`), book = read(`${base}/参考/办事手册.md`)
    assert.deepEqual([...id.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['我是谁', '我怎么称呼你', '我管什么，不管什么'])
    assert.match(id, /来路和背后的故事/)
    assert.match(id, /所以/)
    assert.match(id, /具体|第一反应|先查|先看|先找/)
    assert.doesNotMatch(id, /完整.*画像在/)
    assert.match(soul, /我眼里的然姐，所以我这样配合/)
    assert.match(soul, /开口习惯：/)
    assert.match(soul, /## 每次开始先读什么[\s\S]*?会用的家伙/)
    assert.deepEqual([...book.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['看家本领', '行业门道', '示范'])
    assert.ok(existsSync(join(root, base, '参考/起名规则.md')) === role.startsWith('总助'))
  })
}

test('样例全部助理内部双链可打开，章锚点存在；外部虚构业务来源不冒充本仓库拥有', () => {
  let count = 0
  for (const p of walk(join(root, 'assistants/然姐'))) {
    const s = readFileSync(p, 'utf8')
    for (const [, link] of s.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const [target] = link.replace(/\\\|/g, '|').split('|')
      if (!target.startsWith('02-关于我/助理/') && target !== '02-关于我/USER') continue
      const [path, anchor] = target.split('#')
      const file = join(root, 'assistants/然姐', path.replace(/^02-关于我\//, '') + (path.endsWith('.md') ? '' : '.md'))
      assert.ok(existsSync(file), `${p}: ${link}`)
      if (anchor) assert.ok(readFileSync(file, 'utf8').split('\n').some((l) => l.replace(/^#+ /, '') === anchor), link)
      count++
    }
  }
  assert.ok(count > 0)
})

test('规则取消主档行数上限；招人、配工具与旧库升级各有完整入口', () => {
  const writing = read('references/角色文件写法.md'), recruit = read('references/建助理.md'), equip = read('references/配工具.md')
  assert.doesNotMatch(writing, /IDENTITY (?:不超过 )?40 行|SOUL (?:不超过 )?60 行|上限 60 行/)
  for (const phrase of ['所以它会怎么做', '同一件事只在一份', '老板从三个人选里挑定后，画像逐项']) assert.ok(writing.includes(phrase))
  for (const phrase of ['旧→新路径', '一次改完', '回读验证', '固定三个 IDENTITY 标题不变']) assert.ok(recruit.includes(phrase), phrase)
  for (const phrase of ['workbench_capabilities', '工作台放开改页面', 'xhs-accounts', '会用的家伙.md', '能做什么', '再次配', '最近验证', '打开一次']) assert.ok(equip.includes(phrase), phrase)
})

test('招助理给三个人选：说明里写清一屏八项、怎么选、选定前不建档、建完把这个人摆给老板看', () => {
  const skill = read('SKILL.md'), recruit = read('references/建助理.md'), writing = read('references/角色文件写法.md'), check = read('references/检查助理.md')
  assert.match(skill, /version: "0\.12\.1"/)
  assert.match(read('README.md'), /^0\.12\.1：/m)
  for (const phrase of ['三个人选', '没挑定之前不建档', '哪里不像，直接告诉我改', '像你的方式']) assert.ok(skill.includes(phrase), `SKILL: ${phrase}`)
  for (const phrase of ['## 3. 三个人选', '每位只写这八项', '不提前写三套完整档案', '名字和由来、头像、性别年龄和一点外观、学历、来路两三句', '三条性情', '同一件事', '适合什么样的你',
    '做事的规矩三位完全一样', '不管选谁，做事的规矩都一样', '三位差在个性和语气', '不是固定栏目', '同一件真事各说一遍是这一屏的主角', '只有语气和形式不同',
    '写真实存在的大学', '985、211', '这所学校确实有这个专业', '不写成真实校友', '不是流程规矩', '要二号的语气，名字用一号的',
    '语气写进档案、能随时调', '只改“我怎么说话”这一处', '做事规矩照岗位写', '只换名字', '混搭', '重出', '点选', '回一个序号', '**他没挑定之前不建档**', '他挑定（回序号，或混搭后点头），就是同意',
    '另外两位候选', '## 4. 写全套档案：只按选中的那位展开', '把这个人摆给老板看', '原句', '哪里不像，直接告诉我改', '--candidates', '--preview', '--list-samples'])
    assert.ok(recruit.includes(phrase), `建助理: ${phrase}`)
  const screens = [recruit.split('**一屏的样子**')[1].split('- 这一屏先存')[0], recruit.split('2. **把这个人摆给老板看**')[1].split('3. **他说哪里不像**')[0]]
  for (const screen of screens) assert.doesNotMatch(screen, /然姐|知秋|橙子|山野|麦穗/, '给模型照着写的一屏样子里不能用课堂示例的人')
  for (const file of ['references/总助.md', 'references/内容助理.md', 'references/合伙人.md']) {
    const text = read(file)
    assert.ok(text.includes('三个人选'), `${file}: 三个人选`)
    assert.ok(/选定前不写档案|他选定后才写全套档案|他选定后写全套档案/.test(text), `${file}: 选定后才写`)
  }
  assert.match(read('references/角色文件写法.md'), /### “我怎么说话”：语气是老板挑的，随时能调/)
  for (const file of ['references/建助理.md', 'references/总助.md', 'references/内容助理.md', 'references/合伙人.md', 'references/分身.md'])
    assert.doesNotMatch(read(file), /做事风格：先办完再报|说话松紧：|管得宽窄：|只报三样|先拢人|二号的性格/, `${file}: 三位不该再按做事规则拉开`)
  const twin = read('references/分身.md')
  for (const phrase of ['三种“像你的方式”', '--kind 分身', '挑定前不写任何档案', '哪里不像，直接告诉我改', '凭什么反对你，三种完全一样', '不管选哪种，做事的规矩都一样']) assert.ok(twin.includes(phrase), `分身: ${phrase}`)
  for (const phrase of ['另外两位候选', '## 建完给老板看这个人', '摘原句']) assert.ok(writing.includes(phrase), `角色文件写法: ${phrase}`)
  assert.doesNotMatch(writing, /建好以后怎么跟用户确认/)
  for (const phrase of ['--candidates', '--kind 分身', '建完', '原话']) assert.ok(check.includes(phrase), `检查助理: ${phrase}`)
  for (const file of ['references/建助理.md', 'references/总助.md', 'references/内容助理.md', 'references/角色文件写法.md', 'references/检查助理.md', 'SKILL.md'])
    assert.doesNotMatch(read(file), /名字每次现起两三个|每次现起两三个名字|画像那一屏一起给候选/, `${file}: 还留着旧的“一个人、两三个名字”写法`)
})
