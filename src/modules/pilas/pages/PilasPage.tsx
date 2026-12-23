import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleDot, ClipboardList, Download, HardHat, History, Loader2, Map as MapIcon, RefreshCw, Settings2, Table2 } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Tabs } from '../../../components/ui/Tabs';
import { AuditHistoryModal } from '../../../components/audit/AuditHistoryModal';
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
import { ProfileModal } from '../components/ProfileModal';
import { AceroModal } from '../components/AceroModal';
import { PlanillaModal } from '../components/PlanillaModal';
import { PilasEjecucion } from '../components/PilasEjecucion';
import type { PileDetail, PileStatus, PileSummary, ProgressLog, TowerDashboard, TowerOption } from '../types';
import { STATUS_META, STATUS_ORDER, TOWER_STORAGE_KEY, byPileNumber } from '../constants';

/** Cada cuánto se consulta si hubo cambios (solo se descarga el tablero si algo cambió). */
const REFRESH_MS = 15_000;

/**
 * Módulo Técnico › Seguimiento de pilas: planta de cimentación de la torre (centro de costos),
 * ficha de cada pila, registro de avance diario y de vaciado, y tabla de seguimiento.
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
  const [steelOpen, setSteelOpen] = useState(false);
  const [planillaOpen, setPlanillaOpen] = useState(false);
  const [exporting, setExporting] = useState<'xlsx' | 'csv' | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [audit, setAudit] = useState<{ endpoint: string; subtitle: string } | null>(null);

  const selectedIdRef = useRef<number | null>(null);
  selectedIdRef.current = selected?.id ?? null;
  const versionRef = useRef<string | null>(null);
  const fichaRef = useRef<HTMLDivElement>(null);

  // Torres (centros de costos) del proyecto activo
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setDashboard(null);
      try {
        const list = await pilasService.towers();
        if (cancelled) return;
        setTowers(list);
        const stored = Number(localStorage.getItem(TOWER_STORAGE_KEY));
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
      versionRef.current = data.version;
      setDashboard(data);
      setError(null);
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
    localStorage.setItem(TOWER_STORAGE_KEY, String(towerId));
    setSelected(null);
    loadDashboard(towerId);
  }, [towerId, loadDashboard]);

  // Al cargar la torre se abre la primera pila en ejecución (o la primera)
  useEffect(() => {
    if (!dashboard || selectedIdRef.current || !dashboard.piles.length) return;
    const first = dashboard.piles.find((p) => p.status === 'digging' || p.status === 'campana') ?? dashboard.piles[0];
    loadPile(first.id);
  }, [dashboard, loadPile]);

  // Sincronización entre equipos: se consulta una huella liviana y solo se recarga si cambió algo
  useEffect(() => {
    if (!towerId) return;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      try {
        const version = await pilasService.version(towerId);
        if (version !== versionRef.current) {
          await loadDashboard(towerId, true);
          if (selectedIdRef.current) loadPile(selectedIdRef.current, true);
        }
      } catch {
        /* sin conexión momentánea: se reintenta en el siguiente ciclo */
      }
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [towerId, loadDashboard, loadPile]);

  const ordered = useMemo(() => [...(dashboard?.piles ?? [])].sort(byPileNumber), [dashboard]);

  const navigate = useCallback((dir: 1 | -1) => {
    if (!ordered.length) return;
    const idx = ordered.findIndex((p) => p.id === selectedIdRef.current);
    loadPile(ordered[(idx + dir + ordered.length) % ordered.length].id);
  }, [ordered, loadPile]);

  // Navegación entre pilas con el teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (avanceOpen || pourOpen || steelOpen || planillaOpen || profileId || audit || ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.key === 'ArrowRight') navigate(1);
      if (e.key === 'ArrowLeft') navigate(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, avanceOpen, pourOpen, steelOpen, planillaOpen, profileId, audit]);

  const afterSave = (pile: PileDetail) => {
    setSelected(pile);
    setAvanceOpen(false);
    setEditingLog(null);
    setPourOpen(false);
    setSteelOpen(false);
    if (towerId) loadDashboard(towerId, true);
  };

  const selectPile = (p: PileSummary) => {
    loadPile(p.id);
    // Lleva la ficha a la vista sin perder la planta
    setTimeout(() => fichaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  const deleteLog = async (log: ProgressLog) => {
    if (!selected) return;
    const ok = await confirm({ title: 'Eliminar registro', message: `Se eliminará el avance del ${log.date} (+${log.advance.toFixed(2)} m) de ${selected.label} y se recalculan los demás.`, confirmText: 'Eliminar', tone: 'danger' });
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
    const ok = await confirm({ title: 'Quitar vaciado', message: `Se eliminará el registro de vaciado de ${selected.label}; la pila vuelve a «${selected.steel_installed_at ? 'Acero instalado' : 'Excavada'}».`, confirmText: 'Quitar', tone: 'danger' });
    if (!ok) return;
    try {
      afterSave(await pilasService.deletePour(selected.id));
      showNotification('Vaciado eliminado.', 'success');
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo quitar el vaciado.'), 'error');
    }
  };

  const deleteSteel = async () => {
    if (!selected) return;
    const ok = await confirm({ title: 'Quitar acero', message: `Se quitará el registro de acero instalado de ${selected.label}; la pila vuelve a «Excavada».`, confirmText: 'Quitar', tone: 'danger' });
    if (!ok) return;
    try {
      afterSave(await pilasService.deleteSteel(selected.id));
      showNotification('Registro de acero eliminado.', 'success');
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo quitar el acero.'), 'error');
    }
  };

  const exportPiles = async (format: 'xlsx' | 'csv') => {
    if (!dashboard) return;
    setExporting(format);
    try {
      await pilasService.export(dashboard.tower.id, dashboard.tower.name, format);
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo exportar el seguimiento de pilas.'), 'error');
    } finally {
      setExporting(null);
    }
  };

  const kpis = dashboard?.kpis;
  const hasPiles = (dashboard?.piles.length ?? 0) > 0;
  const towerOptions = towers.map((t) => ({ value: t.id, label: t.name, sublabel: t.piles_count ? `${t.piles_count} pilas` : 'Sin pilas cargadas' }));

  const tabs = [
    { id: 'planta', label: 'Planta de cimentación', icon: <MapIcon size={14} /> },
    { id: 'ejecucion', label: 'En ejecución', icon: <HardHat size={14} />, count: kpis?.active },
    { id: 'tabla', label: 'Tabla de seguimiento', icon: <Table2 size={14} />, count: kpis?.total },
  ];

  // Resumen general de la torre: lo que se monitorea de un vistazo
  const m1 = (n: number) => n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const kpiCards = kpis
    ? [
        { label: 'Avance excav.', value: `${m1(kpis.progress_pct)}%`, sub: 'de la excavación total', color: '#EE9D4C' },
        { label: 'Metros excavados', value: `${m1(kpis.dug_meters)} / ${m1(kpis.target_meters)} m`, sub: 'acumulado a la fecha', color: '#e2e8f0' },
        { label: 'Excavado hoy', value: `${kpis.today_meters.toFixed(2)} m`, sub: `Total a la fecha: ${m1(kpis.dug_meters)} m`, color: '#10b981' },
        { label: 'En excavación', value: `${kpis.active} / ${kpis.total}`, sub: `${kpis.by_status.campana ?? 0} en campana`, color: STATUS_META.digging.color },
        { label: 'Excav. listas', value: `${kpis.excavated} / ${kpis.total}`, sub: `${kpis.by_status.done ?? 0} esperando acero`, color: STATUS_META.done.color },
        { label: 'Acero instalado', value: `${kpis.by_status.steel ?? 0} / ${kpis.total}`, sub: 'listas para vaciar', color: STATUS_META.steel.color },
        { label: 'Vaciadas (concreto)', value: `${kpis.by_status.poured ?? 0} / ${kpis.total}`, sub: `${kpis.poured_volume.toLocaleString('es-CO')} m³`, color: STATUS_META.poured.color },
      ]
    : [];

  return (
    <div className="w-full flex flex-col gap-6 py-4 md:py-6 px-4 animate-fade-in">
      {/* Encabezado */}
      <div className="bg-gradient-to-r from-[#004C6C] via-[#005981] to-[#003850] p-6 md:p-8 rounded-[32px] text-white shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 shrink-0 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10">
            <CircleDot className="w-7 h-7 text-[#EE9D4C]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">Seguimiento de pilas</h1>
            <p className="text-xs font-bold text-white/60 uppercase tracking-widest mt-1">
              {dashboard ? `${dashboard.tower.project?.name ?? ''} · ${dashboard.tower.name}` : 'Cimentación por centro de costos'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {towerOptions.length > 0 && (
            <div className="w-60">
              <CustomSelect
                options={towerOptions}
                value={towerId ?? ''}
                onChange={(v) => setTowerId(Number(v))}
                searchable={towerOptions.length > 6}
                className="w-full flex items-center justify-between gap-2 bg-white text-[#004C6C] border border-white rounded-2xl px-4 py-3 text-sm font-black shadow-sm cursor-pointer"
              />
            </div>
          )}
          {dashboard && (
            <button type="button" onClick={() => setAudit({ endpoint: `/v1/pilas/towers/${dashboard.tower.id}/historial`, subtitle: `${dashboard.tower.name} · todas las pilas` })} className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-3 rounded-2xl text-sm font-bold">
              <History size={16} /> Historial
            </button>
          )}
          {can('pilas.parametrizar') && (
            <Link to="/app/obra/pilas/parametrizacion" className="flex items-center gap-2 bg-[#EE9D4C] hover:bg-[#e08a35] px-4 py-3 rounded-2xl text-sm font-black text-white">
              <Settings2 size={16} /> Parametrizar
            </Link>
          )}
          <button type="button" onClick={() => towerId && loadDashboard(towerId)} className="flex items-center justify-center h-[46px] w-[46px] bg-white/10 hover:bg-white/20 border border-white/15 rounded-2xl" title="Actualizar ahora">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600">{error}</div>}

      {!loading && !error && towers.length === 0 && (
        <div className="p-5 bg-amber-50 border border-amber-100 rounded-3xl text-sm font-bold text-amber-800">
          El proyecto seleccionado no tiene torres (centros de costos). Créalas en Configuración › Proyectos.
        </div>
      )}

      {loading && !dashboard && (
        <div className="flex items-center justify-center gap-2 py-24 text-sm font-bold text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando el seguimiento de pilas…
        </div>
      )}

      {/* Torre sin geometría */}
      {dashboard && !hasPiles && (
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-10 flex flex-col items-center text-center gap-4">
          <div className="h-16 w-16 rounded-3xl bg-amber-50 text-[#EE9D4C] flex items-center justify-center"><MapIcon size={28} /></div>
          <div>
            <h3 className="text-lg font-black text-[#004C6C]">{dashboard.tower.name} aún no tiene planta de cimentación</h3>
            <p className="text-sm font-semibold text-slate-500 mt-1 max-w-xl">
              Para registrar avances primero se cargan los ejes y las pilas: con una plantilla, copiándolos de otra torre o creándolos uno a uno.
            </p>
          </div>
          {can('pilas.parametrizar') ? (
            <Link to="/app/obra/pilas/parametrizacion" className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#004C6C] text-white text-xs font-black uppercase tracking-widest hover:bg-[#003850]">
              <Settings2 size={16} /> Ir a parametrización
            </Link>
          ) : (
            <p className="text-xs font-bold text-slate-400">Pide a un administrador que configure la planta de esta torre.</p>
          )}
        </div>
      )}

      {dashboard && hasPiles && kpis && (
        <>
          {/* Indicadores generales */}
          <div className="bg-[#00283a] rounded-[28px] shadow-sm px-5 py-4 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-x-6 gap-y-4">
            {kpiCards.map((k) => (
              <div key={k.label} className="min-w-0">
                <p className="text-[10px] font-black text-white/45 uppercase tracking-widest truncate">{k.label}</p>
                <p className="text-xl font-black leading-tight font-mono whitespace-nowrap" style={{ color: k.color }}>{k.value}</p>
                <p className="text-[11px] font-semibold text-white/40 truncate">{k.sub}</p>
              </div>
            ))}
            <div className="col-span-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-[#EE9D4C] transition-all" style={{ width: `${Math.min(100, kpis.progress_pct)}%` }} />
            </div>
          </div>

          {/* Navegación y filtros */}
          <div className="flex flex-col items-center gap-3">
            <Tabs items={tabs} activeTab={tab} onChange={setTab} />
            <div className="flex flex-wrap justify-center gap-2">
              {can('pilas.registrar') && (
                <button type="button" onClick={() => setPlanillaOpen(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EE9D4C] hover:bg-[#e08a35] text-white text-xs font-black">
                  <ClipboardList size={15} /> Planilla de fin de jornada
                </button>
              )}
              {(['xlsx', 'csv'] as const).map((format) => (
                <button key={format} type="button" disabled={!!exporting} onClick={() => exportPiles(format)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-[#004C6C] text-xs font-black disabled:opacity-50">
                  {exporting === format ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {format === 'xlsx' ? 'Excel' : 'CSV'}
                </button>
              ))}
            </div>
            <div className={`flex-wrap justify-center gap-2 ${tab === 'ejecucion' ? 'hidden' : 'flex'}`}>
              <button type="button" onClick={() => setFilter('all')} className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${filter === 'all' ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
                Todas · {kpis.total}
              </button>
              {STATUS_ORDER.map((s) => (
                <button key={s} type="button" onClick={() => setFilter(filter === s ? 'all' : s)} className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-colors ${filter === s ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />
                  {STATUS_META[s].label} · {kpis.by_status[s] ?? 0}
                </button>
              ))}
            </div>
          </div>

          {tab === 'ejecucion' ? (
            <PilasEjecucion piles={dashboard.piles} strata={dashboard.strata} towerName={dashboard.tower.name} onSelect={selectPile} />
          ) : tab === 'planta' ? (
            <PlantaSVG
              piles={dashboard.piles}
              axesX={dashboard.layout?.axes_x ?? []}
              axesY={dashboard.layout?.axes_y ?? []}
              selectedId={selected?.id ?? null}
              onSelect={selectPile}
              filter={filter}
              title={`Plano de cimentación · ${dashboard.tower.name}`}
            />
          ) : (
            <PilesTable piles={dashboard.piles} selectedId={selected?.id ?? null} onSelect={selectPile} onProfile={(p) => setProfileId(p.id)} filter={filter} />
          )}

          <PileDetailPanel
            ref={fichaRef}
            pile={selected}
            loading={pileLoading}
            canRegister={can('pilas.registrar')}
            canPour={can('pilas.vaciado')}
            onPrev={() => navigate(-1)}
            onNext={() => navigate(1)}
            onAddProgress={() => { setEditingLog(null); setAvanceOpen(true); }}
            onEditLog={(log) => { setEditingLog(log); setAvanceOpen(true); }}
            onDeleteLog={deleteLog}
            onPour={() => setPourOpen(true)}
            onDeletePour={deletePour}
            onSteel={() => setSteelOpen(true)}
            onDeleteSteel={deleteSteel}
            onHistory={() => selected && setAudit({ endpoint: `/v1/pilas/piles/${selected.id}/historial`, subtitle: `${selected.label} · ${dashboard.tower.name}` })}
          />
        </>
      )}

      {avanceOpen && <AvanceModal pile={selected} editing={editingLog} onClose={() => { setAvanceOpen(false); setEditingLog(null); }} onSaved={afterSave} />}
      {planillaOpen && dashboard && (
        <PlanillaModal
          towerId={dashboard.tower.id}
          towerName={dashboard.tower.name}
          piles={dashboard.piles}
          onClose={() => setPlanillaOpen(false)}
          onSaved={() => {
            setPlanillaOpen(false);
            loadDashboard(dashboard.tower.id, true);
            if (selected) loadPile(selected.id, true);
          }}
        />
      )}
      {steelOpen && <AceroModal pile={selected} onClose={() => setSteelOpen(false)} onSaved={afterSave} />}
      {pourOpen && <VaciadoModal pile={selected} onClose={() => setPourOpen(false)} onSaved={afterSave} />}
      <ProfileModal pileId={profileId} onClose={() => setProfileId(null)} />
      <AuditHistoryModal isOpen={!!audit} onClose={() => setAudit(null)} endpoint={audit?.endpoint ?? null} subtitle={audit?.subtitle} />
    </div>
  );
}
