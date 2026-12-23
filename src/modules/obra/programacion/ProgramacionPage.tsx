import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, Download, Loader2, Plus, Search } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { fmtDate } from '../../pilas/constants';
import { TowerHeader, headerButton, headerPrimary } from '../components/TowerHeader';
import { useObraTowers } from '../components/useObraTowers';
import { ActivityModal } from './ActivityModal';
import { GanttChart, type GanttScale } from './GanttChart';
import { PROGRAMACION_BASE, STATUS_STYLE, programacionService, type Activity, type ActivityStatus, type Schedule } from './programacionService';

const SCALES: { id: GanttScale; label: string }[] = [{ id: 'day', label: 'Día' }, { id: 'week', label: 'Semana' }, { id: 'month', label: 'Mes' }];
const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`);

/** Módulo Técnico › Programación de obra: Gantt por centro de costos conectado con las tareas del Kanban. */
export default function ProgramacionPage() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const canEdit = user?.permissions?.includes('programacion.editar') ?? false;
  const { towers, towerId, selectTower, ready, error: towersError } = useObraTowers(`${PROGRAMACION_BASE}/towers`);

  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState<GanttScale>('week');
  const [filter, setFilter] = useState<ActivityStatus | 'today' | null>(null);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ activity: Activity | null } | null>(null);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async (id: number) => {
    const request = ++requestRef.current;
    setLoading(true);
    try {
      const data = await programacionService.get(id);
      if (request === requestRef.current) { setSchedule(data); setError(null); }
    } catch (err) {
      if (request === requestRef.current) setError(getErrorMessage(err, 'No se pudo cargar la programación.'));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSchedule(null);
    setFilter(null);
    if (towerId) load(towerId);
  }, [towerId, load]);

  const visible = useMemo(() => {
    if (!schedule) return [];
    const q = search.trim().toLowerCase();
    return schedule.activities.filter((a) =>
      (!filter || (filter === 'today' ? schedule.summary.today_ids.includes(a.id) : a.status === filter))
      && (!q || `${a.name} ${a.chapter ?? ''} ${a.responsible?.name ?? ''}`.toLowerCase().includes(q)));
  }, [schedule, filter, search]);

  const exportSchedule = async (format: 'xlsx' | 'pdf') => {
    if (!schedule) return;
    setExporting(format);
    try {
      await programacionService.export(schedule.tower.id, schedule.tower.name, format);
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo exportar la programación.'), 'error');
    } finally {
      setExporting(null);
    }
  };

  const summary = schedule?.summary;
  const hasActivities = !!schedule?.activities.length;
  const pill = (on: boolean) => `px-3 py-2 rounded-xl text-xs font-black border flex items-center gap-1.5 ${on ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`;

  return (
    <div className="w-full flex flex-col gap-6 py-4 md:py-6 px-4 animate-fade-in [--gantt-names:210px] md:[--gantt-names:420px]">
      <TowerHeader icon={<CalendarRange className="w-7 h-7" />} title="Programación de obra" towers={towers} towerId={towerId} onTower={selectTower}>
        {hasActivities && (['xlsx', 'pdf'] as const).map((format) => (
          <button key={format} type="button" disabled={!!exporting} onClick={() => exportSchedule(format)} className={headerButton}>
            {exporting === format ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} {format === 'xlsx' ? 'Excel' : 'PDF'}
          </button>
        ))}
        {schedule && canEdit && <button type="button" onClick={() => setModal({ activity: null })} className={headerPrimary}><Plus size={16} /> Nueva actividad</button>}
      </TowerHeader>

      {(towersError || error) && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600">{towersError ?? error}</div>}
      {ready && !towersError && !towers.length && <div className="p-5 bg-amber-50 border border-amber-100 rounded-3xl text-sm font-bold text-amber-800">El proyecto no tiene centros de costos. Créalos en Configuración › Proyectos.</div>}
      {(!ready || (loading && !schedule)) && <div className="flex justify-center items-center gap-2 py-20 text-sm font-bold text-slate-400"><Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando…</div>}

      {schedule && !hasActivities && (
        <div className="py-16 text-center">
          <p className="text-base font-black text-[#004C6C]">{schedule.tower.name} todavía no tiene programación</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">{canEdit ? 'Crea la primera actividad y vincúlala con las tareas del Kanban.' : 'Aún no se han creado actividades.'}</p>
        </div>
      )}

      {schedule && summary && hasActivities && (
        <>
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 flex flex-wrap items-center gap-x-10 gap-y-4">
            <div><p className="text-xs font-bold text-slate-500">Programado a hoy</p><p className="text-2xl font-black text-slate-700 tabular-nums">{pct(summary.planned)}</p></div>
            <div><p className="text-xs font-bold text-slate-500">Ejecutado</p><p className="text-2xl font-black text-[#004C6C] tabular-nums">{pct(summary.progress)}</p></div>
            {summary.difference !== null && summary.status && (
              <div><p className="text-xs font-bold text-slate-500">Diferencia</p><p className="text-2xl font-black tabular-nums" style={{ color: STATUS_STYLE[summary.status].color }}>{summary.difference > 0 ? '+' : ''}{summary.difference.toLocaleString('es-CO')} <span className="text-sm">{STATUS_STYLE[summary.status].label}</span></p></div>
            )}
            {summary.next_milestones.length > 0 && (
              <div className="min-w-0"><p className="text-xs font-bold text-slate-500">Próximos hitos</p><p className="text-sm font-bold text-slate-700">{summary.next_milestones.slice(0, 3).map((m) => `${m.name} (${fmtDate(m.date)})`).join(' · ')}</p></div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setFilter(null)} className={pill(!filter)}>Todas · {summary.count}</button>
            <button type="button" onClick={() => setFilter(filter === 'today' ? null : 'today')} className={pill(filter === 'today')}>Hoy · {summary.today_ids.length}</button>
            {(Object.keys(STATUS_STYLE) as ActivityStatus[]).map((s) => (
              <button key={s} type="button" onClick={() => setFilter(filter === s ? null : s)} className={pill(filter === s)}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_STYLE[s].color }} /> {STATUS_STYLE[s].label} · {summary.by_status[s]}
              </button>
            ))}
            <div className="relative ml-auto">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar…" className="w-44 pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#004C6C]" />
            </div>
            <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
              {SCALES.map((s) => <button key={s.id} type="button" aria-pressed={scale === s.id} onClick={() => setScale(s.id)} className={`px-3 py-1.5 rounded-lg text-xs font-black ${scale === s.id ? 'bg-[#004C6C] text-white' : 'text-slate-500'}`}>{s.label}</button>)}
            </div>
          </div>

          {visible.length ? <GanttChart schedule={schedule} activities={visible} scale={scale} onSelect={(activity) => setModal({ activity })} /> : <p className="py-16 text-center text-sm font-bold text-slate-400">Ninguna actividad coincide con el filtro.</p>}
          <p className="text-xs font-semibold text-slate-500">Barra llena: ejecutado. Barra clara: lo que falta. Marca negra: lo que debería llevar hoy. Línea roja punteada: hoy.</p>
        </>
      )}

      {modal && schedule && (
        <ActivityModal
          key={modal.activity?.id ?? 'new'}
          towerId={schedule.tower.id}
          schedule={schedule}
          activity={modal.activity}
          canEdit={canEdit}
          onClose={() => setModal(null)}
          onSaved={(updated) => { setSchedule(updated); setModal(null); }}
        />
      )}
    </div>
  );
}
