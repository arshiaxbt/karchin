import test from 'node:test'
import assert from 'node:assert/strict'
import { outreachAction, outreachDates, outreachAddress, outreachURL, outreachReply, createOutreach } from '../web/outreach.js'

test('an explicit single address is required and never sent to Gmail in a URL',()=>{
  const address='user+jobs@example.org'
  assert.equal(outreachAddress(address),address)
  assert.equal(outreachURL('mailto',address),'mailto:user%2Bjobs@example.org')
  assert.equal(outreachURL('gmail',address),'https://mail.google.com/mail/?view=cm&fs=1')
  assert.equal(outreachURL('other',address),'')
  for(const value of ['', 'a@local', 'x..x@example.org','a@bad-.org','a@.example.org',
    'a@example.org,foo@example.org','a@example.org;foo@example.org','a@example.org\r\nbcc:foo@example.org',
    'a@example.org?cc=foo','a@example.org&bcc=foo','a%0abcc@example.org','a@example.org\n',
    'a\u202e@example.org','a@example.org#x','Name <a@example.org>', 'a'.repeat(65)+'@example.org']){
    assert.equal(outreachURL('mailto',value),'')
    assert.equal(outreachURL('gmail',value),'')
  }
})

test('English and Persian reply hints are local, conservative and ignore quoted mail',()=>{
  const cases={
    automatic:['Automatic reply: invite to interview','I am out of office','پاسخ خودکار به دعوت مصاحبه','رزومه شما دریافت شد'],
    negative:['Unfortunately we will not be moving forward.','We are unable to schedule an interview.','We decided to proceed with another candidate.','امکان ادامه همکاری وجود ندارد.','رزومه شما مورد تأیید قرار نگرفت','برای مصاحبه دعوت نمی‌شوید'],
    interview:['Please schedule an interview.','Are you available for a call?','برای تعیین زمان مصاحبه تماس بگیرید','برای مصاحبه دعوت می‌شوید'],
    positive:['We would like to move forward.','Please share your portfolio.','نمونه کارتان را ارسال کنید','درخواست شما تأیید شد.'],
    unknown:['','Thanks.\n> please schedule an interview','سلام\nاز: نمونه\nرزومه شما دریافت شد','فعلاً بررسی می‌کنیم.']
  }
  for(const [expected,examples] of Object.entries(cases)){
    for(const value of examples)assert.equal(outreachReply(value),expected,value)
  }
})

test('calendar day offsets survive leap years and year boundaries',()=>{
  assert.deepEqual(outreachDates('2024-02-25'),['2024-02-29','2024-03-04'])
  assert.deepEqual(outreachDates('2026-12-29'),['2027-01-02','2027-01-06'])
  assert.deepEqual(outreachDates('2026-02-29'),[])
})

test('only a confirmed send starts two deadlines and a response stops both',()=>{
  const before={stage:0,dates:[],note:'fixture'}
  const sent=outreachAction(before,'sent','2026-12-01')
  assert.equal(before.dates.length,0)
  assert.equal(sent.stage,2)
  assert.equal(sent.dates[2],'2026-12-01')
  assert.equal(sent.follow,'2026-12-05')
  assert.equal(sent.nextFollow,'2026-12-09')
  assert.equal(outreachAction(sent,'sent','2026-12-03'),null)
  assert.equal(outreachAction(sent,'done','2026-12-04'),null)
  const first=outreachAction(sent,'done','2026-12-05')
  assert.equal(first.follow,sent.nextFollow)
  assert.equal(outreachAction(first,'done','2026-12-09').follow,'')
  assert.equal(outreachAction(sent,'stop','2026-12-03').nextFollow,'')
  const reply=outreachAction(sent,'reply','2026-12-03')
  assert.equal(reply.stage,6)
  assert.equal(reply.dates[3],undefined)
  assert.equal(reply.note,'fixture')
  assert.equal(reply.follow,'')
  assert.equal(reply.nextFollow,'')
  for(const stage of [3,4,5,6,7]){
    for(const action of ['reply','sent','done'])assert.equal(outreachAction({...reply,stage},action,'2026-12-12'),null)
  }
})

// Lightweight DOM double. Never opens a browser, reads mail, or uses a network.
test('review, edit, cancel, analysis and undo only pass coded actions to tracking',()=>{
  const elements=[],actions=[]
  function el(){const e={value:'',checked:false,append(){},focus(){},setAttribute(){},removeAttribute(){},addEventListener(name,fn){this['on'+name]=fn}};elements.push(e);return e}
  const input=()=>{const e=el();return {e,wrap:el(),get:()=>e.value.trim()}}
  const btn=(_,fn)=>{const e=el();e.onclick=fn;return e}
  const letter=input();letter.e.value='synthetic body'
  const ui=createOutreach({el,box:el,row:el,p:el,input,btn,select:input,copy:el,letter,
    apply(...args){actions.push(args);return true},canSend:()=>true,canReply:()=>true})
  const get=id=>elements.find(e=>e.id==='kc-'+id)
  const click=id=>get(id).onclick()
  const review=()=>{get('email-review').checked=true;get('email-review').onchange()}
  get('email-to').value='user@example.org'
  review()
  letter.e.value='changed'
  get('email-sent').checked=true
  click('confirm-sent')
  assert.deepEqual(actions,[])
  review();click('confirm-sent')
  assert.deepEqual(actions,[])
  get('email-sent').checked=true;click('confirm-sent')
  assert.equal(get('email-to').value,'')
  get('reply-text').value='Please schedule an interview.'
  click('analyze-reply')
  assert.equal(get('reply-kind').value,'interview')
  assert.deepEqual(actions,[['sent']])
  get('reply-text').oninput();click('confirm-reply')
  assert.deepEqual(actions,[['sent']])
  click('analyze-reply');click('confirm-reply')
  assert.equal(get('reply-text').value,'')
  click('undo-outreach')
  assert.deepEqual(actions,[['sent'],['reply'],['undo']])
  get('email-to').value='user@example.org';get('reply-text').value='sample'
  ui.clear()
  assert.equal(get('reply-text').value,'')
  assert.equal(get('email-to').value,'')
})
