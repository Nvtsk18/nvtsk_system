/* Preliminary factual quality and trust records; no automatic reputation scoring. */
(function(root){
"use strict";
const key=k=>{if(typeof k!=="string"||!k||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid identifier");return k};
const get=(o,k)=>Object.prototype.hasOwnProperty.call(o,key(k))?o[k]:null;
const initial=()=>({quality:{},commitments:{}});
const reducers={
"quality.submitted"(s,e){const p=e.payload,id=key(p.shardId),old=get(s.quality,id);if(old&&old.status!=="returned")throw Error("Submission rejected");if(!Array.isArray(p.evidenceIds)||!p.evidenceIds.length)throw Error("Evidence required");p.evidenceIds.forEach(key);s.quality[id]={status:"submitted",attempts:(old?.attempts||0)+1,evidenceIds:[...new Set(p.evidenceIds)],returns:old?.returns||[]};return s;},
"quality.masterAccepted"(s,e){const q=get(s.quality,e.payload.shardId);if(!q||q.status!=="submitted")throw Error("Invalid transition");q.status="masterAccepted";return s;},
"quality.returned"(s,e){const p=e.payload,q=get(s.quality,p.shardId);if(!q||!["submitted","masterAccepted"].includes(q.status)||typeof p.reason!=="string"||!p.reason.trim())throw Error("Invalid return");q.status="returned";q.returns.push({reason:p.reason,correctionShardId:p.correctionShardId==null?null:key(p.correctionShardId)});return s;},
"quality.clientAccepted"(s,e){const q=get(s.quality,e.payload.shardId);if(!q||q.status!=="masterAccepted")throw Error("Master acceptance required");q.status="accepted";return s;},
"trust.commitmentRecorded"(s,e){const p=e.payload,id=key(p.commitmentId);if(get(s.commitments,id))throw Error("Commitment exists");if(!["payment","delivery","attendance"].includes(p.kind))throw Error("Invalid kind");s.commitments[id]={kind:p.kind,obligor:key(p.obligor),beneficiary:key(p.beneficiary),status:"open"};return s;},
"trust.disputed"(s,e){const c=get(s.commitments,e.payload.commitmentId);if(!c||c.status!=="open")throw Error("Invalid dispute");c.status="disputed";return s;},
"trust.resolved"(s,e){const p=e.payload,c=get(s.commitments,p.commitmentId);if(!c||!["open","disputed"].includes(c.status)||!["fulfilled","late","unfulfilled","excused"].includes(p.outcome))throw Error("Invalid resolution");c.status="resolved";c.outcome=p.outcome;return s;}
};
function qualitySummary(s){const accepted=Object.values(s.quality).filter(q=>q.status==="accepted");return {accepted:accepted.length,firstPass:accepted.filter(q=>q.attempts===1).length};}
function trustSummary(s,id){key(id);const rows=Object.values(s.commitments).filter(c=>c.obligor===id);return {fulfilled:rows.filter(c=>c.outcome==="fulfilled").length,late:rows.filter(c=>c.outcome==="late").length,unfulfilled:rows.filter(c=>c.outcome==="unfulfilled").length,excused:rows.filter(c=>c.outcome==="excused").length,disputed:rows.filter(c=>c.status==="disputed").length};}
const api={initial,reducers,qualitySummary,trustSummary};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKQualityTrust=api;
})(globalThis);
