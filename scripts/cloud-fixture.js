// Fabricated provider responses, only imported by tests.
export function cloudFixture() {
  return {
    KC_AI_LIMIT:{limit:async()=>({success:true})},
    KC_AI_FREE:'bge-m3-v1',
    AI:{async run(name,{messages}){
      if(!messages)throw Error('Index not available in fixture')
      const {cv,jobs,candidate}=JSON.parse(messages[1].content)
      if(cv){
        const skill=cv.includes('و DevOps Engineer و Data Analyst')?'کارشناس فروش تلفنی':cv.includes('حسابدار')?'حسابدار':['Kotlin','SQL','CRM','Excel','React','Docker'].find(s=>cv.includes(s))||cv.split(' ')[0]
        return {response:{role:skill,skills:[skill],city:cv.includes('تهران')?'تهران':'',evidence:[skill],
          summary:'تحلیل ساختگی برای آزمون '+skill,tips:['نتیجهٔ پروژه را توضیح بده.']}}
      }
      const matches=jobs.filter(j=>candidate.role==="کارشناس فروش تلفنی"?true:candidate.role==="حسابدار"?j.title.includes("حسابدار"):/ASP.NET|Data Analyst|تحلیلگر داده/i.test(candidate.role)?/ASP.NET|Data Analyst|تحلیلگر داده/i.test(j.title):
        [...(j.skills||[]),...(j.required||[])].includes(candidate.role)||candidate.role==='Kotlin'&&/اندروید/.test(j.title))
      return {response:{matches:matches.slice(0,10).map(({i,title})=>({i,title,score:83,direct:true,why:'شاهد ساختگی',hit:candidate.skills}))}}
    }}
  }
}
