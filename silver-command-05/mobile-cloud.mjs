// RC13 mobile projection of the existing role-scoped workspace_snapshot and directory.
export function projectWorkspace(snapshot, directory, workspace, user) {
  const {role, cases, shards, merit = []} = snapshot;
  if (!['owner', 'manager', 'member'].includes(role) ||
      ![cases, shards, merit, directory].every(Array.isArray)) {
    throw new Error('Ответ пространства неполный');
  }
  const members = new Map(directory.map(row => [row.id, row.nickname]));
  const cents = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
  const ledger = new Map(merit.map(row => [row.shard_id, row]));
  return cases.filter(c => c.workspace_id === workspace).map(c => ({
    id: c.id, title: c.title || 'Case ' + c.id.slice(0, 8),
    budget: role === 'owner' ? cents(c.budget_cents) : null,
    allocated: role === 'owner' ? cents(c.allocated_cents) : null,
    shards: shards.filter(s => s.case_id === c.id).map(s => {
      const award = ledger.get(s.id);
      return {
        id: s.id, status: s.status, member: members.has(s.member_id) || s.member_id===user ? s.member_id : null,
        memberLabel: members.get(s.member_id) || 'Участник',
        value: role === 'owner' || s.member_id === user ? cents(s.value_cents) : null,
        merit: s.status === 'accepted' && award?.member_id === s.member_id ? cents(award.amount_cents) : null,
        tag: award?.tag
      };
    })
  }));
}

export function euroCents(value) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(String(value).trim());
  if (!match) throw Error('Введите сумму в евро с точностью до цента');
  const cents = Number(match[1] + (match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) throw Error('Сумма должна быть положительной');
  return cents;
}

export function mobileCloud({api,publish}){
 let epoch=0, active=null;
 const clear=()=>{epoch++;active=null;publish(null)};
 async function load(workspace, snapshot, directory=[]){
  clear();const ticket=epoch;
  try{
   const session=async()=>{const {data,error}=await api.auth.getSession();if(error||!data?.session?.user?.id)throw Error('Session unavailable');return data.session.user.id};
   const user=await session();if(ticket!==epoch)return;
   const snap=snapshot??await api.workspace.snapshot(workspace);
   if(ticket!==epoch)return;
   if(await session()!==user)throw Error('Session changed');
   if(ticket!==epoch)return;
   if(!['owner','manager','member'].includes(snap?.role)||!Array.isArray(snap.cases)||!Array.isArray(snap.shards))throw Error('Invalid snapshot');
   const cases=projectWorkspace(snap,directory,workspace,user);
   active={workspace,user,role:snap.role,cases};publish(active);return active;
  }catch{if(ticket===epoch){clear();throw Error('Данные недоступны')}}
 }
 return {load,clear, current:()=>active};
}
