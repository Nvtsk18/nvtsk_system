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
// Apply id-keyed record changes without storing a full workspace snapshot for every click.
const rows = value => Array.isArray(value) && value.every(row => row && typeof row.id === "string");
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
function changes(before, after) {
  const patch = [];
  for (const field of new Set([...Object.keys(before),...Object.keys(after)])) {
    if (["__proto__","constructor","prototype"].includes(field)) throw Error("Invalid field");
    const a=before[field], b=after[field];
    if (same(a,b)) continue;
    if (b === undefined) { patch.push({field,unset:true}); continue; }
    if (!rows(a) || !rows(b)) { patch.push({field,value:clone(b)}); continue; }
    const previous=new Map(a.map(r=>[r.id,r]));
    patch.push({field,order:b.map(r=>r.id),put:b.filter(r=>!same(r,previous.get(r.id))).map(clone)});
  }
  return patch;
}
function applyChanges(before, patch) {
  const next={...before};
  for (const op of patch) {
    if (["__proto__","constructor","prototype"].includes(op.field)) throw Error("Invalid field");
    if (op.unset) delete next[op.field];
    else if (!op.order) next[op.field]=clone(op.value);
    else {
      const byId=new Map(next[op.field].map(r=>[r.id,r]));
      for (const r of op.put) byId.set(r.id,r);
      next[op.field]=op.order.map(id=>byId.get(id));
    }
  }
  return next;
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
}
function receipt(record, cmd) {
  const found=record.audit?.events.find(e=>e.commandId===cmd.commandId);
  if (!found) return null;
  if (found.actorId!==cmd.actorId || found.type!==cmd.type || !same(canonical(found.payload),canonical(cmd.payload))) {
    throw Error("Идентификатор уже использован для другой команды");
  }
  return found;
}
function prepare(record, cmd, produce) {
  if (!cmd || ![cmd.commandId,cmd.type,cmd.actorId].every(v=>typeof v==="string"&&v.length>0&&v.length<=200)) throw Error("Некорректная команда");
  if (receipt(record,cmd)) return record;
  const revision=record.audit?.events.length||0;
  if (cmd.expectedRevision!==revision) throw Error("Данные изменились в другой вкладке. Обновите страницу.");
  if (cmd.corrects && !record.audit?.events.some(e=>e.id===cmd.corrects)) throw Error("Исходное событие не найдено");
  const next=produce(record.data);
  const event={schemaVersion:1,id:cmd.commandId,commandId:cmd.commandId,revision:revision+1,actorId:cmd.actorId,
    type:cmd.type,entityId:cmd.entityId||null,occurredAt:cmd.occurredAt||new Date().toISOString(),
    payload:clone(cmd.payload||{}),corrects:cmd.corrects||null,data:changes(record.data,next)};
  const audit=record.audit||{version:1,baseline:clone(record.data),events:[]};
  return {...record,data:next,audit:{...audit,events:[...audit.events,event]}};
}
function replayRecord(audit) {
  const journal=replay({change:(state,e)=>applyChanges(state,e.payload)},audit.baseline,
    audit.events.map(e=>({id:e.id,type:"change",payload:e.data})));
  return journal.snapshot();
}
const api={createJournal,replay,prepare,receipt,replayRecord};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKEvents=api;
})(globalThis);
