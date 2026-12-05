import assert from 'node:assert/strict';
import {participationAPI} from '../grid-network-api.mjs';
const calls=[];const api=participationAPI(async(name,args)=>{calls.push([name,args]);return 'server';});
assert.equal(await api.snapshot(),'server');
await api.view('case');await api.apply('case','role','team','team-id');await api.decide('app','approved');
assert.deepEqual(calls,[['grid_network_snapshot',undefined],['grid_network_action',{action:'view',payload:{listing:'case'}}],['grid_network_action',{action:'apply',payload:{listing:'case',role:'role',kind:'team',representative:'team-id'}}],['grid_network_action',{action:'decide',payload:{application:'app',decision:'approved'}}]]);
const broken=participationAPI(async()=>{throw Error('offline')});await assert.rejects(broken.apply('case','role','individual','u'),/offline/);
console.log('Grid network API contract checks passed');
