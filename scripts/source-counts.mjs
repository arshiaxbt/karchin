// Group the *public* projection after job validation and deduplication.
// Opaque display keys keep raw labels out of the report. They are stable,
// non-secret checksums of public values, never anonymization for private data.
function tag(value){
  let h=2166136261
  for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619)
  return (h>>>0).toString(16).padStart(8,'0')
}

export function sourceCounts(jobs){
  const groups=new Map(),hosts=new Map(),names=new Map()
  for(const job of jobs){
    const key=job.source
    if(typeof key!=='string'||!key)throw Error('Missing public source')
    const name=String(job.sourceName||'').normalize('NFKC').trim()
    const host=new URL(job.url).hostname.replace(/^www\./,'')
    const group=groups.get(key)||{names:new Set(),hosts:new Set(),count:0}
    group.count++
    group.names.add(name)
    group.hosts.add(host)
    groups.set(key,group)
    for(const [map,value] of [[hosts,host],[names,name]]){
      if(!map.has(value))map.set(value,new Set())
      map.get(value).add(key)
    }
  }
  const sources=[...groups].map(([key,g])=>({
    source:tag(key),names:[...g.names].map(tag).sort(),hosts:g.hosts.size,count:g.count
  })).sort((a,b)=>a.source.localeCompare(b.source))
  const shared=map=>[...map.values()].filter(set=>set.size>1).length
  return {jobs:jobs.length,groups:groups.size,hosts:hosts.size,
    sharedHosts:shared(hosts),sharedNames:shared(names),
    collisions:sources.length-new Set(sources.map(r=>r.source)).size,sources}
}

export function reportPublicSources(jobs){
  const {sources,...summary}=sourceCounts(jobs)
  console.log('Public source totals',JSON.stringify(summary))
  for(let i=0;i<sources.length;i+=8){
    console.log('Public source counts',JSON.stringify(sources.slice(i,i+8)))
  }
}
