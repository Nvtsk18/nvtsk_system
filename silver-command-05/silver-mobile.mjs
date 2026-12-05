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
 const drawer=document.createElement('aside');drawer.id='silverSidePanel';drawer.hidden=true;drawer.setAttribute('aria-label','Рабочая панель');
 const body=node(drawer,'div');body.className='silver-panel-body';
 el('workspace').append(drawer);
 drawer.prepend(toolbar);
 const expand=button(toolbar,'⤢',()=>{const full=drawer.dataset.expanded!=='true';drawer.dataset.expanded=String(full);expand.setAttribute('aria-expanded',String(full));expand.setAttribute('aria-label',full?'Свернуть панель':'Развернуть панель');});
 expand.setAttribute('aria-label','Развернуть панель');expand.setAttribute('aria-expanded','false');
 const close=button(toolbar,'×',()=>show('grid'));close.setAttribute('aria-label','Закрыть панель');
 const css=document.createElement('style');css.textContent=
 '#silverSidePanel{position:fixed;inset:0 auto calc(76px + env(safe-area-inset-bottom)) 0;width:50vw;max-width:100%;z-index:19;overflow:auto;overscroll-behavior:contain;box-sizing:border-box;background:linear-gradient(150deg,#252c36,#15191f);border:1px solid #66717e;border-radius:0 16px 16px 0;box-shadow:8px 0 24px #0008;padding:max(8px,env(safe-area-inset-top)) 8px max(14px,env(safe-area-inset-bottom));overflow-wrap:anywhere;animation:silverPanelLeft .22s ease-out}'+
 '#cloudNav{z-index:25}'+
 '.grid-quick-view{bottom:calc(76px + env(safe-area-inset-bottom))!important}'+
 '#silverSidePanel[data-side=right]{left:auto;right:0;border-radius:16px 0 0 16px;animation-name:silverPanelRight}'+
 '#silverSidePanel[data-expanded=true]{width:100vw;border-radius:0}'+
 '#silverSidePanel #silverToolHeader{position:sticky;top:0;z-index:2;background:#1b2028;display:flex;flex-wrap:wrap;gap:4px;margin:0;padding:6px 0;touch-action:pan-y}'+
 '#silverSidePanel #silverToolHeader button{flex:0 0 auto;width:auto;min-width:36px;min-height:44px;padding:4px 7px;margin:0;font-size:.76rem}'+
 '#silverSidePanel #silverToolHeader div{flex:1 1 100%;order:2}'+
 '#silverSidePanel section{padding:8px;margin:6px 0;max-width:100%;box-shadow:none}'+
 '#silverSidePanel input,#silverSidePanel select,#silverSidePanel textarea,#silverSidePanel button{min-width:0;max-width:100%;overflow-wrap:anywhere}'+
 '#silverSidePanel .silver-actions{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}'+
 '#silverSidePanel .silver-tile{padding:6px;min-height:60px}'+
 '#silverSidePanel .silver-tile strong{font-size:.83rem}'+
 '#silverSidePanel .silver-tile small{font-size:.68rem}'+
 '#silverSidePanel .dna-metric-grid,#silverSidePanel .finance-metrics{grid-template-columns:repeat(auto-fit,minmax(min(100%,110px),1fr))!important}'+
 '@keyframes silverPanelLeft{from{transform:translateX(-100%)}to{transform:translateX(0)}}'+
 '@keyframes silverPanelRight{from{transform:translateX(100%)}to{transform:translateX(0)}}'+
 '@media(prefers-reduced-motion:reduce){#silverSidePanel{animation:none}}';
 document.head.append(css);
 let returnTab='grid',activeTab='grid',mounted=[],previousFocus=null;
 function restore(){
  for(const {panel,marker} of mounted){marker.replaceWith(panel);panel.hidden=true;}
  mounted=[];drawer.hidden=true;toolbar.hidden=true;
  drawer.dataset.expanded='false';expand.setAttribute('aria-expanded','false');expand.setAttribute('aria-label','Развернуть панель');
 }
 function closeQuick(){document.querySelector('.grid-quick-view:not([hidden]) .grid-quick-controls button:first-child')?.click();}
 function openPanel(panels,side,title,tab,focus){
  const wasOpen=!drawer.hidden,keepExpanded=wasOpen&&drawer.dataset.expanded==='true'&&drawer.dataset.side===side;
  if(!wasOpen)previousFocus=document.activeElement;
  closeQuick();restore();activeTab=tab;
  atlas.hidden=false;home.hidden=management.hidden=profile.hidden=island.hidden=true;
  for(const p of workspacePanels)p.hidden=true;
  el('logout').hidden=true;
  for(const panel of panels){
   const marker=document.createComment('silver-panel-anchor');panel.before(marker);body.append(panel);panel.hidden=false;mounted.push({panel,marker});
  }
  drawer.dataset.side=side;drawer.dataset.expanded=String(keepExpanded);
  expand.setAttribute('aria-expanded',String(keepExpanded));expand.setAttribute('aria-label',keepExpanded?'Свернуть панель':'Развернуть панель');
  toolTitle.textContent=title;toolScope.textContent=el('spaces').selectedOptions[0]?.textContent||'Личное пространство';
  toolbar.hidden=false;drawer.hidden=false;drawer.scrollTop=0;
  for(const b of nav.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
  messages.setAttribute('aria-pressed',String(tab==='messages'));
  if(focus&&focus!==panels[0])requestAnimationFrame(()=>{if(drawer.contains(focus)&&!drawer.hidden){const top=focus.getBoundingClientRect().top-drawer.getBoundingClientRect().top+drawer.scrollTop-toolbar.offsetHeight;drawer.scrollTop=Math.max(0,top);}});
 }
 function show(tab){
  if(tab==='home')tab='workspace';
  if(tab==='workspace'){returnTab='grid';openPanel([home],'left','Моя работа','workspace');return;}
  if(tab==='profile'){returnTab='grid';openPanel([management,el('logout')],'right','Управление','profile');return;}
  if(tab==='messages'){returnTab='grid';openPanel([island],'right','Silver Island','messages');return;}
  const wasOpen=!drawer.hidden;restore();activeTab='grid';returnTab='grid';
  atlas.hidden=false;home.hidden=management.hidden=profile.hidden=island.hidden=true;
  for(const p of workspacePanels)p.hidden=true;
  el('logout').hidden=true;
  if(el('gridCaseCreate'))el('gridCaseCreate').hidden=true;
  for(const b of nav.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab==='grid'));
  messages.setAttribute('aria-pressed','false');
  if(wasOpen&&previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});
  previousFocus=null;
 }
 function openTool(id){
  const create=el('gridCaseCreate');
  const previous=activeTab;
  returnTab=previous==='profile'?'profile':previous==='workspace'?'workspace':'grid';
  if(id==='budget'&&create?.dataset.enabled==='true'){openPanel([create],'left','Создать Case','workspace');return;}
  const n=el(id);if(!n)return;
  const panel=workspacePanels.find(p=>p.contains(n)||p===n);
  const tab=panel?'workspace':profile.contains(n)||n===profile?'profile':island.contains(n)||n===island?'messages':null;
  if(!tab)return;
  const focus=n.closest('.dna-passport')||n;
  openPanel([panel|| (tab==='profile'?profile:island)],panel?'left':'right',panel?panelTitles[workspacePanels.indexOf(panel)]:tab==='profile'?'Silver DNA':'Silver Island',tab,id===panelIds[workspacePanels.indexOf(panel)]?null:focus);
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();show('grid');}});
 atlas.addEventListener('click',e=>{if(!drawer.hidden&&e.target.closest('.grid-live-pin,.grid-live-list button,#gridNetwork article>button'))show('grid');},true);
 let swipe=null;
 toolbar.addEventListener('touchstart',e=>{const t=e.changedTouches[0];swipe={x:t.clientX,y:t.clientY};},{passive:true});
 toolbar.addEventListener('touchend',e=>{if(!swipe)return;const t=e.changedTouches[0],dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;swipe=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5&&((drawer.dataset.side==='left'&&dx<0)||(drawer.dataset.side==='right'&&dx>0)))show('grid');},{passive:true});
 toolbar.addEventListener('touchcancel',()=>{swipe=null;});
 el('spaces').addEventListener('change',()=>show('grid'));
 el('logout').addEventListener('click',()=>show('grid'));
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
 home.append(caseLinks);atlas.before(home);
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
 original('grid');show('grid');return {show,openTool};
}
