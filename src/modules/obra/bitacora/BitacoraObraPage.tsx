import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileDown, FileText, Loader2, NotebookPen, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useAuth } from '../../../context/AuthContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { todayIso } from '../../pilas/constants';
import { TowerHeader, headerPrimary } from '../components/TowerHeader';
import { useObraTowers } from '../components/useObraTowers';
import { BITACORA_BASE, bitacoraService, type SiteLog, type SiteLogPage } from './bitacoraService';
import { SiteLogModal, WEATHER } from './SiteLogModal';

const longDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Módulo Técnico › Bitácora de obra: registro diario por centro de costos. */
export default function BitacoraObraPage() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const can = (p: string) => user?.permissions?.includes(p) ?? false;
  const { towers, towerId, selectTower, ready, error: towersError } = useObraTowers(`${BITACORA_BASE}/towers`);
  const tower = towers.find((t) => t.id === towerId);

  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SiteLogPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ log: SiteLog | null } | null>(null);
  const [exporting, setExporting] = useState(false);
  const requestRef = useRef(0);

  const invalidRange = !!range.from && !!range.to && range.to < range.from;

  const load = useCallback(async () => {
    if (!towerId || invalidRange) return;
    const request = ++requestRef.current;
    setLoading(true);
    try {
      const data = await bitacoraService.list(towerId, { from: range.from || undefined, to: range.to || undefined, page });
      if (request !== requestRef.current) return;
      setResult(data);
      setError(null);
      if (page > data.meta.last_page) setPage(data.meta.last_page);
    } catch (err) {
      if (request === requestRef.current) setError(getErrorMessage(err, 'No se pudo cargar la bitácora.'));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [towerId, range, page, invalidRange]);

  useEffect(() => { load(); }, [load]);

  const changeTower = (id: number) => { setResult(null); setPage(1); selectTower(id); };
  const changeRange = (change: Partial<typeof range>) => { setPage(1); setRange((r) => ({ ...r, ...change })); };

  const exportPdf = async (from: string, to: string) => {
    if (!towerId) return;
    setExporting(true);
    try {
      await bitacoraService.pdf(towerId, from, to);
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo generar el PDF.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const remove = async (log: SiteLog) => {
    if (!(await confirm({ title: 'Eliminar registro', message: `Se eliminará la bitácora del ${longDate(log.date)} con sus ${log.attachments.length} archivo(s). No se puede deshacer.`, confirmText: 'Eliminar', tone: 'danger' }))) return;
    try {
      await bitacoraService.remove(log.id);
      showNotification('Registro eliminado.', 'success');
      load();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar el registro.'), 'error');
    }
  };

  const iconButton = 'p-2.5 rounded-xl text-slate-400 hover:bg-slate-50 hover:text-[#004C6C] disabled:opacity-40';

  return (
    <div className="w-full flex flex-col gap-6 py-4 md:py-6 px-4 animate-fade-in">
      <TowerHeader icon={<NotebookPen className="w-7 h-7" />} title="Bitácora de obra" towers={towers} towerId={towerId} onTower={changeTower}>
        {towerId && can('bitacora_obra.registrar') && (
          <button type="button" onClick={() => setModal({ log: null })} className={headerPrimary}><Plus size={16} /> Nuevo registro</button>
        )}
      </TowerHeader>

      {(towersError || error) && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600">{towersError ?? error}</div>}
      {ready && !towersError && !towers.length && <div className="p-5 bg-amber-50 border border-amber-100 rounded-3xl text-sm font-bold text-amber-800">El proyecto no tiene centros de costos. Créalos en Configuración › Proyectos.</div>}

      {towerId && (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-4 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5"><label htmlFor="desde" className={`block ${labelClass}`}>Desde</label><input id="desde" type="date" value={range.from} max={todayIso()} onChange={(e) => changeRange({ from: e.target.value })} className={inputClass} /></div>
          <div className="space-y-1.5"><label htmlFor="hasta" className={`block ${labelClass}`}>Hasta</label><input id="hasta" type="date" value={range.to} max={todayIso()} onChange={(e) => changeRange({ to: e.target.value })} className={inputClass} /></div>
          {(range.from || range.to) && <button type="button" onClick={() => changeRange({ from: '', to: '' })} className="px-4 py-3 text-xs font-black text-slate-500 hover:text-[#004C6C]">Ver todo</button>}
          <button type="button" disabled={!range.from || !range.to || invalidRange || exporting} onClick={() => exportPdf(range.from, range.to)} title={!range.from || !range.to ? 'Elige las dos fechas para exportar' : undefined} className="ml-auto flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#004C6C] text-white text-xs font-black hover:bg-[#003850] disabled:opacity-40">
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />} Exportar rango a PDF
          </button>
          {invalidRange && <p className="w-full text-xs font-bold text-red-600">La fecha final debe ser posterior a la inicial.</p>}
        </div>
      )}

      {(!ready || (loading && !result)) && <div className="flex justify-center items-center gap-2 py-20 text-sm font-bold text-slate-400"><Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando…</div>}
      {result && !result.data.length && <p className="py-16 text-center text-sm font-bold text-slate-400">{range.from || range.to ? 'No hay registros en esas fechas.' : 'Este centro de costos todavía no tiene registros.'}</p>}

      {result?.data.map((log) => {
        const weather = WEATHER.find((w) => w.value === log.weather);
        const images = log.attachments.filter((a) => a.is_image);
        const docs = log.attachments.filter((a) => !a.is_image);
        return (
          <article key={log.id} className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 md:p-6 space-y-4">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#004C6C] first-letter:uppercase">{longDate(log.date)}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
                  {weather && <span className="flex items-center gap-1.5"><weather.icon size={14} className="text-[#EE9D4C]" /> {log.weather_label}</span>}
                  {log.personnel_total > 0 && <span className="flex items-center gap-1.5"><Users size={14} className="text-[#EE9D4C]" /> {log.personnel_total} personas ({log.personnel.map((p) => `${p.count} ${p.role}`).join(', ')})</span>}
                  {log.user && <span>Registró {log.user}</span>}
                </p>
              </div>
              <div className="flex">
                <button type="button" title="PDF del día" disabled={exporting} onClick={() => exportPdf(log.date, log.date)} className={iconButton}><FileDown size={17} /></button>
                {can('bitacora_obra.registrar') && <button type="button" title="Editar" onClick={() => setModal({ log })} className={iconButton}><Pencil size={17} /></button>}
                {can('bitacora_obra.eliminar') && <button type="button" title="Eliminar" onClick={() => remove(log)} className={`${iconButton} hover:text-red-600`}><Trash2 size={17} /></button>}
              </div>
            </header>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{log.activities}</p>
            {log.news && <div className="p-4 rounded-2xl bg-amber-50 text-sm text-amber-900"><p className="font-black text-xs mb-1">Novedades</p><p className="whitespace-pre-wrap">{log.news}</p></div>}
            {log.observations && <div className="text-sm text-slate-600"><p className="font-black text-xs mb-1">Observaciones</p><p className="whitespace-pre-wrap">{log.observations}</p></div>}
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {images.map((a) => <a key={a.id} href={a.url} target="_blank" rel="noreferrer" title={a.name}><img src={a.url} alt={a.name} loading="lazy" className="h-28 w-36 object-cover rounded-2xl border border-slate-100" /></a>)}
              </div>
            )}
            {docs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {docs.map((a) => <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold text-[#004C6C] hover:bg-slate-100"><FileText size={14} /> {a.name}</a>)}
              </div>
            )}
          </article>
        );
      })}

      {result && result.meta.last_page > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs font-black text-slate-500">
          <button type="button" title="Más recientes" disabled={page <= 1} onClick={() => setPage(page - 1)} className={iconButton}><ChevronLeft size={18} /></button>
          Página {result.meta.current_page} de {result.meta.last_page}
          <button type="button" title="Más antiguos" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)} className={iconButton}><ChevronRight size={18} /></button>
        </div>
      )}

      {modal && tower && <SiteLogModal towerId={tower.id} towerName={tower.name} log={modal.log} onClose={() => setModal(null)} onSaved={(close) => { if (close) setModal(null); load(); }} />}
    </div>
  );
}
