import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';

const base = new URL(process.env.API_URL || 'http://127.0.0.1:54321');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname), 'Local Supabase only');
const key = process.env.ANON_KEY;
assert.ok(key, 'Local public API key is required');
async function request(path, session, payload, method = 'POST', fileType) {
  const response = await fetch(new URL(path, base), {
    method, redirect:'error',
    headers:{apikey:key, Authorization:'Bearer '+(session?.access_token || key),
      'Content-Type':fileType || 'application/json'},
    body:payload===undefined ? undefined : fileType ? payload : JSON.stringify(payload)
  });
  const body=await response.text();
  if(!response.ok)throw Error(path+' HTTP '+response.status+' '+body.slice(0,350));
  return body ? JSON.parse(body) : null;
}
const id=()=>crypto.randomUUID();
const password='Pilot-'+id();
async function signup(label){
  const email=label+'-'+id()+'@example.test';
  const session=await request('/auth/v1/signup',null,{email,password});
  assert.ok(session.access_token && session.user.id,'Local signup must return an authenticated session');
  return session;
}
const rpc=(s,name,args={})=>request('/rest/v1/rpc/'+name,s,args);
const owner=await signup('owner'), worker=await signup('worker'), manager=await signup('manager'), outsider=await signup('other');
const w=await rpc(owner,'create_workspace',{p_name:'Pilot QA'});
for(const [s,role] of [[worker,'member'],[manager,'manager']]){
  const invite=await rpc(owner,'invite_member',{p_workspace:w,p_email:s.user.email,p_role:role});
  assert.equal(await rpc(s,'accept_invite',{p_invite:invite}),w);
}
try {
  const ownSpaces=await request('/rest/v1/workspaces?select=id',outsider,undefined,'GET');
  assert.equal(ownSpaces.some(row=>row.id===w),false);
} catch(error) {
  // Explicit privilege denial is also a valid isolation outcome.
  assert.match(error.message,/HTTP 403 .*"code":"42501"/);
}
const revisions=s=>request('/rest/v1/dna_revisions?workspace_id=eq.'+w+'&select=revision&order=revision.desc&limit=1',s,undefined,'GET');
assert.equal((await revisions(outsider)).length,0);
const initialRevision=Number((await revisions(worker))[0].revision);
assert.ok(Number.isSafeInteger(initialRevision) && initialRevision>0);
for(const session of [owner,manager,worker]){
  assert.equal(Number((await revisions(session))[0].revision),initialRevision);
  assert.equal(await rpc(session,'dna_revision_member',{p_workspace:w}),true);
}
assert.equal(await rpc(outsider,'dna_revision_member',{p_workspace:w}),false);
const otherWorkspace=await rpc(outsider,'create_workspace',{p_name:'Other isolated workspace'});
const allRevisions=s=>request('/rest/v1/dna_revisions?select=workspace_id,revision',s,undefined,'GET');
for(const session of [owner,manager,worker]){
  const rows=await allRevisions(session);
  assert.ok(rows.length>0 && rows.every(row=>row.workspace_id===w));
}
for(const member of [owner,manager,worker])assert.deepEqual((await rpc(member,'my_workspaces')).map(row=>row.id),[w]);
assert.deepEqual((await rpc(outsider,'my_workspaces')).map(row=>row.id),[otherWorkspace]);
const postId=id(),post={w,i:postId,message:'Material delivery confirmed'};
await Promise.all([rpc(worker,'publish_grid_post',post),rpc(worker,'publish_grid_post',post)]);
const posts=await rpc(owner,'workspace_grid_feed',{w});
assert.equal(posts.length,1);assert.equal(posts[0].author,worker.user.id);assert.equal(posts[0].body,post.message);
assert.deepEqual(await rpc(outsider,'workspace_grid_feed',{w}),[]);
const otherRows=await allRevisions(outsider);
assert.ok(otherRows.length>0 && otherRows.every(row=>row.workspace_id===otherWorkspace));
await assert.rejects(allRevisions(null),/HTTP (401|403)/);
await assert.rejects(request('/rest/v1/workspace_members?select=workspace_id,user_id',worker,undefined,'GET'),/HTTP 403 .*"code":"42501"/);

