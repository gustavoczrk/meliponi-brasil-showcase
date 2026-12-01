// A UI preference only. The freshly authorized list and snapshot remain authoritative.
const keyFor = userId => `meliponi-admin-context:${userId}`;
export function loadAdminContextPreference(userId, authorized, storage) {
  if (!userId) return { selected: '', unavailable: false };
  try {
    const id = (storage || globalThis.localStorage).getItem(keyFor(userId));
    return { selected: authorized.some(c => c.id === id) ? id : '', unavailable: Boolean(id) && !authorized.some(c => c.id === id) };
  } catch { return { selected: '', unavailable: false, storageUnavailable: true }; }
}
export function saveAdminContextPreference(userId, id, authorized, storage) {
  if (!userId || !authorized.some(c => c.id === id)) return false;
  try { (storage || globalThis.localStorage).setItem(keyFor(userId), id); return true; }
  catch { return false; }
}
