// Run offline with node --test test.mjs. No project files or network required.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import handler, { review } from './server.mjs'

const ids = ['environment','dependencies','lockfile','test','ci','docs','manager','alignment',
  'runtime','dependencySources','registryCredentials','secretHygiene']
const states = 'FPPPRRPFPFFR'
const counts = {pass:5, review:3, fail:4}
const report = {
  version:'1.1.1', scope:'root-manifest-filenames-npmrc-gitignore', counts,
  results:ids.map((id,i)=>({
    id, name:'synthetic label', state:({P:'pass',R:'review',F:'fail'})[states[i]],
    next:states[i]==='P' ? null : 'synthetic advice'
  }))
}
const name = 'review_shield_report'
const message = (method,params={},id=1)=>({jsonrpc:'2.0',id,method,params})
const run = (input,...args)=>execFileSync(process.execPath,[
  fileURLToPath(new URL('./server.mjs',import.meta.url)), ...args
], {input,encoding:'utf8'}).trim()
const post = (body,headers={})=>handler(new Request('https://example.invalid/mcp',{
  method:'POST', headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',...headers},
  body:typeof body==='string' ? body : JSON.stringify(body)
}))
const request = async body=>{
  const response = await post(body)
  assert.equal(response.status,200)
  const data = await response.json()
  assert.equal(data.id,body.id)
  return data.result
}
const invoke = args=>request(message('tools/call',{name,arguments:args}))

test('CLI reports, including shuffled checks, match the compact representation',()=>{
  for (const language of ['en','es']) {
    const data = review({states,language})
    assert.deepEqual(data.counts,counts)
    assert.deepEqual(data.recommendations.map(r=>r.id),[0,7,9,10,4,5,11].map(i=>ids[i]))
    assert.deepEqual(review({language,report:{...report,results:[...report.results].reverse()}}),data)
    assert.deepEqual(JSON.parse(run(JSON.stringify(report),'--review-stdin',language)),data)
    assert.doesNotMatch(JSON.stringify(data),/synthetic/)
  }
  assert.equal(run(JSON.stringify(report),'--states'),states)
})

test('inconsistent counts, duplicate checks and unsupported versions fail locally',()=>{
  for (const changed of [{counts:{...counts,fail:3}},{results:Array(12).fill(report.results[0])},{version:'0.0.0'}])
    assert.throws(()=>review({report:{...report,...changed}}))
})

test('stdio accepts local JSON and skips responses to notifications',()=>{
  const notification = {jsonrpc:'2.0',method:'notifications/initialized'}
  const input = [message('tools/list'),notification,message('tools/call',{name,arguments:{report}},2)]
  const responses = run(input.map(x=>JSON.stringify(x)).join('\n')+'\n').split('\n').map(line=>JSON.parse(line))
  assert.equal(responses.length,2)
  assert.ok(responses[0].result.tools[0].inputSchema.properties.report)
  assert.deepEqual(responses[1].result.structuredContent,review({states}))
})

test('HTTP negotiates MCP and advertises a read-only tool without raw reports',async()=>{
  const protocolVersion = '2025-06-18'
  const init = await request(message('initialize',{protocolVersion,capabilities:{},clientInfo:{name:'test',version:'1'}}))
  assert.equal(init.protocolVersion,protocolVersion)
  assert.equal((await post({jsonrpc:'2.0',method:'notifications/initialized'})).status,202)
  const {tools} = await request(message('tools/list'))
  assert.equal(tools.length,1)
  assert.equal(tools[0].name,name)
  assert.equal(tools[0].annotations.readOnlyHint,true)
  assert.equal(tools[0].inputSchema.properties.report,undefined)
  assert.deepEqual((await invoke({states})).structuredContent,review({report}))
})

test('demo and actual links are distinct, including for identical states',async()=>{
  for (const language of ['es','en']) {
    const demo = await invoke({example:true,language})
    const data = demo.structuredContent
    assert.equal(data.example,true)
    assert.match(demo.content[0].text,language==='es'?/EJEMPLO/:/EXAMPLE/)
    assert.equal(new URL(data.dashboardUrl).hash,'#example='+data.states)
    const real = (await invoke({states:data.states,language})).structuredContent
    assert.equal(real.example,false)
    assert.equal(new URL(real.dashboardUrl).hash,'#shield='+data.states)
  }
  assert.deepEqual(review({states:'P'.repeat(12)}).recommendations,[])
})

test('remote tool rejects invalid, ambiguous or extraneous inputs',async()=>{
  for (const args of [{report},{states,example:true},{states:'P'},{states:'X'.repeat(12)},{states,path:'synthetic'},{language:'xx'}]) {
    const result = await invoke(args)
    assert.equal(result.isError,true)
    assert.doesNotMatch(JSON.stringify(result),/synthetic/)
  }
})

test('HTTP enforces content type, size limits, origin and protocol version',async()=>{
  assert.equal((await post('{')).status,400)
  assert.equal((await post(' '.repeat(65537))).status,413)
  assert.equal((await post({}, {'Content-Type':'text/plain'})).status,415)
  assert.equal((await post({}, {Origin:'https://example.invalid'})).status,403)
  assert.equal((await post(message('ping'),{'MCP-Protocol-Version':'invalid'})).status,400)
})
