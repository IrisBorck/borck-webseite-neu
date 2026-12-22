// Smoobu reservation amounts are major units. Compare cent-exact values, never
// allocate a lump sum to local services or interpret nested amounts twice.
function cents(n){
 if(typeof n!=='number'||!Number.isFinite(n))return null;
 const value=Math.round(n*100);
 return Number.isSafeInteger(value)&&Math.abs(value-n*100)<1e-6?value:null;
}
const types=new Set(['basePrice','additionalGuestFee','additionalChildFee','longStayDiscount','coupon','cleaningFee','addon']);
function normalize(rows){
 if(!Array.isArray(rows)||!rows.length)return null;
 const result=[],ids=new Set();
 for(const row of rows){
  const value=cents(row?.amount);
  if(value===null||!types.has(row.type)||row.currencyCode!=='EUR'||row.priceIncludedInId!=null||
    (row.quantity!=null&&(!Number.isSafeInteger(row.quantity)||row.quantity<1))||
    (row.type==='addon'&&!(typeof row.name==='string'&&row.name.trim()))||
    (row.id!=null&&ids.has(String(row.id))))return null;
  if(row.id!=null)ids.add(String(row.id));
  result.push([row.type,row.type==='addon'?row.name:'',row.quantity??1,value]);
 }
 return result;
}
export function openPayment(raw){
 return raw?.['price-paid']==='No'&&raw['prepayment-paid']==='No'&&
  [raw.priceStatus,raw.prepaymentStatus].every(x=>x===undefined||x===0);
}
export function comparePrices(raw,payload){
 if(!raw||[raw.currency,raw.currencyCode].some(v=>v!==undefined&&!['EUR','€'].includes(v))||
    cents(raw.price)===null||cents(raw.price)!==cents(payload.price)||
    cents(raw.prepayment)===null||cents(raw.prepayment)!==cents(payload.prepayment))return 'total_mismatch';
 if(raw.priceElements===undefined&&payload.priceElements===undefined)return 'totals_only';
 const actual=normalize(raw.priceElements),expected=normalize(payload.priceElements);
 if(!actual||!expected)return 'elements_unverified';
 const sum=rows=>rows.reduce((n,row)=>n+row[3],0);
 const key=rows=>JSON.stringify(rows.map(row=>JSON.stringify(row)).sort());
 if(sum(actual)!==cents(raw.price)||sum(expected)!==cents(payload.price)||key(actual)!==key(expected))return 'elements_mismatch';
 return 'complete';
}

// A stay quote must be explainable as accommodation only. Local extras, tax
// and short-stay charges are added afterwards. An existing addon, nested line,
// repeated price type or unknown component would make that split ambiguous.
export function accommodationElements(rows,baseCents,discountCents,unit='major'){
 if(!Array.isArray(rows)||!Number.isSafeInteger(baseCents)||baseCents<0||
    !['major','minor'].includes(unit)||rows.some(r=>!r||typeof r.amount!=='number'))return null;
 const prices=unit==='major'?rows:rows.map(r=>({...r,amount:r.amount/100}));
 const values=normalize(prices);
 if(!values)return null;
 const seen=new Set(),result=[];
 let total=0;
 for(const [type,,quantity,amount] of values){
  if(type==='addon'||seen.has(type))return null;
  if(type==='coupon'&&(!Number.isSafeInteger(discountCents)||discountCents<=0||amount!==-discountCents))return null;
  if(type==='longStayDiscount'?amount>0:(type!=='coupon'&&amount<0))return null;
  total+=amount;
  if(!Number.isSafeInteger(total))return null;
  seen.add(type);
  result.push({type,quantity,amount:amount/100,currencyCode:'EUR'});
 }
 if(!seen.has('basePrice')||total!==baseCents||seen.has('coupon')!==(discountCents!==undefined))return null;
 // Eliminate irrelevant ordering differences, provider IDs and metadata.
 return result.sort((a,b)=>a.type.localeCompare(b.type));
}
