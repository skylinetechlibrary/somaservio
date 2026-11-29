// Only view controls and positions belong here; never records, tokens or form drafts.
const PREFIX = 'soma_navigation_v1:';
export const entryKey = () => String(window.history.state?.key ?? 'default');
export function readView<T>(entry: string, name: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + entry);
    const values = raw ? JSON.parse(raw) : {};
    return Object.prototype.hasOwnProperty.call(values, name) ? values[name] : fallback;
  } catch { return fallback; }
}
export function writeView(entry: string, name: string, value: unknown) {
  try {
    const raw = sessionStorage.getItem(PREFIX + entry);
    const values = raw ? JSON.parse(raw) : {};
    values[name] = value;
    sessionStorage.setItem(PREFIX + entry, JSON.stringify(values));
    // Bound this tab's history-state storage, not the browser's actual history.
    const keys = Object.keys(sessionStorage).filter(k => k.startsWith(PREFIX));
    keys.slice(0, Math.max(0, keys.length - 100)).forEach(k => sessionStorage.removeItem(k));
  } catch { /* Storage denial must never prevent navigation. */ }
}
export function copyView(from: string, to: string) {
  try {
    const raw = sessionStorage.getItem(PREFIX + from);
    if (raw && !sessionStorage.getItem(PREFIX + to)) sessionStorage.setItem(PREFIX + to, raw);
  } catch {}
}
export function clearNavigationState() {
  try { Object.keys(sessionStorage).filter(k => k.startsWith(PREFIX)).forEach(k => sessionStorage.removeItem(k)); } catch {}
}
export function safeInternalPath(path: string | null): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || /[\\\r\n]/.test(path)) return null;
  try {
    const url = new URL(path, window.location.origin);
    if (url.origin !== window.location.origin || /^\/(auth|login|reset-password|verify-email)(\/|$)/.test(url.pathname)) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}