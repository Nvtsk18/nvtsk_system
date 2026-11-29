/* Pure calculation kernel; no UI or persistence. */
(function(root){
"use strict";
const nonneg=(v,n)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<0)throw new RangeError(n);return v};
const positive=(v,n)=>{nonneg(v,n);if(!v)throw new RangeError(n);return v};
function time({units,people,hoursPerDay=8,hoursPerUnit=1.2,extraPersonHours=0}){
const personHours=nonneg(units,"units")*positive(hoursPerUnit,"hoursPerUnit")+nonneg(extraPersonHours,"extraPersonHours");
if(!Number.isSafeInteger(people)||people<1)throw new RangeError("people");const days=personHours/(people*positive(hoursPerDay,"hoursPerDay"));if(!Number.isFinite(personHours)||!Number.isFinite(days))throw new RangeError("Time overflow");return {personHours,days};
}
function capacity(requirements,stock){
const rows=Object.entries(requirements).map(([sku,qty])=>({sku,capacity:Math.floor(nonneg(stock[sku]??0,sku)/positive(qty,sku))}));
if(!rows.length)return {kits:null,limiting:[]};
const kits=Math.min(...rows.map(r=>r.capacity));return {kits,limiting:rows.filter(r=>r.capacity===kits).map(r=>r.sku)};
}
function finance({revenue,personHours,units,mode,rate,otherCosts=0}){
nonneg(revenue,"revenue");nonneg(personHours,"personHours");nonneg(units,"units");nonneg(rate,"rate");nonneg(otherCosts,"otherCosts");
if(!["hourly","piece"].includes(mode))throw new RangeError("mode");
const labor=(mode==="hourly"?personHours:units)*rate;
const contribution=revenue-labor-otherCosts;
return {labor,contribution,margin:revenue?contribution/revenue:null,revenuePerHour:personHours?revenue/personHours:null,contributionPerHour:personHours?contribution/personHours:null};
}
function evaluate(input){const t=time(input.time);const resources=capacity(input.requirements,input.stock);return {time:t,resources,finance:finance({...input.finance,personHours:t.personHours,units:input.time.units})};}
const api=Object.freeze({time,capacity,finance,evaluate});
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKAdaptive=api;
})(globalThis);
