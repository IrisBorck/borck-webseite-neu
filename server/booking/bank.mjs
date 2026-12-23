import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {BookingError,requireThat} from './domain.mjs';

// National account structures, grouped by the characters following the two
// check digits. Swift IBAN Registry 103, September 2026. No account lookup.
const formats=new Map();
for(const [countries,format] of [
 ['NO',/^\d{11}$/],['BE',/^\d{12}$/],['DK FI FO GL SD',/^\d{14}$/],['SI',/^\d{15}$/],
 ['AT BA EE LT MN XK',/^\d{16}$/],['HR',/^\d{17}$/],['CR DE ME RS VA',/^\d{18}$/],
 ['AE IL SO TL',/^\d{19}$/],['CZ ES SE SK TN',/^\d{20}$/],['LY PT ST',/^\d{21}$/],
 ['IS',/^\d{22}$/],['BI DJ MR',/^\d{23}$/],['HU PL',/^\d{24}$/],['EG',/^\d{25}$/],
 ['AD',/^\d{8}[A-Z0-9]{12}$/],['AL CY',/^\d{8}[A-Z0-9]{16}$/],
 ['AZ',/^[A-Z]{4}[A-Z0-9]{20}$/],['BG',/^[A-Z]{4}\d{6}[A-Z0-9]{8}$/],
 ['BH',/^[A-Z]{4}[A-Z0-9]{14}$/],['BR',/^[A-Z0-9]{8}\d{15}[A-Z0-9]{2}$/],
 ['BY',/^[A-Z0-9]{4}\d{4}[A-Z0-9]{16}$/],['CH LI',/^\d{5}[A-Z0-9]{12}$/],
 ['DO',/^[A-Z0-9]{4}\d{20}$/],['FK',/^[A-Z]{2}\d{12}$/],
 ['FR MC',/^\d{10}[A-Z0-9]{11}\d{2}$/],['GB IE',/^[A-Z]{4}\d{14}$/],
 ['GE',/^[A-Z]{2}\d{16}$/],['GI',/^[A-Z]{4}[A-Z0-9]{15}$/],
 ['GR',/^\d{7}[A-Z0-9]{16}$/],['GT',/^[A-Z0-9]{24}$/],
 ['HN NI SV',/^[A-Z]{4}\d{20}$/],['IQ',/^[A-Z]{4}\d{15}$/],
 ['IT SM',/^[A-Z]\d{10}[A-Z0-9]{12}$/],['JO YE',/^[A-Z]{4}\d{4}[A-Z0-9]{18}$/],
 ['KW',/^[A-Z]{4}[A-Z0-9]{22}$/],['KZ LU',/^\d{3}[A-Z0-9]{13}$/],
 ['LB',/^\d{4}[A-Z0-9]{20}$/],['LC',/^[A-Z]{4}[A-Z0-9]{24}$/],
 ['LV',/^[A-Z]{4}[A-Z0-9]{13}$/],['MD',/^[A-Z0-9]{20}$/],
 ['MK',/^\d{3}[A-Z0-9]{10}\d{2}$/],['MT',/^[A-Z]{4}\d{5}[A-Z0-9]{18}$/],
 ['MU',/^[A-Z]{4}\d{19}[A-Z]{3}$/],['NL',/^[A-Z]{4}\d{10}$/],
 ['OM',/^\d{3}[A-Z0-9]{16}$/],['PK RO',/^[A-Z]{4}[A-Z0-9]{16}$/],
 ['PS QA',/^[A-Z]{4}[A-Z0-9]{21}$/],['RU',/^\d{14}[A-Z0-9]{15}$/],
 ['SA',/^\d{2}[A-Z0-9]{18}$/],['SC',/^[A-Z]{4}\d{20}[A-Z]{3}$/],
 ['TR',/^\d{6}[A-Z0-9]{16}$/],['UA',/^\d{6}[A-Z0-9]{19}$/],['VG',/^[A-Z]{4}\d{16}$/]
])for(const country of countries.split(' '))formats.set(country,format);

