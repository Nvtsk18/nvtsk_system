// Read-only learning from finalized, verified Case observations.
const nonneg=n=>Number.isFinite(n)&&n>=0;
const cents=n=>Number.isSafeInteger(n)&&n>=0;
const key=(...v)=>JSON.stringify(v);
export function learnCases(rows,scope){
 if(!scope.workspace||!scope.team||!scope.workType||!scope.unit)throw Error('Incomplete scope');
 const seen=new Map(), materials=new Map(); let units=0,minutes=0,revenue=0,cost=0,paid=0,financeUnits=0,financeCases=0,timeUnits=0,timeCases=0,errorCount=0,biasSum=0,absoluteSum=0;
 for(const r of rows){
 if(r.confirmed!==true||r.finalized!==true||!['workspace','team','workType','unit'].every(k=>r[k]===scope[k]))continue;
 if(!r.id||!nonneg(r.units)||r.units===0)throw Error('Invalid Case');
 const signature=JSON.stringify(r);if(seen.has(r.id)){if(seen.get(r.id)!==signature)throw Error('Conflicting Case');continue;}seen.set(r.id,signature);units+=r.units;
 if(r.timeComplete===true&&nonneg(r.minutes)&&r.minutes>0){minutes+=r.minutes;timeUnits+=r.units;timeCases++;if(Number.isFinite(r.predictedMinutes)&&r.predictedMinutes>0){const e=r.minutes-r.predictedMinutes;errorCount++;biasSum+=e;absoluteSum+=Math.abs(e);}}
 if(r.materialsComplete===true){const perCase=new Map();for(const m of r.materials??[]){if(!m.sku||!m.unit||!nonneg(m.issued)||!nonneg(m.returned)||m.returned>m.issued)throw Error('Invalid material');const k=key(m.sku,m.unit);const a=perCase.get(k)??{sku:m.sku,unit:m.unit,used:0};a.used+=m.issued-m.returned;perCase.set(k,a);}for(const [k,m] of perCase){const a=materials.get(k)??{sku:m.sku,unit:m.unit,used:0,units:0,cases:0};a.used+=m.used;a.units+=r.units;a.cases++;materials.set(k,a);}}
 if(r.financeComplete===true){if(![r.revenueCents,r.laborCents,r.materialCents,r.otherCents,r.paidCents].every(cents))throw Error('Invalid finance');revenue+=r.revenueCents;cost+=r.laborCents+r.materialCents+r.otherCents;paid+=r.paidCents;financeUnits+=r.units;financeCases++;}
 }
 return {scope:{...scope},cases:seen.size,units,time:{cases:timeCases,forecastSamples:errorCount,minutesPerUnit:timeUnits?minutes/timeUnits:null,bias:errorCount?biasSum/errorCount:null,mae:errorCount?absoluteSum/errorCount:null},materials:[...materials.values()].map(m=>({...m,perUnit:m.used/m.units})),finance:{cases:financeCases,revenueCents:revenue,costCents:cost,profitCents:financeCases?revenue-cost:null,paidCents:paid,costPerUnit:financeUnits?cost/financeUnits:null,margin:revenue?(revenue-cost)/revenue:null}};
}
export function forecast(model,{units,revenueCents,buffer=0}){if(!nonneg(units)||units===0||!cents(revenueCents)||!nonneg(buffer)||buffer>1)throw Error('Invalid forecast');const cost=model.finance.costPerUnit===null?null:Math.round(model.finance.costPerUnit*units);return {provisional:true,minutes:model.time.minutesPerUnit===null?null:Math.ceil(model.time.minutesPerUnit*units),materials:model.materials.map(m=>({sku:m.sku,unit:m.unit,quantity:m.perUnit*units*(1+buffer),samples:m.cases})),costCents:cost,profitCents:cost===null?null:revenueCents-cost,financeSamples:model.finance.cases};}
