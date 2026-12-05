/* Explainable matching; no opaque ranking or automatic commitments. */
(function(root){
"use strict";
function quantity(v){if(typeof v!=="number"||!Number.isFinite(v)||v<0)throw Error("Invalid quantity");return v;}
function match(project,team){
const gaps=[],unknown=[],matches=[];
const skills=new Set(team.skills||[]);
for(const skill of project.skills||[]){if(!Array.isArray(team.skills))unknown.push({kind:"skill",skill});else if(!skills.has(skill))gaps.push({kind:"skill",skill});else matches.push({kind:"skill",skill});}
for(const [sku,required] of Object.entries(project.resources||{})){
quantity(required);const available=team.resources?.[sku];
if(available==null)unknown.push({kind:"resource",sku,required});
else if(quantity(available)<required)gaps.push({kind:"resource",sku,missing:required-available});
else matches.push({kind:"resource",sku});
}
if(project.personHours!=null){quantity(project.personHours);if(team.availablePersonHours==null)unknown.push({kind:"time"});else if(quantity(team.availablePersonHours)<project.personHours)gaps.push({kind:"time",missing:project.personHours-team.availablePersonHours});else matches.push({kind:"time"});}
if(project.transportRequired){if(team.transportAvailable==null)unknown.push({kind:"transport"});else if(team.transportAvailable!==true)gaps.push({kind:"transport"});else matches.push({kind:"transport"});}
return {projectId:project.id,teamId:team.id,status:gaps.length?"gaps":unknown.length?"unverified":"candidate",matches,gaps,unknown};
}
function findTeams(project,teams){return teams.map(t=>match(project,t));}
function findProjects(team,projects){return projects.map(p=>match(p,team));}
const api={match,findTeams,findProjects};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NVTSKGrid=api;
})(globalThis);
