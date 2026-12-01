export const cloudUrl='https://snpdrgwenzknbwkmgftl.supabase.co';
export const cloudKey='sb_publishable_ub0TjtMYL4GaARsCeSigMw_81yLT__u';
export async function connectCloud(createClient){
const client=createClient(cloudUrl,cloudKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
async function unwrap(p){const {data,error}=await p;if(error)throw error;return data;}
const rpc=(name,args)=>unwrap(client.rpc(name,args));
return Object.freeze({
session:()=>unwrap(client.auth.getSession()),
signIn:(email,password)=>unwrap(client.auth.signInWithPassword({email,password})),
signUp:(email,password,nickname)=>unwrap(client.auth.signUp({email,password,options:{data:nickname?{nickname}:{}}})),
google:()=>unwrap(client.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}})),
signOut:()=>unwrap(client.auth.signOut()),
onAuthChange:fn=>client.auth.onAuthStateChange(fn).data.subscription,
workspaces:()=>rpc("my_workspaces",{}),
createWorkspace:name=>rpc("create_workspace",{p_name:name}),
invite:(workspace,email,role)=>rpc("invite_member",{p_workspace:workspace,p_email:email,p_role:role}),
acceptInvite:id=>rpc("accept_invite",{p_invite:id}),
snapshot:workspace=>rpc("workspace_snapshot",{p_workspace:workspace}),
createCase:(workspace,id,budget)=>rpc("tx_create_case",{p_workspace:workspace,p_id:id,p_budget:budget}),
createShard:(caseId,id,member,value)=>rpc("tx_create_shard",{p_case:caseId,p_id:id,p_member:member,p_value:value}),
advanceShard:(id,action,evidence=null,tag=null)=>rpc("tx_advance_shard",{p_id:id,p_action:action,p_evidence:evidence,p_tag:tag})
});
}
