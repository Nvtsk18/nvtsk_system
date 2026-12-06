import assert from 'node:assert/strict';
import {offlineEngine} from '../offline-engine.mjs';
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
let user='a',sent=0;
const q=offlineEngine({storage,user:'a',workspace:'w',currentUser:async()=>user,uuid:()=> 'id',send:async()=>{sent++},snapshot:async()=>({})});
await q.enqueue('case',{id:'c'});user='b';
assert.equal((await q.flush()).status,'identity_changed');assert.equal(sent,0);assert.equal(q.pending().length,1);
q.close();user='a';assert.equal((await q.flush()).status,'identity_changed');
await assert.rejects(async()=>q.enqueue('case',{}));
console.log('Account switch regression passed');

let dispatch, release;
const started = new Promise(resolve => { dispatch = resolve; });
const complete = new Promise(resolve => { release = resolve; });
const inflight = offlineEngine({
  storage, user: 'u', workspace: 'w', currentUser: async () => user,
  send: async () => { dispatch(); await complete; },
  snapshot: () => assert.fail('Old session issued a snapshot')
});
user = 'u';
await inflight.enqueue('case', {id: 'case-2'});
const flushing = inflight.flush();
await started;
user = 'v';
inflight.close();
release();
assert.equal((await flushing).status, 'identity_changed');
assert.equal(inflight.pending().length, 1);

// Queue writes from two coordinators for one workspace use the same native lock.
if(globalThis.navigator?.locks){
 const shared={storage,user:'same',workspace:'parallel',send:async()=>{},snapshot:async()=>({})};
 const first=offlineEngine(shared),second=offlineEngine(shared);
 const ids=await Promise.all([first.enqueue('case',{id:'one'}),second.enqueue('case',{id:'two'})]);
 assert.deepEqual(new Set(first.pending().map(op=>op.id)),new Set(ids));
 assert.equal(await first.discardRejected('unrelated'),false);
 await Promise.all([first.flush(),second.flush()]);
 assert.deepEqual(first.pending(),[]);
}

// Older browsers send online under the captured token and leave no unprotected local queue.
const {authenticatedQueue}=await import('../offline-auth.mjs');
const oldLocks=Object.getOwnPropertyDescriptor(navigator,'locks');
const oldOnline=Object.getOwnPropertyDescriptor(navigator,'onLine');
try{
 Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 let calls=0, listener;
 const client={auth:{
  getSession:async()=>({data:{session:{user:{id:'fixture'},access_token:'test-token'}}}),
  onAuthStateChange:fn=>{listener=fn;return {data:{subscription:{unsubscribe(){}}}};}
 },rpc(){calls++;return {setHeader(name,value){assert.equal(name,'Authorization');assert.equal(value,'Bearer test-token');return this;},abortSignal(){return Promise.resolve({data:'ok'});}};}};
 const online=await authenticatedQueue(client,'fixture',storage);
 assert.equal(online.durable,false);
 await assert.rejects(online.enqueue('case',{id:'one'}));assert.equal(calls,0);
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 await online.enqueue('case',{id:'two'});assert.equal(calls,1);
 listener('SIGNED_OUT',null);await assert.rejects(online.enqueue('case',{id:'three'}));assert.equal(calls,1);
 online.close();
}finally{
 for(const [key,previous] of [['locks',oldLocks],['onLine',oldOnline]]){
  if(previous)Object.defineProperty(navigator,key,previous);else delete navigator[key];
 }
}

const scoped = await import('../scoped-client.mjs');
let currentPrincipal = 'worker', releaseSession;
const auth = {getSession: () => new Promise(resolve => { releaseSession = () =>
  resolve({data:{session:{user:{id:currentPrincipal},access_token:'fixture-token'}}}); })};
const transport = scoped.scopedClient((_url,_key,options)=>options,'test','public',auth,'worker');
const token = transport.client.accessToken();
currentPrincipal='owner';releaseSession();
await assert.rejects(token,/Сессия/);
const delayed = transport.client.accessToken();
transport.close();currentPrincipal='worker';releaseSession();
await assert.rejects(delayed,/пространство/);
