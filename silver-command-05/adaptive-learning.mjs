// Pure analytics over verified, workspace-scoped historical observations.
export function learn(observations,{teamId,workType}){
const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const rows=observations.filter(x=>x.confirmed===true&&x.teamId===teamId&&x.workType===workType);
const unique=new Map();for(const x of rows){if(!x.caseId)throw Error("Missing case");if(unique.has(x.caseId))throw Error("Duplicate case observation");unique.set(x.caseId,x);}
const time=rows.filter(x=>valid(x.units)&&x.units>0&&valid(x.actualMinutes)&&x.actualMinutes>0);
const units=time.reduce((s,x)=>s+x.units,0),minutes=time.reduce((s,x)=>s+x.actualMinutes,0);
const forecast=rows.filter(x=>valid(x.predictedMinutes)&&x.predictedMinutes>0&&valid(x.actualMinutes)&&x.actualMinutes>0);
const materials={};for(const x of rows)for(const m of x.materials||[]){if(!m.sku||!m.unit||!valid(m.planned)||!valid(m.actual))continue;const key=JSON.stringify([m.sku,m.unit]);const a=materials[key]??={sku:m.sku,unit:m.unit,planned:0,actual:0,samples:0};a.planned+=m.planned;a.actual+=m.actual;a.samples++;}
const outcomes=Object.create(null);const seen=new Set();for(const x of rows)for(const a of x.actions||[]){if(!a.id||seen.has(a.id)||!["resolved","unresolved","unknown"].includes(a.outcome))continue;seen.add(a.id);const k=a.kind||"other";const t=outcomes[k]??={resolved:0,unresolved:0,unknown:0};t[a.outcome]++;}
return {cases:rows.length,productivity:{samples:time.length,minutesPerUnit:units?minutes/units:null},forecast:{samples:forecast.length,meanAbsoluteErrorMinutes:forecast.length?forecast.reduce((s,x)=>s+Math.abs(x.predictedMinutes-x.actualMinutes),0)/forecast.length:null,biasMinutes:forecast.length?forecast.reduce((s,x)=>s+x.actualMinutes-x.predictedMinutes,0)/forecast.length:null},materials:Object.values(materials).map(x=>({...x,variance:x.actual-x.planned})),outcomes};
}
export function predict(model,units){if(!Number.isFinite(units)||units<=0)throw Error("Invalid units");return {minutes:model.productivity.minutesPerUnit===null?null:units*model.productivity.minutesPerUnit,samples:model.productivity.samples,provisional:true};}
