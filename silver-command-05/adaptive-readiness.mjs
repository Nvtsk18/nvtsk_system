export function assessCase({grid={},logs=[],agreements=[],caseId,requiredMinutes,requirementsConfirmed=false,evidence={}}){
 const checks=[]; const add=(key,status,detail)=>checks.push({key,status,detail});
 const flag=v=>v===true?'clear':v===false?'gap':'unknown';
 grid=grid??{};
 add('materials',!Array.isArray(grid.material_gaps)?'unknown':grid.material_gaps.length?'gap':'clear',grid.material_gaps??[]);
 add('transport',typeof grid.transport_gap!=='boolean'?'unknown':grid.transport_gap?'gap':'clear',grid.available_transport);
 const candidates=Array.isArray(grid.candidates)?grid.candidates:[];
 add('competence',evidence.teamConfirmed===true?'clear':evidence.teamConfirmed===false?'gap':candidates.some(x=>x.status==='candidate')?'candidate':!Array.isArray(grid.candidates)||candidates.some(x=>x.status==='unverified')?'unknown':'gap',candidates);
 const confirmedMinutes=logs.filter(x=>x.confirmed===true&&x.case_id===caseId&&Number.isSafeInteger(Number(x.minutes))&&Number(x.minutes)>0).reduce((n,x)=>n+Number(x.minutes),0);
 add('time',flag(evidence.scheduleConfirmed),{confirmedMinutes,requiredMinutes,note:'Actual hours are not a future schedule'});
 const relevant=agreements.filter(x=>x.case_id===caseId);
 add('deal',relevant.some(x=>x.kind==='base'&&x.accepted_version)?'clear':'unknown',{accepted:relevant.filter(x=>x.accepted_version).length,pending:relevant.filter(x=>!x.accepted_version).length});
 const f=grid.finance,v=f?.projected_contribution_cents;const valid=(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isSafeInteger(Number(v));
 add('finance',valid&&Number(v)<0?'gap':valid&&evidence.costsComplete===true?'clear':'unknown',f);
 const ready=requirementsConfirmed===true&&evidence.safetyConfirmed===true&&evidence.qualityConfirmed===true&&checks.every(x=>x.status==='clear');
 return {status:checks.some(x=>x.status==='gap')||evidence.safetyConfirmed===false||evidence.qualityConfirmed===false?'gaps':ready?'ready':'unverified',requirementsConfirmed,checks};
}
