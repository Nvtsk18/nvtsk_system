export function setupMobile(el) {
  const sections = {
    grid: [el('atlas'), el('skills').closest('section')],
    workspace: ['create','budget','sku','pay'].map(id=>el(id).closest('section')),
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
  el('cloudNav').addEventListener('click', e => {if(e.target.dataset.tab) show(e.target.dataset.tab);});
  function feed(active) {
    el('mapPane').hidden = active;
    el('caseFeed').hidden = !active;
    el('showFeed').setAttribute('aria-pressed', String(active));
    el('showMap').setAttribute('aria-pressed', String(!active));
  }
  el('showMap').onclick = () => feed(false);
  el('showFeed').onclick = () => feed(true);
  feed(false);show('grid');
  return {show, feed};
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
