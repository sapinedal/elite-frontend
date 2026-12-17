import { useMemo, useState } from 'react';
import { ArrowDownUp, Layers, Search } from 'lucide-react';
import type { PileStatus, PileSummary } from '../types';
import { STATUS_META, byPileNumber, fmtDate } from '../constants';

interface Props {
  piles: PileSummary[];
  selectedId: number | null;
  onSelect: (pile: PileSummary) => void;
  onProfile: (pile: PileSummary) => void;
  filter: PileStatus | 'all';
}

type SortKey = 'code' | 'status' | 'current_depth' | 'progress_pct' | 'avg_m_per_day' | 'eta_date';

const STATUS_RANK: Record<PileStatus, number> = { digging: 0, campana: 1, done: 2, steel: 3, poured: 4, pending: 5 };

/** Listado maestro de pilas con búsqueda y orden por columna. */
export function PilesTable({ piles, selectedId, onSelect, onProfile, filter }: Props) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'status', dir: 1 });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = piles.filter((p) => (filter === 'all' || p.status === filter) && (!q || `${p.number ?? ''} ${p.code} ${p.type} ${p.axis_x} ${p.axis_y}`.toLowerCase().includes(q)));
    const val = (p: PileSummary) => (sort.key === 'status' ? STATUS_RANK[p.status] : (p[sort.key] ?? ''));
    return [...list].sort((a, b) => {
      if (sort.key === 'code') return byPileNumber(a, b) * sort.dir;
      const va = val(a);
      const vb = val(b);
      if (va === vb) return byPileNumber(a, b);
      return (va > vb ? 1 : -1) * sort.dir;
    });
  }, [piles, filter, search, sort]);

  const th = (key: SortKey, label: string, cls = '') => (
    <th className={`px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap ${cls}`}>
      <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))} className="inline-flex items-center gap-1 hover:text-[#004C6C]">
        {label} <ArrowDownUp size={11} className={sort.key === key ? 'text-[#EE9D4C]' : 'opacity-40'} />
      </button>
    </th>
  );

  return (
    <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar P1, eje B6, tipo…" autoComplete="off" className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 outline-none focus:border-[#004C6C]" />
        </div>
        <p className="text-xs font-bold text-slate-400 whitespace-nowrap">{rows.length} pila(s)</p>
      </div>
      <div className="overflow-auto max-h-[640px]">
        <table className="w-full text-left">
          <thead className="bg-slate-50 sticky top-0 z-10">
            <tr>
              {th('code', 'Pila')}
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Tipo</th>
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ejes</th>
              {th('status', 'Estado')}
              {th('current_depth', 'Profundidad', 'text-right')}
              {th('progress_pct', 'Avance')}
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Inicio</th>
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Acero</th>
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Vaciado</th>
              {th('avg_m_per_day', 'm/día', 'text-right')}
              {th('eta_date', 'Fin estimado')}
              <th className="px-3 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Perfil</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const meta = STATUS_META[p.status];
              return (
                <tr key={p.id} onClick={() => onSelect(p)} className={`border-t border-slate-50 cursor-pointer text-sm ${p.id === selectedId ? 'bg-amber-50/70' : 'hover:bg-slate-50'}`}>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="font-black text-[#004C6C]">{p.number ?? p.code}</span>
                    {p.number && <span className="ml-1.5 text-xs font-bold text-slate-400 font-mono">{p.code}</span>}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-slate-600">{p.type}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-500 whitespace-nowrap">{p.axis_x}/{p.axis_y}</td>
                  <td className="px-3 py-2.5"><span className={`px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap ${meta.bg} ${meta.text}`}>{meta.label}</span></td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-700 whitespace-nowrap">{p.current_depth.toFixed(2)} / {p.target_depth.toFixed(2)}</td>
                  <td className="px-3 py-2.5 min-w-[120px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${p.progress_pct}%`, background: meta.color }} /></div>
                      <span className="text-xs font-black text-slate-600 w-10 text-right">{Math.round(p.progress_pct)}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">{fmtDate(p.started_at)}</td>
                  <td className="px-3 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">{fmtDate(p.steel_installed_at)}</td>
                  <td className="px-3 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">{fmtDate(p.poured_at)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs font-bold text-slate-600">{p.avg_m_per_day ? p.avg_m_per_day.toFixed(2) : '—'}</td>
                  <td className="px-3 py-2.5 text-xs font-semibold text-slate-500 whitespace-nowrap">{p.status === 'done' ? 'Lista p/ acero' : p.status === 'steel' ? 'Lista p/ vaciar' : fmtDate(p.eta_date)}</td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onProfile(p); }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black text-[#004C6C] bg-blue-50 hover:bg-[#004C6C] hover:text-white transition-colors"
                      title={`Ver el perfil de excavación de ${p.label}`}
                    >
                      <Layers size={13} /> Ver perfil
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
