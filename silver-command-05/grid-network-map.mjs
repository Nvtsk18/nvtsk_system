// Regional map using existing artwork and known city centers. No address geocoding.
export const regions=[
 {id:'bodensee',label:'Bodensee',image:'art/bodensee-pv.webp',bounds:[8.755,47.627,9.252,47.893],places:[['Singen',8.841,47.760],['Stockach',9.012,47.851],['Radolfzell',8.969,47.737],['Überlingen',9.171,47.769]]},
 {id:'osnabrueck',label:'Osnabrück',image:'art/osnabrueck-city.webp',bounds:[7.991,52.246,8.108,52.303],places:[['Osnabrück',8.050,52.273]]}
];
const normalize=s=>String(s||'').trim().normalize('NFC').toLocaleLowerCase('de');
export function locateListing(listing){
 for(const region of regions)for(const [city,lon,lat] of region.places)if(normalize(listing.region)===normalize(city)){
 const [west,south,east,north]=region.bounds,m=y=>Math.asinh(Math.tan(y*Math.PI/180));
 return {region:region.id,city,x:100*(lon-west)/(east-west),y:100*(m(north)-m(lat))/(m(north)-m(south))};
 }
 return null;
}
export function renderNetworkMap(root,listings,onOpen){
 const node=(p,t,v)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;p.append(n);return n;};
 const previousRegion=root.dataset.region,previousCity=root.dataset.city;
 root.replaceChildren();
 node(root,'h3','Карта Grid');
 node(root,'p','Реальные публикации · приблизительно по городу');
 const controls=node(root,'div');controls.className='toggle';
 const map=node(root,'div');map.className='grid-live-map';
 const list=node(root,'div');list.className='grid-live-list';
 const located=listings.map(item=>({item,position:locateListing(item)}));
 function show(region,selectedCity=null){
  root.dataset.region=region.id;delete root.dataset.city;
  map.replaceChildren();list.replaceChildren();
  for(const b of controls.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.region===region.id));
  const img=node(map,'img');img.src=region.image;img.alt='Карта '+region.label;
  const groups=new Map();
  for(const x of located.filter(x=>x.position?.region===region.id)){const city=x.position.city;if(!groups.has(city))groups.set(city,[]);groups.get(city).push(x);}
  for(const [city,items] of groups){const p=items[0].position,b=node(map,'button',String(items.length));b.type='button';b.className='grid-live-pin';b.style.left=p.x+'%';b.style.top=p.y+'%';b.setAttribute('aria-label',city+' · '+items.length+' проектов');const selectCity=()=>{root.dataset.city=city;list.replaceChildren();node(list,'h4',city);for(const {item} of items){const link=node(list,'button',item.title);link.type='button';link.onclick=()=>onOpen(item.id);}};b.onclick=selectCity;if(city===selectedCity)selectCity();}
  if(!groups.size)node(list,'p','В этом регионе пока нет опубликованных проектов.');
 }
 for(const r of regions){const b=node(controls,'button',r.label);b.type='button';b.dataset.region=r.id;b.onclick=()=>show(r);}
 show(regions.find(r=>r.id===previousRegion)||regions[0],previousCity);
 const missing=located.filter(x=>!x.position);
 if(missing.length)node(root,'p',missing.length+' публикаций без точки на карте — доступны в списке ниже.');
}
