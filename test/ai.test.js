import test from 'node:test';
import assert from 'node:assert/strict';
import {createAI,semanticEngine} from '../web/ai.js';
import {rank,jobs,analyzeProfile,filterJobs} from '../web/matcher.js';

// Reproduce the released, quantized weights. The browser only runs inference.
// To fit a new version, update the original bilingual captions, train, and
// replace both the encoded weights and checksum before new holdout testing.
  function train() {
    const {corpus,features}=semanticEngine;
    const fields=corpus.split('\n').map(line=>line.split('|'));
    let seed=823;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const vocab=new Map(), samples=[];
    fields.forEach(([label,...examples],category)=>{
      for (const text of examples){
        const x=features(text).map(key=>{
          if (!vocab.has(key)) vocab.set(key,vocab.size);
          return vocab.get(key);
        });
        if (x.length) samples.push({x,category});
      }
    });
    const D=24, C=fields.length;
    const init=n=>Float32Array.from({length:n},()=>.4*(random()-.5));
    const embeddings=init(vocab.size*D), W=init(C*D);
    const h=new Float32Array(D), p=new Float32Array(C), grad=new Float32Array(D);
    function forward(x){
      const scale=1/Math.sqrt(x.length);
      h.fill(0);
      for (const k of x) for (let d=0;d<D;d++) h[d]+=embeddings[k*D+d];
      for (let d=0;d<D;d++) h[d]=Math.tanh(h[d]*scale);
      let max=-Infinity;
      for (let c=0;c<C;c++){
        let sum=0;
        for (let d=0;d<D;d++) sum+=W[c*D+d]*h[d];
        p[c]=sum;
        max=Math.max(max,sum);
      }
      let Z=0;
      for (let c=0;c<C;c++) Z+=p[c]=Math.exp(p[c]-max);
      for (let c=0;c<C;c++) p[c]/=Z;
    }
    // Fixed-seed, shuffled SGD for a reproducible, small local model.
    for(let epoch=0;epoch<14;epoch++){
      const rate=.28-.009*epoch;
      for(let n=samples.length;n>0;n--){
        const swap=Math.floor(random()*n);
        [samples[swap],samples[n-1]]=[samples[n-1],samples[swap]];
        const {x,category}=samples[n-1];
        forward(x);
        grad.fill(0);
        for(let c=0;c<C;c++){
          const delta=rate*((c===category?1:0)-p[c]);
          for(let d=0;d<D;d++){
            const i=c*D+d;
            grad[d]+=W[i]*delta;
            W[i]+=delta*h[d];
          }
        }
        const scale=1/Math.sqrt(x.length);
        for(const k of x) for(let d=0;d<D;d++) embeddings[k*D+d]+=scale*grad[d]*(1-h[d]*h[d]);
      }
    }

    const encode=(x,r)=>Array.from(x,v=>(Math.max(-15,Math.min(15,Math.round(v*r)))+15).toString(32)).join('');
    const weights=encode(embeddings,10)+encode(W,4);
    let checksum=2166136261;
    for(const char of weights)checksum=Math.imul(checksum^char.charCodeAt(0),16777619)>>>0;
    return {checksum,weights};
  }

test('pretrained bilingual projection reproduces from published data and seed',()=>{
  const model=semanticEngine.load();
  assert.equal(model.classes,38);
  assert.equal(model.examples,471);
  assert.equal(train().checksum,semanticEngine.signature);
  assert.equal(model.embed('Kubernetes').id,model.embed('مهندسی قابلیت اطمینان').id);
  assert.notEqual(model.embed('Kubernetes').id,model.embed('طراحی گرافیک').id);
  assert.equal(model.embed('xyzxyzxyz'),null);
  assert.equal(model.embed('Excel'),null);
});

