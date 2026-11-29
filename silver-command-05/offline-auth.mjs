import {offlineEngine} from './offline-engine.mjs';
export async function authenticatedQueue(client,workspace,storage=localStorage){
const session=async()=>{const {data,error}=await client.auth.getSession();if(error)throw error;return data.session;};
const initial=await session();if(!initial)throw Error('Authentication required');
const user=initial.user.id;
if(!globalThis.navigator?.locks)throw Error('Atomic queue requires Web Locks');
const rpc=async(name,args)=>{const s=await session();if(s?.user.id!==user)throw Error('Identity changed');const {data,error}=await client.rpc(name,args);if(error)throw error;return data;};
const q=offlineEngine({storage,user,workspace,currentUser:async()=>(await session())?.user.id,send:(w,id,command,payload)=>rpc('sync_operation',{p_workspace:w,p_operation:id,p_command:command,p_payload:payload}),snapshot:w=>rpc('workspace_snapshot',{p_workspace:w})});
const {data:{subscription}}=client.auth.onAuthStateChange((event,s)=>{if(s?.user.id!==user)q.close();});
return {...q,close(){q.close();subscription.unsubscribe();}};
}
