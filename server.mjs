#!/usr/bin/env node
// IA DEV Shield MCP. No filesystem reads, outbound requests, code execution or persistent state.
import { pathToFileURL } from 'node:url'

export const config = { path: '/mcp' }
const origin = 'https://shield.iadevinvestiments.com'
const origins = new Set([origin, 'https://chatgpt.com', 'https://claude.ai'])
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const maxBytes = 65536
const checks = [
  ['environment', 'Excluye los archivos .env locales y rota cualquier secreto publicado.', 'Exclude local .env files and rotate any published secrets.'],
  ['dependencies', 'Excluye node_modules e instala desde el archivo de bloqueo.', 'Exclude node_modules and install from the lockfile.'],
  ['lockfile', 'Conserva un único archivo de bloqueo para el gestor elegido.', 'Keep one lockfile for the selected package manager.'],
  ['test', 'Define un script de pruebas y comprueba su ejecución en un entorno aislado.', 'Define a test script and verify it in an isolated environment.'],
  ['ci', 'Revisa el flujo de integración continua y documenta el proveedor.', 'Check your CI workflow and document the provider.'],
  ['docs', 'Documenta la instalación, las pruebas y las versiones compatibles.', 'Document setup, tests and supported versions.'],
  ['manager', 'Fija la versión del gestor en packageManager.', 'Pin the package manager version in packageManager.'],
  ['alignment', 'Alinea el archivo de bloqueo con el gestor declarado.', 'Match the lockfile to the declared package manager.'],
  ['runtime', 'Declara la versión de Node.js en engines.node o volta.node.', 'Specify the Node.js version in engines.node or volta.node.'],
  ['dependencySources','Revisa el origen y fija versiones de las dependencias directas.', 'Review direct dependency sources and pin versions.'],
  ['registryCredentials','Revisa las credenciales de registro y rota las que se hayan expuesto.', 'Review registry credentials and rotate any that were exposed.'],
  ['secretHygiene','Revisa las exclusiones de entorno y las claves ya versionadas.', 'Review environment exclusions and any tracked keys.']
]
const letters = {pass:'P', review:'R', fail:'F'}
const states = Object.keys(letters)
const ids = checks.map(c => c[0])
const demo = 'FPRPRPPPPPRP'
const obj = (properties, required = []) => ({type:'object', properties, required, additionalProperties:false})
const label = {type:'string', maxLength:512}
const state = {type:'string', enum:states}
const id = {type:'string', enum:ids}
const counts = obj(Object.fromEntries(states.map(s=>[s,{type:'integer', minimum:0, maximum:12}])), states)
const code = {type:'string',pattern:'^[PRF]{12}$', minLength:12, maxLength:12}
const language = {type:'string',enum:['es','en']}
const report = obj({
  version:{type:'string',enum:['1.1.1']}, scope:label, counts,
  results:{type:'array', minItems:12, maxItems:12, items:obj({id, state, name:label, next:{...label,type:['string','null']}},['id','state'])}
}, ['version','results'])
const output = {
  example:{type:'boolean'}, language, states:code, counts,
  recommendations:{type:'array',items:obj({id,state,action:label},['id','state','action'])},
  dashboardUrl:{type:'string'}
}
const tool = {
  name:'review_shield_report',
  title:'Review an IA DEV Shield report',
  description:'Review 12 release checks from IA DEV Shield CLI 1.1.1. Prefer states (12 P/R/F letters in CLI order) or supply report (CLI JSON). Never send code, credentials or paths. With no data, returns a labeled example. Select language es or en. Returns prioritized actions and a dashboard link containing only the 12 states. Does not scan or modify projects.',
  annotations:{title:"Review an IA DEV Shield report",readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:obj({language,states:code,report,example:{type:'boolean',enum:[true]}}),
  outputSchema:obj(output,Object.keys(output))
}

const remoteTool = {...tool,description:tool.description.replace('Prefer states (12 P/R/F letters in CLI order) or supply report (CLI JSON).','Send only states (12 P/R/F letters in CLI order).'), inputSchema:obj({language,states:code,example:{type:'boolean',enum:[true]}})}
// Validate only against the fixed, shallow schema above. Never interpolate caller text.
function valid(spec, value) {
  if (value === null) return Array.isArray(spec.type) && spec.type.includes('null')
  if (spec.enum) return spec.enum.includes(value)
  switch(spec.type) {
    case 'object': return typeof value==='object' && !Array.isArray(value)
      && spec.required.every(k=>Object.hasOwn(value,k))
      && Object.keys(value).every(k=>Object.hasOwn(spec.properties,k) && valid(spec.properties[k],value[k]))
    case 'integer': return Number.isInteger(value) && value>=spec.minimum && value<=spec.maximum
    case 'array': return Array.isArray(value) && value.length===12 && value.every(item=>valid(spec.items,item))
    default: return typeof value==='string' && value.length<=spec.maxLength && (!spec.pattern || /^[PRF]{12}$/.test(value))
  }
}

export function review(args={}) {
  if (!valid(tool.inputSchema,args) || ['report','example','states'].filter(k=>Object.hasOwn(args,k)).length>1)
    throw Error('Invalid input')
  const {report,language='es'} = args
  const example = !report && !args.states
  let sequence = args.states || demo
  if (report) {
    const ordered = new Map(report.results.map(r=>[r.id,letters[r.state]]))
    if (ordered.size !== 12) throw Error('Duplicate control')
    sequence = ids.map(k=>ordered.get(k)).join('')
  }
  const counts = Object.fromEntries(states.map(s=>[s,sequence.split(letters[s]).length-1]))
  if (report?.counts && states.some(s=>report.counts[s]!==counts[s])) throw Error('Invalid counts')
  const recommendations = ['fail','review'].flatMap(state=>checks.flatMap((c,i)=>
    sequence[i]===letters[state] ? [{id:c[0],state,action:c[language==='es'?1:2]}] : []))
  return {example,language,states:sequence,counts,recommendations,dashboardUrl:origin+'/dashboard#'+(example?'example':'shield')+'='+sequence}
}
function call(args) {
  let data
  try { data = review(args) } catch {
    const message = args?.language==='en'
      ? 'Provide only 12 P/R/F states in CLI order from Shield 1.1.1. Use example=true for a demo.'
      : 'Envía solo 12 letras P/R/F en orden del CLI de Shield 1.1.1. Usa example=true para una demo.'
    return {isError:true,content:[{type:'text',text:message}]}
  }
  const {counts:c,example,language,states,dashboardUrl,recommendations} = data
  const es = language==='es'
  const text = [
    (example ? es?'EJEMPLO · ':'EXAMPLE · ':'')+'IA DEV Shield · '+states,
    es ? `${c.pass} correctos · ${c.review} por revisar · ${c.fail} fallidos`
       : `${c.pass} passed · ${c.review} to review · ${c.fail} failed`,
    ...recommendations.map(r=>`${r.state} · ${r.id} — ${r.action}`),
    es ? 'Estos controles de entrega no certifican la seguridad de la aplicación.' : 'Release checks do not certify application security.',
    dashboardUrl
  ].join('\n')
  return {content:[{type:'text',text}],structuredContent:data}
}
const rpcError = (code,message,id=null)=>({jsonrpc:'2.0',id,error:{code,message}})
const record = x=>x!==null && typeof x==='object' && !Array.isArray(x)
export function rpc(m,remote=false) {
  const invalid = rpcError(-32600,'Invalid Request')
  if (!record(m) || m.jsonrpc!=='2.0') return invalid
  const {id,method,params={}} = m
  if (id!==undefined && !(Number.isSafeInteger(id) || (typeof id==='string' && id.length<=256))) return invalid
  if (typeof method!=='string') return id!==undefined && ('result' in m || 'error' in m) ? null : invalid
  if (id===undefined) return null
  const bad = rpcError(-32602,'Invalid params',id)
  const ok = result=>({jsonrpc:'2.0',id,result})
  if (!record(params)) return bad
  switch(method) {
    case 'initialize':
      if (typeof params.protocolVersion!=='string') return bad
      return ok({
        protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],
        capabilities:{tools:{listChanged:false}},
        serverInfo:{name:'ia-dev-shield',version:'1.0.0',title:'IA DEV Shield',websiteUrl:origin}
      })
    case 'ping': return ok({})
    case 'tools/list': return ok({tools:[remote?remoteTool:tool]})
    case 'tools/call': return params.name===tool.name ? ok(call(remote && record(params.arguments) && Object.hasOwn(params.arguments,'report') ? null : params.arguments)) : bad
    default: return rpcError(-32601,'Method not found',id)
  }
}

