// Proposed standalone readiness extension; no production mutations.
export function assessDependencies(input={}, {extended=false}={}) {
  const checks=[];
  const add=(key,status,detail)=>checks.push({key,status,detail});
  const evidence=(key,value)=>add(key,value===true?'clear':value===false?'gap':'unknown',value??null);
  evidence('requirements',input.requirementsConfirmed===true?true:null);
  evidence('schedule',input.scheduleConfirmed);
  evidence('team',input.teamConfirmed);
  evidence('equipment',input.equipmentConfirmed);
  evidence('safety',input.safetyConfirmed);
  evidence('quality',input.qualityPlanConfirmed);
  evidence('agreement',input.agreementConfirmed);
  if(extended){evidence('materials',input.materialsConfirmed);evidence('transport',input.transportConfirmed);}
  const f=input.finance;
  const valid=f&&Number.isSafeInteger(f.revenueCents)&&f.revenueCents>=0&&Number.isSafeInteger(f.costCents)&&f.costCents>=0;
  add('finance',!valid?'unknown':f.costCents>f.revenueCents?'gap':f.complete===true?'clear':'unknown',valid?{contributionCents:f.revenueCents-f.costCents}:null);
  return {checks,status:checks.some(x=>x.status==='gap')?'gaps':checks.every(x=>x.status==='clear')?'ready':'unverified'};
}
// Coalesced refresh ordering: adaptive always follows dependent readers.
export function orderedReaders(names){return [...new Set(names)].sort((a,b)=>Number(a==='adaptive')-Number(b==='adaptive'));}
