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
const policy = "case-pool-v1";

// Each member receives a share of the same reserve. Tie breaks use stable member IDs.
function allocation(shard, shares, apportion) {
  const captain = shard.organizerId || shard.assignee;
  const participants = shard.shares ? shares.map(row=>row.memberId) : shard.participants || shares.map(row=>row.memberId);
  const rest = [...new Set(participants)].filter(id => id !== captain).sort();
  if (!captain) return [];
  const ids = [captain, ...rest];
  const leadWeight = ids.length >= 4 ? 30 : 50;
  const weights = rest.length ? [leadWeight * rest.length, ...rest.map(() => 100 - leadWeight)] : [1];
  const amounts = apportion(Math.round(shard.price * 100), weights);
  return ids.map((memberId,i) => ({memberId, amount:amounts[i]}));
}
function casePool(data, project, cash, sharesFor, apportion) {
  const people = new Map(cash.people.map(person => [person.memberId, {...person, merit:0, meritLocked:0, meritWork:0, meritOrganize:0, meritCase:0}]));
  const entries = [];
  let reserved = 0, released = 0, unassigned = 0;
  for (const shard of data.shards.filter(s => s.caseId === project.id && s.phase !== "cancelled")) {
    const earned = shard.status === "accepted";
    const value = Math.round(shard.price * 100);
    if (earned) released += value; else reserved += value;
    const rows = earned ? shard.release.rows : allocation(shard, sharesFor(shard), apportion);
    if (!rows.length) unassigned += value;
    for (const row of rows) {
      const person = people.get(row.memberId) || {memberId:row.memberId,gross:0,net:0,expected:0,review:0,confirmed:0,available:0,paid:0,commission:0,merit:0,meritLocked:0,meritWork:0,meritOrganize:0,meritCase:0};
      people.set(row.memberId,person);

      person[earned ? "merit" : "meritLocked"] += row.amount;
      if (earned) person.meritWork += row.amount;
      entries.push({id:JSON.stringify([project.id,shard.id,row.memberId]),caseId:project.id,shardId:shard.id,
        memberId:row.memberId,amount:row.amount,status:earned?"released":"locked",
        skill:earned?shard.release.skill:shard.skill,teamId:earned?shard.release.teamId:shard.teamId||null,
        title:project.title+" · "+shard.title,source:"WORK",direction:rows.length===1?"SOLO":"PRO",
        date:earned?shard.release.date:null,detail:earned?"Окончательная приёмка Shard":"Резерв Shard"});
    }
  }
  return {...cash,meritPolicy:policy,people:[...people.values()],meritMinted:cash.budget,meritAllocated:reserved+released,
    meritFree:cash.budget-reserved-released,meritReleased:released,meritLocked:reserved,
    illustrativeFundCents:Math.round(released/100),meritPlatform:0,meritPlatformLocked:0,unassignedMerit:unassigned,entries};
}
const api={initial,reducers,policy,allocation,casePool};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKMerit=api;
})(globalThis);
