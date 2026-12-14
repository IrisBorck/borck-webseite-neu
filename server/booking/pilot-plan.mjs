// Offline rehearsal only. No router, credentials, provider or dispatch capability.
// Provision once in a separate empty database, never in the application migrations.
import {validDate} from '../../src/lib/travel-search.mjs';
import {arrivalStatus} from '../../src/lib/booking-window.mjs';
import {apartmentBooking} from '../../src/data/booking-policy.mjs';
import {assignedUnit,exactKeys,requireThat} from './domain.mjs';

export const rehearsalSchema=`
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
            WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname <> 'information_schema'
            AND c.relkind IN ('r','p','f')) THEN
  RAISE EXCEPTION 'empty rehearsal database required';
 END IF;
END $$;
CREATE TABLE public.aq_714_rehearsal (
 singleton boolean PRIMARY KEY CHECK(singleton),
 marker uuid NOT NULL UNIQUE, quote_id uuid NOT NULL UNIQUE,
 consumed_at timestamptz NOT NULL, plan jsonb NOT NULL
);`;

const uuid=value=>typeof value==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
export function validatePlan(plan,quote,now){
 exactKeys(plan,['marker','quoteId','apartment','providerId','arrival','departure','adults','start','end']);
 const {marker,quoteId,apartment,providerId,arrival,departure,adults,start,end}=plan;
 const unit=apartmentBooking.saphir;
 requireThat(uuid(marker)&&uuid(quoteId)&&marker!==quoteId&&quoteId===quote?.id,'invalid_test_identity');
 requireThat(apartment===unit.id&&providerId===unit.providerId,'invalid_apartment');
 requireThat(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start<=+now&&+now<end&&
  end-start<=600000&&Date.parse(quote.createdAt)<=+now&&+now<Date.parse(quote.expiresAt),'test_window_closed');
 requireThat(validDate(arrival)&&validDate(departure)&&arrival<departure&&arrivalStatus(arrival,now)==='regular','invalid_test_dates');
 const s=quote.selection;
 requireThat(assignedUnit(s)===unit&&s.providerId===providerId&&s.arrival===arrival&&s.departure===departure&&
  Number.isSafeInteger(adults)&&adults>=1&&adults<=unit.guests&&s.adults16===adults&&
  s.guests===adults&&s.totalPeople===adults&&s.children3to15===0&&s.infants2===0&&s.children15===0,'outside_test_scope');
}
export async function rehearseOnce(db,plan,quote,now=new Date()){
 validatePlan(plan,quote,now);
 const {marker,quoteId}=plan;
 // Commit the single slot before any hypothetical dispatch. Never release on timeout.
 const {rowCount}=await db.query(`INSERT INTO public.aq_714_rehearsal
  SELECT true,$1,$2,$3,$4 WHERE to_regclass('public.aq_bookings') IS NULL
  ON CONFLICT DO NOTHING`,[marker,quoteId,now,plan]);
 requireThat(rowCount===1,'test_slot_unavailable',409);
 return {label:'AQUAMARIN-TEST-'+marker,writeEnabled:false};
}
