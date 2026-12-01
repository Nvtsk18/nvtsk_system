// Presentation-only model. No writes, no invented values, no private raw rows.
export function silverDNA({result,role,confirmedMinutes,provisional=true}){
 if(!['owner','manager','member'].includes(role))throw Error('Invalid role');
 provisional=provisional!==false;
 const r=result?.readiness;const checks=(r?.checks??[]).filter(c=>role==='owner'||c.key!=='finance').map(({key,status})=>({key,status}));
 const status=checks.some(c=>c.status==='gap')?'gaps':!provisional&&r?.status==='ready'&&checks.length&&checks.every(c=>c.status==='clear')?'ready':'unverified';
 const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
 return {status,provisional:provisional===true,checks,confirmedMinutes:number(confirmedMinutes),predictionMinutes:number(result?.prediction?.minutes),finance:role==='owner'?{costCents:number(result?.prediction?.costCents),profitCents:Number.isSafeInteger(result?.prediction?.profitCents)?result.prediction.profitCents:null}:null,recommendations:(result?.recommendations??[]).filter(r=>role==='owner'||r.issue!=='finance').map(({id,issue,kind,priority})=>({id,issue,kind,priority,requiresApproval:true}))};
}
export function adaptiveReader({load,publish,roleContext}){return async ({current,errors})=>{const data=await load();if(!current())return;const model=silverDNA({...data,provisional:data.provisional!==false||Object.keys(errors).length>0});if(current()&&roleContext()===data.role)publish(model);};}
