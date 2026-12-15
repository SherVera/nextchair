import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const DEFAULT_URL: string =
  process.env.EXPO_PUBLIC_API_URL || (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl || 'http://10.0.2.2:3000';

let baseUrl = DEFAULT_URL;
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const getDefaultUrl = () => DEFAULT_URL;
export const getBaseUrl = () => baseUrl;

export async function loadStoredConfig() {
  const [u, t] = await Promise.all([SecureStore.getItemAsync('apiUrl'), SecureStore.getItemAsync('token')]);
  if (u) baseUrl = u;
  token = t;
  return { url: baseUrl, token };
}

export async function setBaseUrl(url: string) {
  baseUrl = url.trim().replace(/\/+$/, '') || DEFAULT_URL;
  await SecureStore.setItemAsync('apiUrl', baseUrl);
}

export async function setToken(t: string | null) {
  token = t;
  if (t) await SecureStore.setItemAsync('token', t);
  else await SecureStore.deleteItemAsync('token');
}

export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(baseUrl + path, {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa tu internet o la dirección del servidor.');
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(res.status, typeof msg === 'string' ? msg : `Error ${res.status}`);
  }
  return data as T;
}
