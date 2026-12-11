import {renderNetworkMap,regions} from './grid-network-map.mjs';
import {applicationControl} from './grid-participation.mjs';
// Network panel enabled only when an authenticated server returns a valid snapshot.
export function setupGridNetwork(el,api,context,hooks={}){
 const network=document.createElement('section');network.id='gridNetwork';network.hidden=true;
 const activity=document.createElement('section');activity.id='gridActivity';activity.hidden=true;
 el('atlas').append(network);el('silverHome').append(activity);
 const liveMap=document.createElement('div');liveMap.id='gridLiveMap';liveMap.hidden=true;el('mapPane').prepend(liveMap);
 const demo=el('mapFrame');const demoLabel=demo.previousElementSibling;
 const mapSwitch=document.createElement('button');
 mapSwitch.id='gridMapSource';mapSwitch.type='button';mapSwitch.hidden=true;
 el('mapPane').insertBefore(mapSwitch,liveMap);
 let training=false;
 function mapSource(){
   const demoVisible=training||mapSwitch.hidden;
   liveMap.hidden=demoVisible;demo.hidden=!demoVisible;if(demoLabel)demoLabel.hidden=!demoVisible;
   mapSwitch.textContent=training?'Вернуться к рабочим объектам':'Посмотреть учебные объекты';
   mapSwitch.setAttribute('aria-pressed',String(training));
 }
 mapSwitch.addEventListener('click',()=>{training=!training;mapSource();});
 let publicationDraft=null,publicationSelection=null;
 let generation=0, activePreview=null, activeId=null, previewExpanded=false, previewFocus=null,activeRepresentation=null;
 const style=document.createElement('style');
 style.textContent=`
 .grid-quick-view{position:fixed;top:0;bottom:0;left:0;width:50vw;max-width:100vw;z-index:20;overflow:auto;overscroll-behavior:contain;padding:max(10px,env(safe-area-inset-top)) 10px max(14px,env(safe-area-inset-bottom));background:linear-gradient(150deg,#252c36,#15191f);border:1px solid #66717e;border-radius:0 16px 16px 0;box-shadow:10px 0 30px #0009;overflow-wrap:anywhere;animation:gridQuickIn .22s ease-out}
 .grid-quick-view[data-expanded="true"]{width:100vw;border-radius:0}
 .grid-quick-controls{position:sticky;top:0;background:#1b2028;display:flex;gap:4px;flex-wrap:wrap;z-index:1}
 .grid-quick-controls button{width:auto;flex:1 1 70px;font-size:.75rem;padding:6px;min-width:0}
 .grid-quick-view h3{font-size:1.05rem}
 .case-role-card{border:1px solid #465260;border-radius:12px;padding:8px;margin:8px 0;min-width:0}
 .case-role-card h4{margin:0 0 5px!important}.case-role-card small{display:block;color:#b5bec9;overflow-wrap:anywhere}
 .case-action-primary[data-state=available]{background:linear-gradient(145deg,#e5ebf2,#98a8b9);color:#151b24;font-weight:700}
 .case-action-primary[data-state=pending],.case-action-primary[data-state=approved],.case-action-primary[data-state=declined]{opacity:1;border-color:#65768a;color:#dce5ef;background:#232c36}
 .case-publication-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.case-publication-actions button{font-size:.78rem;overflow-wrap:anywhere;min-width:0;padding:6px}
 .case-application-note{font-size:.78rem;color:#b5bec9;margin:6px 0}
 @keyframes gridQuickIn{from{transform:translateX(-100%)}to{transform:translateX(0)}}
 @media(prefers-reduced-motion:reduce){.grid-quick-view{animation:none}}
 `;
 document.head.append(style);
 function closePreview(restoreFocus=true){
  const old=activePreview;activePreview=null;activeId=null;previewExpanded=false;activeRepresentation=null;
  if(old){old.detail.hidden=true;old.open.hidden=false;}
  const focus=previewFocus;previewFocus=null;
  if(restoreFocus&&focus?.isConnected)focus.focus({preventScroll:true});
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activePreview){e.preventDefault();closePreview();}});
 el('cloudNav').addEventListener('click',()=>closePreview(false));
 el('spaces').addEventListener('change',()=>closePreview(false));
 el('logout').addEventListener('click',()=>closePreview(false));
 const create=document.createElement('section');create.id='gridCaseCreate';create.hidden=true;create.dataset.enabled='false';el('silverHome').after(create);
 function busy(value){for(const root of [network,activity,liveMap])root.setAttribute('aria-busy',String(value));}
 busy(false);
 const node=(parent,tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;parent.append(n);return n;};
 const button=(parent,label,fn)=>{const b=node(parent,'button',label);b.type='button';b.onclick=fn;return b;};
 const form=node(create,'form');node(form,'small','ШАГ 1 · ЛИЧНЫЙ CASE');node(form,'h2','Новый проект');node(form,'p','Сначала сохраните Case. Публикация в Grid — отдельный шаг.');
 function field(label,tag='input',type='text'){const wrap=node(form,'label',label);const input=node(wrap,tag);if(tag==='input')input.type=type;return input;}
 const draftTitle=field('Название проекта');draftTitle.required=true;draftTitle.maxLength=160;draftTitle.placeholder='Например: PV · 30 модулей';
 const draftRegion=field('Город / район');draftRegion.maxLength=120;draftRegion.placeholder='Stockach';
 const draftDescription=field('Объём работ','textarea');draftDescription.maxLength=2000;draftDescription.rows=3;
 const draftDate=field('Начало работ','input','date');
 const draftBudget=field('Бюджет, €');draftBudget.required=true;draftBudget.inputMode='decimal';draftBudget.placeholder='1500,00';
 node(form,'p','Бюджет остаётся в вашем Workspace. В Grid проект пока не виден.');
 const draftStatus=node(form,'p','');draftStatus.setAttribute('role','status');
 const saveDraft=node(form,'button','Сохранить Case');saveDraft.type='submit';saveDraft.className='silver-primary';
 const draftFields=[draftTitle,draftRegion,draftDescription,draftDate,draftBudget];
 let draftScope=null,inflight=false,reconnectScope=null;
 function resetDraft(){for(const f of draftFields){f.value='';f.disabled=false;}draftStatus.textContent='';saveDraft.disabled=false;saveDraft.textContent='Сохранить Case';}
 function scope(){const key=context(),workspace=el('spaces').value;if(!key||!workspace)return null;return {key,workspace,actor:JSON.parse(key)[1]};}
 function storageKey(s){return JSON.stringify(['nvtsk.case.create.v1',s.actor,s.workspace]);}
 function pending(s){const raw=localStorage.getItem(storageKey(s));return raw?JSON.parse(raw):null;}
 function restore(p){draftTitle.value=p.title;draftRegion.value=p.region;draftDescription.value=p.description;draftDate.value=p.starts_on;draftBudget.value=(p.budget_cents/100).toFixed(2);for(const f of draftFields)f.disabled=true;saveDraft.textContent='Повторить сохранение';draftStatus.textContent='Есть незавершённое сохранение. Повтор безопасен.';}
 function syncDraft(data){const s=scope();const allowed=!!s&&Array.isArray(data.owned_workspaces)&&data.owned_workspaces.includes(s.workspace);
  create.dataset.enabled=String(allowed);
  if(!allowed){create.hidden=true;draftScope=null;resetDraft();return;}
  if(draftScope!==s.key+':'+s.workspace){draftScope=s.key+':'+s.workspace;resetDraft();try{const p=pending(s);if(p)restore(p);}catch{draftStatus.textContent='Не удалось прочитать сохранённый черновик.';saveDraft.disabled=true;}}
 }
 const scopeId=s=>s.key+':'+s.workspace;
 const sameScope=s=>s&&context()===s.key&&el('spaces').value===s.workspace;
 const canSave=s=>sameScope(s)&&draftScope===scopeId(s)&&create.dataset.enabled==='true';
 async function saveCase(s,resuming=false){
  if(!canSave(s)||inflight)return;
  const valid=()=>sameScope(s);
  inflight=true;saveDraft.disabled=true;let committed=false,persisted=false;
  try{
   let p=pending(s);
   if(!p){
    if(resuming)return;
    const money=draftBudget.value.trim().match(/^(\d{1,9})(?:[,.](\d{1,2}))?$/);
    if(!money||!draftTitle.value.trim())throw Error('Введите название и положительный бюджет в евро');
    const cents=Number(money[1])*100+Number((money[2]||'').padEnd(2,'0'));
    if(!Number.isSafeInteger(cents)||cents<=0)throw Error('Бюджет должен быть больше нуля');
    p={case_id:crypto.randomUUID(),actor:s.actor,workspace:s.workspace,title:draftTitle.value.trim(),region:draftRegion.value.trim(),description:draftDescription.value,starts_on:draftDate.value,budget_cents:cents};
    localStorage.setItem(storageKey(s),JSON.stringify(p));
   }
   if(!valid())return;
   if(p.actor!==s.actor||p.workspace!==s.workspace)throw Error('Черновик относится к другому рабочему пространству');
   persisted=true;restore(p);
   if(!navigator.onLine){draftStatus.textContent='Case сохранён на устройстве. Отправим при подключении к интернету.';return;}
   saveDraft.disabled=true;draftStatus.textContent='Сохраняем…';
   const id=await api.createCase(p);if(id!==p.case_id)throw Error('Сохранение не подтверждено');
   committed=true;if(pending(s)?.case_id===p.case_id)localStorage.removeItem(storageKey(s));
   if(!valid())return;
   resetDraft();draftStatus.textContent='Case сохранён. Можно настроить публикацию.';
   await hooks.refreshCases?.();if(!valid())return;await refresh();if(!valid())return;
   if(create.hidden||!create.getClientRects().length)return;
   hooks.goHome?.();const editor=el('gridPublicationEditor');const choice=el('gridPublicationCase');
   if(editor&&choice){editor.open=true;choice.value=id;choice.dispatchEvent(new Event('change'));editor.scrollIntoView({block:'start'});}
  }catch(err){if(valid()){draftStatus.textContent=committed?'Case сохранён. Обновите Workspace.':(persisted&&!navigator.onLine?'Case сохранён на устройстве. Отправим при подключении к интернету.':err.message||'Не удалось сохранить Case');}}
  finally{
   inflight=false;if(valid())saveDraft.disabled=false;
   const retry=reconnectScope;reconnectScope=null;
   if(canSave(retry)&&navigator.onLine)void saveCase(retry,true);
  }
 }
 form.addEventListener('submit',e=>{e.preventDefault();void saveCase(scope());});
 async function resumeCase(s=scope()){
  if(!sameScope(s)||!navigator.onLine)return;
  try{if(!pending(s))return;}catch{return;}
  if(!canSave(s))await refresh();
  if(!canSave(s))return;
  if(inflight){reconnectScope=s;return;}
  await saveCase(s,true);
 }
 window.addEventListener('online',()=>void resumeCase());

 function clear(){publicationDraft=null;publicationSelection=null;closePreview(false);create.hidden=true;create.dataset.enabled='false';draftScope=null;resetDraft();generation++;busy(false);network.hidden=activity.hidden=liveMap.hidden=true;network.replaceChildren();activity.replaceChildren();liveMap.replaceChildren();mapSwitch.hidden=true;training=false;mapSource();el('silverGridHint').textContent='Карта возможностей · учебный режим. Сеть недоступна.';}
 async function refresh(){
  const key=context();if(!key){clear();return;}
  const current=++generation;busy(true);
  let data;try{data=await api.snapshot();}catch(e){if(current===generation){clear();console.warn('Grid network unavailable',e.code||e.message);}return;}
  if(current!==generation||key!==context())return;
  if(!data||!Array.isArray(data.listings)||!Array.isArray(data.recent)||!Array.isArray(data.applications)||!Array.isArray(data.representations)){clear();return;}
  syncDraft(data);
  const previousId=activeId,previousExpanded=previewExpanded;activePreview=null;
  network.replaceChildren();activity.replaceChildren();network.hidden=activity.hidden=false;mapSwitch.hidden=false;mapSource();el('silverGridHint').textContent='Открытые проекты · выбирайте позицию на карте или в списке.';
  for(const b of el('caseLinks').querySelectorAll('[data-case-id]')){const c=(data.owned_cases||[]).find(c=>c.id===b.dataset.caseId);if(c?.title)b.textContent=c.title;}
  const openers=new Map();
  const error=node(network,'p','');error.setAttribute('role','status');
  const workError=node(activity,'p','');workError.setAttribute('role','status');
  const report=t=>{error.textContent=t;workError.textContent=t;const status=activePreview?.detail.querySelector('[role="status"]');if(status)status.textContent=t;};
  const labels={draft:'Черновик',open:'Идёт набор',late_registration:'Поздняя регистрация',paused:'Пауза',in_progress:'В работе',closed:'Закрыт'};
  async function action(b,fn){if(b.disabled||key!==context()||current!==generation)return;b.disabled=true;report('');try{const result=await fn();if(result!==false&&key===context()&&current===generation)await refresh();}catch(e){if(key===context()&&current===generation)report(e.message||'Не удалось выполнить действие');}finally{b.disabled=false;}}
  const appLabels={pending:'Ожидает подтверждения',approved:'Участие подтверждено',declined:'Отклонена'};
  function editPublication(caseId){if(key!==context()||current!==generation)return;hooks.goHome?.();const editor=el('gridPublicationEditor'),choice=el('gridPublicationCase');if(!editor||!choice||!Array.from(choice.options).some(o=>o.value===caseId))return;editor.open=true;choice.value=caseId;choice.dispatchEvent(new Event('change'));editor.scrollIntoView({block:'start'});}
  function renderIncoming(root,x,compact=false){
   const c=node(root,compact?'div':'article');c.className='case-role-card';c.dataset.applicationId=x.id;
   node(c,'p',(compact?'':x.title+' · ')+x.role+' · '+x.representative_label);node(c,'small',appLabels[x.status]||x.status);
   if(x.status==='pending'){
    const listing=data.listings.find(l=>l.id===x.listing),role=listing?.roles?.find(r=>r.id===x.role_id);
    const canApprove=!!listing&&['open','late_registration'].includes(listing.status)&&role?.remaining>0;
    const buttons=node(c,'div');buttons.className='case-publication-actions';
    const yes=button(buttons,'Подтвердить',()=>{if(canApprove&&window.confirm('Подтвердить участие: '+x.representative_label+' · '+x.role+'?'))return action(yes,()=>api.decide(x.id,'approved'));});yes.disabled=!canApprove;yes.className='case-action-primary';yes.dataset.state=canApprove?'available':'closed';
    const no=button(buttons,'Отклонить',()=>{if(window.confirm('Отклонить заявку: '+x.representative_label+' · '+x.role+'?'))return action(no,()=>api.decide(x.id,'declined'));});
    if(!canApprove)node(c,'small','Подтверждение недоступно: набор закрыт или нет мест.');
   }
   return c;
  }
  node(network,'h2','Открытые проекты Grid');
  for(const item of data.listings){
   const card=node(network,'article');card.className='dna-passport';
   node(card,'h3',item.title);node(card,'p',(labels[item.status]||item.status)+' · '+(item.region||'')+(item.starts_on?' · '+item.starts_on:''));
   const detail=node(card,'div');detail.hidden=true;detail.className='grid-quick-view';detail.setAttribute('role','region');detail.setAttribute('aria-label','Быстрый просмотр: '+item.title);
   const controls=node(detail,'div');controls.className='grid-quick-controls';
   const close=button(controls,'Закрыть',()=>closePreview());
   const expand=button(controls,'Развернуть',()=>{previewExpanded=!previewExpanded;detail.dataset.expanded=String(previewExpanded);expand.textContent=previewExpanded?'Свернуть':'Развернуть';expand.setAttribute('aria-expanded',String(previewExpanded));});
   expand.setAttribute('aria-expanded','false');
   node(detail,'small','GRID / QUICK VIEW');node(detail,'h3',item.title);
   node(detail,'p',(labels[item.status]||item.status)+' · '+(item.region||'')+(item.starts_on?' · '+item.starts_on:''));
   const previewError=node(detail,'p','');previewError.setAttribute('role','status');
   function present(restore=false){
    if(!restore){closePreview(false);previewFocus=document.activeElement;}
    activeId=item.id;activePreview={detail,open};detail.hidden=false;open.hidden=true;
    detail.dataset.expanded=String(previewExpanded);expand.textContent=previewExpanded?'Свернуть':'Развернуть';expand.setAttribute('aria-expanded',String(previewExpanded));
    if(!restore)close.focus({preventScroll:true});
   }
   const open=button(card,'Открыть Case',async()=>{if(key!==context()||current!==generation)return;present();open.disabled=true;try{await api.view(item.id);}catch(e){if(key===context()&&current===generation&&activeId===item.id)previewError.textContent=e.message||'Не удалось записать просмотр';}finally{open.disabled=false;}});
   openers.set(item.id,()=>{if(detail.hidden&&!open.disabled)open.click();});
   if(previousId===item.id){previewExpanded=previousExpanded;present(true);}
   node(detail,'p',item.description||'');
   const own=(data.owned_cases||[]).find(x=>x.listing===item.id);
   // Only a Case already available in the current authorized workspace can open its private tools.
   if(own&&Array.from(el('caseid').options).some(o=>o.value===own.id)){
    button(detail,'Открыть Case полностью',()=>{
     if(key!==context()||current!==generation)return;
     if(!Array.from(el('caseid').options).some(o=>o.value===own.id))return;
     closePreview(false);el('caseid').value=own.id;el('caseid').dispatchEvent(new Event('change'));
     el('caseLinks').querySelectorAll('[data-case-id]').forEach(b=>{if(b.dataset.caseId===own.id)b.click();});
    });
   }
   if(own){
    button(detail,'Управлять публикацией',()=>editPublication(own.id));
    const incoming=(data.incoming||[]).filter(x=>x.listing===item.id);
    const intake=node(detail,'section');intake.className='case-intake';node(intake,'h4','Заявки на этот Case');
    const pendingCount=incoming.filter(x=>x.status==='pending').length,approvedCount=incoming.filter(x=>x.status==='approved').length;
    node(intake,'small','Ожидают: '+pendingCount+' · Подтверждены: '+approvedCount);
    for(const role of item.roles||[])node(intake,'p',role.name+' · свободно '+role.remaining);
    if(!incoming.length)node(intake,'p','Заявок пока нет.');
    for(const x of incoming.slice().sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending')))renderIncoming(intake,x,true);
    node(intake,'small','Подтверждение заявки резервирует место, но не назначает Shard и не начисляет Merit.');
   }
   node(detail,'small','Фото, PDF и условия оплаты пока не передаются в публичную карточку.');
   if((item.roles||[]).length){
    node(detail,'h4','Участие в проекте');
    const label=node(detail,'label','От чьего имени');const select=node(label,'select');select.setAttribute('aria-label','От чьего имени');
    for(const rep of data.representations){const o=node(select,'option',rep.label);o.value=JSON.stringify([rep.kind,rep.id]);}
    if(activeId===item.id&&activeRepresentation&&Array.from(select.options).some(o=>o.value===activeRepresentation))select.value=activeRepresentation;
    const chosen=()=>data.representations.find(rep=>JSON.stringify([rep.kind,rep.id])===select.value);
    node(detail,'p','Выберите, кого представляете, затем нужную позицию. Решение принимает создатель Case.').className='case-application-note';
    const controls=[];
    for(const role of item.roles){
     const roleCard=node(detail,'div');roleCard.className='case-role-card';
     node(roleCard,'h4',role.name);node(roleCard,'small','Свободно мест: '+role.remaining);
     const note=node(roleCard,'small','');
     const apply=button(roleCard,'Участвовать',()=>{
      const rep=chosen(),state=applicationControl(item,role,rep,data.applications);
      if(!state.enabled||!window.confirm('Отправить заявку на позицию «'+role.name+'»? '+rep.label))return;
      return action(apply,()=>api.apply(item.id,role.id,rep.kind,rep.id));
     });
     apply.className='case-action-primary';apply.dataset.roleId=role.id;
     controls.push(()=>{const state=applicationControl(item,role,chosen(),data.applications);apply.textContent=state.label;apply.dataset.state=state.state;apply.disabled=!state.enabled;note.textContent=state.state==='pending'?'Ожидает решения создателя Case':state.state==='approved'?'Участие подтверждено. Назначение Shard отдельно.':state.state==='declined'?'Повторная заявка на эту позицию от того же представителя пока недоступна.':'';});
    }
    select.onchange=()=>{if(activeId===item.id)activeRepresentation=select.value;controls.forEach(fn=>fn());};
    controls.forEach(fn=>fn());
   }
  }
  if(!activePreview){activeId=null;previewExpanded=false;previewFocus=null;}
  renderNetworkMap(liveMap,data.listings,id=>openers.get(id)?.());
  if(!data.listings.length)node(network,'p','Пока нет открытых публикаций.');
  node(activity,'h2','Моя активность в Grid');
  const counts=node(activity,'div');counts.className='silver-activity-counts';for(const [label,n] of [['Просмотры',data.recent.length],['Заявки',data.applications.filter(x=>x.status==='pending').length],['Участие',data.applications.filter(x=>x.status==='approved').length]]){const tile=node(counts,'div');node(tile,'strong',String(n));node(tile,'small',label);}
  if(Array.isArray(data.owned_cases)&&data.owned_cases.length){
   const editor=node(activity,'details');editor.id='gridPublicationEditor';node(editor,'summary','Мои публикации · создать / изменить');
   const field=(root,label,tag='input',type='text')=>{const wrap=node(root,'label',label);const input=node(wrap,tag);if(tag==='input')input.type=type;return input;};
   const choice=field(editor,'Рабочий Case','select');choice.id='gridPublicationCase';
   for(const c of data.owned_cases){const o=node(choice,'option',c.title||c.label);o.value=c.id;}
   const title=field(editor,'Название проекта');title.maxLength=160;title.required=true;
   const region=field(editor,'Город / район');region.maxLength=120;const cities=node(editor,'datalist');cities.id='gridSupportedCities';region.setAttribute('list',cities.id);for(const r of regions)for(const [city] of r.places){const o=node(cities,'option');o.value=city;}node(editor,'small','Для точки на карте выберите город из списка. Другие города доступны в ленте.');
   const description=field(editor,'Описание и объём работ','textarea');description.maxLength=2000;
   const date=field(editor,'Начало работ','input','date');
   const state=field(editor,'Статус','select');
   for(const [k,v] of Object.entries(labels)){const o=node(state,'option',v);o.value=k;}
   const visible=field(editor,'Показывать в Grid','input','checkbox');
   node(editor,'p','В Grid видны только указанные здесь сведения. Не добавляйте личные данные заказчика или внутренние цены.');
   const roles=node(editor,'div');const roleRows=[];
   function addRole(name='',capacity=1,locked=false){const row=node(roles,'div');row.className='grid-role-row';const n=field(row,'Позиция');n.value=name;n.maxLength=120;n.required=true;n.disabled=locked;const q=field(row,'Мест','input','number');q.min=1;q.max=1000;q.step=1;q.value=capacity;q.disabled=locked;roleRows.push({n,q});}
   const add=button(editor,'Добавить позицию',()=>{if(roleRows.length<20){addRole();capturePublication();}});
   function fill(){const c=data.owned_cases.find(x=>x.id===choice.value);if(!c)return;
    title.value=c.title||'';region.value=c.region||'';description.value=c.description||'';date.value=c.starts_on||'';state.value=c.status||'draft';visible.checked=c.visible===true;roles.replaceChildren();roleRows.length=0;
    for(const r of c.roles||[])addRole(r.name,r.capacity,true);
    add.hidden=!!c.roles?.length;if(!c.roles?.length)addRole();
    visible.disabled=state.value==='draft';
   }
   state.onchange=()=>{visible.disabled=state.value==='draft';if(visible.disabled)visible.checked=false;};
   const editorScope=JSON.stringify([key,el('spaces').value]);
   function capturePublication(){
    if(key!==context()||current!==generation)return;
    publicationSelection={scope:editorScope,caseId:choice.value,open:editor.open};
    publicationDraft={scope:editorScope,caseId:choice.value,title:title.value,region:region.value,description:description.value,date:date.value,state:state.value,visible:visible.checked,roles:roleRows.map(({n,q})=>({name:n.value,capacity:q.value}))};
   }
   function restorePublication(){
    const d=publicationDraft;
    if(!d||d.scope!==editorScope||d.caseId!==choice.value)return;
    title.value=d.title;region.value=d.region;description.value=d.description;date.value=d.date;state.value=d.state;visible.checked=d.visible;
    if(!add.hidden){roles.replaceChildren();roleRows.length=0;for(const r of d.roles.slice(0,20))addRole(r.name,r.capacity);}
    visible.disabled=state.value==='draft';if(visible.disabled)visible.checked=false;
   }
   if(publicationSelection?.scope===editorScope&&Array.from(choice.options).some(o=>o.value===publicationSelection.caseId)){choice.value=publicationSelection.caseId;editor.open=publicationSelection.open;}
   choice.onchange=()=>{if(publicationDraft?.caseId!==choice.value)publicationDraft=null;fill();restorePublication();capturePublication();};
   fill();restorePublication();
   editor.addEventListener('input',capturePublication);
   editor.addEventListener('change',capturePublication);
   editor.addEventListener('toggle',()=>{if(key===context()&&current===generation)publicationSelection={scope:editorScope,caseId:choice.value,open:editor.open};});
   const stateActions=node(editor,'div');stateActions.className='case-publication-actions';
   for(const [label,next] of [['Открыть набор','open'],['Поздний набор','late_registration'],['Пауза','paused'],['В работе','in_progress'],['Закрыть набор','closed']]){
    button(stateActions,label,()=>{state.value=next;state.dispatchEvent(new Event('change'));if(next==='open'||next==='late_registration')visible.checked=true;capturePublication();});
   }
   button(stateActions,'Скрыть из Grid',()=>{visible.checked=false;capturePublication();});
   node(editor,'small','Кнопки меняют настройки. Изменения вступают в силу после сохранения публикации.');
   const save=button(editor,'Сохранить публикацию',()=>action(save,async()=>{
    if(!title.value.trim()||roleRows.some(({n,q})=>!n.value.trim()||!Number.isInteger(Number(q.value))||Number(q.value)<1||Number(q.value)>1000))throw Error('Заполните название и позиции');
    if(visible.checked&&!window.confirm('Показать эту карточку всем зарегистрированным участникам Grid?'))return false;
    await api.publish({case_id:choice.value,title:title.value.trim(),region:region.value.trim(),description:description.value,starts_on:date.value,status:state.value,visible:visible.checked,roles:roleRows.map(({n,q})=>({name:n.value.trim(),capacity:Number(q.value)}))});
    if(key===context()&&current===generation)publicationDraft=null;
   }));
  }
  node(activity,'h3','Недавно просмотренные');
  for(const x of data.recent){if(x.title&&openers.has(x.id))button(activity,x.title,()=>{hooks.goGrid?.();openers.get(x.id)?.();});else node(activity,'p','Объект больше недоступен');}
  node(activity,'h3','Мои заявки');
  for(const x of data.applications.filter(x=>x.status!=='approved'))node(activity,'p',x.title+' · '+x.role+' · '+(x.status==='pending'?'Ожидает подтверждения':'Отклонена'));
  node(activity,'h3','Активное участие');
  for(const x of data.applications.filter(x=>x.status==='approved')){const card=node(activity,'article');card.className='dna-passport';node(card,'h3',x.title);node(card,'p',x.role+' · '+x.representative_label);const info=node(card,'details');node(info,'summary','Открыть участие');node(info,'p',x.description||'Описание не сохранено');node(info,'p',x.region||'');if(x.starts_on)node(info,'p','Начало: '+x.starts_on);node(info,'p','Участие подтверждено. Назначение Shard и условия работ согласуются отдельно.');}
  if(!data.applications.length)node(activity,'p','Нет заявок.');
  node(activity,'h3','Заявки на мои проекты');
  for(const x of data.incoming||[])renderIncoming(activity,x);
  busy(false);
 }
 return {refresh,clear,resumeCase};
}
