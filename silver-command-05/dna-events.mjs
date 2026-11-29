export function dnaEvents({context,readers,onError=()=>{}}){
 let pending=new Set(),running=null,generation=0;
 const dependencies={remote:['profile','team','company','finance','time','resource','learning','adaptive'],accept:['profile','team','company','finance','adaptive'],payment:['profile','finance','company','adaptive'],time:['time','company','learning','adaptive'],resource:['resource','company','adaptive'],team:['team','company','adaptive','learning'],learning:['learning','adaptive'],deal:['finance','company','adaptive'],sync:['profile','team','company','finance','adaptive'],availability:['adaptive']};
 function reset(){generation++;pending.clear();}
 function emit(kind){for(const name of dependencies[kind]||[])pending.add(name);if(!running)running=Promise.resolve().then(drain);return running;}
 async function drain(){try{while(pending.size){const g=generation,c=context(),names=[...pending];pending.clear();if(!c)continue;for(const name of names){if(g!==generation||context()!==c)break;try{await readers[name]?.();}catch(e){if(g===generation&&context()===c)onError(name,e);}}}}finally{running=null;}}
 return {emit,reset};
}
