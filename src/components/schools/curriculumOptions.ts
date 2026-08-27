import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useMyCurriculumContext } from '@/hooks/useCurriculum';

export interface CurriculumOption {
  value: string; // maps to schools.curriculum enum
  label: string;
}

/** Maps an admin-defined curriculum (name/code) to the schools.curriculum enum. */
export const toCurriculumEnum = (nameOrCode: string): string => {
  const s = (nameOrCode || '').toLowerCase();
  if (s.includes('cambridge')) return 'cambridge';
  if (s.includes('international')) return 'international';
  if (s.includes('mixed')) return 'mixed';
  return 'local';
};

/**
 * Curricula configured by the SOMA admin for the signed-in user's country.
 * Falls back to every active curriculum when the user has no country set.
 */
export const useCountryCurriculumOptions = () => {
  const { countryId, curriculumId, loading: ctxLoading } = useMyCurriculumContext();
  const [options, setOptions] = useState<CurriculumOption[]>([]);
  const [defaultValue, setDefaultValue] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (ctxLoading) return;
    let cancelled = false;

    (async () => {
      let query = supabase
        .from('curricula')
        .select('id, name, code, country_id, is_active, display_order')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (countryId) query = query.eq('country_id', countryId);

      const { data } = await query;
      if (cancelled) return;

      const seen = new Set<string>();
      const opts: CurriculumOption[] = [];
      (data || []).forEach((c: any) => {
        const value = toCurriculumEnum(c.name || c.code);
        if (seen.has(value)) return;
        seen.add(value);
        opts.push({ value, label: c.name });
      });

      setOptions(opts);

      const mine = (data || []).find((c: any) => c.id === curriculumId);
      setDefaultValue(mine ? toCurriculumEnum(mine.name || mine.code) : null);
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [countryId, curriculumId, ctxLoading]);

  return { options, defaultValue, loading };
};