const team=await rpc(owner,'team_create',{w,n:'PV'});
await rpc(owner,'team_membership',{t:team,u:worker.user.id,active:true});
const c=id(), shard=id(), op=id();
const create={p_workspace:w,p_operation:op,p_command:'case',p_payload:{id:c,budget:100000}};
await Promise.all([rpc(owner,'sync_operation',create),rpc(owner,'sync_operation',create)]);
await rpc(worker,'grid_set_availability',{w,skills:['PV'],minutes:480});
const candidates=await rpc(owner,'grid_candidates',{c,required_skills:['PV'],required_minutes:120});
assert.ok(candidates.some(row=>row.user_id===worker.user.id && row.status==='candidate'));
const deal=await rpc(owner,'create_agreement',{p_case:c,p_party:worker.user.id,p_kind:'base',
  p_terms:{mode:'fixed',amount_cents:25000,scope:'PV Montage'}});
await rpc(worker,'accept_agreement',{p_id:deal,p_version:1});
await rpc(owner,'assign_case_team',{c,t:team});
await rpc(owner,'tx_create_shard',{p_case:c,p_id:shard,p_member:worker.user.id,p_value:25000});
const forecast=await rpc(owner,'team_forecast',{c,t:team,k:'PV',u:2,m:120});
await rpc(owner,'stock_add',{w,k:'rail',u:'pcs',q:4});
const reservations=await Promise.allSettled(Array.from({length:8},()=>rpc(owner,'reserve_material',{i:id(),c,k:'rail',q:3})));
assert.equal(reservations.filter(x=>x.status==='fulfilled').length,1);
await assert.rejects(rpc(owner,'reserve_material',{i:id(),c,k:'rail',q:2}));
const log=id();
await rpc(worker,'log_work',{i:log,s:shard,d:new Date().toISOString().slice(0,10),m:120});
await rpc(manager,'confirm_work',{i:log});
const registration={p_case:c,p_shard:shard,p_filename:'roof.webp',p_operation:id()};
const registrations=await Promise.all(Array.from({length:8},()=>rpc(worker,'register_evidence',registration)));
const [evidence]=registrations;
assert.ok(evidence && registrations.every(value=>value===evidence));
await assert.rejects(rpc(worker,'register_evidence',{...registration,p_filename:'different.webp'}));
await assert.rejects(rpc(worker,'register_evidence',{...registration,p_shard:null}));
await assert.rejects(rpc(outsider,'register_evidence',registration));
await assert.rejects(rpc(null,'register_evidence',registration));
const legacyFile={p_case:c,p_shard:shard,p_filename:'old-report.pdf'};
const oldId=await rpc(worker,'register_evidence',legacyFile);
const recovery={...legacyFile,p_operation:id(),p_recover_legacy:true};
assert.equal(await rpc(worker,'register_evidence',recovery),oldId);
assert.equal(await rpc(worker,'register_evidence',recovery),oldId);
const ambiguous={...legacyFile,p_filename:'old-same.jpg'};
await rpc(worker,'register_evidence',ambiguous);
await rpc(worker,'register_evidence',ambiguous);
await assert.rejects(rpc(worker,'register_evidence',{...ambiguous,p_operation:id(),p_recover_legacy:true}),/Cannot identify/);
console.log('Evidence registration: 8 concurrent retries, payload binding, independent accounts and legacy receipts passed.');
assert.equal(await rpc(worker,'evidence_receipt',{p_case:c,p_shard:shard,p_id:evidence}),false);
await assert.rejects(rpc(outsider,'evidence_receipt',{p_case:c,p_shard:shard,p_id:evidence}));
await assert.rejects(rpc(worker,'evidence_receipt',{p_case:c,p_shard:id(),p_id:evidence}));
const caseEvidence=await rpc(owner,'register_evidence',{p_case:c,p_shard:null,p_filename:'case.pdf'});
assert.equal(await rpc(owner,'evidence_receipt',{p_case:c,p_shard:null,p_id:caseEvidence}),false);
const photo=await readFile(new URL('../art/roof.webp',import.meta.url));
await request('/storage/v1/object/nvtsk-evidence/'+evidence,worker,photo,'POST','image/webp');
assert.equal(await rpc(worker,'evidence_receipt',{p_case:c,p_shard:shard,p_id:evidence}),true);
assert.ok((await rpc(worker,'list_evidence',{p_case:c})).some(row=>row.id===evidence && row.shard_id===shard && row.uploader===worker.user.id));
const advance=(session,action,extra={})=>rpc(session,'tx_advance_shard',{p_id:shard,p_action:action,...extra});
await advance(worker,'submit',{p_evidence:[evidence]});
await advance(manager,'master_accept');
const acceptance=await Promise.allSettled(Array.from({length:8},()=>advance(owner,'client_accept',{p_tag:'HAND'})));
assert.ok(acceptance.some(x=>x.status==='fulfilled'));
const acceptedSnapshot=await rpc(owner,'workspace_snapshot',{p_workspace:w});
assert.equal(acceptedSnapshot.merit.filter(x=>x.shard_id===shard).length,1);
const pay=id();
const paymentArgs={p_id:pay,p_shard:shard,p_amount:10000,p_reference:'bank-'+id()};
const competing=await Promise.allSettled([rpc(owner,'record_bank_payment',paymentArgs),rpc(owner,'record_bank_payment',{...paymentArgs,p_id:id()})]);
assert.equal(competing.filter(x=>x.status==='fulfilled').length,2);
const winning=competing[0].value;assert.equal(competing[1].value,winning);
const contenders=await Promise.allSettled(Array.from({length:6},()=>rpc(owner,'record_bank_payment',{...paymentArgs,p_id:id(),p_amount:15000,p_reference:'other-'+id()})));
assert.equal(contenders.filter(x=>x.status==='fulfilled').length,1);
const remainder=contenders.find(x=>x.status==='fulfilled').value;
await Promise.all([rpc(worker,'confirm_payment',{p_id:remainder}),rpc(worker,'confirm_payment',{p_id:remainder})]);
assert.equal((await rpc(owner,'payment_history',{p_case:c})).length,2);
assert.equal((await rpc(outsider,'payment_history',{p_case:c})).length,0);
await Promise.all([rpc(owner,'record_bank_payment',{...paymentArgs,p_id:winning}),rpc(owner,'record_bank_payment',{...paymentArgs,p_id:winning})]);
await assert.rejects(rpc(owner,'record_bank_payment',{...paymentArgs,p_id:winning,p_amount:24999}));
await assert.rejects(rpc(outsider,'record_bank_payment',{...paymentArgs,p_id:winning}));
await assert.rejects(rpc(manager,'record_bank_payment',{...paymentArgs,p_id:winning}));
await assert.rejects(rpc(owner,'confirm_payment',{p_id:winning}));
await assert.rejects(rpc(outsider,'confirm_payment',{p_id:winning}));
assert.equal(await rpc(owner,'record_bank_payment',{...paymentArgs,p_id:id(),p_reference:paymentArgs.p_reference}),winning);
await Promise.all([1,2].map(()=>rpc(worker,'confirm_payment',{p_id:winning})));
assert.equal(Number(await rpc(owner,'my_creator_merit')),250);
const company=await rpc(owner,'company_dna',{w});
assert.equal(Number(company.merit.HAND),250);
assert.equal(Number(company.confirmed_hours),2);
assert.equal(Number(company.teams.find(t=>t.id===team).merit.HAND),250);
const secondForecast=await rpc(owner,'team_forecast',{c,t:team,k:'PV',u:2,m:130});
const results=await Promise.allSettled([forecast,secondForecast].map(f=>rpc(owner,'learning_confirm_result',{f,u:2})));
assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
const history=await rpc(owner,'learning_history',{w});
assert.equal(Number(history.forecasts.find(f=>[forecast,secondForecast].includes(f.id)&&f.result).result.actual_minutes),120);
assert.ok(Number((await revisions(worker))[0].revision)>initialRevision);
assert.equal((await revisions(outsider)).length,0);
await assert.rejects(request('/rest/v1/dna_revisions',worker,{workspace_id:w,revision:999}));
// Real PostgREST contracts: no service-role credentials or mocked identities.
for(const session of [owner,manager,worker]){
 const snapshot=await rpc(session,'workspace_snapshot',{p_workspace:w});
 for(const field of ['cases','shards','merit'])assert.ok(Array.isArray(snapshot[field]),field);
 assert.ok(snapshot.shards.some(x=>x.id===shard));
 const logs=await rpc(session,'list_work_logs',{w});
 assert.ok(Array.isArray(logs));
 assert.ok(logs.some(x=>x.shard_id===shard&&Number(x.minutes)===120&&x.confirmed===true));
}
for(const session of [owner,manager]){
 const resources=await rpc(session,'resource_snapshot',{w});
 assert.ok(Array.isArray(resources.inventory)&&Array.isArray(resources.reservations));
 const rail=resources.inventory.find(x=>x.sku==='rail');
 assert.equal(Number(rail.quantity),4);
 assert.equal(Number(rail.reserved),3);
 const dna=await rpc(session,'company_dna',{w});
 assert.ok(Array.isArray(dna.teams)&&typeof dna.merit==='object');
}
for(const session of [worker,outsider]){
 await assert.rejects(rpc(session,'resource_snapshot',{w}));
 await assert.rejects(rpc(session,'company_dna',{w}));
}
for(const session of [manager,worker,outsider]){
 await assert.rejects(rpc(session,'case_finance',{p_case:c}));
}
const finance=await rpc(owner,'case_finance',{p_case:c});
assert.equal(Number(finance.paid_cents),25000);
assert.equal(Number(finance.outstanding_cents),0);
for(const session of [owner,worker]){
 const payments=await rpc(session,'payment_history',{p_case:c});
 assert.equal(payments.length,2);
 assert.equal(payments.reduce((n,p)=>n+Number(p.amount_cents),0),25000);
 assert.ok(payments.every(p=>p.shard_id===shard&&p.bank_reference&&p.confirmed_at));
}
assert.deepEqual(await rpc(manager,'payment_history',{p_case:c}),[]);
for(const [name,args] of [['workspace_snapshot',{}],['record_bank_payment',{p_id:id(),p_shard:shard,p_amount:1}],['reserve_material',{i:id(),c,k:'rail'}],['learning_confirm_result',{f:forecast}]]){
 await assert.rejects(rpc(owner,name,args),/HTTP (400|404)/);
}
// Exercise Silver Island under real participant sessions.
const dialog=await rpc(owner,'create_dialog',{p_workspace:w,p_users:[worker.user.id],p_case:c,p_shard:shard});
const note={p_dialog:dialog,p_id:id(),p_body:'Work report ready'};
await Promise.all([rpc(owner,'send_message',note),rpc(owner,'send_message',note)]);
assert.deepEqual((await rpc(worker,'list_messages',{p_dialog:dialog})).map(m=>m.body),[note.p_body]);
await rpc(worker,'mark_message_read',{p_id:note.p_id});
assert.deepEqual(await rpc(outsider,'list_messages',{p_dialog:dialog}),[]);

