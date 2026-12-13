import { ChevronLeft, ChevronRight, Loader2, Pencil, Shovel, Trash2, Truck } from 'lucide-react';
import type { PileDetail, ProgressLog, Stratum } from '../types';
import { STATUS_META, fmtDate, fmtM, todayIso } from '../constants';
import { PileProfile } from './PileProfile';

interface Props {
  pile: PileDetail | null;
  loading: boolean;
  strata: Stratum[];
  canRegister: boolean;
  canPour: boolean;
  onPrev: () => void;
  onNext: () => void;
  onAddProgress: () => void;
  onEditLog: (log: ProgressLog) => void;
  onDeleteLog: (log: ProgressLog) => void;
  onPour: () => void;
  onDeletePour: () => void;
}

/** Ficha de la pila: indicadores, perfil vertical por día, acciones e historial. */
export function PileDetailPanel({ pile, loading, strata, canRegister, canPour, onPrev, onNext, onAddProgress, onEditLog, onDeleteLog, onPour, onDeletePour }: Props) {
  if (!pile) {
    return (
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-8 text-center text-sm font-bold text-slate-400">
        {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#EE9D4C]" /> : 'Selecciona una pila en la planta o en la tabla.'}
      </div>
    );
  }

  const meta = STATUS_META[pile.status];
  const poured = pile.status === 'poured';
  const today = todayIso();
  const stats = [
    { label: 'Profundidad', value: fmtM(pile.current_depth), sub: `de ${fmtM(pile.target_depth)}` },
    { label: 'Faltan', value: poured ? '—' : fmtM(pile.remaining_depth) },
    { label: 'Rendimiento', value: pile.avg_m_per_day ? `${pile.avg_m_per_day.toFixed(2)} m/día` : '—', sub: `${pile.working_days} jornada(s)` },
    {
      label: poured ? 'Vaciada' : 'Fin estimado',
      value: poured ? fmtDate(pile.poured_at) : pile.status === 'done' ? 'Lista p/ vaciar' : fmtDate(pile.eta_date),
      sub: !poured && pile.eta_days != null ? `~${pile.eta_days} día(s)` : undefined,
    },
  ];

  return (
    <div className={`bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden transition-opacity ${loading ? 'opacity-60' : ''}`}>
      <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
        <button type="button" onClick={onPrev} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500" title="Pila anterior (←)"><ChevronLeft size={18} /></button>
        <div className="text-center min-w-0">
          <h3 className="text-xl font-black text-[#004C6C]">{pile.name}</h3>
          <p className="text-[11px] font-bold text-slate-400">
            {pile.type} · Ejes {pile.axis_x}/{pile.axis_y} · Fuste Ø{pile.shaft_d} · Campana Ø{pile.bell_d ?? pile.shaft_d}
          </p>
        </div>
        <button type="button" onClick={onNext} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500" title="Pila siguiente (→)"><ChevronRight size={18} /></button>
      </div>

      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <span className={`px-3 py-1.5 rounded-xl text-xs font-black ${meta.bg} ${meta.text}`}>{pile.status_label}</span>
          <span className="text-2xl font-black text-slate-800">{pile.progress_pct}%</span>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${pile.progress_pct}%`, background: meta.color }} />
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
              <button type="button" onClick={onPour} disabled={pile.status !== 'done'} title={pile.status !== 'done' ? 'Disponible cuando la pila llegue a la cota de diseño' : ''} className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-sky-600 text-white text-sm font-black hover:bg-sky-700 disabled:opacity-40">
                <Truck size={16} /> Registrar vaciado
              </button>
            ))}
          </div>
        )}

        <div className="rounded-3xl border border-slate-100 bg-slate-50/50 p-3">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Perfil de excavación</p>
          <PileProfile pile={pile} strata={strata} />
        </div>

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

        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Historial de excavación</p>
          {pile.logs.length === 0 ? (
            <p className="text-xs font-bold text-slate-400 p-3">Sin registros todavía.</p>
          ) : (
            <div className="space-y-2">
              {[...pile.logs].reverse().map((l) => (
                <div key={l.id} className={`p-3 rounded-2xl border text-xs ${l.date === today ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-100 bg-white'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-black text-slate-700">
                      {fmtDate(l.date)} {l.date === today && <span className="ml-1 text-emerald-600">· hoy</span>}
                    </p>
                    <div className="flex items-center gap-1">
                      <span className="font-black text-emerald-600 mr-1">+{l.advance.toFixed(2)} m</span>
                      {canRegister && !poured && (
                        <>
                          <button type="button" onClick={() => onEditLog(l)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#004C6C]" title="Corregir"><Pencil size={13} /></button>
                          <button type="button" onClick={() => onDeleteLog(l)} className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" title="Eliminar"><Trash2 size={13} /></button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-slate-500 mt-0.5">{l.depth_start.toFixed(2)} → {l.depth_end.toFixed(2)} m</p>
                  {l.notes && <p className="font-semibold text-slate-600 mt-1">{l.notes}</p>}
                  {l.user && <p className="text-slate-400 mt-0.5">{l.user}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
