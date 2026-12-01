const mediaTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
export function validateEvidenceFile(file) {
  if (!file || !mediaTypes.has(file.type) || !Number.isSafeInteger(file.size) ||
      file.size <= 0 || file.size > 26214400) throw Error('Неподдерживаемый файл или размер');
}
export function mediaEngine(client) {
  const bucket = client.storage.from('nvtsk-evidence');
  async function unwrap(request) {
    const {data, error} = await request;
    if (error) throw error;
    return data;
  }
  const list = caseId => unwrap(client.rpc('list_evidence', {p_case: caseId}));
  async function put(id, file) {
    try {
      await unwrap(bucket.upload(id, file, {contentType: file.type, upsert: false}));
    } catch (cause) {
      const error = new Error('Загрузка файла не подтверждена. Повторите отправку.', {cause});
      error.evidenceId = id;
      throw error;
    }
    return id;
  }
  async function recover(caseId, id, context) {
    // Older callers know the Case and the receipt ID only.
    let shardId = context?.shardId;
    if (shardId === undefined) {
      const row = (await list(caseId)).find(item => item.id === id);
      if (!row) return {id, status:'unconfirmed'};
      shardId = row.shard_id;
    }
    const received = await unwrap(client.rpc('evidence_receipt', {p_case: caseId, p_shard: shardId, p_id: id}));
    return {id, status: received === true ? 'uploaded' : 'unconfirmed'};
  }
  async function register(caseId, shardId, filename, intent) {
    if (typeof filename !== 'string' || !filename.trim() || filename.length > 255) throw Error('Укажите имя файла');
    const args = {p_case:caseId, p_shard:shardId ?? null, p_filename:filename};
    if (intent) {
      if (!intent.operation) throw Error('Отсутствует идентификатор отправки');
      args.p_operation = intent.operation;
      if (intent.legacy) args.p_recover_legacy = true;
    }
    return unwrap(client.rpc('register_evidence', args));
  }
  async function retry(caseId, id, file, context) {
    if (file) validateEvidenceFile(file);
    const state = await recover(caseId, id, context);
    if (state.status === 'uploaded') return id;
    if (!file) throw Error('Выберите исходный файл для повторной загрузки');
    if (context?.shardId === undefined) throw Error('Укажите Case и Shard исходного файла');
    try {
      return await put(id, file);
    } catch (error) {
      // Another tab, or a request whose reply was lost, may have uploaded the bytes.
      const confirmed = await recover(caseId, id, context);
      if (confirmed.status === 'uploaded') return id;
      throw error;
    }
  }
  return {
    register,
    async upload(caseId, shardId, file, onRegistered, onRegistering, intent) {
      validateEvidenceFile(file);
      if (typeof file.name !== 'string' || !file.name.trim() || file.name.length > 255) throw Error('Укажите имя файла');
      await onRegistering?.(intent?.operation);
      const id = await register(caseId, shardId, intent?.filename ?? file.name, intent);
      await onRegistered?.(id);
      return intent ? retry(caseId,id,file,{shardId:shardId ?? null}) : put(id, file);
    },
    recover,
    retry,
    list, download: id => unwrap(bucket.download(id))
  };
}
