/* Preliminary negotiation state machine. Authorization must be enforced by trusted caller. */
(function(root){
"use strict";
const key=k=>{if(typeof k!=="string"||!k||["__proto__","constructor","prototype"].includes(k))throw Error("Invalid identifier");return k};
const get=(o,k)=>Object.prototype.hasOwnProperty.call(o,key(k))?o[k]:null;
const clone=x=>JSON.parse(JSON.stringify(x));
const initial=()=>({deals:{}});
function terms(t){if(!t||!["hourly","piece","fixed"].includes(t.mode)||!Number.isSafeInteger(t.rateCents)||t.rateCents<=0||t.rateCents>999999999999||typeof t.scope!=="string"||!t.scope.trim())throw Error("Invalid terms");return clone(t);}
function party(d,id){if(!d.parties.includes(id))throw Error("Not a party");}
const reducers={
"deal.created"(s,e){const p=e.payload,id=key(p.dealId),a=key(p.proposerId),b=key(p.counterpartyId);if(a===b||get(s.deals,id))throw Error("Invalid deal");s.deals[id]={caseId:key(p.caseId),parties:[a,b],status:"negotiating",versions:[{number:1,proposer:a,terms:terms(p.terms),approvals:[a]}],agreedVersion:null};return s;},
"deal.proposed"(s,e){const p=e.payload,d=get(s.deals,p.dealId);if(!d||d.status!=="negotiating")throw Error("Invalid deal");party(d,p.actorId);if(p.expectedVersion!==d.versions.length)throw Error("Stale version");d.versions.push({number:d.versions.length+1,proposer:p.actorId,terms:terms(p.terms),approvals:[p.actorId]});d.status="negotiating";return s;},
"deal.accepted"(s,e){const p=e.payload,d=get(s.deals,p.dealId);if(!d||d.status!=="negotiating")throw Error("Invalid deal");party(d,p.actorId);const v=d.versions[d.versions.length-1];if(p.version!==v.number||v.approvals.includes(p.actorId))throw Error("Invalid approval");v.approvals.push(p.actorId);d.agreedVersion=v.number;d.status="agreed";return s;}
};
function effectiveTerms(s,id){const d=get(s.deals,id);return d&&d.agreedVersion?clone(d.versions[d.agreedVersion-1].terms):null;}
const api={initial,reducers,effectiveTerms};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKDeals=api;
})(globalThis);
