/* Preliminary Merit reducers for adaptive-events.js. Amounts in integer hundredths of Merit, matching EUR cents. */
(function(root){
"use strict";
const amount=n=>{if(!Number.isSafeInteger(n)||n<=0)throw Error("Invalid amount");return n};
const key=k=>{if(typeof k!=="string"||!k||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid key");return k};
const get=(o,k)=>Object.prototype.hasOwnProperty.call(o,key(k))?o[k]:null;
const initial=()=>({cases:{},shards:{},members:{}});
const reducers={
"case.created"(s,e){const p=e.payload,id=key(p.caseId);if(get(s.cases,id))throw Error("Case exists");s.cases[id]={issued:amount(p.budgetCents),reserved:0,earned:0};return s;},
"shard.created"(s,e){const p=e.payload,id=key(p.shardId),c=get(s.cases,p.caseId),n=amount(p.valueCents);if(!c||get(s.shards,id)||n>c.issued-c.reserved-c.earned)throw Error("Allocation rejected");s.shards[id]={caseId:p.caseId,memberId:key(p.memberId),value:n,status:"reserved"};c.reserved+=n;return s;},
"shard.accepted"(s,e){const p=e.payload,h=get(s.shards,p.shardId);if(!h||h.status!=="reserved")throw Error("Acceptance rejected");if(!["HAND","HEAD","MASTER"].includes(p.tag))throw Error("Invalid tag");const c=get(s.cases,h.caseId);let m=get(s.members,h.memberId);if(!m)m=s.members[h.memberId]={HAND:0,HEAD:0,MASTER:0};if(!Number.isSafeInteger(m[p.tag]+h.value))throw Error("Balance overflow");c.reserved-=h.value;c.earned+=h.value;m[p.tag]+=h.value;h.status="accepted";h.tag=p.tag;return s;}
};
const api={initial,reducers};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKMerit=api;
})(globalThis);