// Frozen, synthetic tie-breaking exercise, not a real-world success rate.
// Every full profile sentence and the target posting's evidence phrase
// are held out. Vocabulary may overlap training. Correct position cycles
// 2, 3, 1 so neither sorter benefits from first-item placement.
const holdout=[
  ["مهندس محصول","با React ویجت سفارش را ساختم","browser UI with angular","service mesh","طراحی پوسته تصویری"],
  ["Software Engineer","Delivered Android builds with Kotlin for couriers","ساخت اپ اندروید","ارزیابی شبکه ابری","database migration"],
  ["Software Engineer","کتابخانه‌های پرداخت را با Laravel توسعه دادم","backend API integrations","ساخت رابط گوشی اندروید","scrum delivery"],
  ["مهندس نرم‌افزار","Our platform uses Kubernetes for scaling","راه اندازی زیرساخت ابری با دوآپس","طراحی نرم افزار موبایل","نصب شبکه محلی"],
  ["Data Engineer","داشبورد عملکرد انبار را با Tableau ساختم","گزارش و تحلیل داده‌ها","ساخت انبار داده‌های توزیع شده","کشف مدل یادگیری عمیق"],
  ["مهندس نرم‌افزار","Developed an LLM for support tickets","پردازش متن با یادگیری ماشین","صنعت مالی و داده کاوی","تست پذیرش نرم افزار"],
  ["کارشناس داده","من با Spark جریان تراکنش را پردازش کردم","distributed pipeline ETL","medical imaging AI","داشبورد تحلیل داده فروش"],
  ["طراح دیجیتال","I built our app prototype in Figma","بررسی تجربه کاربران اپ","طراحی محتوای ویدیویی","گرافیک چاپی"],
  ["کارشناس طراحی","پوستر نمایشگاه را با Illustrator طراحی کردم","visual identity branding","کاربردپذیری محصول دیجیتال","front end application"],
  ["Marketing Specialist","برای وب‌سایت فروشگاه روی SEO کار کردم","تحقیق درباره کلمات کلیدی","مطالعه بازار سازمانی","تحلیل درآمد ماهانه"],
  ["Sales Associate","به مدت دو سال فروش حضوری داشتم","field representative at shops","phone sales outbound","اجرای کمپین دیجیتال"],
  ["کارشناس ارتباطات","I led customer support at a small shop","پاسخگویی و رسیدگی به شکایات","فروش عمده حضوری","مکاتبات داخلی سازمان"],
  ["حسابدار ارشد","برای شعبه‌ها محاسبات payroll انجام می‌دادم","تدوین فهرست حقوق و مزایا","محاسبات مالیاتی فصلی","تامین نقدینگی شرکت"],
  ["Finance Specialist","I prepared tax forms and VAT accounts","تهیه اظهارنامه مالیاتی","ارزش گذاری شرکت","ثبت اسناد پرداخت"],
  ["کارشناس مالی","هر ماه گزارش مالی شرکت را تنظیم کردم","corporate finance and budgeting","audit of annual returns","staff payroll"],
  ["کارشناس بازاریابی","I managed social media for two shops","تدوین محتوای رسانه اجتماعی","سئوی فنی سایت","مدیریت حساب مشتریان سازمانی"],
  ["مهندس تولید","با ابزار CNC برای کارگاه قطعات ساختم","industrial manufacturing and machining","ساخت مدارهای الکترونیکی","ارزیابی موجودی کالا"],
  ["پشتیبان عملیات","I maintained the network with Linux","system and network support","فروش و پشتیبانی مشتری","توزیع مرسوله شهری"]
];
test('compare baseline rank() with local model on bilingual shortlists',t=>{
  const original=jobs.slice(),training=new Set(semanticEngine.corpus.split(/[|\n]/).map(x=>x.toLowerCase()));
  const model=semanticEngine.load(),before=[],after=[];
  try{
    for(const [i,[title,cv,relevant,a,b]] of holdout.entries()){
      assert.equal(training.has(cv.toLowerCase()),false);
      assert.equal(training.has(relevant.toLowerCase()),false);
      const descriptions=[a,b];
      descriptions.splice((i+1)%3,0,relevant);
      jobs.splice(0,jobs.length,...descriptions.map((skill,index)=>({
        title,company:'Sample '+index,city:'تهران',skills:[skill],
        skillEvidence:[{skill,kind:'mentioned'}]
      })));
      const baseline=rank(cv,title);
      assert.equal(baseline.length,3);
      const reranked=semanticEngine.order(baseline,analyzeProfile(cv),model);
      const position=arr=>arr.findIndex(r=>r.j.skills[0]===relevant)+1;
      before.push(position(baseline));after.push(position(reranked));
      assert.deepEqual(new Set(reranked.map(r=>r.j)),new Set(baseline.map(r=>r.j)));
      assert.ok(reranked.every(r=>baseline.find(b=>b.j===r.j).score===r.score));
    }
  }finally{jobs.splice(0,jobs.length,...original)}
  const top1=a=>a.filter(i=>i===1).length;
  const mrr=a=>a.reduce((sum,i)=>sum+1/i,0)/a.length;
  t.diagnostic('Top-1 '+top1(before)+' -> '+top1(after)+' of '+after.length+', MRR '+mrr(before).toFixed(3)+' -> '+mrr(after).toFixed(3));
  assert.ok(top1(after)>top1(before));
  assert.ok(mrr(after)>mrr(before));
});

