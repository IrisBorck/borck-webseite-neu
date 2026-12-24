import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {publicOrigin} from '../../src/data/site.mjs';
import {guestSimulation,cutover,recoverGuests} from '../../server/booking/guest-runtime.mjs';
import {smtpSender,processMail} from '../../server/booking/guest-delivery.mjs';
import {trip,submit} from './fixtures-714.mjs';
import {createAvailabilityServer} from '../../server/http.mjs';

test('Guest and mail gates are closed by default, fake configuration does not approve the preview',()=>{
 assert.deepEqual(cutover({}),{});
 for(const value of ['saphir','saphir,rubin','none','saphir,saphir']){
  assert.throws(()=>cutover({AQUAMARIN_GUEST_APARTMENTS:value}));
 }
 assert.throws(()=>smtpSender({}));
});
test('SMTP identity is bound to the approved sender and cannot run in a simulation',async()=>{
 const send=smtpSender({AQUAMARIN_MAIL_FROM:'haus@example.invalid',AQUAMARIN_MAIL_PASSWORD:'synthetic',
  AQUAMARIN_MAIL_RELEASE:'confirmed',BOOKING_MODE:'live'});
 assert.equal(send.from,'haus@example.invalid');
 assert.ok(Object.isFrozen(send));
 await assert.rejects(processMail({provider:{mode:'simulation'},send,approved:true}),/mail_not_approved/);
 await assert.rejects(processMail({provider:{mode:'other'},send,approved:true}),/mail_not_approved/);
});
test('SMTP adapter uses a single recipient and message with text, HTML, PDF. No connection.',()=>{
 const code=`
import runpy
module = runpy.run_path('server/booking/send-confirmation.py')
calls = []
class Fake:
    def __init__(self,*args,**kwargs): pass
    def login(self,*args): pass
    def close(self): pass
    def send_message(self,msg,from_addr,to_addrs):
        assert to_addrs == ['gast@example.invalid']
        assert not msg['CC'] and not msg['Bcc']
        assert msg.get_body(('plain',)) and msg.get_body(('html',))
        assert list(msg.iter_attachments())[0].get_content_type() == 'application/pdf'
        calls.append(msg['Message-ID'])
        return {}
data = dict(to='gast@example.invalid',subject='Muster',text='Text',html='<p>Text</p>',password='',pdf='JVBERi0=',reference='a'*64)
data['from']='haus@example.invalid'
module['deliver'](data,Fake)
assert calls==['<'+'a'*64+'@example.invalid>']
for bad in ['a@b.invalid,mail@example.invalid','Name <a@b.invalid>', 'a@b.invalid\\r\\nBcc: other@example.invalid']:
    data['to']=bad
    try: module['deliver'](data,Fake)
    except ValueError: pass
    else: raise AssertionError()
assert len(calls)==1`;
 execFileSync('python3',['-I','-B','-c',code]);
});

test('Guest HTTP with PGlite: ownership, invalidated offers, idempotency, confirmation and outbox',async()=>{
 const sent=[];
 const r=await guestSimulation({apartments:['saphir','rubin','opal'],origin:publicOrigin,
   clock:()=>new Date('2026-12-23T09:00:00Z'),send:async m=>{sent.push(m);return {accepted:true};}});
 r.server.listen(0,'127.0.0.1');await once(r.server,'listening');
 const url='http://127.0.0.1:'+r.server.address().port;
 const call=(route,data,cookie='',headers={})=>new Promise((resolve,reject)=>{
  const req=request(url+route,{method:data?'POST':'GET',
   headers:{origin:publicOrigin,host:new URL(publicOrigin).host,'content-type':'application/json','x-aquamarin-request':'booking',cookie,...headers}},
   res=>{const out=[];res.on('data',v=>out.push(v));res.on('end',()=>resolve(new Response(Buffer.concat(out),{status:res.statusCode,headers:res.headers})));});
  req.on('error',reject);req.end(data?JSON.stringify(data):undefined);
 });
 const path='/buchung/';
 const session=async()=>{
  const res=await call(path+'session',{});
  assert.equal(res.status,200);assert.deepEqual(await res.json(),{simulation:true});
  const c=res.headers.get('set-cookie');
  assert.match(c,/^__Host-aq-stay=.+; Path=\/; HttpOnly; SameSite=Strict; Max-Age=28800; Secure$/);
  return c.split(';')[0];
 };
 try{
  assert.equal((await call('/pilot/manage/')).status,404);
  assert.equal((await call(path+'session',{},'',{origin:'https://example.invalid'})).status,403);
  assert.equal((await call(path+'quotes',trip())).status,403);
  const own=await session(),other=await session();
  const post=async(route,body,code=200,cookie=own)=>{
   const response=await call(path+route,body,cookie);
   const payload=await response.json();
   assert.equal(response.status,code,route+' '+payload.error+' '+response.status);
   return payload;
  };
  await post('quotes',trip('topas'),403);
  const first=await post('quotes',trip('rubin'));
  const book=q=>{const b=submit(q);b.guest.lead.phone='+49 0000 00000';return b;};
  await post('bookings',book(first),404,other);
  const q=await post('quotes',trip());
  assert.equal((await post('bookings',book(first),409)).error,'quote_expired');
  assert.equal(r.provider.calls,0);
  await post('invalidate',{quoteId:q.id});
  assert.equal((await post('bookings',book(q),409)).error,'quote_expired');
  r.policies.opal='separate';
  const current=await post('quotes',trip('opal'));
  assert.ok(!JSON.stringify(current).includes('providerId'));
  const b=book(current);
  const [a,d]=await Promise.all([post('bookings',b),post('bookings',b)]);
  assert.equal(a.reference,d.reference);assert.equal(r.provider.calls,1);
  const lookup={quoteId:b.quoteId,key:b.key};
  await post('status',lookup,404,other);
  const confirmed=await post('status',lookup);
  assert.equal(confirmed.state,'confirmed');
  assert.deepEqual(Object.keys(confirmed).sort(),['reason','reference','state']);
  assert.deepEqual(await r.flush(),['accepted']);
  assert.deepEqual(await r.flush(),[]);
  assert.equal(sent.length,1);assert.equal(sent[0].to,b.guest.lead.email);
  assert.match(sent[0].html,/Dein Online-Check-in/);
  assert.doesNotMatch(sent[0].html,/href=|login\.smoobu/);
  const ref=path+'confirmed/'+confirmed.reference;
  for(const suffix of ['','.pdf','-druck.pdf']){
   assert.equal((await call(ref+suffix,null,other)).status,404);
   const result=await call(ref+suffix,null,own);
   assert.equal(result.status,200);
   assert.match(result.headers.get('cache-control'),/no-store/);
   if(suffix)assert.equal(Buffer.from(await result.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
   else {
    const page=await result.text();
    assert.match(page,/Apartment Opal/);
    assert.doesNotMatch(page,/Etwa eine Woche vor|Nächste Zahlung|Bereits bezahlt/);
   }
  }
  assert.equal((await call(ref+'?a=2',null,own)).status,404);
  await r.db.exec("UPDATE aq_guest_sessions SET expires_at=now()-interval '1 second'");
  assert.equal((await call(ref,null,own)).status,403);
 }finally{r.server.close();await r.db.close();}
});

test('Public domain allowed without statistics, unrelated origin denied',async()=>{
 const s=createAvailabilityServer({});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 try{
  for(const path of ['/calendar','/availability']){
   const get=origin=>fetch('http://127.0.0.1:'+s.address().port+path,{headers:{origin}});
   const allowed=await get(publicOrigin);
   assert.equal(allowed.status,400);
   assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),publicOrigin);
   assert.equal((await get('https://unrelated.invalid')).status,403);
  }
 }finally{s.close();}
});

