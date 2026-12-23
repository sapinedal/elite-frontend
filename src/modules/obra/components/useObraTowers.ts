import { useCallback, useEffect, useState } from 'react';
import api from '../../../lib/axios';
import { getErrorMessage } from '../../../lib/apiError';
import { useProject } from '../../../context/ProjectContext';
import type { TowerOption } from '../../pilas/types';
import { TOWER_STORAGE_KEY } from '../../pilas/constants';

/** Torres del proyecto activo y la elegida, compartida con Seguimiento de pilas. */
export function useObraTowers(endpoint: string) {
  const { activeProject } = useProject();
  const [towers, setTowers] = useState<TowerOption[]>([]);
  const [towerId, setTowerId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setTowerId(null);
    setError(null);
    api.get(endpoint)
      .then(({ data }) => {
        if (cancelled) return;
        const list: TowerOption[] = data.data;
        const stored = Number(localStorage.getItem(TOWER_STORAGE_KEY));
        setTowers(list);
        setTowerId((list.find((t) => t.id === stored) ?? list[0])?.id ?? null);
      })
      .catch((err) => { if (!cancelled) { setTowers([]); setError(getErrorMessage(err, 'No se pudieron cargar los centros de costos.')); } })
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [endpoint, activeProject?.id]);

  const selectTower = useCallback((id: number) => {
    localStorage.setItem(TOWER_STORAGE_KEY, String(id));
    setTowerId(id);
  }, []);

  return { towers, towerId, selectTower, ready, error };
}