function validIban(iban){
 const digits=Number(iban.slice(2,4));
 if(!/^[A-Z]{2}\d{2}/.test(iban)||digits<2||digits>98||!formats.get(iban.slice(0,2))?.test(iban.slice(4)))return false;
 let remainder=0;
 for(const c of iban.slice(4)+iban.slice(0,4)){
  const value=parseInt(c,36);
  remainder=(remainder*(value<10?10:100)+value)%97;
 }
 return remainder===1;
}

export function validateBank(values){
 let {holder,iban,bic=''}=values??{};
 requireThat(typeof holder==='string','invalid_holder');
 // Precomposed Latin letters present in the embedded DejaVu Sans PDF font.
 holder=holder.normalize('NFC').replace(/[ \u00a0\u202f]+/g,' ').replace(/^ | $/g,'');
 requireThat(holder.length>=2&&holder.length<=100&&/\p{L}/u.test(holder)&&
  /^[A-Za-zÀ-ÖØ-öø-\u024f\u1e00-\u1efb0-9 &.,'’()+/-]+$/u.test(holder),'invalid_holder');
 requireThat(typeof iban==='string'&&/^[a-zA-Z0-9 \u00a0\u202f]{1,48}$/.test(iban),'invalid_iban');
 iban=iban.replace(/[ \u00a0\u202f]/g,'').toUpperCase();
 requireThat(validIban(iban),'invalid_iban');
 requireThat(typeof bic==='string'&&/^[a-zA-Z0-9 ]{0,16}$/.test(bic),'invalid_bic');
 bic=bic.trim().toUpperCase();
 requireThat(!bic||/^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(bic),'invalid_bic');
 return {holder,iban,bic};
}

export function bankKey(env){
 const value=env?.AQUAMARIN_BANK_KEY;
 const key=Buffer.from(typeof value==='string'?value:'','base64');
 requireThat(key.length===32&&key.toString('base64')===value&&!key.equals(Buffer.alloc(32))&&
   ![env.BOOKING_PASSWORD,env.BOOKING_ADMIN_PASSWORD,env.BOOKING_DIRECT_PASSWORD,
     env.AQUAMARIN_MAIL_PASSWORD,env.SMOOBU_API_SECRET,env.SMOOBU_API_KEY].includes(value),'bank_key_required',503);
 return key;
}

const aad=version=>Buffer.from('aquamarin/aq_bank_revisions/v1/'+version);
export async function loadBank(db,env,version=undefined){
 const key=bankKey(env);
 requireThat(version===undefined||(Number.isInteger(version)&&version>0&&version<=2147483647),'invalid_bank_version',503);
 const fields='SELECT version,nonce,encrypted,tag FROM aq_bank_revisions';
 const {rows:[row]}=version===undefined?await db.query(fields+' ORDER BY version DESC LIMIT 1'):
  await db.query(fields+' WHERE version=$1',[version]);
 requireThat(row,version===undefined?'bank_missing':'bank_version_missing',503);
 try{
  const decipher=createDecipheriv('aes-256-gcm',key,row.nonce,{authTagLength:16});
  decipher.setAAD(aad(row.version));
  decipher.setAuthTag(row.tag);
  const bytes=Buffer.concat([decipher.update(row.encrypted),decipher.final()]);
  return {...validateBank(JSON.parse(bytes.toString('utf8'))),version:row.version};
 }catch{throw new BookingError('bank_unavailable',503);}
}

// An INSERT with a compare-and-swap on the last reviewed version also handles
// simultaneous first saves. Only ciphertext and public metadata reach SQL.
export async function appendBank(db,env,bank,previousVersion=0){
 requireThat(Number.isInteger(previousVersion)&&previousVersion>=0&&previousVersion<2147483647,'invalid_bank_version');
 const version=previousVersion+1,nonce=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',bankKey(env),nonce,{authTagLength:16});
 cipher.setAAD(aad(version));
 const data=validateBank(bank);
 const encrypted=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);
 const result=await db.query(`INSERT INTO aq_bank_revisions(version,nonce,encrypted,tag)
   SELECT $1::integer,$2,$3,$4 WHERE (SELECT COALESCE(max(version),0) FROM aq_bank_revisions)=$1::integer-1
   ON CONFLICT(version) DO NOTHING RETURNING version`,[version,nonce,encrypted,cipher.getAuthTag()]);
 requireThat(result.rows.length===1,'bank_changed',409);
 return {...data,version};
}