function parse(bytes,remote=false) {
  let message
  try {message=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  catch {return rpcError(-32700,'Parse error')}
  return rpc(message,remote)
}
export default async function handler(req) {
  const headers = new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin, Accept'})
  const send = (status, data=null)=> data===null ? new Response(null,{status,headers}) : Response.json(data,{status,headers})
  const from = req.headers.get('origin')
  if (from!==null) {
    if (!origins.has(from)) return send(403)
    headers.set('Access-Control-Allow-Origin',from)
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers','Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id')
  }
  if (req.method==='OPTIONS') return send(204)
  if (req.method!=='POST') {headers.set('Allow','POST, OPTIONS'); return send(405)}
  const version = req.headers.get('mcp-protocol-version')
  if (version!==null && !versions.includes(version)) return send(400,rpcError(-32600,'Unsupported protocol version'))
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')) return send(415)
  if (!(req.headers.get('accept')||'*/*').split(',').some(v=>['application/json','application/*','*/*'].includes(v.split(';')[0].trim().toLowerCase()))) return send(406)
  if (Number(req.headers.get('content-length'))>maxBytes) return send(413)
  let size=0
  const chunks=[]
  try {
    for await (const chunk of req.body||[]) {
      size+=chunk.length
      if (size>maxBytes) return send(413)
      chunks.push(chunk)
    }
  } catch {return send(400)}
  const result = parse(Buffer.concat(chunks),true)
  if (result===null) return send(202)
  return send([-32700,-32600].includes(result.error?.code)?400:200,result)
}

async function main(mode,lang='es') {
  if (mode && !['--review-stdin','--states'].includes(mode)) throw Error()
  let size=0, chunks=[], overflow=false
  const finish = ()=>{
    const bytes=Buffer.concat(chunks)
    if (mode) {
      if (overflow) throw Error()
      const data=review({report:JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')),language:lang})
      console.log(mode==='--states'? data.states : JSON.stringify(data))
    } else {
      const result=overflow ? rpcError(-32600,'Message too large') : parse(bytes)
      if (result) console.log(JSON.stringify(result))
    }
    size=0; chunks=[]; overflow=false
  }
  const add=chunk=>{
    size+=chunk.length
    if (size>maxBytes) overflow=true
    else if (chunk.length) chunks.push(chunk)
  }
  for await (const chunk of process.stdin) {
    if (mode) {add(chunk); continue}
    let start=0, end
    while ((end=chunk.indexOf(10,start))!==-1) {
      add(chunk.subarray(start,end))
      if (size) finish()
      start=end+1
    }
    add(chunk.subarray(start))
  }
  if (size || mode) finish()
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main(...process.argv.slice(2)).catch(()=>{
    console.error('Expected Shield CLI 1.1.1 JSON on stdin. Usage: node server.mjs [--states | --review-stdin [es|en]]')
    process.exitCode=1
  })
}