const makeRow=(skill,score=100,opts={})=>({
  score,role:{direct:true},j:{title:'Software Engineer',skillEvidence:[{skill,kind:'mentioned'}],
    city:'تهران',workMode:'remote',remote:true},...opts
});
const model=semanticEngine.load();
const profile={skills:['Kotlin']};
const order=(rows,p=profile)=>semanticEngine.order(rows,p,model);

test('local relatedness changes near ties with a reason but never invents a hit',()=>{
  const rows=[makeRow('Docker'),makeRow('Android',99)];
  const initial=JSON.stringify(rows);
  const result=order(rows);
  assert.equal(result[0].j,rows[1].j);
  assert.match(result[0].aiReason,/موبایل/);
  assert.equal(result[0].score,99);
  assert.equal(result[0].hit,undefined);
  assert.equal(JSON.stringify(rows),initial);
  assert.equal(order([makeRow('Docker',109),rows[1]])[0].score,109);
});
test('negative, learning, goal-only and out-of-vocabulary inputs abstain',()=>{
  const rows=[makeRow('Docker'),makeRow('Android')];
  for(const p of [
    {role:'Kotlin developer',skills:[]},
    {skills:['Kotlin'],learning:['Kotlin']},
    {skills:['Kotlin'],negated:['Kotlin']},
    {skills:['Kotlin'],negated:['Android']},
    {skills:['Kotlin'],goals:['Kotlin']},
    {skills:['در حال یادگیری اندروید']},{skills:['no experience in Kotlin']},
    {skills:['Excel','z7qrs']},null,
    analyzeProfile('هدف شغلی توسعه اندروید'),
    analyzeProfile('I have no experience in Kotlin'),
    analyzeProfile('در حال یادگیری اندروید هستم')
  ]){
    assert.deepEqual(order(rows,p),rows);
  }
});
test('do not turn a mismatch, requirement gap or failed validation into support',()=>{
  for(const guard of [
    {reqGap:['Java']},{short:true},{mismatch:true},{conflicts:['Android']},
    {unmet:['محل کار']},{role:{direct:false}}
  ]){
    const rows=[makeRow('Docker'),makeRow('Android',100,guard)];
    assert.deepEqual(order(rows),rows);
  }
  for(const flag of [{stale:true},{closed:true},{expired:true},{validated:false}]){
    const rows=[makeRow('Docker'),makeRow('Android')];
    Object.assign(rows[1].j,flag);
    assert.deepEqual(order(rows),rows);
  }
});
test('the real matcher owns city, salary and remote-only eligibility',()=>{
  const save=jobs.slice(),title='Software Engineer';
  const salary={currency:'IRT',min:30_000_000,max:40_000_000,period:'month'};
  try{
    jobs.splice(0,jobs.length,...[
      {city:'مشهد',workMode:'remote'},{city:'تهران',workMode:'onsite'},
      {city:'تهران',workMode:'remote',compensation:null},{city:'تهران',workMode:'remote'}
    ].map((fields,index)=>({title,company:'Test '+index,compensation:salary,remote:fields.workMode==='remote',skills:['Android'],...fields})));
    const filtered=filterJobs(rank('Kotlin',title,{remoteOnly:true,city:'تهران',minSalary:25_000_000}),'تهران',true);
    assert.equal(filtered.length,1);
    assert.equal(order(filtered)[0].j,jobs[3]);
    assert.equal(order(filtered).length,1);
  }finally{jobs.splice(0,jobs.length,...save)}
});
test('model or input failure preserves the base shortlist',()=>{
  const rows=[makeRow('Docker'),makeRow('Android')];
  assert.equal(semanticEngine.order(rows,profile,{embed(){throw Error('test')}}),rows);
  assert.equal(semanticEngine.order(rows,{},null),rows);
  assert.deepEqual(order([]),[]);
});
test('the local control is reversible and a failed model load does not disable matching',()=>{
  function mount(options={}){
    const container={
      ownerDocument:{createElement:()=>({style:{},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn}})},
      replaceChildren(...children){this.children=children}
    };
    let redraws=0;
    const ui=createAI({container,getProfile:()=>profile,onChange:()=>redraws++,...options});
    const [,button,status]=container.children;
    return {ui,button,status,count:()=>redraws};
  }
  const rows=[makeRow('Docker'),makeRow('Android')];
  const {ui,button,status,count}=mount();
  assert.equal(button['aria-pressed'],'false');
  assert.equal(ui.rerank(rows),rows);
  button.click();
  assert.equal(button['aria-pressed'],'true');
  assert.equal(ui.rerank(rows)[0].j,rows[1].j);
  ui.refresh();
  assert.match(status.textContent,/جابه‌جا/);
  button.click();
  assert.equal(ui.rerank(rows),rows);
  assert.equal(count(),2);
  ui.reset();
  assert.equal(button['aria-pressed'],'false');
  const active=mount({defaultOn:true});
  assert.equal(active.button['aria-pressed'],'true');
  assert.equal(active.ui.rerank(rows)[0].j,rows[1].j);
  active.ui.reset();
  assert.equal(active.button['aria-pressed'],'true');
  active.button.click();active.ui.reset();
  assert.equal(active.button['aria-pressed'],'false');
  assert.equal(active.ui.rerank(rows),rows);
  const unavailable=mount({defaultOn:true,loadModel:()=>{throw Error('test')}});
  assert.equal(unavailable.button['aria-pressed'],'false');
  assert.equal(unavailable.ui.rerank(rows),rows);
  const broken=mount({loadModel:()=>{throw Error('test')}});
  broken.button.click();
  assert.equal(broken.button['aria-pressed'],'false');
  assert.equal(broken.ui.rerank(rows),rows);
  assert.match(broken.status.textContent,/ترتیب پایه/);
});

test('protect direct technical titles, executive boundaries and position stability',()=>{
  const base=makeRow('unknown');
  base.j.title='Python backend';
  const rows=[base,makeRow('Node.js',99)];
  const p={skills:['Python','Django']};
  assert.equal(order(rows,p)[0].j,base.j);
  base.j.title='بک اند با پایتون';
  assert.equal(order(rows,p)[0].j,base.j);
  const exec=makeRow('Android');
  exec.j.title='Chief Technology Officer';
  assert.deepEqual(order([exec]),[exec]);
  const long=Array.from({length:20},(_,i)=>makeRow(i<10?'Linux':'Android'));
  assert.ok(order(long).every((row,i)=>Math.abs(i-long.findIndex(old=>old.j===row.j))<=2));
});
