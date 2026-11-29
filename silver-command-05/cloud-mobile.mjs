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
  const dl = document.createElement('dl');
  for (const [label,value] of values) {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value??'Нет данных';dl.append(dt,dd);
  }
  root.replaceChildren(dl);
}
