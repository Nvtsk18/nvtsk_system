import test from 'node:test';
import assert from 'node:assert/strict';
import {euroCents,projectWorkspace} from '../mobile-cloud.mjs';
const base = {
  cases:[{id:'c',workspace_id:'w',budget_cents:12345,allocated_cents:1234},{id:'outside',workspace_id:'other'}],
  shards:[{id:'s',case_id:'c',member_id:'u',value_cents:1234,status:'accepted'}],
  merit:[{shard_id:'s',member_id:'u',amount_cents:1234,tag:'HAND'}]
};
test('workspace projection keeps authorized allocation and original ledger values',()=>{
 const [mine]=projectWorkspace({...base,role:'owner'},[{id:'u',nickname:'Montage'}],'w','owner');
 assert.equal(mine.allocated,1234);assert.equal(mine.shards[0].member,'u');assert.equal(mine.shards[0].memberLabel,'Montage');
 assert.equal(mine.shards[0].merit,1234);
});
test('manager and member projections protect owner totals',()=>{
 for(const role of ['manager','member']){
  const result=projectWorkspace({...base,role},[],'w','other');
  assert.equal(result.length,1);assert.equal(result[0].budget,null);assert.equal(result[0].shards[0].value,null);
 }
});
test('German and decimal-point inputs convert exactly to integer cents',()=>{
 for(const [input,cents] of [['23,01',2301],['0.07',7],['1',100],['20.5',2050]])assert.equal(euroCents(input),cents);
 for(const input of ['0','1,234','2e4','-0,1','abc','99999999999999999999'])assert.throws(()=>euroCents(input));
});
