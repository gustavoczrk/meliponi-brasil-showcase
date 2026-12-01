let guard = null;
export function registerEditorExit(next) {
  guard = next;
  return () => { if (guard === next) guard = null; };
}
export async function requestEditorExit(action) {
  const current = guard;
  if (current && !current.confirm()) return;
  current?.lock();
  try { await action(navigate => {
    current?.allow();
    try { navigate(); } finally { current?.reset(); }
  }); } finally { current?.unlock(); }
}
