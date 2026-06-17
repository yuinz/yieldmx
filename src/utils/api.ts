import { auth } from './firebase';

export async function apiPost<T = unknown>(path: string, body: object, requireAuth = true): Promise<T> {
  const user = auth.currentUser;
  if (requireAuth && !user) {
    throw new Error('You must be signed in.');
  }
  const token = user ? await user.getIdToken() : null;
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: string }).error || `Request failed (${res.status})`;
    throw new Error(res.status === 404 ? `${msg} — API route unavailable. Restart dev server after pulling latest changes.` : msg);
  }
  return data as T;
}
