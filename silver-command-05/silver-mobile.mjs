// Additive navigation; existing handlers and IDs remain authoritative.
export function enhanceSilver(el,mobile){
 const nav=el('cloudNav'), atlas=el('atlas');
 const home=document.createElement('section');home.id='silverHome';home.hidden=true;
 const h=document.createElement('h1');h.textContent='Командный центр';home.append(h);
 const p=document.createElement('p');p.textContent='Объекты, бригада и рабочие задачи';home.append(p);
 const actions=document.createElement('div');actions.className='silver-actions';home.append(actions);
 function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);parent.append(b);return b;}
 function go(tab,id){show(tab);if(id){const n=el(id);n?.scrollIntoView({block:'center'});n?.focus({preventScroll:true});}}
 button(actions,'Карта Grid',()=>{go('grid');mobile.feed(false)});button(actions,'Лента объектов',()=>{go('grid');mobile.feed(true)});button(actions,'Case / Shard',()=>go('workspace','caseid'));button(actions,'Мой DNA',()=>go('profile'));
 atlas.before(home);const homeButton=button(nav,'Home',()=>show('home'));nav.prepend(homeButton);
 const tabs=document.createElement('div');tabs.id='silverCaseNav';const caseBtn=button(tabs,'Case',()=>select('case'));const shardBtn=button(tabs,'Shard',()=>select('shard'));const budget=el('budget');budget.closest('section').prepend(tabs);
 function select(kind){caseBtn.setAttribute('aria-pressed',String(kind==='case'));shardBtn.setAttribute('aria-pressed',String(kind==='shard'));const target=el(kind==='case'?'budget':'caseid');target.scrollIntoView({block:'center'});target.focus({preventScroll:true});}
 const original=mobile.show;function show(tab){if(tab==='home'){original('home');home.hidden=false;homeButton.setAttribute('aria-pressed','true');}else{home.hidden=true;original(tab);homeButton.setAttribute('aria-pressed','false');}}
 mobile.show=show;nav.addEventListener('click',e=>{if(e.target.dataset.tab){home.hidden=true;homeButton.setAttribute('aria-pressed','false');}});
 show('home');return {show};
}
