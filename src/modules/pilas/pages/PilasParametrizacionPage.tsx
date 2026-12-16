import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CircleDot, Gem, History, Info, Layers, Loader2, Settings2, Trash2, Waypoints } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Tabs } from '../../../components/ui/Tabs';
import { AuditHistoryModal } from '../../../components/audit/AuditHistoryModal';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { useProject } from '../../../context/ProjectContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { TowerDashboard, TowerOption } from '../types';
import { TOWER_STORAGE_KEY } from '../constants';
import { GeometryStart } from '../components/param/GeometryStart';
import { PilesEditor } from '../components/param/PilesEditor';
import { AxesEditor } from '../components/param/AxesEditor';
import { SoilEditor } from '../components/param/SoilEditor';
import { MaterialsEditor } from '../components/param/MaterialsEditor';

/**
 * Parametrización del seguimiento de pilas por centro de costos (torre): planta de cimentación (ejes y pilas),
 * profundidades de diseño y perfil geotécnico. Todo queda en el historial de auditoría.
 */
export default function PilasParametrizacionPage() {
  const { activeProject } = useProject();
  const { showNotification } = useNotification();
  const confirm = useConfirm();

  const [towers, setTowers] = useState<TowerOption[]>([]);
  const [towerId, setTowerId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<TowerDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('pilas');
  const [manual, setManual] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  const loadTowers = useCallback(async () => {
    const list = await pilasService.towers();
    setTowers(list);
    return list;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setDashboard(null);
      try {
        const list = await loadTowers();
        if (cancelled) return;
        const stored = Number(localStorage.getItem(TOWER_STORAGE_KEY));
        const preferred = list.find((t) => t.id === stored) ?? list[0];
        setTowerId(preferred?.id ?? null);
        if (!preferred) setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'No se pudieron cargar las torres.'));
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id, loadTowers]);

  const load = useCallback(async (id: number, quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      setDashboard(await pilasService.tower(id));
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cargar la torre.'));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!towerId) return;
    localStorage.setItem(TOWER_STORAGE_KEY, String(towerId));
    setManual(false);
    load(towerId);
  }, [towerId, load]);

  const refresh = () => {
    if (!towerId) return;
    load(towerId, true);
    loadTowers();
  };

  const hasGeometry = !!dashboard && (dashboard.piles.length > 0 || (dashboard.layout?.axes_x.length ?? 0) > 0);
  const hasProgress = !!dashboard?.piles.some((p) => p.status !== 'pending' || p.working_days > 0);

  const clearGeometry = async () => {
    if (!dashboard) return;
    const ok = await confirm({
      title: 'Borrar la planta de cimentación',
      message: `Se borrarán los ejes, las ${dashboard.piles.length} pilas y el perfil geotécnico de ${dashboard.tower.name} para cargarlos de nuevo. Solo se permite mientras ninguna pila tenga avance. Queda registrado en el historial.`,
      confirmText: 'Borrar geometría',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      showNotification(await pilasService.clearGeometry(dashboard.tower.id), 'success');
      refresh();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo borrar la geometría.'), 'error');
    }
  };

  const tabs = [
    { id: 'pilas', label: 'Pilas', icon: <CircleDot size={14} />, count: dashboard?.piles.length },
    { id: 'ejes', label: 'Ejes de la planta', icon: <Waypoints size={14} />, count: (dashboard?.layout?.axes_x.length ?? 0) + (dashboard?.layout?.axes_y.length ?? 0) },
    { id: 'suelo', label: 'Profundidades y suelo', icon: <Layers size={14} /> },
    { id: 'materiales', label: 'Materiales', icon: <Gem size={14} /> },
  ];

  return (
    <div className="w-full flex flex-col gap-4 md:gap-6 py-4 md:py-8 px-3 sm:px-4 animate-fade-in">
      <div className="bg-white rounded-3xl md:rounded-[40px] shadow-[0_8px_40px_rgb(0,0,0,0.03)] border border-slate-100 p-4 sm:p-6 md:p-8 space-y-6 min-w-0">
        {/* Encabezado */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 md:gap-4 min-w-0">
            <div className="h-11 w-11 md:h-14 md:w-14 bg-blue-50 text-[#004C6C] rounded-2xl flex items-center justify-center shrink-0">
              <Settings2 size={24} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl md:text-3xl font-black text-[#004C6C] tracking-tight">Parametrización de pilas</h1>
              <p className="text-slate-400 font-bold uppercase tracking-[0.15em] text-[9px] md:text-[10px]">Planta, pilas y perfil geotécnico por centro de costos</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {towers.length > 0 && (
              <div className="w-60">
                <CustomSelect
                  options={towers.map((t) => ({ value: t.id, label: t.name, sublabel: t.piles_count ? `${t.piles_count} pilas` : 'Sin pilas cargadas' }))}
                  value={towerId ?? ''}
                  onChange={(v) => setTowerId(Number(v))}
                  searchable={towers.length > 6}
                />
              </div>
            )}
            {dashboard && (
              <button type="button" onClick={() => setAuditOpen(true)} className="flex items-center gap-2 px-4 py-3.5 bg-slate-50 text-slate-600 rounded-2xl font-bold text-xs hover:bg-slate-100 border border-slate-100">
                <History size={15} /> Historial
              </button>
            )}
            <Link to="/app/obra/pilas" className="flex items-center gap-2 px-4 py-3.5 bg-[#004C6C] text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#003a53]">
              <ArrowLeft size={15} /> Tablero
            </Link>
          </div>
        </div>

        <div className="flex items-start gap-3 p-4 bg-blue-50/60 border border-blue-100 rounded-2xl text-xs text-slate-600 font-semibold">
          <Info size={16} className="text-[#004C6C] shrink-0 mt-0.5" />
          <ul className="space-y-1">
            <li><strong className="text-[#004C6C]">Centros de costos:</strong> cada torre del proyecto tiene su propia planta. Las torres se crean en Configuración › Proyectos.</li>
            <li><strong className="text-[#004C6C]">Torres nuevas:</strong> carga la planta con una plantilla, cópiala de una torre igual o créala eje por eje.</li>
            <li><strong className="text-[#004C6C]">Pilas con avance:</strong> se pueden editar pero no eliminar. Cada cambio queda en el historial con usuario y fecha.</li>
          </ul>
        </div>

        {error && <p className="p-4 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600">{error}</p>}
        {!loading && !error && towers.length === 0 && (
          <p className="p-5 bg-amber-50 border border-amber-100 rounded-3xl text-sm font-bold text-amber-800">El proyecto activo no tiene torres. Créalas en Configuración › Proyectos.</p>
        )}
        {loading && !dashboard && (
          <div className="flex items-center justify-center gap-2 py-20 text-sm font-bold text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando…
          </div>
        )}
      </div>

      {dashboard && !hasGeometry && !manual && (
        <GeometryStart dashboard={dashboard} towers={towers} onLoaded={refresh} onManual={() => { setManual(true); setTab('ejes'); }} />
      )}

      {dashboard && (hasGeometry || manual) && (
        <>
          <Tabs items={tabs} activeTab={tab} onChange={setTab} />

          {tab === 'pilas' && (
            (dashboard.layout?.axes_x.length ?? 0) === 0 && dashboard.piles.length === 0 ? (
              <p className="p-6 text-center text-sm font-bold text-slate-500 bg-white rounded-[32px] border border-dashed border-slate-200">
                Primero registra los ejes en la pestaña «Ejes de la planta»; luego agrega las pilas sobre ellos.
              </p>
            ) : (
              <PilesEditor dashboard={dashboard} onChanged={refresh} />
            )
          )}
          {tab === 'ejes' && <AxesEditor dashboard={dashboard} onChanged={refresh} />}
          {tab === 'suelo' && <SoilEditor dashboard={dashboard} onChanged={refresh} />}
          {tab === 'materiales' && <MaterialsEditor />}

          {hasGeometry && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-[28px] border border-red-100 bg-red-50/40">
              <div className="flex items-start gap-3">
                <AlertTriangle size={18} className="text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-black text-red-700">Volver a cargar la planta</p>
                  <p className="text-xs font-semibold text-red-600/80">
                    {hasProgress ? 'No disponible: ya hay pilas con avance registrado.' : 'Borra ejes, pilas y estratos de esta torre para cargarlos de nuevo.'}
                  </p>
                </div>
              </div>
              <button type="button" onClick={clearGeometry} disabled={hasProgress} className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white border border-red-200 text-xs font-black text-red-600 hover:bg-red-50 disabled:opacity-40">
                <Trash2 size={15} /> Borrar geometría
              </button>
            </div>
          )}
        </>
      )}

      <AuditHistoryModal
        isOpen={auditOpen}
        onClose={() => setAuditOpen(false)}
        endpoint={dashboard ? `/v1/pilas/towers/${dashboard.tower.id}/historial` : null}
        subtitle={dashboard ? `${dashboard.tower.name} · parametrización y registros` : undefined}
      />
    </div>
  );
}
