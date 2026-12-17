import { useMemo, useState } from 'react';
import { Pencil, PlusCircle, Search, Trash2 } from 'lucide-react';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { PileSummary, TowerDashboard } from '../../types';
import { STATUS_META, byPileNumber } from '../../constants';
import { PlantaSVG } from '../PlantaSVG';
import { PileFormModal } from './PileFormModal';

interface Props {
  dashboard: TowerDashboard;
  onChanged: () => void;
}

/** Pilas de la torre: vista previa en la planta y listado para crear, editar o quitar pilas. */
export function PilesEditor({ dashboard, onChanged }: Props) {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PileSummary | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...dashboard.piles]
      .filter((p) => !q || `${p.number ?? ''} ${p.code} ${p.name} ${p.type} ${p.axis_x} ${p.axis_y}`.toLowerCase().includes(q))
      .sort(byPileNumber);
  }, [dashboard.piles, search]);

  const open = (pile: PileSummary | null) => {
    setEditing(pile);
    setFormOpen(true);
  };

  const remove = async (p: PileSummary) => {
    const ok = await confirm({ title: `Eliminar pila ${p.code}`, message: `La pila ${p.code} se quitará de la planta de ${dashboard.tower.name}. Queda registrado en el historial.`, confirmText: 'Eliminar', tone: 'danger' });
    if (!ok) return;
    try {
      showNotification(await pilasService.deletePile(p.id), 'success');
      onChanged();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar la pila.'), 'error');
    }
  };

  const th = 'px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap';
  const td = 'px-3 py-2.5 text-sm';

  return (
    <div className="space-y-6">
      <PlantaSVG
        piles={dashboard.piles}
        axesX={dashboard.layout?.axes_x ?? []}
        axesY={dashboard.layout?.axes_y ?? []}
        selectedId={editing?.id ?? null}
        onSelect={open}
        title="Vista previa · clic en una pila para editarla"
        maxHeight={440}
        hideLegend
      />

      <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pila, tipo o eje…" autoComplete="off" className="w-full bg-slate-50/50 border border-slate-100 rounded-2xl pl-10 pr-4 py-3 text-xs font-bold text-slate-700 focus:bg-white focus:border-[#004C6C] outline-none" />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400">{rows.length} de {dashboard.piles.length} pilas</span>
            <button type="button" onClick={() => open(null)} className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#004C6C] text-white text-xs font-black uppercase tracking-widest hover:bg-[#003850] shadow-lg shadow-blue-900/10">
              <PlusCircle size={16} /> Nueva pila
            </button>
          </div>
        </div>
        <div className="overflow-auto max-h-[560px]">
          <table className="w-full text-left">
            <thead className="bg-slate-50 sticky top-0 z-10">
              <tr>
                <th className={th}>Pila</th>
                <th className={th}>Nombre</th>
                <th className={th}>Tipo</th>
                <th className={th}>Ejes</th>
                <th className={`${th} text-right`}>X / Y (m)</th>
                <th className={`${th} text-right`}>Ø fuste / campana / camisa</th>
                <th className={`${th} text-right`}>Diseño / campana</th>
                <th className={th}>Estado</th>
                <th className={`${th} text-center`}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const meta = STATUS_META[p.status];
                const locked = p.status !== 'pending' || p.working_days > 0;
                return (
                  <tr key={p.id} className="border-t border-slate-50 hover:bg-slate-50/60">
                    <td className={`${td} font-black font-mono text-[#004C6C] whitespace-nowrap`}>{p.number && <span className="font-sans mr-1.5">{p.number}</span>}<span className={p.number ? 'text-slate-400 text-xs' : ''}>{p.code}</span></td>
                    <td className={`${td} font-semibold text-slate-600`}>{p.name}</td>
                    <td className={`${td} font-bold text-slate-600`}>{p.type || '—'}</td>
                    <td className={`${td} font-semibold text-slate-500 whitespace-nowrap`}>{p.axis_x || '—'} / {p.axis_y || '—'}</td>
                    <td className={`${td} text-right font-mono text-xs text-slate-600 whitespace-nowrap`}>{p.x.toFixed(2)} / {p.y.toFixed(2)}</td>
                    <td className={`${td} text-right font-mono text-xs text-slate-600 whitespace-nowrap`}>{p.shaft_d} / {p.bell_d ?? '—'} / {p.casing_d ?? '—'}</td>
                    <td className={`${td} text-right font-mono text-xs text-slate-600 whitespace-nowrap`}>{p.target_depth.toFixed(2)} / {p.bell_start_depth.toFixed(2)}</td>
                    <td className={td}><span className={`px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap ${meta.bg} ${meta.text}`}>{meta.label}</span></td>
                    <td className={`${td} text-center whitespace-nowrap`}>
                      <button type="button" onClick={() => open(p)} className="p-2 rounded-xl text-slate-400 hover:text-[#004C6C] hover:bg-blue-50" title="Editar"><Pencil size={15} /></button>
                      <button
                        type="button"
                        onClick={() => remove(p)}
                        disabled={locked}
                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                        title={locked ? 'Tiene avance registrado: no se puede eliminar' : 'Eliminar'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PileFormModal
        isOpen={formOpen}
        dashboard={dashboard}
        pile={editing}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={() => { setFormOpen(false); setEditing(null); onChanged(); }}
      />
    </div>
  );
}
