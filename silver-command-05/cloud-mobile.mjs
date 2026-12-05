export function setupMobile(el) {
  const sections = {
    grid: [el('atlas')],
    workspace: ['create','budget','skills','sku','pay'].map(id=>el(id).closest('section')),
    messages: [el('island')],
    profile: [el('dna'), el('logout')]
  };
  function show(tab) {
    for (const [key, elements] of Object.entries(sections)) {
      for (const item of elements) item.hidden = key !== tab;
    }
    for (const b of el('cloudNav').querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.tab === tab));
    window.scrollTo(0,0);
  }
  const controller={show,feed};
  el('cloudNav').addEventListener('click', e => {const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab)controller.show(tab);});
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
  function openPassport(id){const p=passports.find(x=>x[0]===id);if(!p)return;const node=el(id);if(!node)return;const tab=Object.keys(sections).find(k=>sections[k].some(section=>section.contains(node)))||p[2];if(controller.openTool){controller.openTool(id);return;}controller.show(tab);const target=node.closest('.dna-passport')||node.closest('section')||node;target.scrollIntoView({block:'start'});}
  for(const [id,name,tab,description,links] of passports){
    const card=document.createElement('details');card.className='dna-center-card';
    const heading=document.createElement('summary');heading.textContent=name+' DNA';card.append(heading);
    const desc=document.createElement('p');desc.textContent=description;card.append(desc);
    const open=document.createElement('button');open.type='button';open.textContent='Открыть раздел';open.onclick=()=>openPassport(id);card.append(open);
    const related=document.createElement('div');related.className='dna-links';
    for(const link of links){const b=document.createElement('button');b.type='button';b.textContent=passports.find(x=>x[0]===link)[1];b.onclick=()=>openPassport(link);related.append(b);}
    card.append(related);center.append(card);
  }
  feed(false);show('grid');
  return controller;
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
