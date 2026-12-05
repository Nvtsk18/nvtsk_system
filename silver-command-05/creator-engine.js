/* Creator reputation ledger; integer EUR cents, no spendable balance. */
(function(root){
"use strict";
const key=k=>{if(typeof k!=="string"||!k||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid identifier");return k};
const get=(o,k)=>Object.prototype.hasOwnProperty.call(o,key(k))?o[k]:null;
const initial=()=>({creators:{},payments:{}});
const reducers={
"payment.confirmed"(s,e){
const p=e.payload,id=key(p.paymentId),creator=key(p.creatorId),caseId=key(p.caseId);
if(get(s.payments,id))throw Error("Payment already recorded");
if(!Number.isSafeInteger(p.amountCents)||p.amountCents<=0)throw Error("Invalid amount");
const c=get(s.creators,creator)||{paidCents:0,paymentCount:0};
if(!Number.isSafeInteger(c.paidCents+p.amountCents))throw Error("Overflow");
c.paidCents+=p.amountCents;c.paymentCount++;
s.creators[creator]=c;s.payments[id]={creatorId:creator,caseId,amountCents:p.amountCents};
return s;
}};
function profile(state,id){const c=get(state.creators,id)||{paidCents:0,paymentCount:0};return {cMerit:c.paidCents/100,paymentCount:c.paymentCount,dimensions:{CREATE:null,TRUST:null,FLOW:null,GROWTH:null}};}
const api={initial,reducers,profile};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKCreator=api;
})(globalThis);
