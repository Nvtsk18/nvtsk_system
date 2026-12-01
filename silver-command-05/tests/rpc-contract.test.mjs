import assert from 'node:assert/strict';
import {unifiedAPI} from '../unified-api.mjs';
let call, failure=null;
const response={marker:true};
const api=unifiedAPI({auth:{},storage:{from:name=>{assert.equal(name,'nvtsk-evidence');return {};}},rpc:async(name,args)=>{call={name,args};return {data:response,error:failure};}});
const cases=[
[api.workspace.snapshot,['w'],'workspace_snapshot',{p_workspace:'w'}],
[api.workspace.create,['n'],'create_workspace',{p_name:'n'}],
[api.workspace.invite,['w','e','member'],'invite_member',{p_workspace:'w',p_email:'e',p_role:'member'}],
[api.workspace.accept,['i'],'accept_invite',{p_invite:'i'}],
[api.sync,['w','i','case',{}],'sync_operation',{p_workspace:'w',p_operation:'i',p_command:'case',p_payload:{}}],
[api.chat.dialogs,[],'list_dialogs',{}],
[api.chat.create,['w',['u']],'create_dialog',{p_workspace:'w',p_users:['u'],p_case:null,p_shard:null}],
[api.chat.messages,['d'],'list_messages',{p_dialog:'d'}],
[api.chat.send,['d','i','b'],'send_message',{p_dialog:'d',p_id:'i',p_body:'b'}],
[api.chat.read,['i'],'mark_message_read',{p_id:'i'}],
[api.chat.unread,[],'unread_messages',{}],
[api.deals.create,['c','u','base',{}],'create_agreement',{p_case:'c',p_party:'u',p_kind:'base',p_terms:{}}],
[api.deals.propose,['i',1,{}],'propose_agreement',{p_id:'i',p_expected:1,p_terms:{}}],
[api.deals.accept,['i',1],'accept_agreement',{p_id:'i',p_version:1}],
[api.deals.read,['i'],'read_agreement',{p_id:'i'}],
[api.finance.summary,['c'],'case_finance',{p_case:'c'}],
[api.finance.payment,['i','s',100,'ref'],'record_bank_payment',{p_id:'i',p_shard:'s',p_amount:100,p_reference:'ref'}],
[api.finance.history,['c'],'payment_history',{p_case:'c'}],
[api.finance.confirm,['i'],'confirm_payment',{p_id:'i'}],
[api.finance.expense,['i','c',100,'x'],'record_expense',{p_id:'i',p_case:'c',p_amount:100,p_description:'x'}],
[api.finance.creatorMerit,[],'my_creator_merit',{}],
[api.resources.add,['w','k','u',4],'stock_add',{w:'w',k:'k',u:'u',q:4}],
[api.resources.reserve,['i','c','k',2],'reserve_material',{i:'i',c:'c',k:'k',q:2}],
[api.resources.finish,['i',true],'finish_reservation',{i:'i',issue:true}],
[api.resources.asset,['i','w','n','transport',100],'add_asset',{i:'i',w:'w',n:'n',k:'transport',rate:100}],
[api.resources.book,['i','a','c','b','e'],'book_asset',{i:'i',a:'a',c:'c',b:'b',e:'e'}],
[api.resources.capacity,['w',{}],'resource_capacity',{w:'w',bom:{}}],
[api.time.log,['i','s','d',60],'log_work',{i:'i',s:'s',d:'d',m:60}],
[api.time.confirm,['i'],'confirm_work',{i:'i'}],
[api.time.hours,['w'],'confirmed_hours',{w:'w'}],
[api.grid.availability,['w',[],60],'grid_set_availability',{w:'w',skills:[],minutes:60}],
[api.grid.candidates,['c',[],60],'grid_candidates',{c:'c',required_skills:[],required_minutes:60}],
[api.grid.readiness,['c',{},[],60,'b','e',true],'grid_readiness',{c:'c',bom:{},skills:[],minutes:60,b:'b',e:'e',transport:true}]
];
for(const [fn,args,name,expected] of cases){
assert.equal(await fn(...args),response,name);
assert.deepEqual(call,{name,args:expected});
failure=new Error('denied');
await assert.rejects(fn(...args),e=>e===failure);
failure=null;
}
console.log(cases.length+' RPC adapter contracts passed');

for(const [read,name,arg] of [['logs','list_work_logs','w'],['teams','team_list','w'],['agreements','list_agreements','w'],['resources','resource_snapshot','w'],['company','company_dna','w'],['assignment','case_team','c'],['learning','learning_history','w']]){
 assert.equal(await api.read[read]('selected'),response);
 assert.deepEqual(call,{name,args:{[arg]:'selected'}});
}
console.log('7 RC13 read adapter contracts passed');
