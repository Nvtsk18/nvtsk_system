export function planActions(assessment){
const actions=[];
for(const c of assessment.checks){
if(c.key==="materials"&&c.status==="gap")for(const m of c.detail)actions.push({kind:"material",label:"Найти материал "+m.sku,detail:m,route:"resources"});
if(c.key==="transport"&&c.status==="gap")actions.push({kind:"transport",label:"Найти свободный транспорт",route:"resources"});
if(c.key==="competence"){for(const p of c.detail.filter(x=>x.status==="candidate"))actions.push({kind:"candidate",label:"Обсудить участие",member:p.user_id,route:"island"});if(c.status!=="candidate")actions.push({kind:"skills",label:"Уточнить доступность и навыки участников",route:"grid"});}
if(c.key==="time"&&c.status==="unknown")actions.push({kind:"schedule",label:"Подтвердить график работ",route:"time"});
if(c.key==="deal"&&c.status==="unknown")actions.push({kind:"deal",label:"Согласовать условия",route:"island"});
if(c.key==="finance"&&c.status!=="clear")actions.push({kind:"finance",label:"Проверить полные затраты",route:"finance"});
}
return actions;
}
export async function confirmAction(action,context,handlers,confirm){
if(!context.caseId||!context.workspace)throw Error("Case required");
if(!await confirm(action))return {status:"cancelled"};
const handler=Object.prototype.hasOwnProperty.call(handlers,action.kind)?handlers[action.kind]:null;if(typeof handler!=="function")throw Error("Unsupported action");
await handler(action,context);return {status:"opened"};
}
