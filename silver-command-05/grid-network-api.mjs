// Separate network read model. No local fallback or fake success.
export function participationAPI(rpc){
 return {
  snapshot:()=>rpc('grid_network_snapshot'),
  view:id=>rpc('grid_network_action',{action:'view',payload:{listing:id}}),
  apply:(id,role,kind,representative)=>rpc('grid_network_action',{action:'apply',payload:{listing:id,role,kind,representative}}),
  createCase:data=>rpc('grid_network_action',{action:'create_case',payload:data}),
  publish:data=>rpc('grid_network_action',{action:'publish',payload:data}),
  decide:(id,decision)=>rpc('grid_network_action',{action:'decide',payload:{application:id,decision}})
 };
}
