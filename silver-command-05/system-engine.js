/* Preliminary integration. Load dependency scripts before this file in browser. */
(function(root){
"use strict";
const node=typeof module!=="undefined"&&module.exports;
const events=node?require("./adaptive-events.js"):root.NVTSKEvents;
const merit=node?require("./merit-engine.js"):root.NVTSKMerit;
const creator=node?require("./creator-engine.js"):root.NVTSKCreator;
const quality=node?require("./quality-trust-engine.js"):root.NVTSKQualityTrust;
const deals=node?require("./deal-engine.js"):root.NVTSKDeals;
const adaptive=node?require("./adaptive-core.js"):root.NVTSKAdaptive;
const grid=node?require("./grid-engine.js"):root.NVTSKGrid;
function createSystem(history=[]){
const modules={merit,creator,quality,deals};
const initial={},reducers={};
for(const [name,m] of Object.entries(modules)){
initial[name]=m.initial();
for(const [type,fn] of Object.entries(m.reducers)){
if(type==="shard.accepted"||type==="quality.clientAccepted")continue;
if(reducers[type])throw Error("Reducer collision");
reducers[type]=(s,e)=>{s[name]=fn(s[name],e);return s;};
}}
for(const type of ["quality.submitted","quality.masterAccepted","quality.returned"]){const original=reducers[type];reducers[type]=(s,e)=>{if(!Object.prototype.hasOwnProperty.call(s.merit.shards,e.payload.shardId))throw Error("Unknown shard");return original(s,e);};}
reducers["quality.clientAccepted"]=(s,e)=>{
s.quality=quality.reducers["quality.clientAccepted"](s.quality,e);
s.merit=merit.reducers["shard.accepted"](s.merit,e);
return s;
};
const journal=events.replay(reducers,initial,history);
return Object.freeze({dispatch:journal.dispatch,snapshot:journal.snapshot,history:journal.history,forecast:adaptive.evaluate,match:grid.match});
}
const api={createSystem};if(node)module.exports=api;else root.NVTSKSystem=api;
})(globalThis);
