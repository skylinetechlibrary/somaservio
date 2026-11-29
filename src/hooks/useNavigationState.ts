import { useCallback, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation } from 'react-router-dom';
import { readView, writeView } from '@/lib/navigation-state';

/** Entry-scoped presentation state. Data and authorization still load normally. */
export function useNavigationState<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const location = useLocation();
  const initialRef = useRef(initial);
  const defaultValue = () => typeof initialRef.current === 'function' ? (initialRef.current as () => T)() : initialRef.current;
  const [value, setValue] = useState<T>(() => readView(location.key, name, defaultValue()));
  const current = useRef({ key: location.key, value });
  useLayoutEffect(() => {
    if (current.current.key === location.key) return;
    const restored = readView(location.key, name, defaultValue());
    current.current = { key: location.key, value: restored };
    setValue(restored);
  }, [location.key, name]);
  const update = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    const resolved = typeof next === 'function' ? (next as (v: T) => T)(current.current.value) : next;
    current.current.value = resolved;
    writeView(current.current.key, name, resolved);
    setValue(resolved);
  }, [name]);
  return [value, update];
}