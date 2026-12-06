export function offlineEngine({storage,user,workspace,send,snapshot,currentUser=async()=>user,uuid=()=>crypto.randomUUID()}){
if(!user||!workspace)throw Error("Identity required");
const key="nvtsk.queue.v1:"+user+":"+workspace;
let busy=false,closed=false,lastRejected=null;
const identity=async()=>{const id=await currentUser();return !closed&&id===user;};
const read=()=>{const q=JSON.parse(storage.getItem(key)||"[]");if(!Array.isArray(q)||q.some(x=>!x||typeof x.id!=="string"||typeof x.command!=="string"))throw Error("Invalid queue");return q;};
const write=q=>storage.setItem(key,JSON.stringify(q));
function enqueueLocal(command,payload,id,role){if(closed)throw Error('Queue closed');if(!["case","shard","advance"].includes(command)||!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("Invalid command");const q=read(),prior=q.find(x=>x.id===id);if(prior){if(command!==prior.command||JSON.stringify(payload)!==JSON.stringify(prior.payload))throw Error("Operation ID already in use");return id;}q.push({id,command,payload,role});write(q);return id;}
async function enqueue(command,payload,id=uuid(),role){
  async function append(){if(!await identity())throw Error('Queue closed or identity changed');return enqueueLocal(command,payload,id,role);}
  return globalThis.navigator?.locks ? navigator.locks.request(key,append) : append();
}
async function flush(){if(globalThis.navigator?.locks)return navigator.locks.request(key,{ifAvailable:true},lock=>lock?flushLocal():{status:'busy'});return flushLocal();}
async function flushLocal(){if(busy)return {status:"busy"};busy=true;try{while(read().length){if(!await identity())return {status:'identity_changed'};const op=read()[0];try{await send(workspace,op.id,op.command,op.payload,user,op.role);}catch(e){lastRejected=['42501','P0001','23514','23503'].includes(e.code)?op.id:null;return {status:"blocked",operation:op.id,error:e.message,code:e.code};}lastRejected=null;if(!await identity())return {status:"identity_changed"};write(read().filter(x=>x.id!==op.id));}if(!await identity())return {status:'identity_changed'};try{const result=await snapshot(workspace);return await identity()?{status:'ok',snapshot:result}:{status:'identity_changed'};}catch(error){return await identity()?{status:'ok',refreshError:error.message}:{status:'identity_changed'};}}finally{busy=false;}}
function start(onUpdate,interval=15000){let stopped=false;const notify=x=>{if(!stopped)onUpdate(x);};const tick=()=>{if(!stopped)flush().then(notify).catch(e=>notify({status:"error",error:e.message}));};globalThis.addEventListener("online",tick);const timer=setInterval(tick,interval);tick();return ()=>{stopped=true;clearInterval(timer);globalThis.removeEventListener("online",tick);};}
async function discardRejected(id){
  async function remove(){
    if(!await identity())throw Error('Queue closed or identity changed');
    const items=read();
    if(!id||lastRejected!==id||items[0]?.id!==id)return false;
    lastRejected=null;
    write(items.slice(1));return true;
  }
  return globalThis.navigator?.locks?navigator.locks.request(key,remove):remove();
}
return {enqueue,flush,start,discardRejected,pending:read,close:()=>{closed=true;}};
}