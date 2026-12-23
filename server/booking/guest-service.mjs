// Public checkout. The pilot and administrative routes keep their own gates.
// The caller supplies only the apartments released in the server configuration.
import {apartmentBooking} from '../../src/data/booking-policy.mjs';
import {taxThrough} from '../../src/data/visitor-tax.mjs';
import {validDate} from '../../src/lib/travel-search.mjs';
import {requireSharedBudget} from '../provider-budget.mjs';
import {guestSelection,termsVersion} from './direct.mjs';
import {assignedUnit,GUEST_RULE_VERSION,requireThat,reservationPayload} from './domain.mjs';
import {accommodationElements,comparePrices} from './price-readback.mjs';
import {SimulationProvider,SmoobuProvider} from './provider.mjs';
import {BookingService,NO_DISPATCH_CAPACITY} from './service.mjs';

// A site operator may restrict the last eligible departure. Extending the
// reviewed period requires a dated update of the central tariff schedule.
export function guestTariffThrough({AQUAMARIN_TARIFF_THROUGH: date = taxThrough}){
 return validDate(date) && date <= taxThrough ? date : null;
}

export class GuestSimulationProvider extends SimulationProvider {
 async availability(selection){
  const offer=await super.availability(selection);
  if(offer.status==='available'&&!offer.priceElements){
   offer.priceElements=[{type:'basePrice',amount:offer.baseCents/100,currencyCode:'EUR'}];
  }
  return offer;
 }
}

export class GuestService extends BookingService {
 #apartments;
 constructor({apartments=[],...options}){
  super(options);
  requireThat(Array.isArray(apartments)&&apartments.every(id=>typeof id==='string'&&Object.hasOwn(apartmentBooking,id)),
   'invalid_apartment');
  this.#apartments=new Set(apartments);
 }
 #enabled(selection){
  requireThat(this.#apartments.has(assignedUnit(selection).id),'apartment_disabled',403);
  const {provider,env}=this;
  requireThat(provider.mode===selection.guestMode,'invalid_mode',403);
  if(provider.mode==='simulation'){
   requireThat(provider instanceof GuestSimulationProvider&&!env.BOOKING_ENABLE_LIVE_WRITE,'simulation_required',403);
   return;
  }
  // An approved, deployed legal version and separate live release are both
  // essential. The preview version in source cannot enable a real dispatch.
  requireThat(provider.constructor===SmoobuProvider&&provider.env===env&&env.BOOKING_MODE==='live'&&
   env.BOOKING_ENABLE_LIVE_WRITE==='AQUAMARIN-DIRECT'&&env.BOOKING_APPROVED_TERMS===termsVersion&&
   !termsVersion.startsWith('vorschau-')&&provider.reservationChannelId>0,'direct_live_write_disabled',403);
  const until=guestTariffThrough(env);
  requireThat(until&&selection.departure<=until,'tax_unavailable',409);
  requireSharedBudget(env);
 }
 selectionForOffer(input){
  const selection=guestSelection(input,this.clock(),this.provider.mode);
  this.#enabled(selection);
  return selection;
 }
 checkQuote(quote){
  const {selection,price}=quote;
  requireThat(selection.guestMode===this.provider.mode&&selection.termsVersion===termsVersion&&
   price.ruleVersion===GUEST_RULE_VERSION&&selection.providerId===assignedUnit(selection).providerId,
   'invalid_guest_quote',409);
 }
 async checkedAvailability(selection,lane){
  const offer=await super.checkedAvailability(selection,lane);
  if(offer.status!=='available')return offer;
  const priceElements=accommodationElements(offer.priceElements,offer.baseCents,offer.discountCents,
   this.provider.mode==='live'?this.env.SMOOBU_PRICE_UNIT:'major');
  requireThat(priceElements&&Boolean(selection.discountCode)===Boolean(offer.discountCents),
   'price_elements_required',409);
  return {...offer,priceElements};
 }
 async authorize(quote){this.#enabled(quote.selection);}
 async writable(quote){this.#enabled(quote.selection);}
 async dispatch(booking,checkStarted){
  this.takeDispatchClaim(booking);
  const {provider,env}=this;
  const {quote}=booking;
  const payload=reservationPayload(booking);
  const finalCheck=()=>{
   this.checkQuote(quote);
   this.#enabled(quote.selection);
   requireThat(!booking.pilot_marker&&comparePrices(payload,payload)==='complete','price_elements_required',409);
   const now=this.clock().getTime();
   this.requireRegular(quote.selection.arrival);
   requireThat(Number.isFinite(checkStarted)&&now>=checkStarted&&now-checkStarted<10000&&
    now<Date.parse(quote.expiresAt),'preflight_stale',409);
  };
  if(provider.mode==='simulation'){
   finalCheck();
   return provider.create(booking);
  }
  // Only service.submit can reach this point through the guest HTTP route.
  // One attempt has been committed, including the locks for this apartment.
  // After admission, even a provider error remains uncertain. Never re-send.
  const budget=requireSharedBudget(env);
  let entered=false;
  try{
   return await budget.run('booking',async signal=>{
    entered=true;
    signal.throwIfAborted();
    finalCheck();
    const url=new URL('https://login.smoobu.com/api/reservations');
    const body=JSON.stringify(payload);
    const response=await provider.fetch(url,{method:'POST',headers:provider.headers('POST',url,body),
     redirect:'error',cache:'no-store',body,signal});
    budget.observe(response);
    if(!response.ok||Number(response.headers?.get?.('Age')??0)!==0){
     await response.body?.cancel();
     requireThat(false,'unknown_create_result',502);
    }
    return (await response.json()).id;
   });
  }catch(e){
   if(!entered&&e?.code==='provider_busy')return NO_DISPATCH_CAPACITY;
   throw e;
  }
 }
}
