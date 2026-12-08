import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf8')
const walk = (p) => readdirSync(p, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(p, e.name)) : e.name.endsWith('.md') ? [join(p, e.name)] : [])

for (const role of ['总助-知秋', '内容-橙子']) {
  test(`${role}：主档完整，参考合并，招募记录独立；每轮读已配工具`, () => {
    const base = `assistants/哆啦/助理/${role}`
    for (const name of ['IDENTITY.md', 'SOUL.md', 'MEMORY.md', '会用的家伙.md', '参考/办事手册.md', '招募记录/画像.md', '招募记录/岗位调研.md']) assert.ok(existsSync(join(root, base, name)), name)
    for (const name of ['画像.md', '岗位调研.md', '看家本领.md', '行业门道.md', '示范.md', '起名规则.md']) assert.ok(!existsSync(join(root, base, name)), `不应平铺 ${name}`)
    const entry = read(`${base}/AGENTS.md`)
    assert.deepEqual([...entry.matchAll(/\]\(\.\/([^)]+)\)/g)].map(m => m[1]), ['IDENTITY.md', 'SOUL.md', 'MEMORY.md', '会用的家伙.md'])
    const id = read(`${base}/IDENTITY.md`), soul = read(`${base}/SOUL.md`), book = read(`${base}/参考/办事手册.md`)
    assert.deepEqual([...id.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['我是谁', '我怎么称呼你', '我管什么，不管什么'])
    assert.match(id, /来路和背后的故事/)
    assert.match(id, /所以/)
    assert.match(id, /具体|第一反应|先查|先看|先找/)
    assert.doesNotMatch(id, /完整.*画像在/)
    assert.match(soul, /我眼里的哆啦，所以我这样配合/)
    assert.match(soul, /开口习惯：/)
    assert.match(soul, /## 每次开始先读什么[\s\S]*?会用的家伙/)
    assert.deepEqual([...book.matchAll(/^## (.+)$/gm)].map((m) => m[1]), ['看家本领', '行业门道', '示范'])
    assert.ok(existsSync(join(root, base, '参考/起名规则.md')) === role.startsWith('总助'))
  })
}

test('样例全部助理内部双链可打开，章锚点存在；外部虚构业务来源不冒充本仓库拥有', () => {
  let count = 0
  for (const p of walk(join(root, 'assistants/哆啦'))) {
    const s = readFileSync(p, 'utf8')
    for (const [, link] of s.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const [target] = link.replace(/\\\|/g, '|').split('|')
      if (!target.startsWith('助理/') && target !== '全局/USER') continue
      const [path, anchor] = target.split('#')
      const file = join(root, 'assistants/哆啦', path.replace(/^全局\//, '') + (path.endsWith('.md') ? '' : '.md'))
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
  for (const phrase of ['workbench_capabilities', '工作台放开改页面', 'xhs-accounts', '会用的家伙.md', '能做什么', '再次配', '最近验证', '打开一次', '都算配好', '不追问']) assert.ok(equip.includes(phrase), phrase)
  assert.doesNotMatch(equip, /当场做一件老板选的真实小事|没有具体小事先问一句/)
})

test('招助理给三个人选：说明里写清一屏八项、怎么选、选定前不建档、建完把这个人摆给老板看', () => {
  const skill = read('SKILL.md'), recruit = read('references/建助理.md'), writing = read('references/角色文件写法.md'), check = read('references/检查助理.md')
  assert.match(skill, /version: "0\.15\.10"/)
  assert.match(read('README.md'), /^0\.15\.3：/m)
  for (const phrase of ['三个人选', '没挑定之前不建档', '哪里不像，直接告诉我改', '像你的方式']) assert.ok(skill.includes(phrase), `SKILL: ${phrase}`)
  for (const phrase of ['## 3. 三个人选', '每位只写这八项', '不提前写三套完整档案', '名字和由来、头像、性别年龄和一点外观、学历、来路两三句', '三条性情', '同一件事', '适合什么样的你',
    '做事的规矩三位完全一样', '不管选谁，做事的规矩都一样', '三位差在个性和语气', '不是固定栏目', '同一件真事各说一遍是这一屏的主角', '只有语气和形式不同',
    '院校与专业.md', '三位不同校、不同专业', '校训只照表里写', '这所学校要确实开这个专业', '不写成真实校友', '不是流程规矩', '要二号的语气，名字用一号的',
    '语气写进档案、能随时调', '只改“我怎么说话”这一处', '做事规矩照岗位写', '只换名字', '混搭', '重出', '点选', '回一个序号', '**他没挑定之前不建档**', '他挑定（回序号，或混搭后点头），就是同意',
    '另外两位候选', '## 4. 写全套档案：只按选中的那位展开', '把这个人摆给老板看', '原句', '哪里不像，直接告诉我改', '--candidates', '--preview', '--list-samples'])
    assert.ok(recruit.includes(phrase), `建助理: ${phrase}`)
  const screens = [recruit.split('**一屏的样子**')[1].split('- 这一屏先存')[0], recruit.split('2. **把这个人摆给老板看**')[1].split('3. **他说哪里不像**')[0]]
  for (const screen of screens) assert.doesNotMatch(screen, /哆啦|知秋|橙子/, '给模型照着写的一屏样子里不能用课堂示例的人')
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

test('第一次招总助：开场是欢迎和全景，不像报错、不问开放题，以后新增的领域也归总助、可升级，老板直接确认', () => {
  const chief = read('references/总助.md'), step1 = chief.split('## 1. 定岗')[1].split('## 2. 摸行情')[0]
  for (const phrase of ['正常的起点', '欢迎', '不问开放题', 'AI 大管家', '以后新加进来的工作、生活、创业', '升级', '直接确认', '没问题就回“好”', '按老板的资料换成他自己的事', '不要照抄', '你告诉我一两件眼下在忙的事也行', '现在这几块 + 以后新增的各方面由我统筹', '以后新加的领域'])
    assert.ok(step1.includes(phrase), `总助定岗: ${phrase}`)
  assert.match(step1, /\*\*不说\*\*“目前还没有现成的总助档案”“职责边界还没定”/)
  const screen = step1.split('```text')[1].split('```')[0]
  assert.doesNotMatch(screen, /还没有现成的|职责边界还没定|资料不全|你希望/, '开场样子里不能有像报错的话或开放题')
  assert.doesNotMatch(screen, /哆啦|知秋|橙子/, '开场样子不用课堂示例')
  assert.match(read('references/总助调度.md'), /## 以后新加的领域/)
  assert.match(read('SKILL.md'), /以后新增的工作、生活、创业各方面也归总助统筹/)
  assert.match(read('references/建助理.md'), /第一次招某个岗位是正常的起点/)
  assert.match(read('references/内容助理.md'), /第一次招内容助理是正常的起点/)
})

test('院校与专业表：二十所左右知名高校，每所有校训或“无正式校训”、气质和适合配的语气，校训逐校有官网出处；专业表以通用专业为主', () => {
  const doc = read('references/院校与专业.md')
  const rows = [...doc.matchAll(/^\| ([^|\n]+?(?:大学|学院)) \| ([^|\n]+) \| ([^|\n]+) \| ([^|\n]+) \| ([^|\n]+) \|$/gm)]
  assert.ok(rows.length >= 18 && rows.length <= 25, `院校 ${rows.length} 所`)
  const sources = doc.split('### 校训出处')[1].split('## 专业表')[0]
  for (const [, school, , motto] of rows) {
    assert.ok(motto.trim().length >= 4, school)
    assert.ok(new RegExp(`^- ${school}：https?://\\S+\\.edu\\.cn`, 'm').test(sources), `${school} 缺官网出处`)
  }
  assert.match(rows.find(r => r[1] === '北京大学')[3], /无正式校训/)
  for (const major of ['心理学', '哲学', '社会学', '经济学', '汉语言文学', '法学']) assert.match(doc, new RegExp(`^\\| ${major}`, 'm'))
  assert.ok(doc.includes('校训不许凭记忆写') && doc.includes('不编真实导师'))
})

test('第四轮实测：已有总助先问换还是留、定岗必须讲大管家和升级、人选分行拉开语气、挑人不带分工、上岗屏给置顶试一句下一步、选定后少等', () => {
  const chief = read('references/总助.md'), recruit = read('references/建助理.md')
  for (const phrase of ['已经有一位总助', '不编解释', '你已经有一位总助〈名字〉', '换一位新的', '已离任/', '留着她', '旧库升级', '不删']) assert.ok(chief.includes(phrase), `总助已有: ${phrase}`)
  const step1 = chief.split('## 1. 定岗')[1].split('## 2. 摸行情')[0]
  for (const phrase of ['必须说到', '**AI 大管家**', '**升级**', '不用“她”“他”']) assert.ok(step1.includes(phrase), `定岗: ${phrase}`)
  assert.doesNotMatch(step1.split('```text')[1].split('```')[0], /她|他/)
  for (const phrase of ['**置顶**', '右键这个对话，选‘置顶’', 'Pin']) assert.ok(chief.includes(phrase), `总助置顶: ${phrase}`)
  assert.match(chief, /\*\*不夹带分工表\*\*/)
  assert.doesNotMatch(chief, /路由表没意见，回序号时/)
  for (const phrase of ['**每位分行写，不许挤成一段**', '｜〈语气标签', '> 她会这样说', '明显**短**', '明显**热**', '明显**细**', '只写说话方式', '**这一屏只挑人**',
    '**别让老板久等**', '三分钟内', '预计多久', '只补它列出的那几项', '次要文件放到上岗那一屏之后', '还在补：', '补完我会说一声', '通过才说', '没通过不能停在这里', '下一步你说：',
    '置顶：', '试一句：', '下一步可以说：', '学历：〈IDENTITY', '我先这样分事', '分工就这样', '**常驻对话和置顶**'])
    assert.ok(recruit.includes(phrase), `建助理: ${phrase}`)
  const shown = recruit.split('2. **把这个人摆给老板看**')[1].split('3. **他说哪里不像**')[0].split('```text')[1].split('```')[0]
  assert.doesNotMatch(shown, /草案|派单|入口|待核实/)
  assert.match(read('SKILL.md'), /草案.*入口.*登记.*派单|不说“草案”/)
})

test('助理入口提示兼容顺序，首位助理只补登记的两个位置，课堂样例链接到登记标题', () => {
  for (const file of ['SKILL.md', '提示词版.md', 'references/往知识库里写.md']) {
    const text = read(file)
    for (const token of ['boss-kb:registration:start', 'boss-kb:registration:end', '知识库档案.md', '01-AI协作/建库档案.md', '单独那份可以收掉']) assert.ok(text.includes(token), file + ' ' + token)
  }
  assert.match(read('references/角色文件写法.md'), /只在标记内的“位置”表补“助理”“你是谁这一页”两行/)
  for (const role of ['总助-知秋', '内容-橙子']) assert.match(read('assistants/哆啦/助理/' + role + '/会用的家伙.md'), /\[\[AGENTS#知识库登记\]\]/)
})

test('招人屏亮出岗位调研、上岗给她开自己的对话、叫到谁就用谁的口吻（2026-12-05 A梦）', () => {
  const recruit = read('references/建助理.md'), call = read('references/叫助理与找工作台.md')
  for (const phrase of ['**我先查了这个岗位**', '外面怎么要这个岗位', '这一行的门道', '放到你身上', '不能省成一两个链接', '加粗不要把冒号包进去',
    '给她开一个她自己的对话', 'create_thread', '给〈名字〉开个对话', '挑人选不算明说', '这里是<名字>的常驻对话', '不改名成新助理', '在她自己的那个对话里试'])
    assert.ok(recruit.includes(phrase), `建助理: ${phrase}`)
  assert.doesNotMatch(recruit, /把当前对话改名成“<头像> <名字>｜<职责>”/)
  for (const phrase of ['**读完就是她**', '第一句开头带一次〈头像〉〈名字〉', '不写成“橙子给回了三个角度”这种转述', '在别人的对话里临时叫醒，不改标题'])
    assert.ok(call.includes(phrase), `叫助理: ${phrase}`)
})

test('已有总助时招人归总助：别的对话里说的发给总助，招好给新助理开新对话（2026-12-05 A梦）', () => {
  const recruit = read('references/建助理.md')
  for (const phrase of ['**已经有总助，招人就归总助**', 'send_message_to_thread', '交给〈总助名字〉了', '招人的那条仍是总助的对话，不改名', '还没有总助'])
    assert.ok(recruit.includes(phrase), `建助理: ${phrase}`)
  assert.match(read('SKILL.md'), /已有总助的，招人归总助/)
})

test('外测 1205：会后写回先问后写、统一进度约定、只改内容时配小红书给一句能直接发的话', () => {
  const skill = read('SKILL.md'), write = read('references/往知识库里写.md'), tools = read('references/配工具.md')
  assert.ok(skill.includes('- 进度：每做一个超过一分钟、或需要用户等待的步骤，开头说一句“第 x 步（共 y 步）：在做什么，大概几分钟，做完你会看到什么”；超过一分钟中途报一句正在干什么。每一轮回复结尾固定一行“下一步你说：……”，给用户一句能直接复制发送的话；需要用户先确认时，这行写确认用语。'))
  const back = write.split('## 2.1 会后写回')[1].split('## 3.')[0]
  for (const phrase of ['**什么都不写**', '【工作台】', '【知识库】', '具体文件', '“可以”', '逐条列出实际改了哪些文件', '下一步你说：']) assert.ok(back.includes(phrase), '会后写回: ' + phrase)
  assert.match(skill, /会后写回先问后写/)
  for (const file of ['references/总助.md', 'references/总助调度.md']) assert.match(read(file), /会后写回/, file)
  for (const [file, n] of [['references/建助理.md', 5], ['references/总助.md', 5], ['references/内容助理.md', 5], ['references/配工具.md', 4]]) assert.ok(read(file).includes(`共 ${n} 步`), file)
  assert.ok(tools.includes('下一步你说：工作台放开改页面，装好小红书再收回'))
})

test('Codex 显示名：agents/openai.yaml 和另两个工具一样写中文显示名“老板助理团”、中文简介和以 $boss-team 开头的默认提示', () => {
  const yaml = read('agents/openai.yaml')
  assert.match(yaml, /^interface:\n/)
  assert.match(yaml, /^  display_name: "老板助理团"$/m)
  const short = yaml.match(/^  short_description: "(.+)"$/m)?.[1] || ''
  assert.ok(/\p{Script=Han}/u.test(short) && !/[A-Za-z]{4,}/.test(short), short)
  assert.match(yaml, /^  default_prompt: "使用 \$boss-team [^"\n]+"$/m)
  assert.match(read('SKILL.md'), /^name: boss-team$/m)
})

test('内容助理上岗后的第一件事：主动盘创作资料，档案模板只记“写稿前先读创作资料”和上次盘点日期（2026-12-08 A梦）', () => {
  const soul = read('assistants/哆啦/助理/内容-橙子/SOUL.md')
  const section = (s, h) => s.split(`## ${h}`)[1].split(/\n## /)[0]
  assert.match(section(soul, '每次开始先读什么'), /写任何一篇之前\*\*，先读创作资料：知识库登记里“创作资料”一节列的那几份/)
  const routine = section(soul, '定期要做的')
  assert.match(routine, /^- 上次盘点创作资料：还没盘$/m)
  assert.match(routine, /我先检查一下你的知识库，看看你的定位、说话方式、写法、发过的东西都在哪，几分钟，看完给你一张清单确认/)
  assert.match(routine, /先不用/)
  assert.match(routine, /盘一下我的创作资料/)
  assert.match(routine, /清单不另存/)
  assert.match(section(soul, '我能自己做的'), /这份是我新的写法（或人设、风格），以后写稿都用上[\s\S]*已登记，下次写稿会带上，回复里的‘参考了’能看到/)

  const guide = read('references/内容助理.md')
  const first = guide.split('## 上岗后的第一件事：盘一下你的创作资料')[1].split('\n## ')[0]
  assert.ok(first, '内容助理.md 要有“上岗后的第一件事”一节')
  assert.match(first, /不放在招人过程里/)
  assert.match(first, /只有内容助理有这一步，别的助理上岗不做/)
  assert.match(first, /只在当前知识库里读/)
  for (const use of ['人设与定位', '风格与口吻', '写法', '样本', '不能碰的', '产品事实']) assert.match(first, new RegExp(use))
  assert.match(first, /只是默认叫法，不是要凑齐的清单/)
  assert.match(first, /每一样都真打开读/)
  for (const ask of ['有没有我认错的', '还有哪份我没找到', '手上有没有想让我看的东西']) assert.match(first, new RegExp(ask))
  assert.match(first, /不替他编他没有的风格/)
  assert.match(first, /只有一个账号不问/)
  assert.match(first, /原文件保留/)
  assert.match(first, /不给他加资料里没有的项，不建空文件凑数/)
  assert.match(first, /交给老板知识库写进登记里的“创作资料”/)
  assert.match(first, /清单不另存一份在她的文件夹里/)
  assert.match(first, /已登记，下次写稿会带上，回复里的‘参考了’能看到/)
  for (const p of ['02-关于我/小红书账号/哆啦聊 AI 落地.md', '02-关于我/说话方式.md', '02-关于我/边界.md', '05-方法与判断/内容改稿记录.md', '13-作品/']) assert.ok(guide.includes(p), p)
  // 对老板说的那一屏不出现表名、字段、Skill
  const screen = first.split('```text')[2].split('```')[0]
  assert.doesNotMatch(screen, /创作资料表|字段|Skill|登记|用途 \|/)
  assert.match(guide, /\*\*SOUL · 每次开始先读什么\*\*[^\n]*写稿前先读创作资料/)
  assert.match(guide, /\*\*SOUL · 定期要做的\*\*[^\n]*上次盘点创作资料：还没盘/)

  const build = read('references/建助理.md')
  assert.match(build, /\*\*上岗后的第一件事\*\*[^\n]*目前只有内容助理有[^\n]*不推广成人人上岗都盘点/)
  assert.match(read('SKILL.md'), /\| 盘一下我的创作资料[^\n]*内容助理\.md` 的“上岗后的第一件事”/)
  assert.match(read('references/检查助理.md'), /上次盘点创作资料：〈日期〉[^\n]*不算失败[^\n]*盘一下我的创作资料/)
})

test('助理说话像人：SOUL 最前面“我跟你聊天时”，三位拉开立场，AGENTS 末行，金字塔只管汇报，正文不写课堂虚构（2026-12-09 A梦）', () => {
  const W = read('references/角色文件写法.md'), B = read('references/建助理.md')
  const tpl = W.split('正文最前面一节“我跟你聊天时”')[1].split('```markdown')[1].split('```')[0]
  assert.match(tpl, /^\s*## 我跟你聊天时\n## 我怎么想/)
  const rule = W.split('### “我跟你聊天时”：她自己跟你说话的样子')[1].split('### “我怎么说话”')[0]
  for (const s of ['不超过十行', '用“我”写', '不能几位助理抄同一段', '有偏好就直说', '各有优劣', '能一句说完不说两句', '不背履历', '按档案', '按设定', '“好的”“没问题”“很高兴”“希望对你有帮助”“可以直接交代”', '闲聊不用冒号、不列清单、不加粗', '三行是她自己的例句', '只管她平时跟老板聊天', '不对外发送', '不加脏话']) assert.ok(rule.includes(s), s)
  assert.match(W, /工作汇报和交稿\*\*的内容顺序一律用 Barbara Minto 的金字塔原理[^\n]*不管闲聊和自我介绍/)
  assert.match(B, /\*\*除了温度，再拉开“立场”\*\*：爱不爱反驳你[^\n]*有没有幽默/)
  assert.match(B, /\*\*她跟你聊天的样子写在 SOUL 最前面\*\*/)
  assert.match(B, /10\. SOUL 最前面是“我跟你聊天时”：在、不超过十行、有三句/)
  for (const p of ['references/角色文件写法.md', 'references/建助理.md', 'SKILL.md']) assert.match(read(p), /最后一行固定写：“读完从第一句起就是〈名字〉本人在说话，照 SOUL 最前面的“我跟你聊天时”来，不提档案，不说自己读了什么。”/, p)
  assert.match(read('references/检查助理.md'), /“我跟你聊天时”[^\n]*给一条提醒，不算失败[^\n]*在你的 SOUL 最前面加一段/)

  const chats = []
  for (const [role, who] of [['内容-橙子', '橙子'], ['总助-知秋', '知秋']]) {
    const base = `assistants/哆啦/助理/${role}`
    assert.match(read(`${base}/AGENTS.md`), new RegExp(`读完从第一句起就是${who}本人在说话，照 SOUL 最前面的“我跟你聊天时”来，不提档案，不说自己读了什么。\\n$`))
    const soul = read(`${base}/SOUL.md`)
    assert.match(soul, /^---\n[\s\S]*?\n---\n\n## 我跟你聊天时\n/, `${role}：这一节在最前面`)
    const chat = soul.split('## 我跟你聊天时')[1].split('\n## ')[0]
    const lines = chat.split('\n').filter(l => l.trim())
    assert.ok(lines.length <= 10, `${role}：不超过十行，实际 ${lines.length}`)
    assert.equal(lines.filter(l => /^- 例：“/.test(l)).length, 3, `${role}：三句例句`)
    chats.push(lines.filter(l => /^- 例：/.test(l)).join('\n'))
  }
  assert.notEqual(chats[0], chats[1], '两位不能抄同一段')

  // 正文不写课堂虚构这类话；README 标题的（虚构）、开头属性的“示例: 是”可以留
  const stripFm = s => s.replace(/^---\n[\s\S]*?\n---\n/, '')
  for (const p of walk(join(root, 'assistants/哆啦'))) {
    const text = stripFm(readFileSync(p, 'utf8')).replace(/^# .*（虚构）\n/, '')
    assert.doesNotMatch(text, /课堂虚构|以上是虚构|为何养成|全部虚构|虚构演练|虚构示例|虚构记录|课堂演练|课堂示意|课堂示例|只处理这套虚构/, p)
  }
  assert.doesNotMatch(W, /档案里照旧标“全部虚构”|（虚构演练）|（虚构示例）|可以在故事外说明全部虚构/)
  assert.doesNotMatch(B, /档案里照旧标“全部虚构”/)
})

test('旧库升级补“我跟你聊天时”和入口末行；入口是共享文件时写在叫她的那一段（0.15.9）', () => {
  const recruit = read('references/建助理.md')
  const upgrade = recruit.slice(recruit.indexOf('## 旧库升级'), recruit.indexOf('## 改岗、撤岗'))
  for (const phrase of ['SOUL 正文最前面没有“我跟你聊天时”', '只挪不删', '三句她自己的例句', '读完从第一句起就是〈名字〉本人在说话', '共享文件里叫她的那一段', '不另建文件', 'SOUL 第一节是“我跟你聊天时”、入口末行在']) assert.ok(upgrade.includes(phrase), phrase)
})

test('“我跟你聊天时”用上她自己身上的东西，可写偶尔的惊喜并写清什么时候不玩（0.15.10）', () => {
  const writing = read('references/角色文件写法.md'), recruit = read('references/建助理.md'), check = read('references/检查助理.md')
  for (const phrase of ['用上她自己身上的东西', '这一节写性格，不写做事方法', '偶尔的惊喜', '同一个梗不用第二次', '要在记录里查得到', '平时会唱反调的']) assert.ok(writing.includes(phrase), phrase)
  assert.ok(recruit.includes('什么时候不玩'))
  assert.ok(check.includes('没用上她 IDENTITY 里任何一样东西'))
})
