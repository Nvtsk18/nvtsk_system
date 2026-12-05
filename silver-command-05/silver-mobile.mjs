// Silver DNA: Grid is discovery; Workspace owns operational records.
export function enhanceSilver(el,mobile){
 const nav=el('cloudNav'), atlas=el('atlas'), caseLinks=el('caseLinks');
 const home=document.createElement('section');home.id='silverHome';home.hidden=true;
 function text(parent,tag,value){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n;}
 function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b;}
 text(home,'h1','Workspace');
 text(home,'p','Личное рабочее пространство · проекты и ресурсы');
 const scope=el('spaces').closest('label');if(scope)home.append(scope);
 const actions=document.createElement('div');actions.className='silver-actions';home.append(actions);
 function go(tab,id){show(tab);if(id){const n=el(id);n?.scrollIntoView({block:'center'});n?.focus({preventScroll:true});}}
 button(actions,'Создать Case',()=>go('workspace','budget'));
 button(actions,'Case / Shard',()=>go('workspace','caseid'));
 button(actions,'Финансы',()=>go('workspace','financeDNA'));
 button(actions,'Склад / ресурсы',()=>go('workspace','sku'));
 button(actions,'Бригада',()=>go('workspace','teamName'));
 button(actions,'Учёт времени',()=>go('workspace','workDate'));
 text(home,'h2','Мои объекты');
 const oldTitle=caseLinks.previousElementSibling;
 if(oldTitle?.tagName==='H3')oldTitle.remove();
 home.append(caseLinks);
 atlas.before(home);
 const tabs=document.createElement('div');tabs.id='silverCaseNav';
 const caseBtn=button(tabs,'Case',()=>select('case'));
 const shardBtn=button(tabs,'Shard',()=>select('shard'));
 el('budget').closest('section').prepend(tabs);
 function select(kind){caseBtn.setAttribute('aria-pressed',String(kind==='case'));shardBtn.setAttribute('aria-pressed',String(kind==='shard'));const target=el(kind==='case'?'budget':'caseid');target.scrollIntoView({block:'center'});target.focus({preventScroll:true});}
 const work=nav.querySelector('[data-tab="workspace"]'),grid=nav.querySelector('[data-tab="grid"]'),profile=nav.querySelector('[data-tab="profile"]'),messages=nav.querySelector('[data-tab="messages"]');
 work.textContent='Работа';grid.textContent='GRID';profile.textContent='Управление';
 work.setAttribute('aria-label','Работа · Workspace');grid.setAttribute('aria-label','Grid · общая сеть');profile.setAttribute('aria-label','Управление · профиль');
 nav.replaceChildren(work,grid,profile);
 const top=document.createElement('div');top.className='silver-top-actions';
 messages.textContent='Silver Island · Сообщения';top.append(messages);nav.before(top);
 const management=document.createElement('section');management.id='silverManagement';management.hidden=true;
 text(management,'h1','Управление');text(management,'p','Профиль, бригада и настройки пространства');
 const manageActions=document.createElement('div');manageActions.className='silver-actions';management.append(manageActions);
 button(manageActions,'Настройки пространства',()=>go('workspace','name'));
 button(manageActions,'Бригада / компания',()=>go('workspace','teamName'));
 button(manageActions,'Мой Silver DNA',()=>go('profile','dna'));
 button(manageActions,'Сообщения',()=>go('messages'));
 el('dna').before(management);
 const hint=document.createElement('p');hint.className='silver-grid-hint';hint.textContent='Карта возможностей · демонстрационные объекты. Публикации пока доступны только внутри выбранного пространства.';
 atlas.querySelector('h2').after(hint);
 for(const b of el('gridCreate').querySelectorAll('[data-grid-start]')){if(b.dataset.gridStart!=='postText')b.hidden=true;}
 el('gridCreate').querySelector('summary').textContent='Публикация';
 const original=mobile.show;
 function sync(tab){home.hidden=tab!=='workspace';management.hidden=tab!=='profile';messages.setAttribute('aria-pressed',String(tab==='messages'));}
 function show(tab){if(tab==='home')tab='workspace';original(tab);sync(tab);}
 mobile.show=show;
 nav.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab){sync(tab);if(tab==='grid')mobile.feed(false);}});
 messages.addEventListener('click',()=>show('messages'));
 show('workspace');return {show};
}
