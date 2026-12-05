// Pure specification model. NOT an authorization boundary or persistence layer.
export function gridWorkflow(){
 const modes=new Set(['individual','team','company']);
 function need(ok,message){if(!ok)throw new Error(message);}
 function visible(listing){return listing.visible===true && listing.status!=='draft';}
 function accepting(listing){return visible(listing)&&['open','late_registration'].includes(listing.status);}
 function remember(history,actor,listing,now){
  need(actor&&visible(listing),'Listing unavailable');
  return [{userId:actor,listingId:listing.id,viewedAt:now},...history.filter(x=>x.userId!==actor||x.listingId!==listing.id)];
 }
 function submit(listing,applications,actor,roleId,representation,authorized,now){
  need(actor&&accepting(listing),'Applications closed');
  need(representation&&modes.has(representation.kind),'Invalid representation');
  need(representation.kind==='individual'?representation.id===actor:authorized===true,'Representation forbidden');
  const role=listing.roles.find(x=>x.id===roleId);
  need(role&&Number.isInteger(role.capacity)&&role.capacity>0,'Unknown role');
  const same=applications.find(x=>x.listingId===listing.id&&x.roleId===roleId&&x.representation.kind===representation.kind&&x.representation.id===representation.id&&['pending','approved'].includes(x.status));
  if(same){need(same.actorId===actor,'Representation already applied');return {applications,application:same};}
  need(applications.filter(x=>x.listingId===listing.id&&x.roleId===roleId&&x.status==='approved').length<role.capacity,'Role full');
  const application={listingId:listing.id,roleId,actorId:actor,representation:{...representation},status:'pending',createdAt:now};
  return {applications:[...applications,application],application};
 }
 function decide(listing,applications,organizerAuthorized,application,decision){
  need(organizerAuthorized===true,'Organizer permission required');
  need(['approved','declined'].includes(decision),'Invalid decision');
  const index=applications.findIndex(x=>x.listingId===listing.id&&x.actorId===application.actorId&&x.roleId===application.roleId&&x.representation.kind===application.representation.kind&&x.representation.id===application.representation.id&&x.createdAt===application.createdAt);
  need(index>=0,'Application unavailable');const current=applications[index];
  if(current.status===decision)return applications;
  need(current.status==='pending','Application already decided');
  if(decision==='approved'){need(accepting(listing),'Applications closed');const role=listing.roles.find(x=>x.id===current.roleId);need(role&&applications.filter(x=>x.listingId===listing.id&&x.roleId===current.roleId&&x.status==='approved').length<role.capacity,'Role full');}
  return applications.map((x,i)=>i===index?{...x,status:decision}:x);
 }
 function workspace(history,applications,actor){
  return {recent:history.filter(x=>x.userId===actor),applications:applications.filter(x=>x.actorId===actor&&x.status!=='approved'),active:applications.filter(x=>x.actorId===actor&&x.status==='approved')};
 }
 return {visible,accepting,remember,submit,decide,workspace};
}

// UI decisions only. All mutations remain authorized by the server.
export function applicationControl(listing,role,representation,applications){
 if(!representation)return {label:'Выберите, от чьего имени',enabled:false,state:'unavailable'};
 const existing=applications.find(a=>a.listing===listing.id&&a.role_id===role.id&&a.kind===representation.kind&&a.representative===representation.id);
 if(existing){const labels={pending:'Заявка отправлена',approved:'Участие подтверждено',declined:'Заявка отклонена'};return {label:labels[existing.status]||'Заявка зарегистрирована',enabled:false,state:existing.status};}
 if(!['open','late_registration'].includes(listing.status))return {label:'Набор закрыт',enabled:false,state:'closed'};
 if(!(role.remaining>0))return {label:'Мест нет',enabled:false,state:'full'};
 return {label:'Участвовать',enabled:true,state:'available'};
}
export function shardControls(row,role,actor){
 return {create:role==='owner',submit:!!row&&!!actor&&row.member_id===actor&&row.status==='reserved',master:!!row&&['owner','manager'].includes(role)&&row.status==='submitted',accept:!!row&&role==='owner'&&row.status==='master_accepted'};
}
