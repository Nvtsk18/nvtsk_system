export function mobileState(client,api){
let generation=0;
async function load(workspace){
const ticket=++generation;
const session=await client.auth.getSession();
if(session.error)throw session.error;
const user=session.data.session?.user?.id;
if(!user)throw Error('Authentication required');
const snapshot=await api.workspace.snapshot(workspace);
const rpc=async(name)=>{const {data,error}=await client.rpc(name,{w:workspace});if(error)throw error;return data;};
const privileged=['owner','manager'].includes(snapshot.role);
const results=await Promise.allSettled([rpc('list_work_logs'),rpc('list_agreements'),api.chat.dialogs(),api.chat.unread(),api.finance.creatorMerit(),privileged?rpc('resource_snapshot'):Promise.resolve(null)]);
const names=['workLogs','agreements','dialogs','unread','creatorMerit','resources'];
const data={workspace,user,snapshot,errors:{}};
results.forEach((r,i)=>{if(r.status==='fulfilled')data[names[i]]=r.value;else data.errors[names[i]]=r.reason?.message||'Load failed';});
const current=await client.auth.getSession();
if(ticket!==generation||current.data.session?.user?.id!==user)return null;
return data;
}
return {load,invalidate:()=>{generation++;}};
}