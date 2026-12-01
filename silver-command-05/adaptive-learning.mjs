import {learnCases} from './resource-finance-learning.mjs';
// Compatibility facade: legacy observations are provisional; strict scope opts into verified history.
export function learn(observations,{teamId,workType,workspace,unit}){
 const strict=workspace!==undefined||unit!==undefined;
 if(strict&&(!workspace||!unit))throw Error('Incomplete scope');
 const rows=observations.filter(x=>x.confirmed===true&&x.teamId===teamId&&x.workType===workType&&(!strict||(x.workspace===workspace&&x.unit===unit&&x.finalized===true)));
 const seen=new Set(),materials=new Map(),actions=new Set(),outcomes=Object.create(null);
 const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 for(const x of rows){if(!x.caseId||seen.has(x.caseId))throw Error('Missing or duplicate case observation');seen.add(x.caseId);for(const m of x.materials||[]){if(!m.sku||!m.unit||!valid(m.planned)||!valid(m.actual))continue;const k=JSON.stringify([m.sku,m.unit]);const a=materials.get(k)??{sku:m.sku,unit:m.unit,planned:0,actual:0,samples:0};a.planned+=m.planned;a.actual+=m.actual;a.samples++;materials.set(k,a);}for(const a of x.actions||[]){if(!a.id||actions.has(a.id)||!['resolved','unresolved','unknown'].includes(a.outcome))continue;actions.add(a.id);const t=outcomes[a.kind||'other']??={resolved:0,unresolved:0,unknown:0};t[a.outcome]++;}}
 const scope={workspace:workspace??'legacy',team:teamId,workType,unit:unit??'legacy'};
 const model=learnCases(rows.filter(x=>valid(x.units)&&x.units>0).map(x=>({...scope,id:x.caseId,confirmed:true,finalized:true,units:x.units,minutes:x.actualMinutes,timeComplete:!strict||x.timeComplete===true,predictedMinutes:x.predictedMinutes})),scope);
 return {cases:rows.length,productivity:{samples:model.time.cases,minutesPerUnit:model.time.minutesPerUnit},forecast:{samples:model.time.forecastSamples,meanAbsoluteErrorMinutes:model.time.mae,biasMinutes:model.time.bias},materials:[...materials.values()].map(x=>({...x,variance:x.actual-x.planned})),outcomes};
}
export function predict(model,units){if(!Number.isFinite(units)||units<=0)throw Error('Invalid units');return {minutes:model.productivity.minutesPerUnit===null?null:units*model.productivity.minutesPerUnit,samples:model.productivity.samples,provisional:true};}
