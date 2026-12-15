import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';

/** Last time this device opened each chat thread, per tenant. Local only. */
const cache: Record<string, Record<string, number>> = {};
const listeners = new Set<() => void>();

export function useSeen(tid: string | null) {
  const key = `seen_${tid || 'none'}`;
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (tid && !cache[key]) {
      SecureStore.getItemAsync(key).then((v) => {
        cache[key] = v ? JSON.parse(v) : {};
        listeners.forEach((f) => f());
      }).catch(() => { cache[key] = {}; });
    }
    return () => { listeners.delete(l); };
  }, [key, tid]);
  const seen = cache[key] || {};
  const mark = useCallback((thread: string) => {
    cache[key] = { ...(cache[key] || {}), [thread]: Date.now() };
    SecureStore.setItemAsync(key, JSON.stringify(cache[key])).catch(() => {});
    listeners.forEach((f) => f());
  }, [key]);
  return { seen, mark, loaded: !!cache[key] };
}
