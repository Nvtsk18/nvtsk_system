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
