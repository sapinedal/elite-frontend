import { useMemo, useState } from 'react';
import { ClipboardList, Loader2, Search } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { PileSummary } from '../types';
import { STATUS_META, byPileNumber, fmtM, todayIso } from '../constants';

interface Props {
  towerId: number;
  towerName: string;
  piles: PileSummary[];
  onClose: () => void;
  onSaved: () => void;
}

const parse = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** Planilla rápida de fin de jornada: la cota alcanzada por varias pilas en una sola pantalla. */
export function PlanillaModal({ towerId, towerName, piles, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const [date, setDate] = useState(todayIso());
  const [onlyActive, setOnlyActive] = useState(() => piles.some((p) => p.status === 'digging' || p.status === 'campana'));
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState<Record<number, { depth: string; notes: string }>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Solo las que todavía se excavan; las que ya tienen un valor escrito no se ocultan al filtrar
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return piles
      .filter((p) => ['pending', 'digging', 'campana'].includes(p.status))
      .filter((p) => entries[p.id]?.depth || ((!onlyActive || p.status !== 'pending') && (!q || p.label.toLowerCase().includes(q))))
      .sort(byPileNumber);
  }, [piles, onlyActive, search, entries]);

  const set = (id: number, change: Partial<{ depth: string; notes: string }>) =>
    setEntries((e) => ({ ...e, [id]: { ...(e[id] ?? { depth: '', notes: '' }), ...change } }));

  const problem = (p: PileSummary): string | null => {
    const depth = parse(entries[p.id]?.depth ?? '');
    if (depth === null) return entries[p.id]?.notes.trim() ? 'Falta la cota' : null;
    if (!Number.isFinite(depth)) return 'Cota inválida';
    if (depth <= p.current_depth) return `Debe ser mayor a ${fmtM(p.current_depth)}`;
    if (depth > p.target_depth + 3) return `Supera el diseño (${fmtM(p.target_depth)}) por más de 3 m`;
    if (p.last_date && date < p.last_date) return `Último registro: ${p.last_date}`;
    return null;
  };

  const filled = piles.filter((p) => parse(entries[p.id]?.depth ?? '') !== null);
  const invalid = piles.some((p) => problem(p));
  const total = filled.reduce((sum, p) => sum + Math.max(0, (parse(entries[p.id].depth) || 0) - p.current_depth), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filled.length || invalid) return;
    setSaving(true);
    setError(null);
    try {
      const message = await pilasService.addBatch(towerId, date, filled.map((p) => ({
        pile_id: p.id,
        depth_end: parse(entries[p.id].depth)!,
        notes: entries[p.id].notes.trim() || null,
      })));
      showNotification(message, 'success');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la planilla.'));
    } finally {
      setSaving(false);
    }
  };

  const pill = (active: boolean) => `px-4 py-3 rounded-2xl text-xs font-black border ${active ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`;

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<ClipboardList size={22} />}
      title="Planilla de fin de jornada"
      subtitle={`${towerName} · escribe la cota alcanzada solo en las pilas que avanzaron`}
      maxWidth="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-500">{filled.length} pila(s) · <span className="font-mono text-[#004C6C]">+{fmtM(total)}</span></p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
            <button type="submit" form="planilla-form" disabled={saving || !filled.length || invalid} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
              {saving && <Loader2 size={16} className="animate-spin" />} Guardar jornada
            </button>
          </div>
        </div>
      }
    >
      <form id="planilla-form" onSubmit={submit} autoComplete="off" className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <label htmlFor="planilla-fecha" className={labelClass}>Fecha</label>
            <input id="planilla-fecha" type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
          </div>
          <div className="relative flex-1 min-w-44">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pila…" className={`${inputClass} pl-10`} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOnlyActive(true)} className={pill(onlyActive)}>En excavación</button>
            <button type="button" onClick={() => setOnlyActive(false)} className={pill(!onlyActive)}>Incluir sin iniciar</button>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-100 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>{['Pila', 'Cota actual', 'Cota final (m)', 'Avance', 'Observaciones'].map((h) => <th key={h} className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const entry = entries[p.id];
                const depth = parse(entry?.depth ?? '');
                const issue = problem(p);
                return (
                  <tr key={p.id} className="border-t border-slate-50 align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-black text-[#004C6C]">{p.label}</p>
                      <p className={`text-[11px] font-bold ${STATUS_META[p.status].text}`}>{STATUS_META[p.status].label}</p>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-600 whitespace-nowrap">{p.current_depth.toFixed(2)} / {p.target_depth.toFixed(2)}</td>
                    <td className="px-4 py-2 w-40">
                      <input inputMode="decimal" aria-label={`Cota final de ${p.label}`} value={entry?.depth ?? ''} onChange={(e) => set(p.id, { depth: e.target.value })} className={`${inputClass} py-2 font-mono ${issue ? 'border-red-300' : ''}`} placeholder={p.current_depth.toFixed(2)} />
                      {issue && <p className="mt-1 text-[11px] font-bold text-red-600">{issue}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono font-black text-emerald-600 whitespace-nowrap">{depth !== null && !issue ? `+${fmtM(depth - p.current_depth)}` : '—'}</td>
                    <td className="px-4 py-2 min-w-48">
                      <input aria-label={`Observaciones de ${p.label}`} value={entry?.notes ?? ''} onChange={(e) => set(p.id, { notes: e.target.value })} maxLength={2000} className={`${inputClass} py-2`} placeholder="Opcional" />
                    </td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-sm font-bold text-slate-400">No hay pilas por excavar con ese filtro.</td></tr>}
            </tbody>
          </table>
        </div>
        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600 whitespace-pre-line">{error}</p>}
      </form>
    </ModalShell>
  );
}