test('One verifier across worker, guest and operator. Bounded recovery when the guest has left',async t=>{
 const r=await guestSimulation({apartments:['saphir','opal'],origin:publicOrigin,clock:()=>new Date('2026-12-23T09:00:00Z')});
 t.after(()=>r.db.close());
 const {service,provider,store,db}=r;
 const {registerGuestMail}=await import('../../server/booking/guest-mail.mjs');
 const {BookingService}=await import('../../server/booking/service.mjs');
 const owner='synthetic';
 await db.query("INSERT INTO aq_guest_sessions(token_hash,expires_at) VALUES($1,now()+interval '1 hour')",[owner]);
 const start=async (id,fault)=>{
  const q=await service.offer(trip(id),owner);
  await registerGuestMail(db,q.id,{sample:true,mode:'link'});
  await db.query('UPDATE aq_guest_sessions SET active_guest_quote=$1',[q.id]);
  provider.fault=fault;
  const b=submit(q);b.guest.lead.phone='00000000';
  const attempt=await service.submit(b);
  assert.equal(attempt.state,'uncertain');
  return attempt;
 };
 const lost=await start('saphir','after_create');
 // New quote in the same session, even for a different unit, must not dispatch.
 await assert.rejects(start('opal','before_create'),{code:'previous_booking_pending'});
 assert.equal(provider.calls,1);
 assert.equal(await recoverGuests(r),'idle');
 const advance=async()=>{
  await db.exec("UPDATE aq_bookings SET updated_at=now()-interval '35 seconds'; UPDATE aq_guest_mail_quotes SET last_read=now()-interval '35 seconds'");
 };
 await advance();
 const original=provider.find.bind(provider);
 const gate=Promise.withResolvers(),entered=Promise.withResolvers();
 provider.find=async b=>{entered.resolve();await gate.promise;return original(b);};
 const recovering=recoverGuests(r);
 await Promise.race([entered.promise,recovering.then(()=>assert.fail('search never started'))]);
 try{
  await assert.rejects(service.reconcile(lost.id),{code:'busy'});
  await assert.rejects(new BookingService({store,provider}).recheckReview(lost.id),{code:'busy'});
  assert.equal(await recoverGuests(r),'idle');
  assert.deepEqual(await r.flush(),[]);
 }finally{gate.resolve();}
 assert.equal(await recovering,'confirmed');
 assert.deepEqual(await r.flush(),['accepted']);
 assert.equal(provider.calls,1);
 const absent=await start('opal','before_create');
 for(let i=0;i<3;i++){await advance();assert.equal(await recoverGuests(r),'uncertain');}
 await advance();
 assert.equal(await recoverGuests(r),'idle');
 assert.equal((await store.get(absent.id)).state,'uncertain');
 assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[absent.id])).rows.length,7);
 assert.deepEqual(await r.flush(),[]);
 assert.equal(provider.calls,2);
});
test('Stale upstream responses cannot supply an offer, a reservation or a check-in link',async()=>{
 const {SmoobuProvider}=await import('../../server/booking/provider.mjs');
 let count=0;
 const provider=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async(url,params)=>{
  if(params.cache==='no-store'&&params.redirect==='error')count++;
  return new Response('{}',{headers:{Age:'1'}});
 });
 for(const path of ['/booking/checkApartmentAvailability','/api/reservations/123','/api/reservations/123/placeholders']){
  await assert.rejects(provider.call(path.startsWith('/api')?'GET':'POST',path),{code:'provider_error'});
 }
 assert.equal(count,3);
});
