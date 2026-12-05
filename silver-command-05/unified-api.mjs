import {participationAPI} from './grid-network-api.mjs';
import {mediaEngine} from './media-engine.mjs';
export function unifiedAPI(client){
const rpc=async(name,args={})=>{const {data,error}=await client.rpc(name,args);if(error)throw error;return data;};
return Object.freeze({
auth:client.auth,
workspace:{snapshot:w=>rpc('workspace_snapshot',{p_workspace:w}),create:name=>rpc('create_workspace',{p_name:name}),invite:(w,email,role)=>rpc('invite_member',{p_workspace:w,p_email:email,p_role:role}),accept:id=>rpc('accept_invite',{p_invite:id})},
sync:(w,id,command,payload)=>rpc('sync_operation',{p_workspace:w,p_operation:id,p_command:command,p_payload:payload}),
media:mediaEngine(client),
review:{advance:args=>rpc('shard_review_action',args)},
chat:{dialogs:()=>rpc('list_dialogs'),create:(w,users,c=null,s=null)=>rpc('create_dialog',{p_workspace:w,p_users:users,p_case:c,p_shard:s}),messages:d=>rpc('list_messages',{p_dialog:d}),send:(d,id,body)=>rpc('send_message',{p_dialog:d,p_id:id,p_body:body}),read:id=>rpc('mark_message_read',{p_id:id}),unread:()=>rpc('unread_messages')},
deals:{list:w=>rpc('list_agreements',{w}),create:(c,party,kind,terms)=>rpc('create_agreement',{p_case:c,p_party:party,p_kind:kind,p_terms:terms}),propose:(id,version,terms)=>rpc('propose_agreement',{p_id:id,p_expected:version,p_terms:terms}),accept:(id,version)=>rpc('accept_agreement',{p_id:id,p_version:version}),read:id=>rpc('read_agreement',{p_id:id})},
finance:{summary:c=>rpc('case_finance',{p_case:c}),payment:(id,s,amount,reference)=>rpc('record_bank_payment',{p_id:id,p_shard:s,p_amount:amount,p_reference:reference}),history:c=>rpc('payment_history',{p_case:c}),confirm:id=>rpc('confirm_payment',{p_id:id}),expense:(id,c,amount,description)=>rpc('record_expense',{p_id:id,p_case:c,p_amount:amount,p_description:description}),creatorMerit:()=>rpc('my_creator_merit')},
resources:{snapshot:w=>rpc('resource_snapshot',{w}),add:(w,k,u,q)=>rpc('stock_add',{w,k,u,q}),reserve:(i,c,k,q)=>rpc('reserve_material',{i,c,k,q}),finish:(i,issue)=>rpc('finish_reservation',{i,issue}),asset:(i,w,n,k,rate)=>rpc('add_asset',{i,w,n,k,rate}),book:(i,a,c,b,e)=>rpc('book_asset',{i,a,c,b,e}),capacity:(w,bom)=>rpc('resource_capacity',{w,bom})},
time:{list:w=>rpc('list_work_logs',{w}),log:(i,s,d,m)=>rpc('log_work',{i,s,d,m}),confirm:i=>rpc('confirm_work',{i}),hours:w=>rpc('confirmed_hours',{w})},
teams:{list:w=>rpc('team_list',{w}),assignment:c=>rpc('case_team',{c})},
company:{read:w=>rpc('company_dna',{w})},
learning:{history:w=>rpc('learning_history',{w})},
network:participationAPI(rpc),
grid:{posts:w=>rpc('workspace_grid_feed',{w}),publish:(w,i,message)=>rpc('publish_grid_post',{w,i,message}),availability:(w,skills,minutes)=>rpc('grid_set_availability',{w,skills,minutes}),candidates:(c,skills,minutes)=>rpc('grid_candidates',{c,required_skills:skills,required_minutes:minutes}),readiness:(c,bom,skills,minutes,b,e,transport)=>rpc('grid_readiness',{c,bom,skills,minutes,b,e,transport})}
});
}