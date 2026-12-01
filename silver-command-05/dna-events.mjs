// One queue; coalesce events before a batch and bind publication to its context.
export function dnaEvents({context,readers,onError=()=>{}}){
 let pending=new Set(),running=null,generation=0,pendingContext=null;
 const dependencies={remote:['profile','team','company','finance','time','resource','learning','adaptive'],accept:['profile','team','company','finance','adaptive'],payment:['profile','finance','company','adaptive'],time:['time','company','learning','adaptive'],resource:['resource','company','adaptive'],team:['team','company','learning','adaptive'],learning:['learning','adaptive'],deal:['finance','company','adaptive'],sync:['profile','team','company','finance','adaptive'],availability:['adaptive']};
 function reset(){generation++;pending.clear();pendingContext=null;}
 function emit(kind){const c=context();if(c!==pendingContext){pending.clear();pendingContext=c;}if(c)for(const name of dependencies[kind]||[])pending.add(name);if(!running)running=Promise.resolve().then(drain);return running;}
 async function drain(){try{while(pending.size){const g=generation,c=pendingContext,names=[...pending].sort((a,b)=>Number(a==='adaptive')-Number(b==='adaptive'));pending.clear();if(!c||context()!==c)continue;const current=()=>g===generation&&context()===c;const errors=Object.create(null);for(const name of names){if(!current())break;try{await readers[name]?.({current,errors});}catch(e){if(current()){errors[name]=String(e?.message??e);try{onError(name,e);}catch{/* diagnostics must not interrupt refresh */}}}}}}finally{running=null;}}
 return {emit,reset};
}
