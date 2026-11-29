export function offlineEngine({storage,user,workspace,send,snapshot,uuid=()=>crypto.randomUUID()}){
if(!user||!workspace)throw Error("Identity required");
const key="nvtsk.queue.v1:"+user+":"+workspace;
let busy=false;
const read=()=>JSON.parse(storage.getItem(key)||"[]");
const write=q=>storage.setItem(key,JSON.stringify(q));
function enqueue(command,payload){const q=read(),id=uuid();q.push({id,command,payload});write(q);return id;}
async function flush(){if(busy)return {status:"busy"};busy=true;try{while(read().length){const op=read()[0];try{await send(workspace,op.id,op.command,op.payload);}catch(e){return {status:"blocked",operation:op.id,error:e.message};}write(read().filter(x=>x.id!==op.id));}return {status:"ok",snapshot:await snapshot(workspace)};}finally{busy=false;}}
function start(onUpdate,interval=15000){const tick=()=>flush().then(onUpdate).catch(e=>onUpdate({status:"error",error:e.message}));globalThis.addEventListener("online",tick);const timer=setInterval(tick,interval);tick();return ()=>{clearInterval(timer);globalThis.removeEventListener("online",tick);};}
return {enqueue,flush,start,pending:read};
}