import {renderNetworkMap,regions} from './grid-network-map.mjs';
// Network panel enabled only when an authenticated server returns a valid snapshot.
export function setupGridNetwork(el,api,context){
 const network=document.createElement('section');network.id='gridNetwork';network.hidden=true;
 const activity=document.createElement('section');activity.id='gridActivity';activity.hidden=true;
 el('atlas').append(network);el('silverHome').append(activity);
 const liveMap=document.createElement('div');liveMap.id='gridLiveMap';liveMap.hidden=true;el('mapPane').prepend(liveMap);
 const demo=el('mapFrame');const demoLabel=demo.previousElementSibling;
 let generation=0;
 function busy(value){for(const root of [network,activity,liveMap])root.setAttribute('aria-busy',String(value));}
 busy(false);
 const node=(parent,tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;parent.append(n);return n;};
 const button=(parent,label,fn)=>{const b=node(parent,'button',label);b.type='button';b.onclick=fn;return b;};
 function clear(){generation++;busy(false);network.hidden=activity.hidden=liveMap.hidden=true;network.replaceChildren();activity.replaceChildren();liveMap.replaceChildren();demo.hidden=false;if(demoLabel)demoLabel.hidden=false;el('silverGridHint').textContent='Карта возможностей · учебный режим. Сеть недоступна.';}
 async function refresh(){
  const key=context();if(!key){clear();return;}
  const current=++generation;busy(true);
  let data;try{data=await api.snapshot();}catch(e){if(current===generation){clear();console.warn('Grid network unavailable',e.code||e.message);}return;}
  if(current!==generation||key!==context())return;
  if(!data||!Array.isArray(data.listings)||!Array.isArray(data.recent)||!Array.isArray(data.applications)||!Array.isArray(data.representations)){clear();return;}
  network.replaceChildren();activity.replaceChildren();network.hidden=activity.hidden=liveMap.hidden=false;demo.hidden=true;if(demoLabel)demoLabel.hidden=true;el('silverGridHint').textContent='Открытые проекты · выбирайте позицию на карте или в списке.';
  for(const b of el('caseLinks').querySelectorAll('[data-case-id]')){const c=(data.owned_cases||[]).find(c=>c.id===b.dataset.caseId);if(c?.title)b.textContent=c.title;}
  const openers=new Map();
  const error=node(network,'p','');error.setAttribute('role','status');
  const workError=node(activity,'p','');workError.setAttribute('role','status');
  const report=t=>{error.textContent=t;workError.textContent=t;};
  const labels={draft:'Черновик',open:'Идёт набор',late_registration:'Поздняя регистрация',paused:'Пауза',in_progress:'В работе',closed:'Закрыт'};
  async function action(b,fn){if(key!==context()||current!==generation)return;b.disabled=true;report('');try{await fn();if(key===context()&&current===generation)await refresh();}catch(e){if(key===context()&&current===generation)report(e.message||'Не удалось выполнить действие');}finally{b.disabled=false;}}
  node(network,'h2','Открытые проекты Grid');
  for(const item of data.listings){
   const card=node(network,'article');card.className='dna-passport';
   node(card,'h3',item.title);node(card,'p',(labels[item.status]||item.status)+' · '+(item.region||'')+(item.starts_on?' · '+item.starts_on:''));
   const detail=node(card,'div');detail.hidden=true;
   const open=button(card,'Открыть Case',async()=>{if(key!==context()||current!==generation)return;open.disabled=true;try{await api.view(item.id);if(key!==context()||current!==generation)return;detail.hidden=false;open.hidden=true;}catch(e){if(key===context()&&current===generation)error.textContent=e.message||'Не удалось открыть Case';}finally{open.disabled=false;}});
   openers.set(item.id,()=>{card.scrollIntoView({block:'start'});if(detail.hidden&&!open.disabled)open.click();});
   node(detail,'p',item.description||'');
   for(const role of item.roles||[]){
    node(detail,'h4',role.name+' · '+role.remaining+' мест');
    if(!['open','late_registration'].includes(item.status)||role.remaining<1)continue;
    const select=node(detail,'select');select.setAttribute('aria-label','От чьего имени');
    for(const rep of data.representations){const o=node(select,'option',rep.label);o.value=JSON.stringify([rep.kind,rep.id]);}
    const apply=button(detail,'Участвовать',()=>action(apply,()=>{const [kind,id]=JSON.parse(select.value);return api.apply(item.id,role.id,kind,id);}));
    apply.disabled=!select.options.length;
   }
  }
  renderNetworkMap(liveMap,data.listings,id=>openers.get(id)?.());
  if(!data.listings.length)node(network,'p','Пока нет открытых публикаций.');
  node(activity,'h2','Моя активность в Grid');
  const counts=node(activity,'div');counts.className='silver-activity-counts';for(const [label,n] of [['Просмотры',data.recent.length],['Заявки',data.applications.filter(x=>x.status==='pending').length],['Участие',data.applications.filter(x=>x.status==='approved').length]]){const tile=node(counts,'div');node(tile,'strong',String(n));node(tile,'small',label);}
  if(Array.isArray(data.owned_cases)&&data.owned_cases.length){
   const editor=node(activity,'details');node(editor,'summary','Мои публикации · создать / изменить');
   const field=(root,label,tag='input',type='text')=>{const wrap=node(root,'label',label);const input=node(wrap,tag);if(tag==='input')input.type=type;return input;};
   const choice=field(editor,'Рабочий Case','select');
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
   const add=button(editor,'Добавить позицию',()=>{if(roleRows.length<20)addRole();});
   function fill(){const c=data.owned_cases.find(x=>x.id===choice.value);if(!c)return;
    title.value=c.title||'';region.value=c.region||'';description.value=c.description||'';date.value=c.starts_on||'';state.value=c.status||'draft';visible.checked=c.visible===true;roles.replaceChildren();roleRows.length=0;
    for(const r of c.roles||[])addRole(r.name,r.capacity,true);
    add.hidden=!!c.listing;if(!c.listing)addRole();
    visible.disabled=state.value==='draft';
   }
   state.onchange=()=>{visible.disabled=state.value==='draft';if(visible.disabled)visible.checked=false;};
   choice.onchange=fill;fill();
   const save=button(editor,'Сохранить публикацию',()=>action(save,async()=>{
    if(!title.value.trim()||roleRows.some(({n,q})=>!n.value.trim()||!Number.isInteger(Number(q.value))||Number(q.value)<1||Number(q.value)>1000))throw Error('Заполните название и позиции');
    if(visible.checked&&!window.confirm('Показать эту карточку всем зарегистрированным участникам Grid?'))return;
    await api.publish({case_id:choice.value,title:title.value.trim(),region:region.value.trim(),description:description.value,starts_on:date.value,status:state.value,visible:visible.checked,roles:roleRows.map(({n,q})=>({name:n.value.trim(),capacity:Number(q.value)}))});
   }));
  }
  node(activity,'h3','Недавно просмотренные');
  for(const x of data.recent)node(activity,'p',x.title||'Объект больше недоступен');
  node(activity,'h3','Мои заявки');
  for(const x of data.applications.filter(x=>x.status!=='approved'))node(activity,'p',x.title+' · '+x.role+' · '+(x.status==='pending'?'Ожидает подтверждения':'Отклонена'));
  node(activity,'h3','Активное участие');
  for(const x of data.applications.filter(x=>x.status==='approved')){const card=node(activity,'article');card.className='dna-passport';node(card,'h3',x.title);node(card,'p',x.role+' · '+x.representative_label);const info=node(card,'details');node(info,'summary','Открыть участие');node(info,'p',x.description||'Описание не сохранено');node(info,'p',x.region||'');if(x.starts_on)node(info,'p','Начало: '+x.starts_on);node(info,'p','Участие подтверждено. Назначение Shard и условия работ согласуются отдельно.');}
  if(!data.applications.length)node(activity,'p','Нет заявок.');
  for(const x of data.incoming||[]){const c=node(activity,'article');node(c,'p',x.title+' · '+x.role+' · '+x.representative_label);
   if(x.status==='pending'){const yes=button(c,'Подтвердить',()=>action(yes,()=>api.decide(x.id,'approved')));const no=button(c,'Отклонить',()=>action(no,()=>api.decide(x.id,'declined')));}
  }
  busy(false);
 }
 return {refresh,clear};
}
