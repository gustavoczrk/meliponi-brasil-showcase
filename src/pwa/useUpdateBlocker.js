import { useEffect, useRef } from 'react';
import { setUpdateBlocker } from './protection';

export function useUpdateBlocker(reason) {
  const key = useRef(Symbol('operation-update-blocker'));
  useEffect(() => {
    const token = key.current;
    setUpdateBlocker(token, reason);
    // Unmounting an uncertain operation does not declare it resolved.
    if (!reason) return () => setUpdateBlocker(token, null);
    return undefined;
  }, [reason]);
}
