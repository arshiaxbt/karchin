# Opt-in public indexes

The supplemental adapter is a public reference implementation. It ships disabled. Live publishers, private diagnostics, per-employer recognition rules and registry rows are excluded. The synthetic fixtures in [the tests](../test/supplemental.test.js) require no external connections.

Use an index only if the publisher permits this use and the relevant listing terms allow it. A public page or a permissive robots file alone does not grant these rights. Do not configure a login wall, a private listing, a page requiring a session or a source already scheduled elsewhere.

In a private copy of [the sync Worker](../workers/sync.js), populate the empty `supplemental` array with a dedicated identifier, exact HTTPS index, employer or recruiter label, kind and a narrow anchored regular expression for permitted detail paths. A non-operational example using a reserved domain follows.

```js
const supplemental = [{
  source: 'sample',
  baseURL: 'https://jobs.example.org/openings',
  employer: 'Example',
  kind: 'employer',
  pattern: '^/jobs/[0-9]+$'
}]
```

The scheduled Worker rotates through at most five hosts per tick and reads up to four eligible detail pages per host, separated by 2.3 seconds. Discovery is limited to 140 same-origin links per index every six hours. The adapter rechecks robots rules, ignores query strings and fragments by rejecting those URLs, rejects redirects, and pauses for 48 hours after access denial or rate limiting. Errors do not replace prior records with an empty snapshot. Public visibility still requires a fresh observation within 24 hours.

* `employer` supports a matching structured job or a role heading and application action. On an empty index, only recent known URLs are eligible for a title and action recheck.
* `ats` expects a structured posting. Multiple conflicting matches, future dates, closed roles and expired deadlines are rejected.
* `agency` also requires a publication date, a supported Iranian city and a configured recruiter name. The hiring employer is marked undisclosed. Distinct listing URLs keep same-title vacancies separate.

Only selected metadata and normalized facts enter the existing D1 and archive path. Full descriptions stay out of storage. Later batches append new IDs and URLs to each daily snapshot without replacing earlier job records. The public implementation cannot cover every publisher layout or establish that a recruiter will respond. Run `npm test` before enabling your own authorized configuration.

## Explicit skill labels

Set `explicitSkills: true` on a permitted source only when its job pages reliably identify a posting. This opt-in accepts a bounded list of known skill labels from a uniquely matched JobPosting object. It requires matching page and posting URLs and a consistent independently observed title. Tags alone are mentions. A label does not turn a preferred skill or an alternative into a requirement. A negative clause can block a label. Unrelated postings, arbitrary page text and markup are excluded. See the [synthetic examples](../test/supplemental.test.js).
