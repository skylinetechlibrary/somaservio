import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

type ResourceRef = { id: string; slot: string; source: 'resources' | 'school_resources'; opened: boolean };
type ResourceLike = { id: string; source?: string; bucket?: string; origin?: string };

/** Store only an ID in history. Forward/reload re-fetch through the existing RLS client. */
export function useResourceHistoryState<T extends ResourceLike>(slot: string, defaultSource: ResourceRef['source'] = 'resources'): [T | null, Dispatch<SetStateAction<T | null>>] {
  const location = useLocation();
  const navigate = useNavigate();
  const reference = location.state?.somaResource as ResourceRef | undefined;
  const queryId = new URLSearchParams(location.search).get('resource');
  const id = reference && reference.slot !== slot ? null : queryId;
  const source = reference?.source ?? defaultSource;
  const [value, setValue] = useState<T | null>(null);
  const current = useRef(value);
  current.current = value;
  useEffect(() => {
    let cancelled = false;
    setValue(null);
    if (!id) return;
    void supabase.from(source).select('*').eq('id', id).maybeSingle().then(({ data, error }) => {
      if (cancelled || error || !data) return;
      const row = data as unknown as Record<string, unknown>;
      setValue({ ...row, source, bucket: source === 'resources' ? 'library-resources' : 'school-resources', origin: source === 'resources' ? 'library' : 'school', class_level: row.class_level ?? row.class_name ?? '' } as unknown as T);
    });
    const clear = () => { cancelled = true; setValue(null); };
    window.addEventListener('soma-navigation-clear', clear);
    return () => { cancelled = true; window.removeEventListener('soma-navigation-clear', clear); };
  }, [id, source, location.key]);

  const select = useCallback<Dispatch<SetStateAction<T | null>>>((next) => {
    const resolved = typeof next === 'function' ? next(current.current) : next;
    const params = new URLSearchParams(location.search);
    if (!resolved) {
      if (reference?.opened && (window.history.state?.idx ?? 0) > 0) { navigate(-1); return; }
      params.delete('resource');
      const state = { ...location.state }; delete state.somaResource;
      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true, state });
      setValue(null);
      return;
    }
    if (resolved.id === id) { setValue(resolved); return; }
    const table = resolved.source === 'school_resources' || resolved.bucket === 'school-resources' || resolved.origin === 'school' ? 'school_resources' : resolved.source === 'resources' || resolved.origin === 'library' ? 'resources' : defaultSource;
    params.set('resource', resolved.id);
    setValue(resolved);
    navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, {
      state: { ...location.state, somaResource: { id: resolved.id, slot, source: table, opened: true } satisfies ResourceRef },
    });
  }, [location, reference, id, defaultSource, navigate, slot]);
  return [value?.id === id ? value : null, select];
}