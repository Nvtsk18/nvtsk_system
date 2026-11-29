(function(root){
"use strict";
function create({endpoint,getToken,fetcher=root.fetch.bind(root)}){
if(typeof getToken!=="function")throw Error("Token provider required");
const url=new URL(endpoint);if(url.protocol!=="https:")throw Error("HTTPS required");
async function request(workspaceId,method,body){
const token=await getToken();if(!token)throw Error("Authentication required");
const target=new URL(url.href);target.searchParams.set("workspace",workspaceId);
const r=await fetcher(target.href,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
if(r.status===409)return {status:"conflict"};
if(!r.ok)throw Error("Sync failed: "+r.status);
const d=await r.json();if(!Number.isSafeInteger(d.revision)||d.revision<0||!Array.isArray(d.events))throw Error("Invalid sync response");
return {status:"ok",revision:d.revision,events:d.events};
}
return Object.freeze({pull:id=>request(id,"GET"),push:(id,revision,events)=>request(id,"POST",{expectedRevision:revision,events})});
}
const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKSync=api;
})(globalThis);
