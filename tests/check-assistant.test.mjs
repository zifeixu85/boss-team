import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync, renameSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { checkAssistant, listSamples } from '../scripts/check-assistant.mjs'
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
  const portrait=read(join(dir,'招募记录/画像.md'))
  const traits=portrait.split('\n').filter(l=>/^- \*\*.+\*\*：/.test(l)).slice(0,3)
  const story=portrait.split('## 2. 来路')[1].split('## 3.')[0].trim().split('。').slice(0,2).join('。')+'。'
  const preview=join(temp,'过目.md')
  writeFileSync(preview,`- 候选${name}：从食品零售的核对习惯和岗位性格起名。\n- 候选沐序：从老板要把两摊事情排清楚的需要起名。\n名字由来：${name}，取把事实看清、把轻重排明白的意思。你不挑就先用这个，以后能改。\n来路：${story}\n${traits.join('\n')}\n`)
  return {temp,dir,sourceRoot,preview,check(extra={}){return checkAssistant(dir,{sourceRoot,preview,...extra})}}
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
  edit(f.preview,s=>s.replace('候选沐序：从老板要把两摊事情排清楚的需要起名。','候选知秋：好听。')+'\n〈具体职责〉\n')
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
