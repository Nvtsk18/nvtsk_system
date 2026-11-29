export function offlineEngine({storage,user,workspace,send,snapshot,uuid=()=>crypto.randomUUID()}){
if(!user||!workspace)throw Error("Identity required");
const key="nvtsk.queue.v1:"+user+":"+workspace;
let busy=false;
const read=()=>{const q=JSON.parse(storage.getItem(key)||"[]");if(!Array.isArray(q)||q.some(x=>!x||typeof x.id!=="string"||typeof x.command!=="string"))throw Error("Invalid queue");return q;};
const write=q=>storage.setItem(key,JSON.stringify(q));
function enqueue(command,payload){if(!["case","shard","advance"].includes(command)||!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("Invalid command");const q=read(),id=uuid();if(q.some(x=>x.id===id))throw Error("Duplicate operation");q.push({id,command,payload});write(q);return id;}
async function flush(){if(globalThis.navigator?.locks)return navigator.locks.request(key,{ifAvailable:true},lock=>lock?flushLocal():{status:'busy'});return flushLocal();}
async function flushLocal(){if(busy)return {status:"busy"};busy=true;try{while(read().length){const op=read()[0];try{await send(workspace,op.id,op.command,op.payload);}catch(e){return {status:"blocked",operation:op.id,error:e.message};}write(read().filter(x=>x.id!==op.id));}return {status:"ok",snapshot:await snapshot(workspace)};}finally{busy=false;}}
function start(onUpdate,interval=15000){let stopped=false;const notify=x=>{if(!stopped)onUpdate(x);};const tick=()=>{if(!stopped)flush().then(notify).catch(e=>notify({status:"error",error:e.message}));};globalThis.addEventListener("online",tick);const timer=setInterval(tick,interval);tick();return ()=>{stopped=true;clearInterval(timer);globalThis.removeEventListener("online",tick);};}
return {enqueue,flush,start,pending:read};
}