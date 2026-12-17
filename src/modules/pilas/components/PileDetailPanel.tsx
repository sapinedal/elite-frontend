import { forwardRef } from 'react';
import { ChevronLeft, ChevronRight, Grid3x3, History, Loader2, Paperclip, Pencil, Shovel, Trash2, Truck } from 'lucide-react';
import type { PileDetail, ProgressLog } from '../types';
import { STATUS_META, fmtDate, fmtM, todayIso } from '../constants';
import { PileProfile } from './PileProfile';

interface Props {
  pile: PileDetail | null;
  loading: boolean;
  canRegister: boolean;
  canPour: boolean;
  onPrev: () => void;
  onNext: () => void;
  onAddProgress: () => void;
  onEditLog: (log: ProgressLog) => void;
  onDeleteLog: (log: ProgressLog) => void;
  onPour: () => void;
  onDeletePour: () => void;
  onSteel: () => void;
  onDeleteSteel: () => void;
  onHistory: () => void;
}

/** Ficha de la pila: indicadores y acciones, perfil vertical por día e historial de excavación. */
export const PileDetailPanel = forwardRef<HTMLDivElement, Props>(function PileDetailPanel(
  { pile, loading, canRegister, canPour, onPrev, onNext, onAddProgress, onEditLog, onDeleteLog, onPour, onDeletePour, onSteel, onDeleteSteel, onHistory },
  ref,
) {
  if (!pile) {
    return (
      <div ref={ref} className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-10 text-center text-sm font-bold text-slate-400">
        {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#EE9D4C]" /> : 'Selecciona una pila en la planta o en la tabla para ver su ficha.'}
      </div>
    );
  }

  const meta = STATUS_META[pile.status];
  const poured = pile.status === 'poured';
  const today = todayIso();
  const stats = [
    { label: 'Profundidad', value: fmtM(pile.current_depth), sub: `de ${fmtM(pile.target_depth)}` },
    { label: 'Faltan', value: poured ? '—' : fmtM(pile.remaining_depth), sub: `Campana desde ${fmtM(pile.bell_start_depth, 1)}` },
    { label: 'Rendimiento', value: pile.avg_m_per_day ? `${pile.avg_m_per_day.toFixed(2)} m/día` : '—', sub: `${pile.working_days} jornada(s)` },
    {
      label: poured ? 'Vaciada' : 'Fin estimado',
      value: poured ? fmtDate(pile.poured_at) : pile.status === 'done' ? 'Lista p/ acero' : pile.status === 'steel' ? 'Lista p/ vaciar' : fmtDate(pile.eta_date),
      sub: !poured && pile.eta_days != null ? `~${pile.eta_days} día(s)` : `Vol. teórico ${pile.theoretical_volume.toFixed(2)} m³`,
    },
  ];

  return (
    <div ref={ref} className={`bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden scroll-mt-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
      {/* Encabezado */}
      <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onPrev} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500" title="Pila anterior (←)"><ChevronLeft size={18} /></button>
          <div className="h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center" style={{ background: `${meta.color}1a` }}>
            <span className="h-5 w-5 rounded-full" style={{ background: meta.color, boxShadow: `0 0 10px ${meta.color}` }} />
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-black text-[#004C6C] leading-tight">
              {pile.number ?? pile.code}
              {pile.number && <span className="ml-2 text-base font-black text-slate-400">Eje {pile.code}</span>}
            </h3>
            <p className="text-[11px] font-bold text-slate-400">
              {pile.type || 'Sin tipo'} · Ejes {pile.axis_x || '—'}/{pile.axis_y || '—'} · Fuste Ø{pile.shaft_d} · Campana Ø{pile.bell_d ?? pile.shaft_d} · Camisa Ø{pile.casing_d ?? '—'}
            </p>
          </div>
          <button type="button" onClick={onNext} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500" title="Pila siguiente (→)"><ChevronRight size={18} /></button>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1.5 rounded-xl text-xs font-black ${meta.bg} ${meta.text}`}>{pile.status_label}</span>
          <button type="button" onClick={onHistory} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-slate-500 bg-slate-50 border border-slate-100 hover:bg-slate-100" title="Quién hizo qué en esta pila">
            <History size={14} /> Historial
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        {/* Indicadores y acciones */}
        <div className="lg:col-span-4 space-y-4">
          <div>
            <div className="flex items-end justify-between mb-1.5">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Avance</p>
              <p className="text-3xl font-black text-slate-800 leading-none">{pile.progress_pct}%</p>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${pile.progress_pct}%`, background: meta.color }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                <p className="text-sm font-black text-slate-800 mt-0.5">{s.value}</p>
                {s.sub && <p className="text-[11px] font-semibold text-slate-400">{s.sub}</p>}
              </div>
            ))}
          </div>

          {(canRegister || canPour) && (
            <div className="grid grid-cols-2 gap-3">
              {canRegister && (
                <button type="button" onClick={onAddProgress} disabled={poured} className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#004C6C] text-white text-sm font-black hover:bg-[#003850] disabled:opacity-40">
                  <Shovel size={16} /> Registrar avance
                </button>
              )}
              {canPour && (poured ? (
                <button type="button" onClick={onDeletePour} className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-white border border-red-100 text-red-600 text-sm font-black hover:bg-red-50">
                  <Trash2 size={16} /> Quitar vaciado
                </button>
              ) : (
                <button type="button" onClick={onPour} disabled={pile.status !== 'done' && pile.status !== 'steel'} title={pile.status !== 'done' && pile.status !== 'steel' ? 'Disponible cuando la pila llegue a la cota de diseño' : ''} className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#EE9D4C] text-white text-sm font-black hover:bg-[#e08a35] disabled:opacity-40">
                  <Truck size={16} /> Registrar vaciado
                </button>
              ))}
            </div>
          )}

          {canPour && !poured && (pile.status === 'done' || pile.status === 'steel') && (
            pile.steel_installed_at ? (
              <div className="p-4 rounded-2xl bg-yellow-50 border border-yellow-100 text-xs font-bold text-yellow-900 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-black flex items-center gap-1.5"><Grid3x3 size={14} /> Acero instalado el {fmtDate(pile.steel_installed_at)}</p>
                  {pile.steel_notes && <p className="font-semibold">{pile.steel_notes}</p>}
                </div>
                <button type="button" onClick={onDeleteSteel} className="p-1.5 rounded-lg text-yellow-700 hover:bg-yellow-100 hover:text-red-600" title="Quitar acero"><Trash2 size={14} /></button>
              </div>
            ) : (
              <button type="button" onClick={onSteel} className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-yellow-400 text-yellow-950 text-sm font-black hover:bg-yellow-300">
                <Grid3x3 size={16} /> Registrar acero instalado
              </button>
            )
          )}
          {(!canPour || poured) && pile.steel_installed_at && (
            <p className="px-4 py-3 rounded-2xl bg-yellow-50 border border-yellow-100 text-xs font-black text-yellow-900 flex items-center gap-1.5"><Grid3x3 size={14} /> Acero instalado el {fmtDate(pile.steel_installed_at)}</p>
          )}

          {pile.pour && (
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-100 text-xs font-bold text-sky-900 space-y-1">
              <p className="text-[10px] font-black uppercase tracking-widest text-sky-500">Vaciado · {fmtDate(pile.pour.date)}</p>
              <p>Volumen real {pile.pour.actual_volume?.toFixed(2)} m³ · teórico {pile.pour.theoretical_volume?.toFixed(2)} m³</p>
              <p>f'c {pile.pour.fc || '—'} · Asentamiento {pile.pour.slump || '—'}</p>
              <p>Remisión {pile.pour.remision || '—'} · {pile.pour.supplier || 'Proveedor sin registrar'}</p>
              {pile.pour.notes && <p className="font-semibold text-sky-800">{pile.pour.notes}</p>}
              {pile.pour.user && <p className="text-sky-500">Registró: {pile.pour.user}</p>}
            </div>
          )}
        </div>

        {/* Perfil */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-100 bg-slate-50/60 p-4">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Perfil de excavación</p>
          <PileProfile pile={pile} />
        </div>

        {/* Historial de excavación */}
        <div className="lg:col-span-4 min-w-0">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Jornadas de excavación</p>
          {pile.logs.length === 0 ? (
            <p className="text-xs font-bold text-slate-400 p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">Sin registros todavía.</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {[...pile.logs].reverse().map((l) => (
                <div key={l.id} className={`p-3 rounded-2xl border text-xs ${l.date === today ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-100 bg-white'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-black text-slate-700">
                      {fmtDate(l.date)} {l.date === today && <span className="ml-1 text-emerald-600">· hoy</span>}
                    </p>
                    <div className="flex items-center gap-1">
                      {l.advance > 0 ? <span className="font-black text-emerald-600 mr-1">+{l.advance.toFixed(2)} m</span> : <span className="px-2 py-0.5 rounded-lg bg-amber-50 font-black text-amber-700 mr-1">Sin avance</span>}
                      {canRegister && !poured && (
                        <>
                          <button type="button" onClick={() => onEditLog(l)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#004C6C]" title="Corregir"><Pencil size={13} /></button>
                          <button type="button" onClick={() => onDeleteLog(l)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" title="Eliminar"><Trash2 size={13} /></button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-slate-500 mt-0.5">{l.depth_start.toFixed(2)} → {l.depth_end.toFixed(2)} m</p>
                  {(l.material || l.stone_removal != null || l.mining_inches != null || l.mochos) && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {l.material && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-600">
                          <span className="h-2 w-2 rounded-full" style={{ background: l.material.color ?? '#94a3b8' }} /> {l.material.name}
                        </span>
                      )}
                      {l.stone_removal != null && <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-600">Desembombe {l.stone_removal}</span>}
                      {l.mining_inches != null && <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-600">Minería {l.mining_inches}"</span>}
                      {l.mochos && (
                        l.support_url ? (
                          <a href={l.support_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 font-bold text-amber-700 hover:underline" title={l.support_name ?? ''}>
                            <Paperclip size={11} /> Mochos · soporte
                          </a>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-50 font-bold text-amber-700">Mochos</span>
                        )
                      )}
                    </div>
                  )}
                  {l.photo_url && (
                    <a href={l.photo_url} target="_blank" rel="noreferrer" className="block mt-2" title={l.photo_name ?? 'Foto de la jornada'}>
                      <img src={l.photo_url} alt={`Foto ${fmtDate(l.date)}`} loading="lazy" className="h-24 w-full rounded-xl object-cover bg-slate-100 border border-slate-100 hover:opacity-90" />
                    </a>
                  )}
                  {l.notes && <p className="font-semibold text-slate-600 mt-1">{l.notes}</p>}
                  {l.user && <p className="text-slate-400 mt-0.5">Registró {l.user}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
