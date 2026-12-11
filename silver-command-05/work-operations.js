/* Additional commands on the existing local workspace graph. Money is in euro cents. */
(function(root) {
  "use strict";
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const idOk=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
  const positive=n=>Number.isSafeInteger(n)&&n>0;
  const skills={"dc-montage":"Монтаж PV-модулей (DC Montage)","dc-cable":"Прокладка DC-кабеля",ac:"AC-монтаж",elektro:"Электромонтаж",plan:"Проектирование"};
  const stockKinds=["reserve","unreserve","issue","return","consume","receive","writeoff"];
  const member=(d,id)=>d.crew.some(p=>p.id===id);
  const owner=(d,sh)=>d.cases.find(c=>c.id===sh.caseId)?.ownerId||"lead";
  const roster=(d,sh)=>[...new Set([sh.assignee,...(sh.shares||[]).map(r=>r.memberId),...(sh.participants||[])].filter(Boolean))];
  const live=sh=>sh && sh.status!=="accepted" && sh.phase!=="cancelled";
  function inventory(d,itemId,shardId,recipientId) {
    const item=d.garage.find(x=>x.id===itemId);
    check(item,"Материал не найден");
    let reserved=0, forShard=0, custody=0, consumed=0;
    for (const m of d.moves.filter(m=>m.itemId===itemId)) {
      const delta=m.type==="reserve"?m.qty:m.type==="unreserve"?-m.qty:m.type==="issue"?-(m.fromReserve||0):0;
      reserved+=delta;
      if (m.shardId===shardId) forShard+=delta;
      if ((!shardId||m.shardId===shardId)&&(!recipientId||recipientId===m.recipientId)) {
        custody+=m.type==="issue"?m.qty:["consume","return"].includes(m.type)?-m.qty:0;
      }
      if (m.type==="consume") consumed+=m.qty;
    }
    return {onHand:item.qty,available:item.qty-reserved,reserved,forShard,custody,consumed};
  }
  function completeness(d,bom,watts) {
    check(Array.isArray(bom)&&bom.length&&positive(watts)&&new Set(bom.map(r=>r.itemId)).size===bom.length,"Укажите полный состав комплекта и мощность модуля");
    const components=bom.map(r=>{
      check(positive(r.perModule),"Некорректная норма материала");
      const qty=inventory(d,r.itemId).available;
      return {...r,available:qty,sets:Math.floor(qty/r.perModule)};
    });
    const modules=Math.min(...components.map(r=>r.sets)), target=Math.max(...components.map(r=>r.sets));
    return {modules,kWp:modules*watts/1000,components:components.map(r=>({...r,shortage:Math.max(0,target*r.perModule-r.available)}))};
  }
  function validate(d) {
    const logs=d.workLogs||[], ids=new Set(), confirmed=new Map();
    for (const l of logs) {
      const start=Date.parse(l.start),end=Date.parse(l.end);
      check(idOk(l.id)&&!ids.has(l.id)&&member(d,l.memberId)&&d.shards.some(s=>s.id===l.shardId)&&
        positive(l.hours)&&l.hours<=24&&end-start===l.hours*3600000&&["pending","confirmed"].includes(l.status),"Некорректная запись часов");
      ids.add(l.id);
      if(l.status!=="confirmed")continue;
      const prior=confirmed.get(l.memberId)||[];
      check(!prior.some(([a,b])=>start<b&&a<end),"Подтверждённые смены пересекаются");
      prior.push([start,end]);confirmed.set(l.memberId,prior);
    }
    for (const item of d.garage) check(inventory(d,item.id).available>=0,"Резерв превышает доступный склад");
    for(const s of d.shards) {
      if(s.release) {
        const c=d.cases.find(c=>c.id===s.caseId),r=s.release;
        check(c?.meritPolicy==="case-pool-v1"&&s.status==="accepted"&&Array.isArray(r.rows)&&r.rows.length&&
          r.rows.every(x=>member(d,x.memberId)&&Number.isSafeInteger(x.amount)&&x.amount>=0)&&
          new Set(r.rows.map(x=>x.memberId)).size===r.rows.length&&r.rows.reduce((n,x)=>n+x.amount,0)===Math.round(s.price*100),"Некорректная запись начисления Merit");
      }
    }
  }
  function stock(d,p) {
    const item=d.garage.find(x=>x.id===p.itemId), sh=d.shards.find(s=>s.id===p.shardId);
    check(idOk(p.id)&&item&&positive(p.qty)&&stockKinds.includes(p.type),"Проверьте материал и количество");
    const admin=["Руководитель","Кладовщик"].includes(d.crew.find(m=>m.id===d.actor)?.role);
    const warehouseOnly=["receive","writeoff"].includes(p.type);
    check(admin&&(warehouseOnly||live(sh)),"Действие недоступно для этой роли или статуса");
    const bal=inventory(d,item.id,sh?.id,p.recipientId);
    const move={id:p.id,itemId:item.id,shardId:warehouseOnly?null:sh.id,actor:d.actor,type:p.type,qty:p.qty,recipientId:null};
    if (["issue","return","consume"].includes(p.type)) {
      check(member(d,p.recipientId),"Укажите получателя");move.recipientId=p.recipientId;
    }
    if(p.type==="reserve"||p.type==="writeoff")check(p.qty<=bal.available,"Недостаточно свободного материала");
    if(p.type==="unreserve")check(p.qty<=bal.forShard,"Количество превышает резерв");
    if(p.type==="issue"){
      check([owner(d,sh),...roster(d,sh)].includes(p.recipientId),"Получатель должен участвовать в Case");
      move.fromReserve=Math.min(bal.forShard,p.qty);
      check(p.qty<=bal.available+move.fromReserve,"Недостаточно материала на складе");
    }
    if(["return","consume"].includes(p.type))check(p.qty<=bal.custody,"Возврат или расход превышает выдачу этому участнику");
    if(p.type==="writeoff")check(typeof p.reason==="string"&&p.reason.trim().length>=3,"Укажите причину списания");
    if(p.reason)move.reason=p.reason;
    if(p.corrects)move.corrects=p.corrects;
    if(["receive","return"].includes(p.type))item.qty+=p.qty;
    if(["issue","writeoff"].includes(p.type))item.qty-=p.qty;
    d.moves.push(move);
  }
  function apply(d,type,p) {
    const sh=d.shards.find(s=>s.id===p.shardId);
    switch(type) {
      case "work-profile": {
        const me=d.crew.find(m=>m.id===d.actor);
        check(p.cents===null||Number.isSafeInteger(p.cents)&&p.cents>=0,"Проверьте ставку");
        check(["free","busy","partial","agreement"].includes(p.availability),"Выберите доступность");
        if(p.cents===null)delete me.rateCents;else me.rateCents=p.cents;
        me.availability=p.availability;break;
      }
      case "work-log": {
        check(live(sh)&&roster(d,sh).includes(d.actor)&&positive(p.hours)&&p.hours<=24&&Number.isFinite(Date.parse(p.start)),"Введите целые часы по своей работе");
        const start=new Date(p.start);
        (d.workLogs||=[]).push({id:p.id,memberId:d.actor,shardId:sh.id,teamId:sh.teamId||null,skill:sh.skill||null,
          start:start.toISOString(),end:new Date(+start+p.hours*3600000).toISOString(),hours:p.hours,status:"pending"});
        break;
      }
      case "confirm-hours": {
        const log=d.workLogs?.find(x=>x.id===p.id),s=log&&d.shards.find(x=>x.id===log.shardId);
        check(log?.status==="pending"&&(s.createdBy||owner(d,s))===d.actor,"Подтверждает создатель Shard");
        log.status="confirmed";log.confirmedBy=d.actor;break;
      }
      case "team-invite": case "team-join": case "team-leave": {
        const team=d.teams.find(t=>t.id===p.teamId);check(team,"Бригада не найдена");
        team.invites||=[];
        if(type==="team-invite") {
          check(team.captainId===d.actor&&member(d,p.memberId)&&!team.memberIds.includes(p.memberId)&&!team.invites.includes(p.memberId),"Приглашение недоступно");
          team.invites.push(p.memberId);
        }else if(type==="team-join"){
          check(team.invites.includes(d.actor)&&!team.memberIds.includes(d.actor),"Нужно приглашение");
          team.memberIds.push(d.actor);team.invites=team.invites.filter(id=>id!==d.actor);
        }else{
          check(team.captainId!==d.actor&&team.memberIds.includes(d.actor),"Сначала передайте руководство бригадой");
          team.memberIds=team.memberIds.filter(id=>id!==d.actor);
        }
        break;
      }
      case "partial-work": {
        check(live(sh)&&owner(d,sh)===d.actor&&positive(sh.volume)&&positive(p.volume)&&
          p.volume>(sh.acceptedVolume||0)&&p.volume<sh.volume,"Проверьте принятый объём");
        sh.acceptedVolume=p.volume;break;
      }
      case "work-propose": {
        check(live(sh)&&[owner(d,sh),sh.assignee].includes(d.actor)&&!sh.proposal&&
          Number.isSafeInteger(p.cents)&&p.cents>0&&typeof p.scope==="string"&&p.scope.trim().length>0&&p.scope.length<=2000,"Нужны цена и объём работ");
        sh.proposal={by:d.actor,cents:p.cents,scope:p.scope.trim()};break;
      }
      case "work-agree": {
        const terms=sh?.proposal;
        check(live(sh)&&terms&&d.actor!==terms.by&&[owner(d,sh),sh.assignee].includes(d.actor)&&sh.status==="draft","Нужно согласие второй стороны");
        const project=d.cases.find(c=>c.id===sh.caseId);
        check(!project.fin,"Условия заблокированы активным финансовым планом");
        check(!sh.shares||terms.cents===Math.round(sh.price*100),"Обновите согласованное распределение долей");
        sh.price=terms.cents/100;sh.notes=terms.scope;sh.phase="agreed";delete sh.proposal;break;
      }
      case "work-start": check(live(sh)&&sh.phase==="agreed"&&sh.assignee===d.actor,"Сначала согласуйте работу");sh.phase="in-progress";break;
      case "work-dispute": check(live(sh)&&[owner(d,sh),sh.assignee].includes(d.actor)&&p.reason?.trim(),"Укажите причину спора");sh.phase="disputed";sh.dispute=p.reason.trim();break;
      case "work-cancel": {
        check(live(sh)&&[owner(d,sh),sh.assignee].includes(d.actor)&&sh.assignee!==owner(d,sh),"Отмена недоступна");
        if(!sh.cancelBy){sh.cancelBy=d.actor;break;}
        check(sh.cancelBy!==d.actor,"Отмену подтверждает вторая сторона");
        check(!d.cases.find(c=>c.id===sh.caseId).fin && d.garage.every(m=>{const b=inventory(d,m.id,sh.id);return !b.custody&&!b.forShard;}),"Сначала урегулируйте оплату, выдачу и резервы");
        sh.phase="cancelled";sh.cancelConfirmedBy=d.actor;break;
      }
      case "stock-correction": {
        const original=d.moves.find(m=>m.id===p.originalId);
        check(original&&["receive","writeoff"].includes(original.type)&&!original.corrects&&!d.moves.some(m=>m.corrects===original.id)&&p.reason?.trim(),"Нужна исходная складская запись и причина");
        stock(d,{id:p.id,itemId:original.itemId,qty:original.qty,type:original.type==="receive"?"writeoff":"receive",reason:p.reason,corrects:original.id});break;
      }
      case "stock": stock(d,p);break;
      case "stock-ack": {
        const move=d.moves.find(m=>m.id===p.id);
        check(move?.type==="issue"&&move.recipientId===d.actor&&!move.acknowledged,"Подтверждает получатель");
        move.acknowledged=true;break;
      }
      case "grid-contact": {
        const n=d.network,post=n?.posts.find(x=>x.id===p.postId);
        check(post&&["offer","available"].includes(post.kind)&&member(d,post.author)&&post.author!==d.actor&&!post.closedBy,"Предложение недоступно");
        n.threads||=[];
        check(idOk(p.id)&&!n.threads.some(t=>t.id===p.id||t.postId===post.id&&t.other===d.actor),"Диалог уже открыт");
        n.threads.push({id:p.id,postId:post.id,author:post.author,other:d.actor,messages:[],agreements:[],version:0});break;
      }
      case "grid-message": case "grid-terms": case "grid-confirm": {
        const n=d.network,t=n?.threads?.find(x=>x.id===p.id);
        check(t&&[t.author,t.other].includes(d.actor),"Доступно участникам диалога");
        const post=n.posts.find(x=>x.id===t.postId);
        if(type==="grid-message"){
          check(typeof p.text==="string"&&p.text.trim()&&p.text.length<=2000,"Введите сообщение");
          t.messages.push({by:d.actor,text:p.text.trim()});break;
        }
        if(type==="grid-confirm"&&t.shardId&&p.version===t.version)break;
        check(!t.shardId&&!post.closedBy,"Предложение уже занято");
        if(type==="grid-terms"){
          const c=d.cases.find(c=>c.id===p.caseId);
          check(c&&[t.author,t.other].includes(c.ownerId)&&c.meritPolicy==="case-pool-v1"&&!c.fin&&
            typeof p.scope==="string"&&p.scope.trim()&&p.scope.length<=2000&&positive(p.cents)&&Object.hasOwn(skills,p.skill),"Выберите свой Case, навык, объём и сумму");
          t.terms={caseId:c.id,cents:p.cents,scope:p.scope.trim(),skill:p.skill};
          t.version++;t.agreements=[d.actor];break;
        }
        check(t.terms&&p.version===t.version,"Условия изменились");
        if(!t.agreements.includes(d.actor))t.agreements.push(d.actor);
        if(t.agreements.length<2)break;
        const v=t.terms,c=d.cases.find(x=>x.id===v.caseId),id="deal-"+t.id;
        check(c&&!c.fin&&!d.shards.some(s=>s.id===id)&&!n.deals.some(s=>s.id===t.id),"Сделка недоступна");
        d.shards.push({id,caseId:c.id,title:v.scope,notes:v.scope,kind:skills[v.skill],skill:v.skill,price:v.cents/100,
          assignee:c.ownerId===t.author?t.other:t.author,createdBy:c.ownerId,phase:"agreed",status:"draft"});
        n.deals.push({id:t.id,postId:post.id,title:post.title,region:post.region,budget:v.cents/100,terms:v.scope,caseId:c.id,shardId:id});
        t.shardId=id;post.caseId=c.id;post.closedBy=t.id;break;
      }
      default: throw Error("Неизвестная операция");
    }
  }
  function skillGrid(d,scope,id) {
    const matches=row=>scope==="company" || (scope==="team"?row.teamId===id:row.memberId===id);
    const cells=new Map();
    const cell=skill=>{if(!cells.has(skill))cells.set(skill,{skill,name:skills[skill]||skill,hours:0,merit:0,verified:false});return cells.get(skill);};
    if(scope==="personal")for(const skill of d.crew.find(p=>p.id===id)?.skills||[])cell(Object.keys(skills).find(k=>skills[k]===skill)||skill);
    for(const l of d.workLogs||[])if(l.status==="confirmed"&&matches(l)){const c=cell(l.skill||"Без навыка");c.hours+=l.hours;c.verified=true;}
    for(const sh of d.shards.filter(s=>s.release))for(const r of sh.release.rows)if(matches({...r,teamId:sh.release.teamId})){
      const c=cell(sh.release.skill||"Без навыка");c.merit+=r.amount;c.verified=true;
    }
    return [...cells.values()].sort((a,b)=>a.skill.localeCompare(b.skill));
  }
  function progress(shards) {
    const open=shards.filter(s=>s.phase!=="cancelled");
    if(!open.length)return null;
    if(open.every(s=>positive(s.volume)&&s.unit===open[0].unit)){
      return Math.round(100*open.reduce((n,s)=>n+(s.status==="accepted"?s.volume:s.acceptedVolume||0),0)/open.reduce((n,s)=>n+s.volume,0));
    }
    return open.every(s=>s.status==="accepted")?100:null;
  }
  function market(d,region) {
    return (d.network?.posts||[]).filter(p=>["offer","available"].includes(p.kind)&&(!region||p.region===region));
  }
  function priceReference(d) {
    const settled=(d.network?.deals||[]).filter(deal=>d.shards.some(s=>s.id===deal.shardId&&s.status==="accepted"));
    return settled.length ? "Стоимость согласуют стороны по объёму работ." : "Недостаточно завершённых сделок для ценового ориентира.";
  }
  const api={skills,inventory,completeness,apply,validate,skillGrid,progress,stockKinds,market,priceReference};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVWork=api;
})(globalThis);
