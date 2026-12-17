// Fabricated examples. All destinations are reserved example domains.
export function sampleFeed() {
  const source = 'demo'
  const lastSeen = new Date().toISOString()
  const rows = [
    ['حسابدار', 'تهران', 'onsite', ['Excel']],
    ['کارشناس فروش تلفنی', 'تهران', 'remote', ['CRM', 'Excel']],
    ['Frontend Developer', 'شیراز', 'hybrid', ['React', 'TypeScript']],
    ['DevOps Engineer', 'تهران', 'remote', ['Docker', 'Kubernetes']],
    ['Data Analyst', 'تبریز', 'onsite', ['SQL', 'Power BI']]
  ]

  return {
    sources: [{ source, hostname: 'jobs.example.org', company: 'نمونه', indexUrl: 'https://jobs.example.org/' }],
    jobs: rows.map(([title, city, workMode, skills], i) => ({
      title, company: 'شرکت نمونه ' + (i + 1), city, source, workMode, skills,
      url: 'https://jobs.example.org/roles/' + (i + 1), lastSeen,
      validated: true, remote: workMode === 'remote' ? true : workMode === 'onsite' ? false : null,
      requiredSkills: [], preferredSkills: [], alternativeSkillGroups: [],
      requirements: { minYears: null, seniority: null }
    }))
  }
}
