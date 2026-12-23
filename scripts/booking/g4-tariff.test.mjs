import test from 'node:test';
import assert from 'node:assert/strict';
import {guestTariffThrough} from '../../server/booking/guest-service.mjs';
import {priceSnapshot} from '../../server/booking/domain.mjs';
import {guestSelection} from '../../server/booking/direct.mjs';
import {trip} from './fixtures-714.mjs';

test('7.14-G.4 tariff cutoff is inclusive, bounded and may be tightened',()=>{
 assert.equal(guestTariffThrough({}),'2027-12-31');
 for(const date of ['2026-12-31','2027-01-01','2027-12-31']){
  assert.equal(guestTariffThrough({AQUAMARIN_TARIFF_THROUGH:date}),date);
 }
 for(const date of [null,'','2027-02-29','2028-01-01','2027-13-01','invalid']){
  assert.equal(guestTariffThrough({AQUAMARIN_TARIFF_THROUGH:date}),null);
 }
});

test('7.14-G.4 tax evidence belongs to the quoted price, without medical information',()=>{
 const now=new Date('2026-12-23T12:00Z');
 const selection=guestSelection({...trip('topas'),arrival:'2026-12-31',departure:'2027-01-02',categories:['reduced','exempt']},now,'simulation');
 const price=priceSnapshot(selection,46000,now);
 assert.deepEqual(price.taxTariffIds,['buesum-2026-01-01','buesum-2027-fortschreibung']);
 assert.equal(price.taxDays,3);
 assert.equal(price.lines.find(l=>l.key==='visitorTax').cents,840);
 assert.equal(price.totalCents,46000+8500+840);
 assert.doesNotMatch(JSON.stringify(price),/gdb80|blind-help|mobility|reduced|exempt/i);
});
