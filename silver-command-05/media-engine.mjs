export function mediaEngine(client){
async function unwrap(p){const {data,error}=await p;if(error)throw error;return data;}
const bucket=client.storage.from("nvtsk-evidence");
async function put(id,file){try{await unwrap(bucket.upload(id,file,{contentType:file.type,upsert:false}));}catch(cause){const error=new Error("Evidence upload not confirmed",{cause});error.evidenceId=id;throw error;}return id;}
return {
async upload(caseId,shardId,file,onRegistered){
if(!file||typeof file.name!=="string"||!file.name.trim()||file.name.length>255||!Number.isSafeInteger(file.size)||file.size<=0||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)||file.size>26214400||file.size===0)throw Error("Unsupported file or size");
const id=await unwrap(client.rpc("register_evidence",{p_case:caseId,p_shard:shardId??null,p_filename:file.name}));
onRegistered?.(id);
return put(id,file);
},
async recover(caseId,id,context){if(context){const uploaded=await unwrap(client.rpc('evidence_receipt',{p_case:caseId,p_shard:context.shardId,p_id:id}));return {status:uploaded?'uploaded':'unconfirmed',id};}const rows=await unwrap(client.rpc('list_evidence',{p_case:caseId}));return rows.some(x=>x.id===id)?{status:'uploaded',id}:{status:'unconfirmed',id};},
async retry(caseId,id,file,context){if(!file||!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)||!Number.isSafeInteger(file.size)||file.size<=0||file.size>26214400)throw Error("Unsupported file or size");if(context){const uploaded=await unwrap(client.rpc('evidence_receipt',{p_case:caseId,p_shard:context.shardId,p_id:id}));return uploaded?id:put(id,file);}const rows=await unwrap(client.rpc("list_evidence",{p_case:caseId}));if(rows.some(x=>x.id===id))return id;return put(id,file);},
list:caseId=>unwrap(client.rpc("list_evidence",{p_case:caseId})),
download:id=>unwrap(bucket.download(id))
};
}