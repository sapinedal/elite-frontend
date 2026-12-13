import { useEffect, useState } from 'react';
import { Layers, Loader2 } from 'lucide-react';
import { ModalShell } from '../../../components/ui/ModalShell';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { PileDetail, Stratum } from '../types';
import { STATUS_META, fmtDate, fmtM, todayIso } from '../constants';
import { PileProfile } from './PileProfile';

interface Props {
  pileId: number | null;
  strata: Stratum[];
  onClose: () => void;
}

/** Perfil de excavación de una pila en una ventana, para verlo desde la tabla de seguimiento. */
export function ProfileModal({ pileId, strata, onClose }: Props) {
  const [pile, setPile] = useState<PileDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pileId) return;
    let cancelled = false;
    setPile(null);
    setError(null);
    pilasService
      .pile(pileId)
      .then((p) => !cancelled && setPile(p))
      .catch((err) => !cancelled && setError(getErrorMessage(err, 'No se pudo cargar la pila.')));
    return () => {
      cancelled = true;
    };
  }, [pileId]);

  if (!pileId) return null;
  const meta = pile ? STATUS_META[pile.status] : null;
  const today = todayIso();

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<Layers size={22} />}
      title={pile ? `Perfil de excavación · ${pile.code}` : 'Perfil de excavación'}
      subtitle={pile ? `${pile.status_label} · ${fmtM(pile.current_depth)} de ${fmtM(pile.target_depth)} · ${pile.progress_pct}%` : undefined}
      maxWidth="max-w-4xl"
    >
      {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      {!pile && !error && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm font-bold text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /> Cargando perfil…
        </div>
      )}
      {pile && meta && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-slate-100 bg-slate-50/60 p-4">
            <PileProfile pile={pile} strata={strata} />
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Rendimiento', pile.avg_m_per_day ? `${pile.avg_m_per_day.toFixed(2)} m/día` : '—'],
                ['Jornadas', String(pile.working_days)],
                ['Faltan', pile.status === 'poured' ? '—' : fmtM(pile.remaining_depth)],
                ['Fin estimado', pile.status === 'poured' ? `Vaciada ${fmtDate(pile.poured_at)}` : pile.status === 'done' ? 'Lista p/ vaciar' : fmtDate(pile.eta_date)],
              ].map(([label, value]) => (
                <div key={label} className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
                  <p className="text-sm font-black text-slate-800 mt-0.5">{value}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-1">Jornadas (por color en el perfil)</p>
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {pile.logs.length === 0 && <p className="text-xs font-bold text-slate-400">Sin registros todavía.</p>}
              {[...pile.logs].reverse().map((l) => (
                <div key={l.id} className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${l.date === today ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-100'}`}>
                  <span className="font-black text-slate-700">{fmtDate(l.date)}</span>
                  <span className="font-mono text-slate-500">{l.depth_start.toFixed(2)} → {l.depth_end.toFixed(2)}</span>
                  <span className="font-black text-emerald-600">+{l.advance.toFixed(2)} m</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
