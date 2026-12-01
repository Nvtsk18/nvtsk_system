// All requests created for this workspace use its original principal, including delayed fetches.
export function scopedClient(createClient, url, key, auth, user) {
  const lifetime = new AbortController();
  function assertActive() {
    if (lifetime.signal.aborted) throw new Error('Рабочее пространство изменилось');
  }
  const client = createClient(url, key, {
    async accessToken() {
      assertActive();
      const {data, error} = await auth.getSession();
      assertActive();
      if (error || !user || data.session?.user.id !== user) throw new Error('Сессия изменилась');
      return data.session.access_token;
    },
    global: {
      async fetch(input, options = {}) {
        assertActive();
        const signal = options.signal;
        if (!signal) return fetch(input, {...options, signal: lifetime.signal});
        if (AbortSignal.any) return fetch(input, {...options, signal: AbortSignal.any([signal, lifetime.signal])});
        const request = new AbortController();
        const abort = () => request.abort();
        lifetime.signal.addEventListener('abort', abort, {once: true});
        signal.addEventListener('abort', abort, {once: true});
        if (signal.aborted || lifetime.signal.aborted) abort();
        try {
          return await fetch(input, {...options, signal: request.signal});
        } finally {
          signal.removeEventListener('abort', abort);
          lifetime.signal.removeEventListener('abort', abort);
        }
      }
    }
  });
  return {client, close: () => lifetime.abort()};
}