// Fully allocate a second isolated Case. Only one competing Shard can reserve the same budget.
const installer=await signup('budget');
const raceWorkspace=await rpc(installer,'create_workspace',{p_name:'Budget concurrency'});
const case2=id(),budget2=1234;
const sync=(command,payload)=>rpc(installer,'sync_operation',{p_workspace:raceWorkspace,p_operation:id(),p_command:command,p_payload:payload});
await sync('case',{id:case2,budget:budget2});
const proposals=Array.from({length:4},()=>id());
const reservations2=await Promise.allSettled(proposals.map(s=>sync('shard',{id:s,caseId:case2,member:installer.user.id,value:budget2})));
assert.equal(reservations2.filter(x=>x.status==='fulfilled').length,1);
const chosen=proposals[reservations2.findIndex(x=>x.status==='fulfilled')];
const report=await readFile(new URL('./fixtures/work-report.pdf',import.meta.url));
const reportId=await rpc(installer,'register_evidence',{p_case:case2,p_shard:chosen,p_filename:'work-report.pdf'});
await request('/storage/v1/object/nvtsk-evidence/'+reportId,installer,report,'POST','application/pdf');
const download=await fetch(new URL('/storage/v1/object/authenticated/nvtsk-evidence/'+reportId,base),{headers:{apikey:key,Authorization:'Bearer '+installer.access_token}});
assert.equal(download.status,200);
assert.deepEqual(Buffer.from(await download.arrayBuffer()),report);
await sync('advance',{id:chosen,action:'submit',evidence:[reportId]});
await sync('advance',{id:chosen,action:'master_accept'});
await sync('advance',{id:chosen,action:'client_accept',tag:'HEAD'});
const complete=await rpc(installer,'workspace_snapshot',{p_workspace:raceWorkspace});
assert.equal(complete.cases[0].allocated_cents,budget2);
assert.deepEqual(complete.shards.map(s=>s.status),['accepted']);
assert.deepEqual(complete.merit.map(m=>[m.tag,m.amount_cents]),[['HEAD',budget2]]);

await request('/auth/v1/logout',worker);
const again=await request('/auth/v1/token?grant_type=password',null,{email:worker.user.email,password});
const snap=await rpc(again,'workspace_snapshot',{p_workspace:w});
assert.deepEqual(snap.shards.map(s=>s.status),['accepted']);
assert.equal(snap.merit.length,1);
assert.equal(Number(snap.merit[0].amount_cents),25000);
console.log('Local Auth, workspaces, Grid, agreements, real Storage, acceptance, ledger, payment, DNA, Learning and re-login passed.');

if(process.env.PILOT_FIXTURE){
  await writeFile(process.env.PILOT_FIXTURE,JSON.stringify({
    owner:owner.user.email,manager:manager.user.email,managerId:manager.user.id,worker:worker.user.email,workerId:worker.user.id,
    outsider:outsider.user.email,otherWorkspace,password,workspace:w,caseId:c
  }),{mode:0o600,flag:'wx'});
}
