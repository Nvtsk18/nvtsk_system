(function(root){
"use strict";
const system=typeof module!=="undefined"&&module.exports?require("./system-engine.js"):root.NVTSKSystem;
function open({storage,key="nvtsk.journal.v1"}){
if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function")throw Error("Storage required");
let raw=storage.getItem(key);
function decode(value){if(value===null)return [];const d=JSON.parse(value);if(d.version!==1||!Array.isArray(d.events))throw Error("Invalid journal");return d.events;}
let current=system.createSystem(decode(raw));
function commit(next){
if(storage.getItem(key)!==raw)throw Error("Storage changed; reload required");
const encoded=JSON.stringify({version:1,events:next.history()});
storage.setItem(key,encoded);
raw=encoded;current=next;
}
return Object.freeze({
dispatch(event){const next=system.createSystem(current.history());const result=next.dispatch(event);if(!result.duplicate)commit(next);return result;},
snapshot:()=>current.snapshot(),
history:()=>current.history(),
exportBackup:()=>JSON.stringify({version:1,events:current.history()}),
importBackup(value){const next=system.createSystem(decode(value));commit(next);return current.snapshot();},
reload(){const value=storage.getItem(key);const next=system.createSystem(decode(value));raw=value;current=next;return current.snapshot();}
});
}
const api={open};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKData=api;
})(globalThis);
