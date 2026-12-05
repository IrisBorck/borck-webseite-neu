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
