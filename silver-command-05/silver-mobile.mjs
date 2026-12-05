// Silver DNA: compact command hub and single-purpose tool screens.
export function enhanceSilver(el,mobile){
 const nav=el('cloudNav'),atlas=el('atlas'),caseLinks=el('caseLinks');
 const node=(p,t,v)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;p.append(n);return n;};
 const button=(p,label,fn)=>{const b=node(p,'button',label);b.type='button';b.addEventListener('click',fn);return b;};
 const home=document.createElement('section');home.id='silverHome';home.hidden=true;
 const headline=node(home,'div');headline.className='silver-heading';
 node(headline,'small','NVTSK / WORKSPACE');node(headline,'h1','Моя работа');node(headline,'p','Проекты, команда и ресурсы');
 const scope=el('spaces').closest('label');if(scope)home.append(scope);
 const workspacePanels=['create','budget','skills','sku','pay'].map(id=>el(id).closest('section'));
 const panelTitles=['Настройки пространства','Проекты · Case / Shard','Команда и готовность','Склад и рабочее время','Финансы'];
 const panelIds=['name','budget','skills','sku','financeDNA'];
 const profile=el('dna'),island=el('island');
 const management=document.createElement('section');management.id='silverManagement';management.hidden=true;
 node(management,'small','NVTSK / CONTROL');node(management,'h1','Управление');node(management,'p','Профиль и настройки');
 profile.before(management);
 const toolbar=document.createElement('div');toolbar.id='silverToolHeader';toolbar.hidden=true;
 const back=button(toolbar,'‹ Назад',()=>show(returnTab));back.className='silver-back';
 const crumb=node(toolbar,'div');const toolTitle=node(crumb,'strong');const toolScope=node(crumb,'small');
 home.before(toolbar); // inserted again once home is in the DOM
 const original=mobile.show;
 let returnTab='workspace',activeTab='workspace';
 function show(tab){
  if(tab==='home')tab='workspace';
  activeTab=tab;original(tab);
  home.hidden=tab!=='workspace';management.hidden=tab!=='profile';
  for(const p of workspacePanels)p.hidden=true;
  profile.hidden=true;toolbar.hidden=true;if(el('gridCaseCreate'))el('gridCaseCreate').hidden=true;
  messages.setAttribute('aria-pressed',String(tab==='messages'));
  if(tab==='grid')mobile.feed(false);
 }
 function openTool(id){
  const create=el('gridCaseCreate');if(create)create.hidden=true;
  if(id==='budget'&&create?.dataset.enabled==='true'){
   returnTab='workspace';activeTab='workspace';original('workspace');home.hidden=management.hidden=profile.hidden=true;for(const p of workspacePanels)p.hidden=true;toolbar.hidden=false;toolTitle.textContent='Создать Case';toolScope.textContent=el('spaces').selectedOptions[0]?.textContent||'Личное пространство';messages.setAttribute('aria-pressed','false');create.hidden=false;window.scrollTo(0,0);return;
  }
  const n=el(id);if(!n)return;
  const panel=workspacePanels.find(p=>p.contains(n)||p===n);
  const tab=panel?'workspace':profile.contains(n)||n===profile?'profile':island.contains(n)||n===island?'messages':null;
  if(!tab)return;
  returnTab=activeTab==='profile'?'profile':'workspace';
  activeTab=tab;original(tab);
  home.hidden=management.hidden=true;
  for(const p of workspacePanels)p.hidden=p!==panel;
  profile.hidden=tab!=='profile';
  toolbar.hidden=false;toolTitle.textContent=panel?panelTitles[workspacePanels.indexOf(panel)]:tab==='profile'?'Silver DNA':'Silver Island';
  toolScope.textContent=el('spaces').selectedOptions[0]?.textContent||'Личное пространство';
  messages.setAttribute('aria-pressed',String(tab==='messages'));
  const focus=n.closest('.dna-passport')||n;
  // Do not open the phone keyboard merely by navigating.
  if(id===panelIds[workspacePanels.indexOf(panel)]||n===profile||n===island)window.scrollTo(0,0);
  else focus.scrollIntoView({block:'start'});
 }
 const actions=node(home,'div');actions.className='silver-actions';
 function tile(root,id,label,subtitle,target,primary=false){
  const b=button(root,'',()=>openTool(target));b.dataset.tool=id;b.className='silver-tile'+(primary?' silver-primary':'');
  node(b,'strong',label);node(b,'small',subtitle);return b;
 }
 tile(actions,'create-case','+ Создать Case','Новый проект','budget',true);
 tile(actions,'projects','Мои проекты','Case / Shard','caseid');
 tile(actions,'finance','Финансы','Платежи и расходы','financeDNA');
 tile(actions,'resources','Склад','Материалы и резервы','sku');
 tile(actions,'team','Бригада','Люди и готовность','teamName');
 tile(actions,'time','Рабочее время','Часы и подтверждения','workDate');
 const projectHeader=node(home,'div');projectHeader.className='silver-section-heading';node(projectHeader,'h2','Мои объекты');
 const oldTitle=caseLinks.previousElementSibling;if(oldTitle?.tagName==='H3')oldTitle.remove();
 home.append(caseLinks);atlas.before(toolbar,home);
 const tabs=document.createElement('div');tabs.id='silverCaseNav';
 const caseBtn=button(tabs,'Создание Case',()=>select('case'));
 const shardBtn=button(tabs,'Работа с Shard',()=>select('shard'));
 el('budget').closest('section').prepend(tabs);
 function select(kind){caseBtn.setAttribute('aria-pressed',String(kind==='case'));shardBtn.setAttribute('aria-pressed',String(kind==='shard'));el(kind==='case'?'budget':'caseid').scrollIntoView({block:'center'});}
 const work=nav.querySelector('[data-tab="workspace"]'),grid=nav.querySelector('[data-tab="grid"]'),profileBtn=nav.querySelector('[data-tab="profile"]'),messages=nav.querySelector('[data-tab="messages"]');
 function navLabel(b,icon,label,accessible){b.replaceChildren();const glyph=node(b,'span',icon);glyph.setAttribute('aria-hidden','true');glyph.className='silver-nav-icon';node(b,'span',label);b.setAttribute('aria-label',accessible);}
 navLabel(work,'▤','Работа','Работа · Workspace');navLabel(grid,'◎','GRID','Grid · общая сеть');navLabel(profileBtn,'⚙','Управление','Управление · профиль');
 nav.replaceChildren(work,grid,profileBtn);
 const top=document.createElement('div');top.className='silver-top-actions';
 messages.textContent='Silver Island · Сообщения';top.append(messages);nav.before(top);
 const manageActions=node(management,'div');manageActions.className='silver-actions';
 tile(manageActions,'settings','Настройки','Рабочее пространство','name');
 tile(manageActions,'organization','Бригада / компания','Состав и роли','teamName');
 tile(manageActions,'dna','Silver DNA','Рейтинг и вклад','dna');
 tile(manageActions,'messages','Сообщения','Silver Island','island');
 const hint=node(atlas,'p','Карта возможностей · учебный режим.');hint.id='silverGridHint';hint.className='silver-grid-hint';atlas.querySelector('h2').after(hint);
 for(const b of el('gridCreate').querySelectorAll('[data-grid-start]'))if(b.dataset.gridStart!=='postText')b.hidden=true;
 el('gridCreate').querySelector('summary').textContent='Сообщение бригаде';
 const feedTitle=document.createElement('h3');feedTitle.textContent='Внутренняя лента пространства';el('caseFeed').prepend(feedTitle);
 mobile.show=show;mobile.openTool=openTool;
 messages.addEventListener('click',()=>show('messages'));
 show('workspace');return {show,openTool};
}
