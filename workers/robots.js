function jobRobotsPolicy(text){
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
 const groups=[];let current=null,inRules=false;
 for(const line of text.split(/\r?\n/)){
 const x=/^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line);
 if(!x)continue;
 const key=x[1].toLowerCase(),rule=x[2].trim().split(/\s/)[0].toLowerCase();
 if(key==='user-agent'){
 if(!current||inRules){current={agents:[],rules:[],crawlDelay:0};groups.push(current);inRules=false}
 if(rule)current.agents.push(rule);
 continue;
 }
 if(!current)continue;
 inRules=true;
 if(key==='crawl-delay'&&Number(rule)>0){current.crawlDelay=Math.max(current.crawlDelay,Number(rule))}
 else if(key==='allow'&&rule){current.rules.push({allow:true,rule})}
 else if(key==='disallow'&&rule){current.rules.push({allow:false,rule})}
 }
 const exact=groups.filter(g=>g.agents.some(a=>a==='karchinbot'));
 const selected=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 if(selected.some(g=>g.crawlDelay>0))throw Error('crawl_delay');
 const rules=selected.flatMap(g=>g.rules);
 const isAllowed=path=>{
 const p=path.toLowerCase();
 let best=null;
 for(const entry of rules){
 if(!matches(entry.rule,p))continue;
 if(!best||entry.rule.length>best.rule.length||entry.rule.length===best.rule.length&&entry.allow)best=entry;
 }
 return !best||best.allow;
 };
 return isAllowed
}

export { jobRobotsPolicy }
