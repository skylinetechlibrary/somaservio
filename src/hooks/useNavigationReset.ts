import { useEffect, useRef, type EffectCallback } from 'react';
import { useLocation } from 'react-router-dom';

/** Reset dependent controls on a user's filter change, not on remount/POP. */
export function useNavigationReset(reset: EffectCallback, values: readonly unknown[]) {
  const { key } = useLocation();
  const signature = JSON.stringify(values);
  const previous = useRef({ key, signature });
  useEffect(() => {
    const old = previous.current;
    previous.current = { key, signature };
    if (old.key === key && old.signature !== signature) return reset();
  }, [key, signature]);
}