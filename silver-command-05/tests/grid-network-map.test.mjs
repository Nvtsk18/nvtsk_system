import assert from 'node:assert/strict';import {locateListing,renderNetworkMap} from '../grid-network-map.mjs';assert.equal(locateListing({region:' Stockach '}).region,'bodensee');assert.equal(locateListing({region:'Osnabrück'}).region,'osnabrueck');assert.equal(locateListing({region:'Unknown'}),null);for(const city of ['Singen','Radolfzell','Überlingen','Stockach','Osnabrück']){const p=locateListing({region:city});assert(p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100);}console.log('Regional map checks passed');
 // A restored selection must not synthesize a click: capture listeners close the side panel.
 let clicks=0;
 class Element {
  constructor(tag){this.tag=tag;this.dataset={};this.style={};this.children=[];this.attributes={};}
  append(n){this.children.push(n);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attributes[k]=v;}
  querySelectorAll(tag){return this.children.filter(x=>x.tag===tag);}
  click(){clicks++;this.onclick?.();}
 }
 globalThis.document={createElement:tag=>new Element(tag)};
 const root=new Element('section'),items=[{id:'a',title:'PV',region:'Stockach'}];
 let opened=null;
 renderNetworkMap(root,items,id=>opened=id);
 const pin=root.children.find(x=>x.className==='grid-live-map').children.find(x=>x.className==='grid-live-pin');
 pin.click();
 assert.equal(root.dataset.city,'Stockach');assert.equal(clicks,1);
 renderNetworkMap(root,items,id=>opened=id);
 assert.equal(clicks,1,'Refresh must not dispatch a click');
 assert.equal(root.dataset.city,'Stockach');
 const link=root.children.find(x=>x.className==='grid-live-list').children.find(x=>x.tag==='button');
 link.click();assert.equal(opened,'a');
 console.log('Map refresh preserves city without closing the drawer');
