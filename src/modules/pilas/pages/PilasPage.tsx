import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, CircleDot, Database, Gauge, Loader2, Map as MapIcon, RefreshCw, Settings, Table2, Target, Truck } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Tabs } from '../../../components/ui/Tabs';
import { useAuth } from '../../../context/AuthContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { useProject } from '../../../context/ProjectContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import { PlantaSVG } from '../components/PlantaSVG';
import { PilesTable } from '../components/PilesTable';
import { PileDetailPanel } from '../components/PileDetailPanel';
import { AvanceModal } from '../components/AvanceModal';
import { VaciadoModal } from '../components/VaciadoModal';
import { ParametrizacionPanel } from '../components/ParametrizacionPanel';
import type { PileDetail, PileStatus, PileSummary, ProgressLog, TowerDashboard, TowerOption } from '../types';
import { STATUS_META, STATUS_ORDER } from '../constants';

const REFRESH_MS = 30_000;
const TOWER_KEY = 'elite.pilas.tower';

/**
 * Módulo Técnico › Seguimiento de pilas: planta de cimentación de la torre (centro de costos),
 * ficha de cada pila, registro de avance diario y de vaciado, tabla de seguimiento y parametrización.
 */
export default function PilasPage() {
  const { user } = useAuth();
  const { activeProject } = useProject();
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const can = (p: string) => user?.permissions?.includes(p) ?? false;

  const [towers, setTowers] = useState<TowerOption[]>([]);
  const [towerId, setTowerId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<TowerDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('planta');
  const [filter, setFilter] = useState<PileStatus | 'all'>('all');
  const [selected, setSelected] = useState<PileDetail | null>(null);
  const [pileLoading, setPileLoading] = useState(false);
  const [avanceOpen, setAvanceOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<ProgressLog | null>(null);
  const [pourOpen, setPourOpen] = useState(false);
  const [template, setTemplate] = useState('');
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selected?.id ?? null;

  // Torres del proyecto activo
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await pilasService.towers();
        if (cancelled) return;
        setTowers(list);
        const stored = Number(localStorage.getItem(TOWER_KEY));
        const preferred = list.find((t) => t.id === stored) ?? list.find((t) => t.piles_count > 0) ?? list[0];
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
  }, [activeProject?.id]);

  const loadDashboard = useCallback(async (id: number, quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await pilasService.tower(id);
      setDashboard(data);
      setError(null);
      if (data.templates[0]) setTemplate((t) => t || data.templates[0].key);
    } catch (err) {
      if (!quiet) setError(getErrorMessage(err, 'No se pudo cargar el seguimiento de pilas.'));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  const loadPile = useCallback(async (id: number, quiet = false) => {
    if (!quiet) setPileLoading(true);
    try {
      setSelected(await pilasService.pile(id));
    } catch (err) {
      if (!quiet) showNotification(getErrorMessage(err, 'No se pudo cargar la pila.'), 'error');
    } finally {
      if (!quiet) setPileLoading(false);
    }
  }, [showNotification]);

  useEffect(() => {
    if (!towerId) return;
    localStorage.setItem(TOWER_KEY, String(towerId));
    setSelected(null);
    loadDashboard(towerId);
  }, [towerId, loadDashboard]);

  // Selecciona la primera pila activa (o la primera) al cargar la torre
  useEffect(() => {
    if (!dashboard || selectedIdRef.current) return;
    const first = dashboard.piles.find((p) => p.status === 'digging' || p.status === 'campana') ?? dashboard.piles[0];
    if (first) loadPile(first.id);
  }, [dashboard, loadPile]);

  // Actualización automática para que todos los equipos de la obra vean lo mismo
  useEffect(() => {
    if (!towerId) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      loadDashboard(towerId, true);
      if (selectedIdRef.current) loadPile(selectedIdRef.current, true);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [towerId, loadDashboard, loadPile]);

  const ordered = useMemo(() => [...(dashboard?.piles ?? [])].sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true })), [dashboard]);

  const navigate = useCallback((dir: 1 | -1) => {
    if (!ordered.length) return;
    const idx = ordered.findIndex((p) => p.id === selectedIdRef.current);
    const next = ordered[(idx + dir + ordered.length) % ordered.length];
    loadPile(next.id);
  }, [ordered, loadPile]);

  // Navegación entre pilas con el teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (avanceOpen || pourOpen || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowRight') navigate(1);
      if (e.key === 'ArrowLeft') navigate(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, avanceOpen, pourOpen]);

  const afterSave = (pile: PileDetail) => {
    setSelected(pile);
    setAvanceOpen(false);
    setEditingLog(null);
    setPourOpen(false);
    if (towerId) loadDashboard(towerId, true);
  };

  const selectPile = (p: PileSummary) => loadPile(p.id);

  const deleteLog = async (log: ProgressLog) => {
    if (!selected) return;
    const ok = await confirm({ title: 'Eliminar registro', message: `Se eliminará el avance del ${log.date} (+${log.advance.toFixed(2)} m) de ${selected.code} y se recalculan los demás.`, confirmText: 'Eliminar', tone: 'danger' });
    if (!ok) return;
    try {
      afterSave(await pilasService.deleteProgress(log.id));
      showNotification('Registro eliminado.', 'success');
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar el registro.'), 'error');
    }
  };

  const deletePour = async () => {
    if (!selected) return;
    const ok = await confirm({ title: 'Quitar vaciado', message: `Se eliminará el registro de vaciado de ${selected.code}; la pila vuelve a «Excavada».`, confirmText: 'Quitar', tone: 'danger' });
    if (!ok) return;
    try {
      afterSave(await pilasService.deletePour(selected.id));
      showNotification('Vaciado eliminado.', 'success');
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo quitar el vaciado.'), 'error');
    }
  };

  const loadTemplate = async () => {
    if (!towerId || !template) return;
    setLoadingTemplate(true);
    try {
      showNotification(await pilasService.loadTemplate(towerId, template), 'success');
      setTowers((list) => list.map((t) => (t.id === towerId ? { ...t, piles_count: 1 } : t)));
      await loadDashboard(towerId);
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo cargar la plantilla.'), 'error');
    } finally {
      setLoadingTemplate(false);
    }
  };

  const kpis = dashboard?.kpis;
  const hasPiles = (dashboard?.piles.length ?? 0) > 0;
  const towerOptions = towers.map((t) => ({ value: t.id, label: t.name, sublabel: `${t.project?.name ?? ''}${t.piles_count ? ' · con pilas' : ''}` }));

  const tabs = [
    { id: 'planta', label: 'Planta', icon: <MapIcon size={14} /> },
    { id: 'tabla', label: 'Tabla de seguimiento', icon: <Table2 size={14} />, count: kpis?.total },
    ...(can('pilas.parametrizar') ? [{ id: 'parametros', label: 'Parametrización', icon: <Settings size={14} /> }] : []),
  ];

  const kpiCards = kpis
    ? [
        { label: 'Avance de excavación', value: `${kpis.progress_pct}%`, sub: `${kpis.dug_meters.toLocaleString('es-CO')} de ${kpis.target_meters.toLocaleString('es-CO')} m`, icon: <Gauge size={18} />, color: 'text-[#004C6C] bg-blue-50' },
        { label: 'Excavado hoy', value: `${kpis.today_meters.toFixed(2)} m`, sub: `${kpis.active} pila(s) activas`, icon: <Activity size={18} />, color: 'text-emerald-600 bg-emerald-50' },
        { label: 'Excavadas', value: kpis.by_status.done, sub: 'listas para vaciar', icon: <Target size={18} />, color: 'text-emerald-600 bg-emerald-50' },
        { label: 'Vaciadas', value: `${kpis.by_status.poured} / ${kpis.total}`, sub: `${kpis.poured_volume.toLocaleString('es-CO')} m³ de concreto`, icon: <Truck size={18} />, color: 'text-sky-600 bg-sky-50' },
      ]
    : [];

  return (
    <div className="w-full flex flex-col gap-6 py-4 md:py-6 px-4">
      {/* Encabezado */}
      <div className="bg-gradient-to-r from-[#004C6C] via-[#005981] to-[#003850] p-6 md:p-8 rounded-[32px] text-white shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 shrink-0 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10">
            <CircleDot className="w-7 h-7 text-[#EE9D4C]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">Seguimiento de pilas</h1>
            <p className="text-xs font-bold text-white/60 uppercase tracking-widest mt-1">
              {dashboard ? `${dashboard.tower.project?.name ?? ''} · ${dashboard.tower.name}` : 'Cimentación por torre'}
            </p>
            <p className="text-[11px] font-semibold text-white/50 mt-1">Se actualiza sola cada 30 segundos en todos los equipos</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {towerOptions.length > 0 && (
            <div className="w-64">
              <CustomSelect
                options={towerOptions}
                value={towerId ?? ''}
                onChange={(v) => setTowerId(Number(v))}
                searchable={towerOptions.length > 6}
                className="w-full flex items-center justify-between gap-2 bg-white text-[#004C6C] border border-white rounded-2xl px-4 py-3 text-sm font-bold shadow-sm"
              />
            </div>
          )}
          <button type="button" onClick={() => towerId && loadDashboard(towerId)} className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 text-white px-4 py-3 rounded-2xl text-sm font-bold" title="Actualizar ahora">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Actualizar
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600">{error}</div>}

      {!loading && !error && towers.length === 0 && (
        <div className="p-5 bg-amber-50 border border-amber-100 rounded-3xl text-sm font-bold text-amber-800">
          El proyecto seleccionado no tiene torres creadas. Créalas en Configuración → Proyectos.
        </div>
      )}

      {loading && !dashboard && (
        <div className="flex items-center justify-center gap-2 py-24 text-sm font-bold text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando el seguimiento de pilas…
        </div>
      )}

      {/* Torre sin pilas: carga de la geometría */}
      {dashboard && !hasPiles && (
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-8 flex flex-col md:flex-row md:items-center gap-6">
          <div className="h-14 w-14 shrink-0 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><Database size={24} /></div>
          <div className="flex-1">
            <h3 className="text-lg font-black text-[#004C6C]">{dashboard.tower.name} aún no tiene pilas cargadas</h3>
            <p className="text-sm font-semibold text-slate-500 mt-1">
              Carga la planta de cimentación (ejes, pilas con sus diámetros y perfil geotécnico) para empezar a registrar el avance.
            </p>
          </div>
          {can('pilas.parametrizar') ? (
            <div className="flex flex-col sm:flex-row gap-3 md:w-auto">
              <select value={template} onChange={(e) => setTemplate(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-bold text-slate-700">
                {dashboard.templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <button type="button" onClick={loadTemplate} disabled={loadingTemplate || !template} className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#004C6C] text-white text-sm font-black hover:bg-[#003850] disabled:opacity-50">
                {loadingTemplate && <Loader2 size={16} className="animate-spin" />} Cargar geometría
              </button>
            </div>
          ) : (
            <p className="text-xs font-bold text-slate-400">Pide a un administrador que cargue la geometría.</p>
          )}
        </div>
      )}

      {dashboard && hasPiles && kpis && (
        <>
          {/* Indicadores generales */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {kpiCards.map((k) => (
              <div key={k.label} className="bg-white rounded-[28px] border border-slate-100 shadow-sm p-5 flex items-center gap-4">
                <div className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center ${k.color}`}>{k.icon}</div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{k.label}</p>
                  <p className="text-2xl font-black text-slate-800 leading-tight">{k.value}</p>
                  <p className="text-[11px] font-semibold text-slate-400 truncate">{k.sub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <Tabs items={tabs} activeTab={tab} onChange={setTab} centered={false} />
            {tab !== 'parametros' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setFilter('all')} className={`px-3 py-2 rounded-xl text-xs font-black border ${filter === 'all' ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200'}`}>
                  Todas · {kpis.total}
                </button>
                {STATUS_ORDER.map((s) => (
                  <button key={s} type="button" onClick={() => setFilter(filter === s ? 'all' : s)} className={`px-3 py-2 rounded-xl text-xs font-black border flex items-center gap-1.5 ${filter === s ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}`}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />
                    {STATUS_META[s].label} · {kpis.by_status[s] ?? 0}
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === 'parametros' ? (
            <ParametrizacionPanel dashboard={dashboard} onChanged={() => { if (towerId) loadDashboard(towerId, true); if (selected) loadPile(selected.id, true); }} />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8 min-w-0">
                {tab === 'planta' ? (
                  <div className="space-y-3">
                    <PlantaSVG piles={dashboard.piles} axesX={dashboard.layout?.axes_x ?? []} axesY={dashboard.layout?.axes_y ?? []} selectedId={selected?.id ?? null} onSelect={selectPile} filter={filter} />
                    <div className="flex flex-wrap gap-4 px-2 text-[11px] font-bold text-slate-500">
                      {STATUS_ORDER.map((s) => (
                        <span key={s} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: STATUS_META[s].color }} />{STATUS_META[s].label}</span>
                      ))}
                      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-dashed border-slate-400" />Campana</span>
                      <span className="ml-auto text-slate-400">Clic en una pila para ver su ficha · ← → para navegar</span>
                    </div>
                  </div>
                ) : (
                  <PilesTable piles={dashboard.piles} selectedId={selected?.id ?? null} onSelect={selectPile} filter={filter} />
                )}
              </div>
              <div className="xl:col-span-4 xl:sticky xl:top-4">
                <PileDetailPanel
                  pile={selected}
                  loading={pileLoading}
                  strata={dashboard.strata}
                  canRegister={can('pilas.registrar')}
                  canPour={can('pilas.vaciado')}
                  onPrev={() => navigate(-1)}
                  onNext={() => navigate(1)}
                  onAddProgress={() => { setEditingLog(null); setAvanceOpen(true); }}
                  onEditLog={(log) => { setEditingLog(log); setAvanceOpen(true); }}
                  onDeleteLog={deleteLog}
                  onPour={() => setPourOpen(true)}
                  onDeletePour={deletePour}
                />
              </div>
            </div>
          )}
        </>
      )}

      {avanceOpen && <AvanceModal pile={selected} editing={editingLog} onClose={() => { setAvanceOpen(false); setEditingLog(null); }} onSaved={afterSave} />}
      {pourOpen && <VaciadoModal pile={selected} onClose={() => setPourOpen(false)} onSaved={afterSave} />}
    </div>
  );
}
