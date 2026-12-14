// Separate purposes for a personal statement and the subsequent one-shot instruction.
import {createHash,verify} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {reviewDocument,reviewBytes,verifyIsolation} from './pilot-review.mjs';
import {requireThat} from './domain.mjs';

export const personalPurpose='AQUAMARIN-714-ONE-PERSONAL-V4';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bytes=value=>Buffer.from(JSON.stringify(value));

export function personalOrder(context,record,requestKey){
 const document=reviewDocument(context,record);
 requireThat(document.phase==='before-create'&&typeof requestKey==='string'&&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(requestKey),'invalid_personal_order',403);
 return {...document.scope.binding,purpose:personalPurpose,evidence:hash(reviewBytes(document)),
  portals:document.scope.portals,requestKeyDigest:hash(requestKey),reviewExpiresAt:document.expiresAt,
  operatorCheckedAt:document.reviewedAt,automatedSettingsCheck:false};
}

// No verifier callback from the request. Notes and revocation state are reloaded separately.
export async function verifyPersonalOrder({context,requestKey,pinnedKey,approval,signature,loadReview}){
 const {active,record,notes,reviewSignature,evidence}=await loadReview();
 requireThat(active===true&&evidence===approval.evidence&&same(approval,personalOrder(context,record,requestKey)),
  'personal_order_changed',403);
 const proof=verifyIsolation({context,record,notes,signature:reviewSignature,pinnedKey,
  phase:'before-create',expectedEvidence:approval.evidence});
 requireThat(verify(null,bytes(approval),pinnedKey,Buffer.from(signature,'base64')),'approval_invalid',403);
 return proof;
}
