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
  for (const phrase of ['所以它会怎么做', '同一件事只在一份', '老板过目画像后逐项']) assert.ok(writing.includes(phrase))
  for (const phrase of ['旧→新路径', '一次改完', '回读验证', '固定三个 IDENTITY 标题不变']) assert.ok(recruit.includes(phrase), phrase)
  for (const phrase of ['workbench_capabilities', '工作台放开改页面', 'xhs-accounts', '会用的家伙.md', '能做什么', '再次配', '最近验证', '打开一次']) assert.ok(equip.includes(phrase), phrase)
})
