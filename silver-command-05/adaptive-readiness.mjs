import {assessDependencies} from './adaptive-core-rc1-proposal.mjs';
export function assessCase({grid={},logs=[],agreements=[],caseId,requiredMinutes,requirementsConfirmed=false,shards=[]}){
 const ids=new Set(shards.filter(s=>s.case_id===caseId).map(s=>s.id));
 const confirmedMinutes=logs.filter(x=>x.confirmed===true&&(typeof caseId==='string'&&caseId.length>0&&(shards.length?ids.has(x.shard_id)&&(!x.case_id||x.case_id===caseId):x.case_id===caseId))&&Number.isFinite(Number(x.minutes))&&Number(x.minutes)>0).reduce((n,x)=>n+Number(x.minutes),0);
 const candidates=Array.isArray(grid.candidates)?grid.candidates:[];
 const relevant=agreements.filter(x=>x.case_id===caseId);
 const core=assessDependencies({requirementsConfirmed,materialsConfirmed:Array.isArray(grid.material_gaps)?!grid.material_gaps.length:undefined,transportConfirmed:typeof grid.transport_gap==='boolean'?!grid.transport_gap:undefined,agreementConfirmed:relevant.some(x=>x.kind==='base'&&x.accepted_version)?true:undefined},{extended:true});
 const status=k=>core.checks.find(x=>x.key===k).status;
 const checks=[{key:'materials',status:status('materials'),detail:grid.material_gaps??[]},{key:'transport',status:status('transport'),detail:grid.available_transport},{key:'competence',status:candidates.some(x=>x.status==='candidate')?'candidate':!Array.isArray(grid.candidates)||candidates.some(x=>x.status==='unverified')?'unknown':'gap',detail:candidates},{key:'time',status:'unknown',detail:{confirmedMinutes,requiredMinutes,note:'Actual hours are not a future schedule'}},{key:'deal',status:status('agreement'),detail:{accepted:relevant.filter(x=>x.accepted_version).length,pending:relevant.filter(x=>!x.accepted_version).length}},{key:'finance',status:grid.finance&&Number(grid.finance.projected_contribution_cents)<0?'gap':'unknown',detail:grid.finance}];
 return {status:checks.some(x=>x.status==='gap')?'gaps':'unverified',requirementsConfirmed,checks};
}
