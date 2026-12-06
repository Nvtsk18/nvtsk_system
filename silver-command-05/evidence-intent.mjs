// IndexedDB serializes the first write across tabs, including browsers without Web Locks.
// Only the filename, digest and receipts are kept on this device.
let opening;
function openStore() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open('nvtsk-evidence-intents', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('intents');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = undefined; };
        resolve(db);
      };
    }).catch(error => { opening = undefined; throw error; });
  }
  return opening;
}
async function record(key, update) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('intents', update ? 'readwrite' : 'readonly');
    const store = tx.objectStore('intents');
    const read = store.get(key);
    let value, failure;
    read.onsuccess = () => {
      value = read.result;
      if (!update) return;
      try {
        const next = update(value);
        if (next !== value) {
          if (next === undefined) store.delete(key);
          else store.put(next, key);
        }
        value = next;
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(failure || tx.error || new Error('Не удалось сохранить отправку на устройстве'));
  });
}

export const pendingEvidence = key => record(key);
export async function prepareEvidence(key, file, legacy) {
  if (legacy && legacy !== 'registration-pending') return {id:legacy};
  if (!file) return pendingEvidence(key);
  if (typeof file.name !== 'string' || !file.name.trim() || file.name.length > 255) throw Error('Укажите имя файла');
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const digest = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  // Two devices submitting the same bytes for the same installer and Shard use one operation.
  const signature = new TextEncoder().encode(JSON.stringify([key, digest]));
  const uuid = new Uint8Array(await crypto.subtle.digest('SHA-256', signature)).slice(0, 16);
  uuid[6] = (uuid[6] & 15) | 128;
  uuid[8] = (uuid[8] & 63) | 128;
  const hex = Array.from(uuid, b => b.toString(16).padStart(2, '0')).join('');
  const operation = [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
  return record(key, saved => {
    if (saved && saved.digest !== digest) throw Error('Выберите исходный файл для повторной загрузки');
    return saved || {operation, filename:file.name, digest, legacy:legacy === 'registration-pending'};
  });
}
export function attachReceipt(key, operation, id) {
  return record(key, saved => {
    if (saved?.operation !== operation) throw Error('Отправка уже завершена или изменилась');
    return {...saved, id};
  });
}
export function finishEvidence(key, id) {
  return record(key, saved => saved?.id === id ? undefined : saved);
}
export function discardRejectedIntent(key, operation) {
  return record(key, saved => saved?.operation === operation && !saved.id ? undefined : saved);
}
