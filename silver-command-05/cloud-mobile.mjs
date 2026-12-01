export function setupMobile(el) {
  const sections = {
    grid: [el('atlas'), el('skills').closest('section')],
    workspace: ['create','budget','sku','pay'].map(id=>el(id).closest('section')),
    messages: [el('island')],
    profile: [el('dna'), el('logout')]
  };
  let currentRole=null,tab='grid';
  const create=el('gridCreate');
  // Reuse the existing passport elements and their live readers in the three profile views.
  const teamTools=document.createElement('details');
  const heading=document.createElement('summary');heading.textContent='Управление бригадой';teamTools.append(heading);
  for(const id of ['teamName','teamCreate','teamJoin','teamLeave','teamAssign'])teamTools.append(el(id));
  el('teamProfile').append(el('teamSelect'),el('teamPassport').closest('article'),el('teamRefresh'),teamTools);
  el('companyProfile').append(el('companyView').closest('article'),el('companyRefresh'));
  function scope(name) {
    if (name==='company' && !['owner','manager'].includes(currentRole)) name='individual';
    for (const [key,id] of [['individual','personalProfile'],['team','teamProfile'],['company','companyProfile']]) {
      el(id).hidden=name!==key;
      const button=el('dna').querySelector('[data-scope="'+key+'"]');
      button.setAttribute('aria-pressed',String(name===key));
      if(key==='company')button.hidden=!['owner','manager'].includes(currentRole);
    }
  }
  el('dna').addEventListener('click',event=>{
    const button=event.target.closest('[data-scope]');
    if(button)scope(button.dataset.scope);
  });
  function role(value) {
    currentRole=value;
    const owner=value==='owner';teamTools.hidden=!['manager','owner'].includes(value);
    for(const id of ['budget','case','value','shard']) {
      const field=el(id);(field.closest('label')||field).hidden=!owner;
    }
    el('financeDNA').hidden=tab!=='workspace'||!value||value==='manager';
    el('financeDNA').querySelector('h2').textContent=owner?'Finance DNA':'Мои выплаты';
    el('financeDNA').querySelector('.finance-caption').hidden=!owner;
    for(const card of el('dnaCenter').querySelectorAll('[data-passport]')) {
      card.hidden=(card.dataset.passport==='financial'&&!owner)||(card.dataset.passport==='companyView'&&!['owner','manager'].includes(value));
    }
    for(const link of el('dnaCenter').querySelectorAll('[data-related]')){
      link.hidden=(link.dataset.related==='financial'&&!owner)||(link.dataset.related==='companyView'&&!['owner','manager'].includes(value));
    }
    const current=el('dna').querySelector('[data-scope][aria-pressed="true"]');
    scope(current?.dataset.scope||'individual');
  }
  function show(nextTab) {
    tab=nextTab;create.open=false;
    for (const [key, elements] of Object.entries(sections)) {
      for (const item of elements) item.hidden = key !== tab;
    }
    el('financeDNA').hidden=tab!=='workspace'||!currentRole||currentRole==='manager';
    for (const b of el('cloudNav').querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed',String(b.dataset.tab === tab));
    window.scrollTo(0,0);
  }
  el('cloudNav').addEventListener('click', e => {const button=e.target.closest('[data-tab]');if(button)show(button.dataset.tab);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&create.open){create.open=false;create.querySelector('summary').focus();}});
  document.addEventListener('click',event=>{if(create.open&&!create.contains(event.target))create.open=false;});
  const frame=el('mapFrame');
  frame.addEventListener('load',()=>{
    const doc=frame.contentDocument,app=doc?.getElementById('app');
    if(!app||!window.ResizeObserver)return;
    let atlas=null;
    function fit(){
      if(!atlas||!frame.clientWidth)return;
      frame.style.height=matchMedia('(max-width:600px)').matches?
        Math.ceil(atlas.getBoundingClientRect().bottom+doc.defaultView.scrollY+3)+'px':'';
    }
    const size=new ResizeObserver(fit);
    function track(){
      const next=app.querySelector('.region-atlas');
      if(next===atlas)return;
      size.disconnect();atlas=next;
      if(atlas){size.observe(atlas);fit();}else frame.style.height='';
    }
    const changes=new MutationObserver(track);
    changes.observe(app,{childList:true,subtree:true});track();
    doc.defaultView.addEventListener('pagehide',()=>{changes.disconnect();size.disconnect();},{once:true});
  });
  function feed(active) {
    el('mapPane').hidden = active;
    el('caseFeed').hidden = !active;
    el('showFeed').setAttribute('aria-pressed', String(active));
    el('showMap').setAttribute('aria-pressed', String(!active));
  }
  el('showMap').onclick = () => feed(false);
  el('showFeed').onclick = () => feed(true);
  const center=el('dnaCenter');
  const passports=[
    ['individual','Individual Merit','profile','Подтверждённый вклад',['quality','teamPassport']],
    ['creator','Creator','profile','Подтверждённые оплаты',['financial','trust']],
    ['quality','Quality','profile','Приёмка работ',['individual','trust']],
    ['trust','Trust','profile','История приёмки',['quality','financial']],
    ['teamPassport','Team','grid','Состав и Merit бригады',['individual','companyView']],
    ['companyView','Company','grid','Коллективный потенциал',['teamPassport','financial']],
    ['resourceView','Resource','workspace','Материалы и резервы',['adaptiveView','timeView']],
    ['timeView','Time','workspace','Подтверждённые часы',['learnView','financial']],
    ['financial','Finance','workspace','Платежи и задолженность',['creator','timeView']],
    ['learnView','Learning','grid','Прогноз и фактические данные',['timeView','adaptiveView']],
    ['adaptiveView','Adaptive','grid','Готовность Case',['resourceView','teamPassport']]
  ];
  function openPassport(id){const p=passports.find(x=>x[0]===id);if(!p)return;const node=el(id);if(!node)return;const tab=Object.keys(sections).find(k=>sections[k].some(section=>section.contains(node)))||p[2];show(tab);const group=node.closest('details');if(group)group.open=true;if(id==='teamPassport'||id==='companyView'){const name=id==='teamPassport'?'team':'company';el('dna').querySelector('[data-scope="'+name+'"]').click();}else if(tab==='profile')scope('individual');const target=node.closest('.dna-passport')||node.closest('section')||node;target.scrollIntoView({block:'start'});}
  for(const [id,name,tab,description,links] of passports){
    const card=document.createElement('details');card.className='dna-center-card';card.dataset.passport=id;
    const heading=document.createElement('summary');heading.textContent=name+' DNA';card.append(heading);
    const desc=document.createElement('p');desc.textContent=description;card.append(desc);
    const open=document.createElement('button');open.type='button';open.textContent='Открыть паспорт';open.onclick=()=>openPassport(id);card.append(open);
    const related=document.createElement('div');related.className='dna-links';
    for(const link of links){const b=document.createElement('button');b.type='button';b.dataset.related=link;b.textContent=passports.find(x=>x[0]===link)[1];b.onclick=()=>openPassport(link);related.append(b);}
    card.append(related);center.append(card);
  }
  scope('individual');role(null);feed(false);show('grid');
  return {show,feed,scope,role};
}

export function metrics(root, values) {
  const dl = document.createElement('dl');dl.className='dna-metric-grid';
  for (const [label,value] of values) {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value??'Нет данных';const tile=document.createElement('div');tile.className='dna-metric';tile.append(dt,dd);dl.append(tile);
  }
  root.replaceChildren(dl);
  const tags=['HAND','HEAD','MASTER'];const merit=tags.map(tag=>{const row=values.find(([k])=>k===tag);return row?Number(String(row[1]).replace(/ Merit$/,'')):NaN;});
  if(merit.every(n=>Number.isFinite(n)&&n>=0)&&merit.some(n=>n>0)){
    const total=merit.reduce((a,b)=>a+b,0),bar=document.createElement('div');bar.className='dna-merit-bar';bar.setAttribute('role','img');bar.setAttribute('aria-label',tags.map((t,i)=>t+' '+Math.round(merit[i]/total*100)+'%').join(', '));
    tags.forEach((t,i)=>{const segment=document.createElement('span');segment.className='dna-'+t.toLowerCase();segment.style.width=(merit[i]/total*100)+'%';bar.append(segment);});root.prepend(bar);
  }
}
