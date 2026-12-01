import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync, renameSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { checkAssistant, checkCandidates, listSamples } from '../scripts/check-assistant.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):e.isFile()?[join(d,e.name)]:[])
const read=p=>readFileSync(p,'utf8')
const edit=(p,fn)=>writeFileSync(p,fn(read(p)))
const digest=d=>Object.fromEntries(walk(d).sort().map(p=>[p.slice(d.length),createHash('sha256').update(readFileSync(p)).digest('hex')]))
function fixture(t,content=false,personalize=true) {
  const temp=mkdtempSync(join(tmpdir(),'boss-team-check-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const sourceRoot=join(temp,'库'), old=content?'橙子':'知秋', name=content?'拾禾':'青衡', role=content?'内容助理':'总助'
  cpSync(join(root,'assistants/然姐'),sourceRoot,{recursive:true})
  const dir=join(sourceRoot,'助理',`${role}-${name}`)
  renameSync(join(sourceRoot,'助理',`${role}-${old}`),dir)
  const sample=listSamples().find(s=>s.names.includes(old))
  for(const p of walk(dir)) edit(p,s=>{
    s=s.replaceAll(old,name)
    if(personalize) s=s.replaceAll(sample.motto,content?'每段文案先有依据，再给读者一个选法':'把散落的信息排清楚，让每次交付有依据').replaceAll(sample.avatar,content?'🖍️':'📐').replaceAll(sample.phrases[0],content?'这段材料还缺哪条依据？':'先把这次的变化列清楚。')
    return s
  })
  const portrait=read(join(dir,'招募记录/画像.md')),id=read(join(dir,'IDENTITY.md')),soul=read(join(dir,'SOUL.md'))
  const traits=portrait.split('\n').filter(l=>/^- \*\*.+\*\*：/.test(l)).slice(0,3)
  const story=portrait.split('## 2. 来路')[1].split('## 3.')[0].trim().split('。').slice(0,2).join('。')+'。'
  const motto=id.match(/^信条: (.+)$/m)[1], who=id.split('## 我是谁')[1].split('\n').find(l=>/^- /.test(l)).slice(2)
  const voice=soul.match(/^- 开口习惯：(.+)$/m)[1], scope=id.match(/^- 我管：(.+)$/m)[1], out=id.match(/^- 我不管：(.+)$/m)[1]
  const eyes=soul.split(/### 我眼里/)[1].split('\n').find(l=>/^- /.test(l)).slice(2).split('。')[0]+'。'
  const preview=join(temp,'建完.md')
  writeFileSync(preview,`${name}上岗了，这是她：\n信条：${motto}\n名字由来：${name}，取把事实看清、把轻重排明白的意思。\n是谁：${who}\n来路：${story}\n${traits.join('\n')}\n她怎么说话：${voice}\n她管：${scope}\n她不管：${out}\n她眼里的你：${eyes}\n档案在：[${name}的档案](助理/${role}-${name}/IDENTITY.md)。哪里不像，直接告诉我改。\n`)
  const others=content?['麦芒','简一']:['闻笛','稳舟'], candidates=join(temp,'三个人选.md')
  writeFileSync(candidates,candidatesScreen([name,...others],content?['🖍️','🎨','📝']:['📐','🗂️','🛎️']))
  return {temp,dir,sourceRoot,preview,candidates,check(extra={}){return checkAssistant(dir,{sourceRoot,preview,candidates,...extra})}}
}
const event='远山年货团购三档方案还在做，阿杰牵头汇总（出处：在办的事/远山年货团购）'
const people=[
  {look:'女生，三十一岁，低马尾，帆布包里一本日程本',story:'在食品零售公司做过项目助理。有一次年货活动两边日期对不上，她把节点排进一张表，请负责人逐项核库存，后来听到日期都先问交的是哪一步。',traits:['**节点控**：听到日期先查来源，客户要的和团队答应的分开记。','**核对控**：听到做完了先打开成果，不把一句回话当验收。','**分工控**：一条消息里有两摊事，先拆开找负责人，不自己包办。'],report:'远山三档还在做，阿杰牵头，12 月 11 日给你汇总，价钱留你定。',fit:'你想少被打扰，只看结论和要你定的事。'},
  {look:'女生，三十六岁，短发，常穿一件灰色工装外套',story:'在连锁门店做过区域督导，管过十几家店的排班。有一回节前缺人，她没在群里催，而是挨家跑现场看排班表，当时就把缺口补齐，后来做事都先去看现场。',traits:['**现场派**：听到门店出问题，先去看现场照片和排班表，再下结论。','**追问派**：别人说差不多了，她追问还差哪一步、谁来补。','**周到派**：派出去的每件事，她都列清资料在哪、做到哪算完。'],report:'远山团购三档方案我刚问过阿杰和芳芳：曲奇量还差一项，包装要等老K，我把三处卡点列给你。',fit:'你想每一步都知道，喜欢有人把过程讲清楚。'},
  {look:'男生，二十七岁，戴黑框眼镜，衬衫袖子总挽着',story:'在创业公司给老板做过特助。有一次老板一天收到四十条消息，他把能自己回的先回了，只留三件要拍板的，结果老板说那天第一次准点下班，他后来只报结论。',traits:['**只报三件**：一天的事再多，他只挑三件要你拍板的报上来。','**先做后报**：规矩里能自己办的，他先办完再说一句结果。','**卡点控**：方案卡住了，他先找出卡在谁手上，直接去问那个人。'],report:'远山团购三档：卡在包装，我已经问了老K，阿杰明天汇总，你只用定价钱。',fit:'你想放手，事情交出去就别再找你。'}]
function candidatesScreen(names,avatars,patch=x=>x) {
  return `同一件事：${event}\n\n`+people.map((p,i)=>patch(`### ${i+1}. ${avatars[i]} ${names[i]}\n名字由来：从老板要把两摊事排清楚的需要来，第 ${i+1} 种。\n样子：${p.look}。\n来路：${p.story}\n${p.traits.map(t=>'- '+t).join('\n')}\n汇报：“${p.report}”\n适合：${p.fit}\n`,i)).join('\n')+'\n回一个序号就行；也可以混搭，比如“二号的性格，一号的名字”；都不像就说“重出”。\n'
}
const codes=r=>r.errors.map(e=>e.code)
const expectCode=(r,code)=>assert.ok(codes(r).includes(code),`${code}: ${JSON.stringify(r.errors)}`)
function replaceSection(s,heading,replacement) {
  const a=s.indexOf(heading);assert.ok(a>=0,heading)
  const b=s.indexOf('\n## ',a+heading.length)
  return s.slice(0,a)+replacement+(b<0?'':s.slice(b))
}
for(const content of [false,true]) test(`${content?'内容助理':'总助'}完整样例更换四项身份标记后通过，包含过目屏与逐条事实引文`,t=>{
  const f=fixture(t,content),r=f.check();assert.deepEqual(r.errors,[])
  const cli=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),f.dir,'--source-root',f.sourceRoot,'--preview',f.preview],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(cli.status,0,cli.stdout+cli.stderr);assert.match(cli.stdout,/通过：/)
})
test('只改名字仍拦信条、头像、口头禅，不给样例开例外',t=>{
  const r=fixture(t,false,false).check()
  for(const c of ['SAMPLE_MOTTO','SAMPLE_AVATAR','SAMPLE_PHRASE']) expectCode(r,c)
  assert.ok(!codes(r).includes('SAMPLE_NAME'))
})
test('同事实测九文件反例原样保留，临时检查逐项失败且无写入',t=>{
  const f=fixture(t),dir=join(f.temp,'反例'),source=join(root,'tests/fixtures/同事实测-总助知秋')
  cpSync(source,dir,{recursive:true})
  const manifest=JSON.parse(read(join(root,'tests/fixtures/同事实测-sha256.json')))
  for(const [p,hash] of Object.entries(manifest)) assert.equal(createHash('sha256').update(readFileSync(join(dir,p))).digest('hex'),hash)
  const before=digest(f.temp),r=checkAssistant(dir)
  for(const c of ['SAMPLE_NAME','SAMPLE_PHRASE','META_PERSON','PERSON_AGE','PERSON_LOOK','TRAITS','STORY','IDENTITY_HEADINGS','FACT_SOURCE']) expectCode(r,c)
  const cli=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),dir],{encoding:'utf8'})
  assert.equal(cli.status,1);assert.match(cli.stdout,/不通过：知秋/);assert.match(cli.stdout,/缺性别或具体年龄/)
  assert.deepEqual(digest(f.temp),before)
})
for(let n=1;n<=9;n++) test(`画像第 ${n} 块删除会失败，长篇填充不能替代结构`,t=>{
  const f=fixture(t)
  edit(join(f.dir,'招募记录/画像.md'),s=>s.replace(new RegExp(`## ${n}\\.[\\s\\S]*?(?=\\n## |$)`),'填充说明。'.repeat(100)))
  expectCode(f.check(),'PORTRAIT_BLOCK')
})
test('三条形容词不算性格，主档丢性格名也会拦住',t=>{
  const f=fixture(t)
  edit(join(f.dir,'招募记录/画像.md'),s=>s.replace(/- \*\*(节点控|核对控|分工控|记账控)\*\*：[^\n]+/g,'- **$1**：细致、负责、专业。'))
  expectCode(f.check(),'TRAIT_REACTION')
  edit(join(f.dir,'IDENTITY.md'),s=>s.replace('- **节点控**：','- **别的名字**：'))
  expectCode(f.check(),'IDENTITY_TRAIT')
})
test('一句来路和设定元说明都不能过；我是谁首行必须是信条',t=>{
  const f=fixture(t)
  edit(join(f.dir,'招募记录/画像.md'),s=>replaceSection(s,'## 2. 来路','## 2. 来路\n虚构履历设定为食品零售协调。\n'))
  edit(join(f.dir,'IDENTITY.md'),s=>s.replace('我的信条：','人物设定是：'))
  for(const c of ['META_PERSON','STORY','IDENTITY_MOTTO']) expectCode(f.check(),c)
})
test('方法词清单、缺使用场景或缺动作分别失败',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md'),original=read(p)
  writeFileSync(p,replaceSection(original,'## 看家本领','## 看家本领\n金字塔原理、排期、沟通。\n'))
  expectCode(f.check(),'METHOD_COUNT')
  writeFileSync(p,original.replace('什么时候用：汇报。用了我会：先说结论，再说谁做、哪天回话，判断旁边带出处。','一个很好的方法。认真负责。'))
  expectCode(f.check(),'METHOD_DETAIL')
})
test('缺手册章、打法、自查及完整来回都会失败',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md')
  edit(p,s=>replaceSection(replaceSection(s,'## 行业门道','## 行业门道\n待补。\n'),'## 示范','## 示范\n**然姐**：你好。\n**青衡**：收到。\n').replace(/#### [ABC]\.[\s\S]*?(?=\n###|$)/g,'').replace(/### 交活前的自查清单[\s\S]*?(?=\n## |$)/g,''))
  for(const c of ['BOOK_EMPTY','ROUTINES','CHECKLIST','DIALOGUE']) expectCode(f.check(),c)
})
test('内容助理只有对话、没有完整稿子不通过',t=>{
  const f=fixture(t,true)
  edit(join(f.dir,'参考/办事手册.md'),s=>s.replace(/### 示范产出[\s\S]*?(?=\n### |$)/g,''))
  expectCode(f.check(),'CONTENT_OUTPUT');assert.ok(!codes(f.check()).includes('DIALOGUE'))
})
test('老板事实至少三条；无来源、假引文、错误章节分别失败',t=>{
  const f=fixture(t),p=join(f.dir,'SOUL.md'),original=read(p)
  writeFileSync(p,original.replace(/ 来源：\[来源\][^\n]+/g,''));expectCode(f.check(),'FACT_SOURCE')
  writeFileSync(p,original.replace('原文：“不让我自己拼两边的报价”','原文：“这是一句来源中根本没有的偏好”'));expectCode(f.check(),'FACT_EVIDENCE')
  writeFileSync(p,original.replaceAll('../../USER.md','../../USER.md#不存在'));expectCode(f.check(),'FACT_EVIDENCE')
  writeFileSync(p,original.replace(/### 我眼里[\s\S]*?(?=\n## )/,'### 我眼里的老板\n- 喜欢短句，所以先说结论。\n'));expectCode(f.check(),'BOSS_FACTS')
})
test('本地双链含章锚点可查，来源逃出根目录、软链接和自证会拒绝',t=>{
  const f=fixture(t),p=join(f.dir,'SOUL.md'),original=read(p)
  writeFileSync(p,original.replaceAll('[来源](../../USER.md)','[[USER]]'));assert.deepEqual(f.check().errors,[])
  writeFileSync(p,original.replace('[来源](../../USER.md)','[[USER#我怎么做决定]]'));assert.deepEqual(f.check().errors,[])
  const outside=join(f.temp,'外部.md');cpSync(join(f.sourceRoot,'USER.md'),outside)
  symlinkSync(outside,join(f.sourceRoot,'外链.md'))
  for(const link of ['[[../外部]]','[[外链]]','[来源](IDENTITY.md)']) {
    writeFileSync(p,original.replace('[来源](../../USER.md)',link));expectCode(f.check(),'FACT_EVIDENCE')
  }
})
test('给老板的一屏缺名字由来、故事或性格反应均失败',t=>{
  const f=fixture(t),original=read(f.preview)
  for(const [pattern,code] of [[/^名字由来：.+\n/m,'PREVIEW_ORIGIN'],[/^来路：.+\n/m,'PREVIEW_STORY'],[/^- \*\*.+\*\*：.+\n/m,'PREVIEW_TRAITS']]) {
    writeFileSync(f.preview,original.replace(pattern,''));expectCode(f.check(),code)
  }
})
test('候选必须有由来且不能用样例名，确认屏不能留占位',t=>{
  const f=fixture(t)
  edit(f.preview,s=>s+'- 候选知秋：好听。\n〈具体职责〉\n')
  for(const c of ['CANDIDATE_SAMPLE','CANDIDATE_ORIGIN','PREVIEW_PLACEHOLDER']) expectCode(f.check(),c)
})
test('未来新增样例自动纳入身份排除，标点与 emoji 显示变体不能绕过',t=>{
  const f=fixture(t,true),samplesRoot=join(f.temp,'samples')
  cpSync(join(root,'assistants'),samplesRoot,{recursive:true})
  const future=join(samplesRoot,'另一个行业/助理/内容助理-拾禾');mkdirSync(future,{recursive:true});cpSync(join(f.dir,'IDENTITY.md'),join(future,'IDENTITY.md'))
  edit(join(f.dir,'IDENTITY.md'),s=>s.replace('🖍️','🖍').replace('每段文案先有依据，再给读者一个选法','每段文案先有依据，再给读者一个选法。'))
  const result=f.check({samplesRoot})
  for(const c of ['SAMPLE_NAME','SAMPLE_MOTTO','SAMPLE_AVATAR','SAMPLE_PHRASE']) expectCode(result,c)
})
test('样例不可读不能当成无重复；缺主档不创建文件；CLI 参数失败退出 2',t=>{
  const f=fixture(t),before=digest(f.temp)
  expectCode(f.check({samplesRoot:join(f.temp,'missing')}),'SAMPLES')
  expectCode(checkAssistant(join(f.temp,'不存在')),'FILE')
  assert.deepEqual(digest(f.temp),before)
  for(const args of [[],['--unknown'],[f.dir,'--preview'],[f.dir,'--unknown','x']]) {
    const r=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),...args],{encoding:'utf8'});assert.equal(r.status,2,r.stdout+r.stderr)
  }
})
test('不带过目屏明确报告未核；检查前后完整目录内容不变',t=>{
  const f=fixture(t),before=digest(f.temp),r=f.check({preview:undefined})
  assert.equal(r.ok,true);assert.ok(r.notes.some(n=>n.includes('未提供 --preview')))
  assert.deepEqual(digest(f.temp),before)
})
test('正文的发货、发消息不能顶替外观；缺年龄和口头话也分别报出',t=>{
  const f=fixture(t)
  edit(join(f.dir,'招募记录/画像.md'),s=>s.replace('女生，三十一岁。低马尾，帆布包里有一本日程本，常说“先把这次的变化列清楚。”','女生。负责发货和发消息。'))
  for(const c of ['PERSON_AGE','PERSON_LOOK','PERSON_PHRASE']) expectCode(f.check(),c)
})
test('招牌打法允许自己的中文标题，不能靠别章的步骤冒充本领',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md')
  edit(p,s=>s.replace('A. 一句含糊的话，变成派出去的活（五步）','先认清交给谁').replace('B. 两个团队，一份团购方案（五步）','收齐一份方案').replace('C. 一次转来几件事（五步）','把并行事情排开'))
  assert.deepEqual(f.check().errors,[])
  edit(p,s=>s.replace(/#### 先认清交给谁[\s\S]*?(?=\n####)/,'').replace(/#### 收齐一份方案[\s\S]*?(?=\n####)/,''))
  expectCode(f.check(),'ROUTINES')
})

const script=join(root,'scripts/check-assistant.mjs')
for(const content of [false,true]) test(`${content?'内容助理':'总助'}：三个人选那一屏通过，选定的名字与“另外两位候选”对得上`,t=>{
  const f=fixture(t,content),r=checkCandidates(read(f.candidates));assert.deepEqual(r.errors,[])
  assert.equal(r.names.length,3)
  const cli=spawnSync(process.execPath,[script,'--candidates',f.candidates],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(cli.status,0,cli.stdout+cli.stderr);assert.match(cli.stdout,/通过：三个人选/)
  const full=spawnSync(process.execPath,[script,f.dir,'--source-root',f.sourceRoot,'--candidates',f.candidates,'--preview',f.preview],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(full.status,0,full.stdout+full.stderr)
})
test('三个人选：少一位、用样例名、缺样子或来路、汇报说别的事、不说怎么选，分别失败',t=>{
  const f=fixture(t),good=read(f.candidates)
  const cases=[
    [good.split('### 3.')[0]+'回序号；可以混搭；都不像就重出。','CANDIDATE_COUNT'],
    [good.replace('### 2. 🗂️ 闻笛','### 2. 🧭 知秋'),'CANDIDATE_SAMPLE'],
    [good.replace('样子：女生，三十六岁，短发，常穿一件灰色工装外套。','样子：很干练。'),'CANDIDATE_LOOK'],
    [good.replace(/来路：在连锁门店[^\n]+/,'来路：做过督导。'),'CANDIDATE_STORY'],
    [good.replace(/汇报：“远山团购三档方案我刚问过[^\n]+/,'汇报：“今天天气不错，我们下午可以出去走走看看风景。”'),'CANDIDATE_REPORT'],
    [good.replace(/^适合：你想每一步[^\n]+/m,'适合：很好。'),'CANDIDATE_FIT'],
    [good.replace(/回一个序号[^\n]+/,'就这样。'),'CANDIDATE_CHOICE'],
    [good.replace('### 3. 🛎️ 稳舟','### 3. 〈头像〉〈名字〉'),'CANDIDATE_PLACEHOLDER'],
    [good.replace(/^同一件事：.+$/m,''),'CANDIDATE_EVENT'],
  ]
  for(const [text,code] of cases) expectCode(checkCandidates(text),code)
})
test('三个人选只换名字不算三个人：性格、汇报重复都拦',t=>{
  const f=fixture(t),good=read(f.candidates)
  const first=good.split('### 2.')[0].split('### 1.')[1].split('\n').slice(1).join('\n')
  const copied=good.replace(/(### 2\. 🗂️ 闻笛\n)[\s\S]*?(?=\n### 3\.)/,`$1${first.trimEnd()}`)
  expectCode(checkCandidates(copied),'CANDIDATE_SAME')
})
test('分身的三个人选是三种像你的方式：不要样子和来路，要关系和凭什么反对你',t=>{
  const screen=`同一件纠结的事：要不要明年把麦穗烘焙开第二家店（出处：复盘/2026-11）\n\n`+[
    ['🪞','十年后的我','十年后回头看今天的你，只问哪件事做成了才算没白过。','你写过的“先把一家店做稳再说”（出处：复盘/2026-11）',['**先问为了什么**：你说想开第二家店，它先问开店是为了多赚钱还是为了离开电商。','**翻旧账**：你说这次不一样，它先翻出你去年说过的原话放在旁边。','**不松口**：你只是坚持、没有新事实，它不改口，只说一句保留看法。'],'开第二家店这件事，十年后的你会先问：麦穗一家店的出品现在稳了吗？'],
    ['🌗','平行时空的我','走了另一条路的你：当年没做电商，一直守着烘焙店。','你说过的“门店是我最踏实的部分”（原话，出处：关于我）',['**换条路看**：你说开店风险大，它先讲另一条路上的你会怎么选第二家店。','**算账派**：你说想开店，它先列房租、人手和出品三笔账再说话。','**讲感受**：你犹豫时，它先问开第二家店时你心里是踏实还是慌。'],'另一个你会说：第二家店不急，先把麦穗烘焙的人手排稳，再看房租。'],
    ['🌙','最清醒时的我','你最清醒的那个早上：不被消息打扰，只看大方向。','你定的“每周只做三件最重要的事”（出处：周计划）',['**砍枝叶**：你一次说五件事，它先问哪三件真要你本人做。','**等一晚**：你当场想拍板开第二家店，它先说一句：睡一晚再定。','**看数字**：你说生意好，它先翻出麦穗烘焙最近三个月的流水。'],'清醒的你会先看三个月流水：麦穗烘焙撑得住第二家店吗？'],
  ].map(([a,n,who,why,traits,say],i)=>`### ${i+1}. ${a} ${n}\n它是谁：${who}\n凭什么反对你：${why}\n${traits.map(x=>'- '+x).join('\n')}\n开口：“${say}”\n适合：你${['想有人拿长远拦住你','想听另一种活法','想快点冷静下来'][i]}。\n`).join('\n')+'\n回序号，也可以混搭，都不像就重出。\n'
  assert.deepEqual(checkCandidates(screen,{kind:'分身'}).errors,[])
  expectCode(checkCandidates(screen.replace(/凭什么反对你：[^\n]+\n/,''),{kind:'分身'}),'CANDIDATE_TWIN')
  expectCode(checkCandidates(screen),'CANDIDATE_LOOK')
})
test('档案名字不在三个人选里、画像没留另外两位候选，都不能上岗',t=>{
  const f=fixture(t)
  edit(f.candidates,s=>s.replace('### 1. 📐 青衡','### 1. 📐 沐序'))
  expectCode(f.check(),'CANDIDATES_PICK')
  const g=fixture(t)
  edit(join(g.dir,'招募记录/画像.md'),s=>s.replace(/^> 另外两位候选：.+$/m,''))
  expectCode(g.check({candidates:undefined}),'OTHER_CANDIDATES')
})
test('建完给老板看的那一屏：要信条、是谁、说话、管与不管、眼里的你，句子取自档案，末尾能点开并请他指出不像',t=>{
  const f=fixture(t),original=read(f.preview)
  const cases=[
    [original.replace(/^来路：.+$/m,'来路：她以前在一家大公司当过很多年的高级助理，后来有一次帮老板排好了全年计划，结果大家都很满意。'),'PREVIEW_VERBATIM'],
    [original.replace(/^她管：.+$/m,''),'PREVIEW_PERSONA'],
    [original.replace(/^她眼里的你：.+$/m,'她眼里的你：你是一位非常优秀、值得信赖的好老板。'),'PREVIEW_VERBATIM'],
    [original.replace(/^信条：.+$/m,'信条：把事情做好。'),'PREVIEW_MOTTO'],
    [original.replace(/^档案在：.+$/m,'档案在你的知识库里。'),'PREVIEW_LINK'],
  ]
  for(const [text,code] of cases){writeFileSync(f.preview,text);expectCode(f.check(),code)}
})
test('三个人选 CLI：缺文件或多余参数退出 2，检查不写文件',t=>{
  const f=fixture(t),before=digest(f.temp)
  for(const args of [['--candidates'],['--candidates',join(f.temp,'没有.md')],['--candidates',f.candidates,'--kind','别的']]) {
    const r=spawnSync(process.execPath,[script,...args],{encoding:'utf8'});assert.equal(r.status,2,r.stdout+r.stderr)
  }
  const bad=join(f.temp,'坏.md');writeFileSync(bad,'只有一个人');const before2=digest(f.temp)
  assert.equal(spawnSync(process.execPath,[script,'--candidates',bad],{encoding:'utf8'}).status,1)
  assert.deepEqual(digest(f.temp),before2);assert.notDeepEqual(before,before2)
})
