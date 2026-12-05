/* Preliminary event journal, independent of UI and storage. */
(function(root){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x));
function createJournal(reducers={},initial={}){
let state=clone(initial), journal=[], ids=new Map();
function dispatch(event){
if(!event||typeof event.id!=="string"||!event.id||typeof event.type!=="string"||!event.type)throw Error("Invalid event");
const e=clone(event), fingerprint=JSON.stringify(e);
if(ids.has(e.id)){if(ids.get(e.id)!==fingerprint)throw Error("Event ID conflict");return {duplicate:true,state:clone(state)};}
if(!Object.prototype.hasOwnProperty.call(reducers,e.type))throw Error("Unknown event type");
const next=reducers[e.type](clone(state),clone(e));
if(!next||typeof next!=="object")throw Error("Invalid reducer result");
state=clone(next);journal.push(e);ids.set(e.id,fingerprint);
return {duplicate:false,state:clone(state)};
}
return Object.freeze({dispatch,snapshot:()=>clone(state),history:()=>clone(journal)});
}
function replay(reducers,initial,events){const j=createJournal(reducers,initial);for(const e of events)j.dispatch(e);return j;}
const api={createJournal,replay};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKEvents=api;
})(globalThis);
