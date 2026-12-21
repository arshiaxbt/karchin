// Only use canonical links from the public feed. Neither a client-provided
// URL nor a résumé, cookie, search string or request header goes upstream.
const postingContext=(()=>{
  const cache=new Map()
  const stopped=new Map()
  const bot='KarchinBot/1.0 (public job metadata)'
  function target(value){
    try{
      const u=new URL(value)
      if(u.protocol!=='https:'||u.port||u.username||u.password||u.search)return
      const path=decodeURIComponent(u.pathname)
      if(/[?#%\\\x00-\x1f]/.test(path))return
      if(u.hostname==='www.irantalent.com'&&/^\/job\/[^/]+\/\d+$/.test(path)||
         u.hostname==='www.karlancer.com'&&/^\/projects\/[^/]+-[a-zA-Z0-9]+$/.test(path)||
         u.hostname==='palvak.com'&&/^\/careers(?:\/[a-z0-9-]+)?$/.test(path)){
        u.hash=''
        return u
      }
    }catch{}
  }
  function clean(s){
    return String(s||'').replace(/<[^>]{1,600}>/g,' ').replace(/&(?:nbsp|zwnj|amp|quot|#39|#8204);/gi,' ')
      .replace(/[\s\u200e\u200f\u2066-\u2069]+/g,' ').trim()
  }
  function key(s){return clean(s).toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]+/g,'')}
  function extract(html,u,title){
    const same=t=>key(t)===key(title)&&key(t).length>1
    if(u.hostname==='palvak.com'&&u.pathname==='/careers'){
      for(const row of html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)){
        if(!same(row[1].match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1]))continue
        const href=row[1].match(/href="(\/careers\/[a-z0-9-]+)"/)?.[1]
        if(href)return {link:new URL(href,u.origin)}
      }
      return {}
    }
    let body=''
    for(const entry of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
      try{
        const data=JSON.parse(entry[1])
        if(data['@type']==='JobPosting'&&same(data.title)&&typeof data.description==='string'){
          if(data.validThrough&&Date.parse(data.validThrough)<Date.now())return {}
          body=clean(data.description)
          break
        }
      }catch{}
    }
    if(!body&&same(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1])){
      if(u.hostname==='www.karlancer.com')body=clean(html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1])
      if(u.hostname==='palvak.com')body=clean(html.split(/<\/h1>/i)[1]?.split(/<form\b|<script\b|<footer\b/i)[0])
    }
    // Discard contact links, personal handles and phone numbers before use.
    body=body.replace(/(?:https?:\/\/|www\.)\S+|\S*@\S+|[+۰-۹0-9][۰-۹0-9 ().-]{7,}/gi,' ').trim()
    if(body.length<32)return {}
    return {text:body.slice(0,690)}
  }
  function remember(k,value,life){
    if(cache.size>=1024)cache.delete(cache.keys().next().value)
    cache.set(k,{value,until:Date.now()+life})
    return value
  }
  function cached(k){
    const item=cache.get(k)
    if(item&&Date.now()<item.until)return item.value
  }
  function reader(signal,budget){
    const policies=new Map(),pages=new Map()
    async function read(u,robots=false){
      if(signal.aborted||budget.external>=32||(stopped.get(u.origin)||0)>Date.now())throw Error('paused')
      budget.external++
      const ctrl=new AbortController()
      const stop=()=>ctrl.abort()
      signal.addEventListener('abort',stop,{once:true})
      const timer=setTimeout(stop,4500)
      try{
        const r=await fetch(u.href,{redirect:'manual',headers:{'User-Agent':bot},signal:ctrl.signal})
        if(r.status!==200||!r.body){
          await r.body?.cancel()
          if([401,403,429,503].includes(r.status))stopped.set(u.origin,Date.now()+3600000)
          if(robots&&[404,410].includes(r.status))return ''
          throw Error('unavailable')
        }
        const dec=new TextDecoder()
        let bytes=0,html=''
        for await(const piece of r.body){
          bytes+=piece.byteLength
          if(bytes>600000){if(robots)throw Error('oversize');break}
          html+=dec.decode(piece,{stream:true})
          if(!robots&&(/<\/h1>/i.test(html)&&u.hostname==='www.karlancer.com'||
             u.hostname==='www.irantalent.com'&&html.includes('job-posting-script-for-google')&&
             html.includes('</script>',html.indexOf('job-posting-script-for-google'))))break
        }
        return html+dec.decode()
      }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
    }
    async function load(u,title){
      const k=u.href+'|'+key(title)
      const prev=cached(k)
      if(prev!==undefined)return prev
      if(!policies.has(u.origin)){
        const url=new URL('/robots.txt',u)
        const policy=cached(url.href)||read(url,true).then(text=>remember(url.href,jobRobotsPolicy(text),1800000))
        policies.set(u.origin,policy)
      }
      const permit=await policies.get(u.origin)
      if(!permit(u.pathname)||!permit(decodeURIComponent(u.pathname)))return ''
      if(!pages.has(u.href))pages.set(u.href,read(u))
      const data=extract(await pages.get(u.href),u,title)
      const text=data.link?await load(data.link,title):data.text||''
      return remember(k,text,text?3600000:300000)
    }
    return async job=>{
      const u=target(job.url)
      if(!u||job.description)return ''
      try{return await load(u,job.title)}catch{return ''}
    }
  }
  return {reader,target,extract}
})()

export { postingContext }
