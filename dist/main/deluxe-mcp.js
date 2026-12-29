import {createServer} from 'node:http'
import {timingSafeEqual} from 'node:crypto'
const supported=['2025-11-25','2025-06-18','2025-03-26']
const tools=[
 ['ai_usage_status','Current AI Usage readings. Null means unavailable. Includes hardware, local AI counts, running jobs and remaining quota percentages.',{}],
 ['ai_usage_history','Read a ten-minute diagnostic window from the optional local log. Defaults to the last ten minutes. For an incident give an ISO time with UTC offset.',{at:{type:'string',format:'date-time',description:'Center time, for example 2026-12-29T21:00:00+09:00.'}}]
].map(([name,description,properties])=>({name,description,inputSchema:{type:'object',properties,additionalProperties:false},
 annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}))

// Stateless Streamable HTTP. No events, filesystem parameters, writes or forward requests.
export async function listenLocal({port,token,version,current,history,access}){
 const auth=Buffer.from('Bearer '+token)
 let open=true,busy=0
 const server=createServer({maxHeaderSize:8192,requestTimeout:6000,headersTimeout:5000},async(req,res)=>{
  function send(code,data){
   if(res.destroyed||res.writableEnded)return
   res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',Connection:'close',...(code===405?{Allow:'POST'}:{})})
   res.end(data===undefined?undefined:JSON.stringify(data))
  }
  const host='127.0.0.1:'+req.socket.localPort
  if(!open||req.headers.host!==host||(req.headers.origin!==undefined&&req.headers.origin!=='http://'+host))return send(403)
  if(req.url!=='/mcp')return send(404)
  const provided=Buffer.from(req.headers.authorization||'')
  if(auth.length!==provided.length||!timingSafeEqual(auth,provided))return send(401)
  if(req.method!=='POST')return send(405)
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415)
  const pv=req.headers['mcp-protocol-version']
  if(pv&&!supported.includes(pv))return send(400)
  if(busy>=3)return send(429)
  busy++
  let id=null
  const error=(code,message)=>send(200,{jsonrpc:'2.0',id,error:{code,message}})
  const result=value=>send(200,{jsonrpc:'2.0',id,result:value})
  const answer=(payload,failed=false)=>result({content:[{type:'text',text:JSON.stringify(payload)}],structuredContent:payload,isError:failed})
  try{
   const chunks=[]
   let size=0
   for await(const chunk of req){size+=chunk.length;if(size>8192)return send(413);chunks.push(chunk)}
   let r
   try{r=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return error(-32700,'Parse error')}
   if(!r||r.jsonrpc!=='2.0'||typeof r.method!=='string')return error(-32600,'Invalid request')
   if(r.id===undefined)return send(202)
   if(typeof r.id!=='string'&&!Number.isSafeInteger(r.id))return error(-32600,'Invalid ID')
   id=r.id
   access()
   if(r.method==='initialize'){
    const requested=r.params?.protocolVersion
    return result({protocolVersion:supported.includes(requested)?requested:supported[0],capabilities:{tools:{}},serverInfo:{name:'ai-usage',version}})
   }
   if(r.method==='ping')return result({})
   if(r.method==='tools/list')return result({tools})
   if(r.method!=='tools/call')return error(-32601,'Method not found')
   const {name,arguments:a={}}=r.params||{}
   const schema=tools.find(t=>t.name===name)?.inputSchema
   if(!schema||!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(schema.properties,k)))return error(-32602,'Unsupported tool or arguments')
   if(name==='ai_usage_status')return answer(current())
   if(a.at!==undefined&&(typeof a.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(a.at)||!Number.isFinite(Date.parse(a.at))))return error(-32602,'Use ISO time with a UTC offset')
   const report=await history(a.at===undefined?undefined:Date.parse(a.at))
   if(open)return report?answer(report):answer({error:'Diagnostic logging is off. Enable it in AI Usage to share history.'},true)
  }catch{error(-32603,'Reading unavailable')}
  finally{busy--}
 })
 server.maxConnections=8
 server.setTimeout(6000,s=>s.destroy())
 await new Promise((resolve,reject)=>{
  server.once('error',reject)
  server.listen({host:'127.0.0.1',port,exclusive:true},resolve)
 })
 return {url:'http://127.0.0.1:'+server.address().port+'/mcp',stop(){
  open=false
  server.close()
  server.closeAllConnections()
 }}
}
