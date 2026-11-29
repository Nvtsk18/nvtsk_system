export function assessCase({grid,logs=[],agreements=[],caseId,requiredMinutes,requirementsConfirmed=false}){
const checks=[];
const add=(key,status,detail)=>checks.push({key,status,detail});
add("materials",!Array.isArray(grid.material_gaps)?"unknown":grid.material_gaps.length?"gap":"clear",grid.material_gaps??[]);
add("transport",typeof grid.transport_gap!=="boolean"?"unknown":grid.transport_gap?"gap":"clear",grid.available_transport);
const candidates=grid.candidates||[];
add("competence",candidates.some(x=>x.status==="candidate")?"candidate":candidates.some(x=>x.status==="unverified")?"unknown":"gap",candidates);
const confirmedMinutes=logs.filter(x=>x.confirmed&&x.case_id===caseId&&Number.isFinite(Number(x.minutes))&&Number(x.minutes)>0).reduce((n,x)=>n+Number(x.minutes),0);
add("time","unknown",{confirmedMinutes,requiredMinutes,note:"Actual hours are not a future schedule"});
const relevant=agreements.filter(x=>x.case_id===caseId);
add("deal",relevant.some(x=>x.kind==="base"&&x.accepted_version)?"clear":"unknown",{accepted:relevant.filter(x=>x.accepted_version).length,pending:relevant.filter(x=>!x.accepted_version).length});
const f=grid.finance;
add("finance",!f?"unknown":Number(f.projected_contribution_cents)<0?"gap":"unknown",f);
return {status:checks.some(x=>x.status==="gap")?"gaps":"unverified",requirementsConfirmed,checks};
}
