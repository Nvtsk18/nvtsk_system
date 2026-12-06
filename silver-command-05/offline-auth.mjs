import {offlineEngine} from './offline-engine.mjs';

export async function authenticatedQueue(client, workspace, storage = localStorage) {
  async function session() {
    const {data, error} = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  }
  const initial = await session();
  if (!initial?.user.id || !workspace) throw Error('Выберите рабочее пространство');
  const user = initial.user.id;
  const controller = new AbortController();

  async function rpc(name, args) {
    const current = await session();
    if (controller.signal.aborted || current?.user.id !== user) throw Error('Сессия изменилась');
    const {data, error} = await client.rpc(name, args)
      .setHeader('Authorization', 'Bearer ' + current.access_token)
      .abortSignal(controller.signal);
    if (error) throw error;
    return data;
  }
  const send = async (w, id, command, payload, _user, expectedRole) => {
    if (expectedRole) {
      const snap = await rpc('workspace_snapshot', {p_workspace: w});
      if (snap.role !== expectedRole) throw Object.assign(new Error('Роль изменилась'), {code: '42501'});
    }
    return rpc('sync_operation', {
    p_workspace: w, p_operation: id, p_command: command, p_payload: payload
    });
  };
  const durable = Boolean(globalThis.navigator?.locks);
  const queue = durable ? offlineEngine({
    storage, user, workspace, send, currentUser: async () => (await session())?.user.id,
    snapshot: w => rpc('workspace_snapshot', {p_workspace: w})
  }) : null;
  function close() {
    controller.abort();
    queue?.close();
  }
  const {data: {subscription}} = client.auth.onAuthStateChange((_event, current) => {
    if (current?.user.id !== user) close();
  });
  return {
    user, workspace, durable,
    pending: () => queue?.pending() ?? [],
    discardRejected: id => queue?.discardRejected(id),
    async enqueue(command, payload, id = crypto.randomUUID(), role) {
      if (controller.signal.aborted) throw Error('Сессия изменилась');
      if (durable) return queue.enqueue(command, payload, id, role);
      if (globalThis.navigator?.onLine === false) throw Error('Для сохранения в этом браузере нужен интернет');
      return send(workspace, id, command, payload, user, role);
    },
    async flush() { return queue ? queue.flush() : {status: 'ok'}; },
    close() { close(); subscription.unsubscribe(); }
  };
}
