// Network panel enabled only when an authenticated server returns a valid snapshot.
export function setupGridNetwork(el,api,context){
 const network=document.createElement('section');network.id='gridNetwork';network.hidden=true;
 const activity=document.createElement('section');activity.id='gridActivity';activity.hidden=true;
 el('atlas').append(network);el('silverHome').append(activity);
 let generation=0;
 const node=(parent,tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;parent.append(n);return n;};
 const button=(parent,label,fn)=>{const b=node(parent,'button',label);b.type='button';b.onclick=fn;return b;};
 function clear(){generation++;network.hidden=activity.hidden=true;network.replaceChildren();activity.replaceChildren();}
 async function refresh(){
  const key=context();if(!key){clear();return;}
  const current=++generation;
  let data;try{data=await api.snapshot();}catch(e){if(current===generation){clear();console.warn('Grid network unavailable',e.code||e.message);}return;}
  if(current!==generation||key!==context())return;
  if(!data||!Array.isArray(data.listings)||!Array.isArray(data.recent)||!Array.isArray(data.applications)||!Array.isArray(data.representations)){clear();return;}
  network.replaceChildren();activity.replaceChildren();network.hidden=activity.hidden=false;
  const error=node(network,'p','');error.setAttribute('role','status');
  async function action(b,fn){b.disabled=true;try{await fn();if(key===context()&&current===generation)await refresh();}catch(e){if(key===context()&&current===generation)error.textContent=e.message||'Не удалось выполнить действие';}finally{b.disabled=false;}}
  node(network,'h2','Открытые проекты Grid');
  for(const item of data.listings){
   const card=node(network,'article');card.className='dna-passport';
   node(card,'h3',item.title);node(card,'p',item.status+' · '+(item.region||''));
   const detail=node(card,'div');detail.hidden=true;
   const open=button(card,'Открыть Case',async()=>{open.disabled=true;try{await api.view(item.id);if(key!==context()||current!==generation)return;detail.hidden=false;open.hidden=true;}catch(e){if(key===context()&&current===generation)error.textContent=e.message||'Не удалось открыть Case';}finally{open.disabled=false;}});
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
  if(!data.listings.length)node(network,'p','Пока нет открытых публикаций.');
  node(activity,'h2','Моя активность в Grid');
  node(activity,'h3','Недавно просмотренные');
  for(const x of data.recent)node(activity,'p',x.title||'Объект больше недоступен');
  node(activity,'h3','Мои заявки');
  for(const x of data.applications.filter(x=>x.status!=='approved'))node(activity,'p',x.title+' · '+x.role+' · '+(x.status==='pending'?'Ожидает подтверждения':'Отклонена'));
  node(activity,'h3','Активное участие');
  for(const x of data.applications.filter(x=>x.status==='approved'))node(activity,'p',x.title+' · '+x.role);
  if(!data.applications.length)node(activity,'p','Нет заявок.');
  for(const x of data.incoming||[]){const c=node(activity,'article');node(c,'p',x.title+' · '+x.role+' · '+x.representative_label);
   if(x.status==='pending'){const yes=button(c,'Подтвердить',()=>action(yes,()=>api.decide(x.id,'approved')));const no=button(c,'Отклонить',()=>action(no,()=>api.decide(x.id,'declined')));}
  }
 }
 return {refresh,clear};
}
