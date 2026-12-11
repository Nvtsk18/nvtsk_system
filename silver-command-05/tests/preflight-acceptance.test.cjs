const test=require("node:test");
const assert=require("node:assert/strict");
require("../model.js");
const events=require("../adaptive-events.js");
const model=globalThis.NVModel, work=model.work;
const fresh=()=>model.validate(model.migrate({version:1,cases:[],shards:[],tasks:[],garage:[],crew:[{name:"A"},{name:"B"},{name:"C"},{name:"D"}]}));
function fixture(budget=1000) {
  let state=fresh();
  const cmd=(type,p)=>{state=model.apply(state,type,p);return state;};
  const as=id=>cmd("actor",{id});
  const shard=(id,price,extra={})=>cmd("shard",{id,caseId:"case",price,title:"Монтаж",kind:"DC",assignee:"member-0",skill:"dc-montage",...extra});
  const accept=(id="a")=>{as("member-0");cmd("submit",{shardId:id});as("lead");cmd("accept",{shardId:id});};
  cmd("case",{id:"case",title:"Учебная крыша",price:budget,city:"Stockach"});
  return {get data(){return state;},cmd,as,shard,accept,pool:()=>model.financialCase(state,"case")};
}
test("M01 · Creation issues the entire Case pool",()=>{
  const f=fixture().pool();assert.deepEqual([f.meritMinted,f.meritFree,f.meritReleased],[100000,100000,0]);
});
test("M02 · Shards reserve only remaining Merit",()=>{
  const x=fixture();x.shard("a",250);assert.equal(x.pool().meritFree,75000);x.shard("b",750);
  assert.deepEqual([x.pool().meritMinted,x.pool().meritLocked,x.pool().meritFree],[100000,100000,0]);assert.throws(()=>x.shard("c",1));
});
test("M03 · independent final Shard acceptance and illustrative value",()=>{
  const x=fixture();x.shard("a",250);x.shard("b",750);x.accept();
  const f=x.pool();assert.deepEqual([f.meritReleased,f.meritLocked,f.illustrativeFundCents,f.received,f.settled],[25000,75000,250,0,false]);
});
function submitted(){
  const x=fixture();x.shard("a",250);x.as("member-0");x.cmd("submit",{shardId:"a"});x.as("lead");return {format:1,data:x.data,history:[]};
}
const acceptCmd={commandId:"final-a",type:"accept",actorId:"lead",expectedRevision:0,payload:{shardId:"a"}};
test("G02 · No internal comparable transactions",()=>assert.match(work.priceReference(fresh()),/Недостаточно завершённых сделок/));
const acceptRecord=r=>events.prepare(r,acceptCmd,s=>model.apply(s,"accept",acceptCmd.payload));
test("M04 · persisted receipt deduplicates after reload and rejects mismatched payload",()=>{
  const rec=JSON.parse(JSON.stringify(acceptRecord(submitted())));assert.equal(acceptRecord(rec),rec);
  assert.throws(()=>events.prepare(rec,{...acceptCmd,payload:{shardId:"b"}},()=>{}));
  assert.equal(rec.audit.events.length,1);assert.deepEqual(events.replayRecord(rec.audit),rec.data);
  assert.equal(model.financialCase(rec.data,"case").meritReleased,25000);
});
test("M05 · Tasks and partial acceptance never unlock Merit",()=>{
  const x=fixture();x.shard("a",250,{volume:100,unit:"шт."});x.cmd("task",{id:"t",shardId:"a",title:"Разметка"});x.cmd("task-status",{taskId:"t",status:"done"});
  x.cmd("partial-work",{shardId:"a",volume:60});assert.equal(x.pool().meritReleased,0);
});
test("M06 · deterministic single reserve including SOLO and remainder in hundredths",()=>{
  for(const [n,amounts] of [[1,[1000000]],[2,[500000,500000]],[3,[500000,250000,250000]],[4,[300000,233334,233333,233333]]]){
    const x=fixture(10000);x.shard("a",10000);
    const shares=Array.from({length:n},(_,i)=>({memberId:"member-"+i,className:"PRO",cents:Math.floor(1000000/n)+(i===0?1000000%n:0)})).reverse();
    x.cmd("finance-shares",{shardId:"a",organizerId:"member-0",shares});x.accept();
    assert.deepEqual(x.data.shards[0].release.rows.map(r=>r.amount),amounts);
    assert.equal(x.pool().illustrativeFundCents,10000);assert.equal(x.pool().meritReleased,1000000);
  }
});
test("M07 · legacy snapshot retains policy, released amounts and cash",()=>{
  let d=fresh();d.cases.push({id:"old",title:"Архив",city:"Singen",price:100,economy:"free-v105",ownerId:"lead",
    fin:{active:true,ownerId:"lead",settled:true,receipts:[{id:"cash",ref:"legacy",cents:10000,date:"2026-11-25"}],payouts:[]}});
  d.shards.push({id:"s",caseId:"old",title:"Монтаж",kind:"DC",price:100,assignee:"member-0",status:"accepted"});
  const before=structuredClone(model.financialCase(d,"old"));const next=model.validate(model.migrate(d));
  assert.deepEqual(model.financialCase(next,"old"),before);assert.equal(before.meritPlatform,500);assert.deepEqual(model.migrate(next),next);
  const mixed=model.apply(next,"case",{id:"new",city:"Singen",title:"Монтаж",price:250});assert.deepEqual(model.financialCase(mixed,"old"),before);
});
test("E01/E02 · staged record, rejected writes and stale revisions",()=>{
  const stored=submitted(), proposed=acceptRecord(stored);assert.equal(stored.data.shards[0].status,"submitted");
  assert.deepEqual(work.skillGrid(stored.data,"personal","member-0"),[]);
  assert.throws(()=>events.prepare(proposed,{...acceptCmd,commandId:"another"},()=>{}),/вкладке/);
  assert.equal(acceptRecord(proposed),proposed);
});
function stockFixture(){
  const x=fixture();x.shard("a",250);x.cmd("material",{id:"rail",title:"Шина",sku:"RAIL",qty:0});
  const move=(id,type,qty,who="member-0")=>x.cmd("stock",{id,type,qty,recipientId:who,shardId:"a",itemId:"rail"});
  const balance=()=>work.inventory(x.data,"rail","a","member-0");
  move("receive","receive",40);return {x,move,balance};
}
test("E03 · compensating stock entry links the original",()=>{
  const {x}=stockFixture();const cmd={actorId:"lead",type:"stock-correction",commandId:"correction",expectedRevision:1,payload:{id:"fix",originalId:"receive",reason:"Ошибочная поставка"},corrects:"receive"};
  const before={...x.data,garage:x.data.garage.map(i=>({...i,qty:0})),moves:[]};
  const original=events.prepare({format:1,data:before},{...cmd,commandId:"receive",type:"stock",payload:{id:"receive"},expectedRevision:0,corrects:null},()=>x.data);
  const rec=events.prepare(original,cmd,s=>model.apply(s,cmd.type,cmd.payload));
  assert.equal(rec.data.moves[1].corrects,"receive");assert.equal(rec.audit.events[1].corrects,"receive");assert.equal(work.inventory(rec.data,"rail").onHand,0);assert.deepEqual(events.replayRecord(rec.audit),rec.data);
});
function crewFixture(){
  const x=fixture();x.cmd("team-create",{id:"team",title:"Смена",captainId:"member-0",memberIds:["member-0","member-1","member-2","member-3"]});x.shard("a",250);x.cmd("team-assign",{shardId:"a",teamId:"team"});return x;
}
const shift=(x,i,id="log"+i,start="2026-12-05T07:00:00Z",hours=8)=>{x.as("member-"+i);x.cmd("work-log",{id,shardId:"a",hours,start});x.as("lead");x.cmd("confirm-hours",{id});};
const hours=(x,scope,id)=>work.skillGrid(x.data,scope,id).reduce((n,c)=>n+c.hours,0);
test("P01 · one shift, three perspectives",()=>{const x=crewFixture();shift(x,0);assert.deepEqual([hours(x,"personal","member-0"),hours(x,"team","team"),hours(x,"company")],[8,8,8]);});
test("P02 · four people, one interval, 32 person-hours",()=>{const x=crewFixture();for(let i=0;i<4;i++)shift(x,i);assert.equal(hours(x,"team","team"),32);assert.equal(hours(x,"company"),32);});
test("P03 · consent, multiple memberships and historical participation",()=>{
  const x=crewFixture();shift(x,1);x.cmd("team-create",{id:"second",title:"Резерв",captainId:"lead",memberIds:["member-1"],consent:true});
  assert.deepEqual(x.data.teams[1].memberIds,["lead"]);x.as("member-1");x.cmd("team-join",{teamId:"second"});assert.equal(x.data.teams.filter(t=>t.memberIds.includes("member-1")).length,2);
  x.cmd("team-leave",{teamId:"team"});assert.equal(hours(x,"team","team"),8);assert.equal(hours(x,"team","second"),0);assert.equal(hours(x,"personal","member-1"),8);
});
test("P04 · overlap is per worker, whole hours and adjacent shifts",()=>{
  const x=crewFixture();shift(x,0);assert.throws(()=>shift(x,0,"overlap","2026-12-05T10:00:00Z"),/пересекаются/);
  assert.throws(()=>shift(x,0,"fraction","2026-12-06T07:00:00Z",8.5),/целые/);shift(x,0,"next","2026-12-05T15:00:00Z",1);assert.equal(hours(x,"company"),9);
});
test("V01 · just one skill grows from the same credit",()=>{const x=fixture();x.shard("a",250);x.accept();assert.deepEqual(work.skillGrid(x.data,"personal","member-0").map(c=>[c.skill,c.merit]),[["dc-montage",25000]]);assert.equal(model.meritPassport(x.data,"member-0").totals.released,25000);});
test("L01/L02/L03 · reserve, recipient custody, physical return and consumption",()=>{
  const {x,move,balance}=stockFixture();move("res","reserve",20);assert.equal(balance().onHand,40);assert.equal(balance().available,20);
  move("is","issue",20);assert.deepEqual([balance().onHand,balance().available,balance().custody],[20,20,20]);
  assert.throws(()=>move("wrong","return",1,"member-1"));move("ret","return",5);assert.deepEqual([balance().onHand,balance().custody],[25,15]);
  move("used","consume",15);x.accept();assert.deepEqual([balance().onHand,balance().custody,balance().consumed],[25,0,15]);
});
test("L04 · two listings reference one physical asset",()=>{
  const x=fixture();x.cmd("rental-partner",{id:"shop",name:"Garage",region:"Bodensee"});
  for(const id of ["one","two"])x.cmd("rental-listing",{id,partnerId:"shop",title:"Лифт",assetId:"lift",kind:"Подъёмники",dailyCents:10000});
  x.as("member-0");for(const id of ["one","two"])x.cmd("rental-request",{id:"rent-"+id,listingId:id,start:"2026-12-05",end:"2026-12-06"});
  x.as("lead");x.cmd("rental-confirm",{id:"rent-one"});assert.throws(()=>x.cmd("rental-confirm",{id:"rent-two"}));assert.equal(model.rentalQuote(x.data.rentals[0]).merit,0);assert.equal(model.rentalQuote(x.data.rentals[0]).fee,0);
});
test("L05 · compatible BOM caps feasible PV capacity",()=>{const x=fixture();for(const [id,qty] of [["module",40],["rail",60],["hook",120]])x.cmd("material",{id,title:id,sku:id,qty});const v=work.completeness(x.data,[{itemId:"module",perModule:1},{itemId:"rail",perModule:2},{itemId:"hook",perModule:4}],500);assert.equal(v.kWp,15);assert.equal(v.components[1].shortage,20);});
test("C01 · 60 of 100 accepted is 60% progress and zero released",()=>{const x=fixture();x.shard("a",250,{volume:100,unit:"модулей"});x.cmd("partial-work",{shardId:"a",volume:60});assert.equal(work.progress(x.data.shards),60);assert.equal(x.pool().meritReleased,0);});
test("C02 · both parties and atomic budget cap",()=>{
  const x=fixture();x.shard("a",250);x.shard("b",750);
  x.cmd("work-propose",{shardId:"a",cents:25100,scope:"Крепления"});assert.equal(x.data.shards[0].price,250);assert.throws(()=>x.cmd("work-agree",{shardId:"a"}));x.as("member-0");assert.throws(()=>x.cmd("work-agree",{shardId:"a"}));assert.equal(x.data.shards[0].price,250);
  const y=fixture();y.shard("a",250);y.cmd("work-propose",{shardId:"a",cents:30000,scope:"Крепления"});y.as("member-0");y.cmd("work-agree",{shardId:"a"});assert.equal(y.pool().meritLocked,30000);
});
test("C03 · disputed work and bilateral cancellation release only the reserve",()=>{
  const x=fixture();x.shard("a",250);x.cmd("work-dispute",{shardId:"a",reason:"Объём"});x.cmd("work-cancel",{shardId:"a"});assert.equal(x.pool().meritLocked,25000);x.as("member-0");x.cmd("work-cancel",{shardId:"a"});
  assert.deepEqual([x.pool().meritFree,x.pool().meritReleased,x.pool().received],[100000,0,0]);assert.throws(()=>x.cmd("work-cancel",{shardId:"a"}));
});
test("G01/G03 · one offer in Grid and map, negotiated by two parties, one Shard",()=>{
  const x=fixture();x.cmd("network-save",{network:{posts:[{id:"offer",author:"lead",created:"2026-12-05",kind:"offer",title:"PV",text:"Монтаж",region:"Bodensee",budget:250}],deals:[]}});
  assert.equal(work.market(x.data)[0].id,work.market(x.data,"Bodensee")[0].id);
  x.as("member-0");x.cmd("grid-contact",{id:"chat",postId:"offer"});x.cmd("grid-message",{id:"chat",text:"Бригада свободна"});
  x.cmd("grid-terms",{id:"chat",caseId:"case",cents:25000,scope:"Монтаж модулей",skill:"dc-montage"});x.as("lead");x.cmd("grid-confirm",{id:"chat",version:1});x.cmd("grid-confirm",{id:"chat",version:1});
  assert.equal(x.data.shards.length,1);assert.equal(x.data.network.deals.length,1);assert.equal(work.market(x.data,"Bodensee")[0].closedBy,"chat");assert.equal(x.pool().meritLocked,25000);
});
