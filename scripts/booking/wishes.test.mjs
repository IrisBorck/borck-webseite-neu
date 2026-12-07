import test from 'node:test';
import assert from 'node:assert/strict';
import {wishes} from '../../server/wishes/service.mjs';
import {runtime} from '../../server/booking/runtime.mjs';

test('Reisewunsch: Einwilligung, vollständige Reisegruppe, Bestätigung, Widerruf, Ablauf und einmalige simulierte Nachricht',async t=>{
 const r=await runtime({});t.after(r.close);
 let now=new Date('2026-12-05T12:00Z'),status='restriction';
 const input={email:'gast@example.invalid',consent:true,apartment:'topas',
  journey:{arrival:'2026-12-14',departure:'2026-12-21',adults16:3,children3to15:2,infants2:1}};
 const w=wishes({store:r.store,clock:()=>now,bookingUrl:id=>'https://example.invalid/apartments/'+id+'/',
  lookup:async(id,j)=>{assert.equal(id,'topas');assert.equal(j.guests,5);assert.equal(j.infants2,1);
   assert.equal(j.departure,input.journey.departure);if(status==='error')throw Error();return {status,currency:'EUR',baseCents:85000};}});
 await assert.rejects(w.request(input,'a'),/wish_not_occupied/);
 status='unavailable';
 await assert.rejects(w.request({...input,consent:false},'a'));
 await assert.rejects(w.request({...input,email:'invalid'},'a'));
 await Promise.all([w.request(input,'a'),w.request(input,'a')]);
 assert.equal((await w.inbox('a')).length,1);assert.deepEqual(await w.inbox('b'),[]);
 const first=(await w.inbox('a'))[0].message;
 status='available';await w.check();assert.equal((await w.inbox('a'))[0].kind,'confirm');
 await w.act('confirm',first.confirm);await assert.rejects(w.act('confirm',first.confirm));
 assert.equal((await w.overview())[0].confirmed,true);
 for(status of ['minimum_stay','unknown','error','restriction','unavailable']){await w.check();assert.equal((await w.inbox('a'))[0].kind,'confirm');}
 status='available';await Promise.all([w.check(),w.check()]);
 const messages=await w.inbox('a');assert.equal(messages.length,1);assert.equal(messages[0].kind,'available');
 assert.match(messages[0].message.link,/apartments\/topas\//);assert.match(messages[0].message.link,/infants2=1/);
 assert.deepEqual(await w.overview(),[]);
 now=new Date(+now+86400001);await w.check();assert.deepEqual(await w.inbox('a'),[]);
 status='unavailable';await w.request(input,'a');await w.act('cancel',(await w.inbox('a'))[0].message.cancel);
 assert.deepEqual(await w.inbox('a'),[]);await w.request(input,'a');
 now=new Date(+now+86400001);await w.check();assert.deepEqual(await w.overview(),[]);
});

test('Versandweg mit isolierter Testzustellung, Bestätigungslink, Buchungslink, Verzicht auf Wiederholung nach unklarer Übergabe',async t=>{
 const {dispatch}=await import('../../server/wishes/mail.mjs');
 const {wishServer}=await import('../../server/wishes/http.mjs');
 const r=await runtime({});t.after(r.close);
 const origin='https://example.invalid',clock=()=>new Date('2026-12-05T12:00Z');
 let status='unavailable';const lookup=async()=>({status,currency:'EUR',baseCents:87500});
 const api=wishes({store:r.store,clock,lookup,externalMail:true,bookingUrl:id=>origin+'/apartments/'+id+'/'});
 const server=wishServer(api,origin);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const addr='http://127.0.0.1:'+server.address().port+'/reisewunsch/';
 const post=(path,input,site=origin)=>fetch(addr+path,{method:'POST',headers:{origin:site,'content-type':'application/json'},body:JSON.stringify(input)});
 const selection={apartment:'saphir',journey:{arrival:'2026-12-14',departure:'2026-12-21',adults16:3,children3to15:0,infants2:0},consent:true,email:'gast@example.invalid'};
 assert.equal((await post('request',selection,'https://other.invalid')).status,403);
 assert.equal((await post('request',selection)).status,200);
 assert.equal((await post('request',selection)).status,200);
 const log=[];let send=async msg=>log.push(msg);
 const run=()=>dispatch({store:r.store,clock,origin,lookup,send});
 await run();assert.equal(log.length,1);
 const token=log[0].body.match(/#confirm=([a-f0-9]{64})/)[1];
 assert.equal((await fetch(addr+'aktion')).status,200);assert.equal((await api.overview())[0].confirmed,false);
 assert.equal((await post('confirm',{token})).status,200);
 status='available';await api.check();
 status='restriction';await run();assert.equal(log.length,1);
 status='available';await Promise.all([run(),run()]);assert.equal(log.length,2);
 assert.match(log[1].body,/apartments\/saphir\/\?arrival=2026-12-14/);assert.deepEqual(await api.overview(),[]);
 status='unavailable';await post('request',selection);
 let calls=0;send=async()=>{calls++;throw Error('unklare SMTP-Quittung');};
 await run();await run();assert.equal(calls,1);
 assert.equal((await r.db.query('SELECT state FROM aq_wish_delivery')).rows[0].state,'uncertain');
});
