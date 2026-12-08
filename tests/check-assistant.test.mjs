import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync, renameSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname, win32, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { checkAssistant, checkCandidates, listSamples, nameFromFolder } from '../scripts/check-assistant.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):e.isFile()?[join(d,e.name)]:[])
const read=p=>readFileSync(p,'utf8')
const edit=(p,fn)=>writeFileSync(p,fn(read(p)))
const digest=d=>Object.fromEntries(walk(d).sort().map(p=>[p.slice(d.length),createHash('sha256').update(readFileSync(p)).digest('hex')]))
function fixture(t,content=false,personalize=true) {
  const temp=mkdtempSync(join(tmpdir(),'boss-team-check-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const sourceRoot=join(temp,'库'), old=content?'橙子':'知秋', name=content?'拾禾':'青衡', role=content?'内容':'总助'
  cpSync(join(root,'assistants/哆啦'),sourceRoot,{recursive:true})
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
  const story=portrait.split('## 2. 来路')[1].split('## 3.')[0].trim().split('\n').filter(l=>!l.startsWith('学历：')).join('\n').trim().split('。').slice(0,2).join('。')+'。'
  const motto=id.match(/^信条: (.+)$/m)[1], who=id.split('## 我是谁')[1].split('\n').find(l=>/^- /.test(l)).slice(2)
  const edu=id.match(/^学历：(.+)$/m)[1]
  const voice=soul.match(/^- 开口习惯：(.+)$/m)[1], scope=id.match(/^- 我管：(.+)$/m)[1], out=id.match(/^- 我不管：(.+)$/m)[1]
  const eyes=soul.split(/### 我眼里/)[1].split('\n').find(l=>/^- /.test(l)).slice(2).split('。')[0]+'。'
  const preview=join(temp,'建完.md')
  writeFileSync(preview,`${name}上岗了，这是她：\n信条：${motto}\n名字由来：${name}，取把事实看清、把轻重排明白的意思。\n是谁：${who}\n学历：${edu}\n来路：${story}\n${traits.join('\n')}\n她怎么说话：${voice}\n她管：${scope}\n她不管：${out}\n她眼里的你：${eyes}\n档案在：[${name}的档案](助理/${role}-${name}/IDENTITY.md)，她已经记进你的助理名单。\n置顶：在左边对话列表里右键这个对话，选“置顶”，以后找她就点这一条。\n试一句：叫${name}，远山那单现在到哪了？\n下一步可以说：“帮我搭工作台”，或者“帮我招一个内容助理”。\n哪里不像，直接告诉我改。\n`)
  const others=content?['麦芒','简一']:['闻笛','稳舟'], candidates=join(temp,'三个人选.md')
  writeFileSync(candidates,candidatesScreen([name,...others],content?['🖍️','🎨','📝']:['📐','🗂️','🛎️']))
  return {temp,dir,sourceRoot,preview,candidates,check(extra={}){return checkAssistant(dir,{sourceRoot,preview,candidates,...extra})}}
}
const event='远山二期这周改了 2 版、测试过了，上次同步王姐是 12 月 2 日，已经 7 天没同步（出处：工作/客户项目/远山科技-二期客服助手）'
const rules='不管选谁，做事的规矩都一样：先查这件事谁负责，交出去的回来核对，报价、承诺、对外的话都留给你定。'
const people=[
  {look:'女生，三十一岁，低马尾，帆布包里一本日程本',edu:'中国人民大学 经济学 本科。校训是“实事求是”，她说话只讲有根据的',story:'在咨询公司做过项目助理。有一次两家客户的交付日期撞在一起，她当时把节点排进一张表，后来说话就越来越短。',traits:['**话少**：别人絮絮叨叨讲十分钟，她安静听完，回一句最要紧的。','**不慌**：事情一下子乱成一团，她语气也不变，照样慢慢说。','**直爽**：觉得方案不行，她当面直接说，不绕弯子。'],report:'远山二期改了 2 版，测试过了。12 月 2 日后没同步王姐，已经 7 天。今天发一段？',fit:'你喜欢干脆利落，三句话说完。'},
  {look:'女生，三十六岁，短发，常穿一件橙色毛衣',edu:'中国传媒大学 新闻传播 本科',story:'在一家活动公司做过执行助理。有一回节前大家都累得不想说话，她当时挨个给同事带热奶茶、讲笑话，后来她一开口就带着热乎劲。',traits:['**热情**：听到好消息，她比你还高兴，第一句先夸团队 🎉。','**爱开玩笑**：气氛一紧张，她先逗一句，让大家笑出来。','**心软**：看你累了，她会先安慰两句，再说正事。'],report:'哆啦～远山二期这周改了 2 版，测试也过啦 🎉 就是王姐那边从 12 月 2 日到现在 7 天没听到消息，今天给她报个喜吧 💪',fit:'你喜欢有人热热闹闹地陪着，带点表情。'},
  {look:'男生，二十七岁，戴黑框眼镜，衬衫袖子总挽着',edu:'华东师范大学 心理学 硕士',story:'在创业公司给老板做过特助。有一次老板误会了一件事的来龙去脉，他当时把前因后果分点写清，后来他说什么都爱分点讲细。',traits:['**耐心**：你问三遍同一件事，他第三遍还是一样平和地讲。','**好奇**：碰到没见过的情况，他先兴致勃勃地问一句为什么。','**客气**：跟谁说话都用“您好”“辛苦了”，不跟人开玩笑。'],report:'远山二期分三点说：一，这周改了 2 版，测试已经过了；二，上次同步王姐是 12 月 2 日，到今天 7 天；三，要不要今天发一段进展，由您定，我可以先起草。',fit:'你喜欢事无巨细，来龙去脉都讲清。'}]
function candidatesScreen(names,avatars,patch=x=>x) {
  return `同一件事：${event}\n${rules}\n\n`+people.map((p,i)=>patch(`### ${i+1}. ${avatars[i]} ${names[i]}｜${['三句话说完','热乎、带表情','分点讲细'][i]}\n名字由来：从老板要把两摊事排清楚的需要来，第 ${i+1} 种。\n样子：${p.look}。\n学历：${p.edu}。\n来路：${p.story}\n${p.traits.map(t=>'- '+t).join('\n')}\n> 她会这样说：“${p.report}”\n适合：${p.fit}\n`,i)).join('\n')+'\n回一个序号就行；也可以混搭，比如“要二号的语气，名字用一号的”；都不像就说“重出”。\n'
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
  edit(join(f.dir,'招募记录/画像.md'),s=>s.replace(/- \*\*(接球控|回音控|分工控|记账控)\*\*：[^\n]+/g,'- **$1**：细致、负责、专业。'))
  expectCode(f.check(),'TRAIT_REACTION')
  edit(join(f.dir,'IDENTITY.md'),s=>s.replace('- **接球控**：','- **别的名字**：'))
  expectCode(f.check(),'IDENTITY_TRAIT')
})
test('一句来路和设定元说明都不能过；我是谁首行必须是信条',t=>{
  const f=fixture(t)
  edit(join(f.dir,'招募记录/画像.md'),s=>replaceSection(s,'## 2. 来路','## 2. 来路\n虚构履历设定为咨询公司项目协调。\n'))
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
  edit(p,s=>replaceSection(replaceSection(s,'## 行业门道','## 行业门道\n待补。\n'),'## 示范','## 示范\n**哆啦**：你好。\n**青衡**：收到。\n').replace(/#### [ABC]\.[\s\S]*?(?=\n###|$)/g,'').replace(/### 交活前的自查清单[\s\S]*?(?=\n## |$)/g,''))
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
  writeFileSync(p,original.replace('原文：“做了的事客户要知道”','原文：“这是一句来源中根本没有的偏好”'));expectCode(f.check(),'FACT_EVIDENCE')
  writeFileSync(p,original.replaceAll('../../USER.md','../../USER.md#不存在'));expectCode(f.check(),'FACT_EVIDENCE')
  writeFileSync(p,original.replace(/### 我眼里[\s\S]*?(?=\n## )/,'### 我眼里的老板\n- 喜欢短句，所以先说结论。\n'));expectCode(f.check(),'BOSS_FACTS')
})
test('本地双链含章锚点可查，来源逃出根目录、软链接和自证会拒绝',t=>{
  const f=fixture(t),p=join(f.dir,'SOUL.md'),original=read(p)
  writeFileSync(p,original.replaceAll('[来源](../../USER.md)','[[USER]]'));assert.deepEqual(f.check().errors,[])
  writeFileSync(p,original.replace('[来源](../../USER.md)','[[USER#我怎么做决定]]'));assert.deepEqual(f.check().errors,[])
  const outside=join(f.temp,'外部.md');cpSync(join(f.sourceRoot,'USER.md'),outside)
  // Windows 未开开发者模式时不允许建软链接（EPERM），这时只跳过软链接这一项
  let canLink=true
  try { symlinkSync(outside,join(f.sourceRoot,'外链.md')) } catch(e) { if(e.code!=='EPERM') throw e; canLink=false; t.diagnostic('本机不允许建软链接，跳过软链接检查') }
  for(const link of ['[[../外部]]',...(canLink?['[[外链]]']:[]),'[来源](IDENTITY.md)']) {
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
  edit(join(f.dir,'招募记录/画像.md'),s=>s.replace('女生，三十一岁。低马尾，帆布包里有一本笔记本，第一页是一张“谁答应了谁什么”的表，常说“先把这次的变化列清楚。”','女生。负责发货和发消息。'))
  for(const c of ['PERSON_AGE','PERSON_LOOK','PERSON_PHRASE']) expectCode(f.check(),c)
})
test('招牌打法允许自己的中文标题，不能靠别章的步骤冒充本领',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md')
  edit(p,s=>s.replace('A. 一句含糊的话，变成派出去的活（五步）','先认清交给谁').replace('B. 做了很多，客户不知道（五步）','让客户有回音').replace('C. 说好的事，一周没动（五步）','把会上的承诺接住'))
  assert.deepEqual(f.check().errors,[])
  edit(p,s=>s.replace(/#### 先认清交给谁[\s\S]*?(?=\n####)/,'').replace(/#### 让客户有回音[\s\S]*?(?=\n####)/,''))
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
test('三个人选：少一位、用样例名、缺样子、具体学校专业、来路、那段话说别的事或漏了要点、缺共用规矩、不说怎么选，分别失败',t=>{
  const f=fixture(t),good=read(f.candidates)
  const cases=[
    [good.split('### 3.')[0]+'回序号；可以混搭；都不像就重出。','CANDIDATE_COUNT'],
    [good.replace('### 2. 🗂️ 闻笛','### 2. 🧭 知秋'),'CANDIDATE_SAMPLE'],
    [good.replace('样子：女生，三十六岁，短发，常穿一件橙色毛衣。','样子：很干练。'),'CANDIDATE_LOOK'],
    [good.replace(/^学历：中国传媒[^\n]+\n/m,''),'CANDIDATE_EDU'],
    [good.replace('学历：中国人民大学 经济学 本科。','学历：一所财经类本科，读的是经济学。'),'CANDIDATE_EDU'],
    [good.replace('学历：华东师范大学 心理学 硕士。','学历：中国人民大学 心理学 硕士。'),'CANDIDATE_SAME'],
    [good.replace('学历：华东师范大学 心理学 硕士。','学历：北京大学 经济学 硕士。'),'CANDIDATE_SAME'],
    [good.replace('校训是“实事求是”','校训是“求真务实”'),'CANDIDATE_MOTTO'],
    [good.replace('学历：华东师范大学 心理学 硕士。','学历：北京大学 心理学 硕士。校训是“思想自由，兼容并包”。'),'CANDIDATE_MOTTO'],
    [good.replace('学历：华东师范大学 心理学 硕士。','学历：深圳大学 心理学 硕士。校训是“自立自律自强”。'),'CANDIDATE_MOTTO'],
    [good.replace(/来路：在一家活动公司[^\n]+/,'来路：做过执行助理。'),'CANDIDATE_STORY'],
    [good.replace(/她会这样说：“哆啦～[^\n]+/,'她会这样说：“今天天气不错，我们下午可以出去走走看看风景，心情会好一点。”'),'CANDIDATE_REPORT'],
    [good.replace('从 12 月 2 日到现在 7 天没听到消息','好几天没听到消息'),'CANDIDATE_POINTS'],
    [good.replace(/^适合：你喜欢有人[^\n]+/m,'适合：很好。'),'CANDIDATE_FIT'],
    [good.replace(/回一个序号[^\n]+/,'就这样。'),'CANDIDATE_CHOICE'],
    [good.replace('### 3. 🛎️ 稳舟','### 3. 〈头像〉〈名字〉'),'CANDIDATE_PLACEHOLDER'],
    [good.replace(/^同一件事：.+$/m,''),'CANDIDATE_EVENT'],
    [good.replace(/^不管选谁.+$/m,''),'CANDIDATE_RULES'],
  ]
  for(const [text,code] of cases) expectCode(checkCandidates(text),code)
})
test('三个人选只换名字不算三个人：性情、那段话重复或措辞几乎一样都拦；性情全是做事动作会提醒',t=>{
  const f=fixture(t),good=read(f.candidates)
  const first=good.split('### 2.')[0].split('### 1.')[1].split('\n').slice(1).join('\n')
  const copied=good.replace(/(### 2\. 🗂️ 闻笛[^\n]*\n)[\s\S]*?(?=\n### 3\.)/,`$1${first.trimEnd()}`)
  expectCode(checkCandidates(copied),'CANDIDATE_SAME')
  const echo=good.replace(/她会这样说：“哆啦～[^\n]+/,'她会这样说：“远山二期改了 2 版，测试过了。12 月 2 日后没同步王姐，已经 7 天。今天发一段吧？”')
  expectCode(checkCandidates(echo),'CANDIDATE_SAME')
  assert.deepEqual(checkCandidates(good).warnings,[])
  const rulesy=good.replace('**话少**：别人絮絮叨叨讲十分钟，她安静听完，回一句最要紧的。','**节点控**：听到日期，先查来源再记进节点表。').replace('**不慌**：事情一下子乱成一团，她语气也不变，照样慢慢说。','**核对控**：听到做完了，先核成果再报给负责人。')
    .replace('**热情**：听到好消息，她比你还高兴，第一句先夸团队 🎉。','**派单控**：新事来了，先查负责人再派出去。').replace('**爱开玩笑**：气氛一紧张，她先逗一句，让大家笑出来。','**清单控**：事情一多，先列清单再逐条跟进。')
  const r=checkCandidates(rulesy);assert.ok(r.warnings.some(w=>w.includes('做事规矩三位共用')),JSON.stringify(r))
})
test('分身的三个人选是三种像你的方式：不要样子学历来路，要“它是谁”；反对你的规矩三种共用',t=>{
  const screen=`同一件纠结的事：要不要明年招第一个全职员工（出处：复盘/2026-11）\n不管选哪种，做事的规矩都一样：只拿你自己说过的话和定过的规矩反对你，你只坚持不给新事实时不改口，不替你动任何文件。\n\n`+[
    ['🪞','十年后的我','十年后回头看今天的你，口气慢、不着急，像老朋友喝茶聊天。',['**慢悠悠**：你急着要答案，它先笑一笑，让你别急。','**爱打比方**：讲道理时，它总拿种树、开店这种事打个比方。','**温和**：你说丧气话，它先安慰一句，不跟你争。'],'第一个全职，明年先不招。客户还没稳，你说过先做稳。'],
    ['🌗','没有顾虑的我','什么都敢说的你：嗓门大、爱开玩笑、带表情。',['**直爽**：你绕弯子，它直接一句戳破，还哈哈一笑。','**爱起哄**：你说想干点大的，它先替你兴奋一下 🔥。','**嘴硬心软**：吐槽完你，它又拍拍你肩膀说没事。'],'招第一个全职？我也想冲 🔥 可你自己说的“先做稳”还算不算数？三家客户都还没稳呢，明年先别招，哈哈。'],
    ['🌙','最清醒时的我','你最清醒的那个早上：说话冷静、分点、不带情绪。',['**冷静**：你情绪上来时，它语气一点不变，照样平平地说。','**惜字**：能一句说完的，它绝不说两句。','**较真**：你用“大概”“差不多”，它会停下来问你到底是多少。'],'第一个全职，分两点看：一，三家客户的交付还不稳；二，这件事你说过先做稳再扩。结论：明年先不招。'],
  ].map(([a,n,who,traits,say],i)=>`### ${i+1}. ${a} ${n}\n它是谁：${who}\n${traits.map(x=>'- '+x).join('\n')}\n开口：“${say}”\n适合：你${['喜欢慢慢聊、有人陪着想','喜欢说话痛快、带点热闹','喜欢冷静的几句结论'][i]}。\n`).join('\n')+'\n回序号，也可以混搭，都不像就重出。\n'
  assert.deepEqual(checkCandidates(screen,{kind:'分身'}).errors,[])
  expectCode(checkCandidates(screen.replace(/^它是谁：[^\n]+\n/m,''),{kind:'分身'}),'CANDIDATE_TWIN')
  expectCode(checkCandidates(screen.replace(/^不管选哪种.+$/m,''),{kind:'分身'}),'CANDIDATE_RULES')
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

test('第四轮实测：三段话语气没拉开、语气标签写做事、挑人屏夹带分工、说内部话，分别拦',t=>{
  const f=fixture(t),good=read(f.candidates)
  const flat=good.replace(/> 她会这样说：“哆啦～[^\n]+/,'> 她会这样说：“远山二期这周已经改了 2 版并且测试通过，不过上次同步王姐还是 12 月 2 日，已经 7 天，建议今天发一段进展。”')
    .replace(/> 她会这样说：“远山二期分三点[^\n]+/,'> 她会这样说：“远山二期这周一共改了 2 版，测试也通过了，王姐那边上次收到同步是 12 月 2 日，到今天整 7 天，今天可以发一段。”')
  expectCode(checkCandidates(flat),'CANDIDATE_TONE')
  expectCode(checkCandidates(good.replace('｜热乎、带表情','｜说话暖，催得动')),'CANDIDATE_LABEL')
  expectCode(checkCandidates(good.replace('### 3. 🛎️ 稳舟｜分点讲细','### 3. 🛎️ 稳舟')),'CANDIDATE_LABEL')
  expectCode(checkCandidates(good+'\n分工也合适的话，顺手加一句“分工就这样”。\n'),'CANDIDATE_ROUTE')
  expectCode(checkCandidates(good+'\n我查了当前项目的对话，派单入口待确认。\n'),'PLAIN_WORDS')
})
test('第四轮实测：上岗屏缺学历、置顶、试一句、下一步，或说内部话，分别拦',t=>{
  const f=fixture(t),original=read(f.preview)
  for(const [pattern,code] of [[/^学历：.+\n/m,'PREVIEW_PERSONA'],[/^置顶：.+\n/m,'PREVIEW_NEXT'],[/^试一句：.+\n/m,'PREVIEW_NEXT'],[/^下一步可以说：.+\n/m,'PREVIEW_NEXT']]) {
    writeFileSync(f.preview,original.replace(pattern,''));expectCode(f.check(),code)
  }
  writeFileSync(f.preview,original+'派单分工已存为草案，各负责人的接单对话还待核实。\n');expectCode(f.check(),'PLAIN_WORDS')
})
test('外测 B3/X1：上岗屏从聊天界面复制成显示文字（没了列表符号、粗体、链接）也按纯文字核对通过，并说明链接核不了',t=>{
  for(const content of [false,true]){
    const f=fixture(t,content),name=content?'拾禾':'青衡'
    edit(f.preview,s=>s.replace(/^- \*\*(.+?)\*\*：/gm,'$1：').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'))
    assert.ok(!/\*\*|\]\(|^- /m.test(read(f.preview)))
    const r=f.check();assert.deepEqual(r.errors,[],name)
    assert.ok(r.notes.some(n=>n.includes('聊天界面复制')))
  }
  const f=fixture(t)
  edit(f.preview,s=>s.replace(/^- \*\*(.+?)\*\*：/gm,'• $1：').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'))
  assert.deepEqual(f.check().errors,[])
  edit(f.preview,s=>s.replace(/^来路：.+$/m,'来路：她以前在一家大公司当过很多年的高级助理，后来有一次帮老板排好了全年计划，结果大家都很满意。'))
  expectCode(f.check(),'PREVIEW_VERBATIM')
})
test('外测 B3/X1：原稿带粗体、链接时照旧逐项核对；三个人选贴成显示文字时给一句明确提示，不报一串格式错',t=>{
  const f=fixture(t)
  edit(f.preview,s=>s.replace(/^档案在：.+$/m,'档案在：**你的知识库里**。'))
  expectCode(f.check(),'PREVIEW_LINK')
  const plain=read(f.candidates).replace(/^### /gm,'').replace(/^- \*\*(.+?)\*\*：/gm,'$1：').replace(/^> /gm,'')
  const r=checkCandidates(plain);assert.equal(r.ok,false);assert.deepEqual(codes(r),['RENDERED_TEXT'])
  assert.match(r.errors[0].message,/原稿/)
})

// 0.15.5：Windows 内测（12/5，0.15.3）报的 check-assistant 几处问题，每条先复现再修。
test('Windows 内测：样例名字从文件夹名取时按系统的路径分隔认，Windows 路径不会把整串路径当名字',()=>{
  assert.equal(nameFromFolder('C:\\Users\\哆啦\\boss-team\\assistants\\哆啦\\助理\\总助-知秋\\IDENTITY.md',win32),'知秋')
  assert.equal(nameFromFolder('/Users/哆啦/boss-team/assistants/哆啦/助理/内容-橙子/IDENTITY.md',posix),'橙子')
  assert.equal(nameFromFolder('C:\\库\\助理\\总助\\IDENTITY.md',win32),'')
  for(const s of listSamples()) for(const n of s.names) assert.doesNotMatch(n,/[\\/:]/,n)
  const cli=spawnSync(process.execPath,[script,'--list-samples'],{encoding:'utf8'})
  assert.equal(cli.status,0,cli.stderr);assert.doesNotMatch(cli.stdout,/[\\/]助理[\\/]|assistants/)
  assert.doesNotMatch(read(script),/split\('\/'\)/)
})
test('Windows 内测：口头禅写成“口头禅是“……””“挂在嘴边的一句话：「……」”也认得出，照抄样例的换个说法也拦',t=>{
  const phrase='先把这次的变化列清楚。'
  for(const variant of [`口头禅是“${phrase}”`,`挂在嘴边的一句话：「${phrase}」`,`总爱说『${phrase}』`]) {
    const f=fixture(t)
    for(const file of [join(f.dir,'IDENTITY.md'),join(f.dir,'招募记录/画像.md'),f.preview]) edit(file,s=>s.replace(`常说“${phrase}”`,variant))
    assert.ok(read(join(f.dir,'IDENTITY.md')).includes(variant),variant)
    assert.deepEqual(f.check().errors,[],variant)
  }
  const g=fixture(t,false,false)
  for(const file of ['IDENTITY.md','招募记录/画像.md']) edit(join(g.dir,file),s=>s.replaceAll('常说“这件谁接？客户知道吗？”','口头禅是“这件谁接？客户知道吗？”'))
  const r=g.check();expectCode(r,'SAMPLE_PHRASE');assert.ok(!codes(r).includes('PERSON_PHRASE'),JSON.stringify(r.errors))
})
test('Windows 内测：三个人选那一屏只是提到“路由表”不算夹带分工；真放了分工表、分事小标题或“分工就这样”照拦',t=>{
  const f=fixture(t),good=read(f.candidates)
  const mention=good.replace(rules,'不管选谁，做事的规矩都一样：先照路由表查这件事谁负责，交出去的回来核对，报价、承诺、对外的话都留给你定。')
  assert.notEqual(mention,good);assert.deepEqual(checkCandidates(mention).errors,[])
  expectCode(checkCandidates(good+'\n| 哪件事 | 交给谁 |\n|---|---|\n| 远山二期 | 小满 |\n'),'CANDIDATE_ROUTE')
  expectCode(checkCandidates(good+'\n#### 路由表\n远山二期交给小满。\n'),'CANDIDATE_ROUTE')
  expectCode(checkCandidates(good+'\n我先这样分事：远山二期交给小满。\n'),'CANDIDATE_ROUTE')
})
test('Windows 内测：看家本领按《角色文件写法》写老板自己的方法——名字后标明、拆成四样也认；老板自己的要排最前面',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md')
  const own='1. **先出最小可用版本**（这是哆啦自己的）。核心想法：一期只做最小能用的那一版。做事原则：新需求不顺手塞进当前版本。适用于：客户加需求、排下一期。用到的工具：客户动态、派单记录。用了我会：问负责的助理这是这一期还是下一期，放下一期的单列给哆啦。'
  edit(p,s=>s.replace(/^1\. \*\*先出最小可用版本[^\n]+$/m,own).replace(/^[678]\. \*\*[^\n]+\n/gm,''))
  assert.ok(read(p).includes(own))
  assert.deepEqual(f.check().errors,[])
  const original=read(p)
  writeFileSync(p,original.replace(own,'1. **先出最小可用版本**（这是哆啦自己的）。核心想法：一期只做最小能用的那一版。'));expectCode(f.check(),'METHOD_DETAIL')
  const lines=original.split('\n'),i=lines.indexOf(own),j=lines.findIndex(l=>l.startsWith('3. **'))
  ;[lines[i],lines[j]]=[lines[j].replace(/^3\./,'1.'),lines[i].replace(/^1\./,'3.')]
  writeFileSync(p,lines.join('\n'));expectCode(f.check(),'METHOD_ORDER')
})
test('Windows 内测：示范对话连着写、两行“>”之间不空行，第二轮不被吞',t=>{
  const f=fixture(t),p=join(f.dir,'参考/办事手册.md')
  edit(p,s=>replaceSection(s,'## 示范','## 示范\n\n全部虚构，演示日期 2026-12-09。下面这段两轮对话连着写，中间不空行。\n\n> **哆啦**：青衡，远山二期这周怎么样了，王姐那边要不要说一声？\n> **青衡**：远山二期这周改了两版，测试也过了；上次同步王姐是 12 月 2 日，已经 7 天。我先起草一段进展，你看过再发。\n> 测试范围和试用日期我空着，等你定。\n\n（先报结论，再报要你定的。）\n'))
  assert.deepEqual(f.check().errors,[])
  edit(p,s=>s.replace(/^> \*\*青衡\*\*：[^\n]+\n> 测试范围[^\n]+\n/m,''))
  expectCode(f.check(),'DIALOGUE')
})
test('Windows PowerShell 5 写的文件开头带 BOM，不被判成开头缺项（0.15.6）',t=>{
  const f=fixture(t)
  // BOM 贴在开头的 --- 前面，不去掉的话开头属性读不出来
  for(const p of [...walk(f.dir),f.preview,f.candidates]) writeFileSync(p,'\uFEFF'+read(p))
  const r=f.check();assert.deepEqual(r.errors,[])
  const cli=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),f.dir,'--source-root',f.sourceRoot,'--candidates',f.candidates,'--preview',f.preview],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(cli.status,0,cli.stdout+cli.stderr)
  const c=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),'--candidates',f.candidates],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(c.status,0,c.stdout+c.stderr)
})
test('《角色文件写法》对齐：IDENTITY 开头固定项、SOUL 开头几项和九个固定标题缺了都拦',t=>{
  const cases=[
    ['IDENTITY.md',s=>s.replace(/^怎么叫: .+\n/m,''),'IDENTITY_FIELD'],
    ['IDENTITY.md',s=>s.replace(/^管什么: .+\n/m,''),'IDENTITY_FIELD'],
    ['IDENTITY.md',s=>s.replace(/^职责: .+\n/m,''),'IDENTITY_FIELD'],
    ['IDENTITY.md',s=>s.replace(/^能做什么:\n(?:  - .+\n)+/m,''),'IDENTITY_FIELD'],
    ['IDENTITY.md',s=>s.replace(/^总协调: .+$/m,'总协调: 也许'),'IDENTITY_FIELD'],
    ['IDENTITY.md',s=>s.replace(/^类型: .+$/m,'类型: 笔记'),'IDENTITY_FIELD'],
    ['SOUL.md',s=>s.replace(/^职责: .+\n/m,''),'SOUL_FIELD'],
    ['SOUL.md',s=>s.replace(/^## 定期要做的$/m,'## 平时做的'),'SOUL_HEADINGS'],
    ['SOUL.md',s=>s.replace(/^## 我会说的，和我绝不说的$/m,'## 我会说的'),'SOUL_HEADINGS'],
  ]
  for(const [file,fn,code] of cases){const f=fixture(t);edit(join(f.dir,file),fn);expectCode(f.check(),code)}
})

test('内容助理档案里没有“上次盘点创作资料”的日期：只提醒老板可以说“盘一下我的创作资料”，不算失败（0.15.7）',t=>{
  const f=fixture(t,true),soul=join(f.dir,'SOUL.md')
  assert.match(read(soul),/上次盘点创作资料：还没盘/)
  const r=f.check();assert.deepEqual(r.errors,[]);assert.equal(r.ok,true)
  assert.ok(r.warnings.some(w=>w.includes('上次盘点创作资料')&&w.includes('盘一下我的创作资料')),JSON.stringify(r.warnings))
  const cli=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),f.dir,'--source-root',f.sourceRoot,'--preview',f.preview],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(cli.status,0,cli.stdout+cli.stderr);assert.match(cli.stdout,/盘一下我的创作资料/)
  edit(soul,s=>s.replace(/^- 上次盘点创作资料：.*$/m,'- 上次盘点创作资料：先不用（2026-12-09 你说的，想做时说“盘一下我的创作资料”）'))
  assert.ok(f.check().warnings.some(w=>w.includes('盘一下我的创作资料')),'说过先不用也照样提醒')
  edit(soul,s=>s.replace(/^- 上次盘点创作资料：.*$/m,'- 上次盘点创作资料：2026-12-09'))
  assert.deepEqual(f.check().warnings,[])
  edit(soul,s=>s.replace(/^- 上次盘点创作资料：.*\n/m,''))
  assert.ok(f.check().warnings.some(w=>w.includes('上次盘点创作资料')),'老用户档案里压根没有这一行也提醒')
})

test('不是内容助理的不提盘点创作资料',t=>{
  const r=fixture(t,false).check();assert.deepEqual(r.errors,[]);assert.deepEqual(r.warnings,[])
})

test('SOUL 没有“我跟你聊天时”、例句不够或不在最前面：只提醒，并给一句能直接对助理说的话（0.15.8）',t=>{
  const f=fixture(t,true),soul=join(f.dir,'SOUL.md')
  assert.ok(!f.check().warnings.some(w=>w.includes('我跟你聊天时')),'样例这一节写全了，不提醒')
  const chat=read(soul).split('## 我跟你聊天时')[1].split('\n## ')[0]
  edit(soul,s=>s.replace('## 我跟你聊天时'+chat+'\n',''))
  let r=f.check();assert.equal(r.ok,true,JSON.stringify(r.errors))
  assert.ok(r.warnings.some(w=>w.includes('还没有“我跟你聊天时”')&&w.includes('在你的 SOUL 最前面加一段“我跟你聊天时”')),JSON.stringify(r.warnings))
  const cli=spawnSync(process.execPath,[join(root,'scripts/check-assistant.mjs'),f.dir,'--source-root',f.sourceRoot,'--preview',f.preview],{encoding:'utf8',cwd:tmpdir()})
  assert.equal(cli.status,0,cli.stdout+cli.stderr);assert.match(cli.stdout,/在你的 SOUL 最前面加一段/)
  const twoExamples=chat.split('\n').filter(l=>!/^- 例：/.test(l)||!l.includes('全攻略')).join('\n')
  edit(soul,s=>s.replace(/---\n\n/,'---\n\n## 我跟你聊天时'+twoExamples+'\n'))
  assert.ok(f.check().warnings.some(w=>/2 句例句/.test(w)),'例句不够三句也提醒')
})

test('正文里写“以上是虚构经历”“课堂虚构”：提醒删掉，样例只在开头属性写示例: 是（0.15.8）',t=>{
  const f=fixture(t,false),id=join(f.dir,'IDENTITY.md')
  assert.deepEqual(f.check().warnings,[])
  edit(id,s=>s.replace('第一句总问“客户知道吗？”。','第一句总问“客户知道吗？”。以上是虚构经历，用来说明她为何养成这样的习惯。'))
  const r=f.check();assert.equal(r.ok,true,JSON.stringify(r.errors))
  assert.ok(r.warnings.some(w=>w.includes('IDENTITY')&&w.includes('跳出角色')),JSON.stringify(r.warnings))
  edit(join(f.sourceRoot,'USER.md'),s=>s)
  edit(join(f.dir,'MEMORY.md'),s=>s.replace(/---\n\n/,'---\n\n这是课堂虚构示例。\n'))
  assert.ok(f.check().warnings.some(w=>w.includes('MEMORY')))
})
