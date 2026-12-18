// Temporary CI metadata probe for public job indexes. No listing content printed.
if (process.argv[2] !== '--public-metadata') throw Error('explicit public metadata check required')
import {marketRead, iranTalentCards} from '../workers/markets.js'
import {marketExtra} from '../workers/market-extra.js'
async function read(url,limit=1000000,partial=false,hops=0){
 const r=await fetch(url,{headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)'},redirect:'manual',signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel();if(hops<2&&[301,302,307,308].includes(r.status)&&r.headers.has('location')){const from=new URL(url),to=new URL(r.headers.get('location'),from);if(to.origin===from.origin&&!to.username&&!to.password&&!to.search&&!to.hash&&to.pathname.replace(/\/$/,'')===from.pathname.replace(/\/$/,'')&&to.pathname!==from.pathname)return read(to.href,limit,partial,hops+1);}return {status:r.status,text:''}}
 const dec=new TextDecoder();let text='',size=0;
 for await(const chunk of r.body){if((size+=chunk.length)>limit){if(partial)break;throw Error('oversize');}text+=dec.decode(chunk,{stream:true})}
 return {status:r.status,text:text+dec.decode(),etag:r.headers.get('etag'),modified:r.headers.get('last-modified')};
}
function matches(rule,path){
 const end=rule.endsWith('$');
 const strs=(end?rule.slice(0,-1):rule).split('*');
 if(!path.startsWith(strs[0]))return false;
 if(strs.length===1)return !end||strs[0]===path;
 let i=strs[0].length;
 for(let j=1;j<strs.length;j++){
 const s=strs[j];
 if(end&&j===strs.length-1)return path.slice(i).endsWith(s);
 const p=path.indexOf(s,i);if(p<0)return false;i=p+s.length;
 }
 return true;
}
async function permitted(origin,paths){
 const r=await read(origin+'/robots.txt',512000);
 if([404,410].includes(r.status))return ()=>true;
 if(r.status!==200)throw Error('robots_'+r.status);
 const denied=[];let match=false,seen=false;
 for(const line of r.text.split(/\r?\n/)){
 const x=/^\s*([\w-]+)\s*:\s*([^#\s]*)/.exec(line);
 if(!x)continue;
 const key=x[1].toLowerCase(),rule=x[2].toLowerCase();
 if(key==='user-agent'){if(seen)match=false;seen=false;match ||= rule==='*'||rule==='karchinbot';continue}
 if(!match)continue;seen=true;
 if(key==='crawl-delay'&&Number(rule)>0){
 throw Error('crawl_delay');
 }
 if(key==='disallow'&&rule){
 denied.push(rule);if(paths.some(path=>matches(rule,path.toLowerCase())))throw Error('robots_denied');
 }
 }
 return path=>!denied.some(r=>matches(r,path.toLowerCase()));
}

const sleep=()=>new Promise(r=>setTimeout(r,2400))
const n=v=>Number.isSafeInteger(Number(v))?Number(v):null
for (const [site,host,pages] of [['it','api.irantalent.com',[1,2,9]],['kl','www.karlancer.com',[1,2]],['qr','quera.org',[1,2]]]) {
  const prior=new Set()
  try {
    const allow=await permitted('https://'+host,[])
    for (const page of pages) {
      await sleep()
      const meta={site,page}
      const get=(url,options)=>marketRead({host},async(o,paths)=>{if(!paths.every(allow))throw Error('robots_denied')},fetch,url,options)
      let rows
      if(site==='it'){
        const data=await get('https://api.irantalent.com/api/v1/employer/position/search-by-slug',{method:'POST',body:{page}})
        rows=iranTalentCards(data);Object.assign(meta,{actual:n(data?.data?.current_page),last:n(data?.data?.last_page),total:n(data?.data?.total)})
      }else if(site==='qr'){
        rows=await marketExtra('quera',{page,request:async (url, opts)=>{
          const html=await get(url,opts)
          const block=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script\s*>/i)?.[1]
          if(block){
            const jobs=JSON.parse(block)?.props?.pageProps?.jobs
            Object.assign(meta,{keys:Object.keys(jobs||{}).filter(x=>/^[a-zA-Z_]{1,30}$/.test(x)).slice(0,12),total:n(jobs?.totalCount),hasNext:jobs?.pageInfo?.hasNextPage===true})
          }
          return html
        }})
      }else{
        const html=await get('https://www.karlancer.com/search'+(page===2?'?page=2':''),{text:true})
        rows=await marketExtra('karlancer',{request:async()=>html})
        Object.assign(meta,{pageLinks:(html.match(/href=["'][^"']*(?:\?|&(?:amp;)?)page=\d+/g)||[]).length, numberedPath:(html.match(/href=["'][^"']*\/search\/\d+/g)||[]).length})
      }
      meta.count=rows.length;meta.new=rows.filter(x=>!prior.has(x.url)).length
      for(const row of rows)prior.add(row.url)
      console.log('market-coverage',JSON.stringify(meta))
    }
  } catch(e){console.log('market-coverage',site,/^(?:http_\d+|robots_\w+|crawl_delay|oversize|market_structure|structure)$/.test(e?.message)?e.message:'unavailable')}
}
try {
  const r=await fetch('https://mcp.mcpfarsi.ir/mcp/free',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(24000),
    headers:{'User-Agent':'KarchinBot/1.0 (public job metadata)','Accept':'application/json, text/event-stream','Content-Type':'application/json','MCP-Protocol-Version':'2025-06-18'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'call_tool',arguments:{server:'iran-jobs',tool:'job_jobinja_search_jobs',arguments:{sort:'newest',page:3}}}})})
  if(!r.ok){await r.body?.cancel();throw Error('unavailable')}
  const dec=new TextDecoder();let raw='',size=0
  for await (const chunk of r.body){if((size+=chunk.length)>300000)throw Error('oversize');raw+=dec.decode(chunk,{stream:true})}
  const packet=JSON.parse(raw+dec.decode())
  let val=packet.result
  for(let i=0;i<5;i++){
    if(typeof val==='string')val=JSON.parse(val)
    else if(val?.jobs||val?.isError||val?.error)break
    else val=val?.structuredContent??val?.content?.[0]?.text??val?.result
  }
  console.log('market-coverage',JSON.stringify({site:'jj',page:n(val?.page),count:n(val?.jobs?.length),total:n(val?.found),pages:n(val?.pages)}))
} catch{console.log('market-coverage','jj','unavailable')}
