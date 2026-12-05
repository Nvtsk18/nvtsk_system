import {gridWorkflow,applicationControl,shardControls} from '../grid-participation.mjs';
function runTests(make){
 const g=make(),listing={id:'case-1',visible:true,status:'open',roles:[{id:'dc',capacity:1},{id:'ac',capacity:2}]};
 const checks=[];
 function test(name,fn){fn();checks.push(name);}
 function ok(v){if(!v)throw Error('Assertion failed');}
 function rejects(fn){let failed=false;try{fn()}catch{failed=true}ok(failed);}
 let history=[],apps=[],a,b;
 test('Draft is never visible',()=>ok(!g.visible({...listing,status:'draft'})));
 test('Pause can remain visible without applications',()=>{ok(g.visible({...listing,status:'paused'}));ok(!g.accepting({...listing,status:'paused'}));});
 test('Hidden listing cannot be viewed',()=>rejects(()=>g.remember([], 'u1',{...listing,visible:false},1)));
 test('Recent history is deduplicated and scoped',()=>{history=g.remember(history,'u1',listing,1);history=g.remember(history,'u2',listing,2);history=g.remember(history,'u1',listing,3);ok(g.workspace(history,[],'u1').recent.length===1&&g.workspace(history,[],'u1').recent[0].viewedAt===3);});
 test('Individual cannot impersonate another user',()=>rejects(()=>g.submit(listing,[],'u1','dc',{kind:'individual',id:'u2'},true,1)));
 test('Unauthorized team rejected',()=>rejects(()=>g.submit(listing,[],'u1','dc',{kind:'team',id:'t1'},false,1)));
 test('Invalid role rejected',()=>rejects(()=>g.submit(listing,[],'u1','other',{kind:'individual',id:'u1'},true,1)));
 test('Pending application does not imply active work',()=>{let r=g.submit(listing,apps,'u1','dc',{kind:'team',id:'t1'},true,1);apps=r.applications;a=r.application;ok(g.workspace(history,apps,'u1').active.length===0);});
 test('Repeated application is idempotent',()=>{let r=g.submit(listing,apps,'u1','dc',{kind:'team',id:'t1'},true,2);ok(r.applications===apps);});
 test('Second applicant can request same role',()=>{let r=g.submit(listing,apps,'u2','dc',{kind:'company',id:'c1'},true,2);apps=r.applications;b=r.application;ok(apps.length===2);});
 test('Only organizer can approve',()=>rejects(()=>g.decide(listing,apps,false,a,'approved')));
 test('Approval moves application to active participation',()=>{apps=g.decide(listing,apps,true,a,'approved');ok(g.workspace(history,apps,'u1').active.length===1);});
 test('Repeated approval is idempotent',()=>ok(g.decide(listing,apps,true,a,'approved')===apps));
 test('Capacity prevents overbooking',()=>rejects(()=>g.decide(listing,apps,true,b,'approved')));
 test('Other account cannot see first account activity',()=>ok(g.workspace(history,apps,'u2').active.length===0));
 test('Late registration permits open roles',()=>ok(g.accepting({...listing,status:'late_registration'})));
 test('Paused listing rejects new application',()=>rejects(()=>g.submit({...listing,status:'paused'},[],'u1','ac',{kind:'individual',id:'u1'},true,4)));
 return checks;
}
const checks=runTests(gridWorkflow);console.log(`${checks.length} Grid participation checks passed`);

const l={id:'l',status:'open'},r={id:'r',remaining:2},rep={kind:'individual',id:'u'};
const app={listing:'l',role_id:'r',kind:'individual',representative:'u',status:'pending'};
function eq(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({a,b}));}
eq(applicationControl(l,r,rep,[]).enabled,true);
eq(applicationControl(l,r,rep,[app]).state,'pending');
eq(applicationControl({...l,status:'paused'},{...r,remaining:0},rep,[{...app,status:'approved'}]).state,'approved');
eq(applicationControl(l,r,rep,[{...app,status:'declined'}]).enabled,false);
eq(applicationControl(l,r,{kind:'team',id:'t'},[app]).enabled,true);
eq(applicationControl(l,{...r,remaining:0},rep,[]).state,'full');
eq(applicationControl({...l,status:'in_progress'},r,rep,[]).state,'closed');
eq(applicationControl(l,r,null,[]).enabled,false);
eq(shardControls({member_id:'u',status:'reserved'},'member','u'),{create:false,submit:true,master:false,accept:false});
eq(shardControls({member_id:'v',status:'reserved'},'member','u').submit,false);
eq(shardControls({member_id:'v',status:'submitted'},'manager','u').master,true);
eq(shardControls({member_id:'v',status:'master_accepted'},'manager','u').accept,false);
eq(shardControls({member_id:'v',status:'master_accepted'},'owner','u').accept,true);
eq(shardControls({member_id:'u',status:'accepted'},'owner','u').submit,false);
console.log('14 Case action state checks passed');
