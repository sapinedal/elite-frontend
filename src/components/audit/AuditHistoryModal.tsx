import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Loader2, RotateCcw, Search } from 'lucide-react';
import api from '../../lib/axios';
import { getErrorMessage } from '../../lib/apiError';
import { HistoryModal } from '../ui/HistoryModal';
import { CustomSelect } from '../ui/CustomSelect';

export interface AuditChange {
  field: string;
  label: string;
  old: string | null;
  new: string | null;
}

export interface AuditEntry {
  id: number;
  module: string;
  action: string;
  action_label: string;
  tone: 'create' | 'update' | 'delete' | 'info';
  description: string;
  subject_label: string | null;
  changes: AuditChange[] | null;
  user: string | null;
  created_at: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Endpoint del historial, p. ej. `/v1/pilas/piles/12/historial` */
  endpoint: string | null;
  title?: string;
  subtitle?: string;
}

const TONE: Record<AuditEntry['tone'], { dot: string; badge: string }> = {
  create: { dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
  update: { dot: 'bg-[#004C6C]', badge: 'bg-blue-50 text-[#004C6C]' },
  delete: { dot: 'bg-red-500', badge: 'bg-red-50 text-red-600' },
  info: { dot: 'bg-[#EE9D4C]', badge: 'bg-amber-50 text-amber-700' },
};

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Auditoría: quién hizo qué y cuándo sobre un registro (pila, torre, proyecto, contrato…),
 * con los valores anteriores y nuevos de cada campo modificado.
 */
export function AuditHistoryModal({ isOpen, onClose, endpoint, title = 'Historial de cambios', subtitle }: Props) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [user, setUser] = useState<string>('');
  const [users, setUsers] = useState<string[]>([]);

  const load = useCallback(async (p: number, append: boolean) => {
    if (!endpoint) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(endpoint, { params: { page: p, search: search || undefined, user: user || undefined } });
      setEntries((prev) => (append ? [...prev, ...data.data] : data.data));
      setPage(data.meta.current_page);
      setLastPage(data.meta.last_page);
      setTotal(data.meta.total);
      if (data.meta.users) setUsers(data.meta.users);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cargar el historial.'));
    } finally {
      setLoading(false);
    }
  }, [endpoint, search, user]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => load(1, false), search ? 300 : 0);
    return () => clearTimeout(t);
  }, [isOpen, load, search]);

  useEffect(() => {
    if (!isOpen) {
      setEntries([]);
      setSearch('');
      setUser('');
    }
  }, [isOpen]);

  return (
    <HistoryModal isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2 items-end">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en el historial…"
              autoComplete="off"
              className="w-full bg-white border border-slate-100 rounded-2xl pl-10 pr-4 py-3 text-xs font-bold text-slate-700 focus:border-[#004C6C] outline-none"
            />
          </div>
          <CustomSelect
            options={users.map((u) => ({ value: u, label: u }))}
            value={user}
            onChange={(v) => setUser(String(v ?? ''))}
            placeholder="Todos los usuarios"
            clearable
            onClear={() => setUser('')}
            searchable={users.length > 6}
          />
          <button type="button" onClick={() => { setSearch(''); setUser(''); }} className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-white border border-slate-100 text-xs font-bold text-slate-500 hover:bg-slate-50">
            <RotateCcw size={13} /> Limpiar
          </button>
        </div>

        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{total} movimiento(s)</p>

        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}

        {!loading && entries.length === 0 && !error && (
          <p className="p-6 text-center text-xs font-bold text-slate-400 bg-white rounded-3xl border border-dashed border-slate-200">Aún no hay movimientos registrados.</p>
        )}

        <ol className="relative space-y-3 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
          {entries.map((e) => {
            const tone = TONE[e.tone] ?? TONE.info;
            return (
              <li key={e.id} className="relative pl-10">
                <span className={`absolute left-[10px] top-4 h-[11px] w-[11px] rounded-full ring-4 ring-[#f8fafc] ${tone.dot}`} />
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${tone.badge}`}>{e.action_label}</span>
                      {e.subject_label && <span className="text-xs font-black text-[#004C6C]">{e.subject_label}</span>}
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">{fmtDateTime(e.created_at)}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-700 mt-2">{e.description}</p>
                  {e.changes && e.changes.length > 0 && (
                    <div className="mt-2.5 space-y-1 rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      {e.changes.map((c) => (
                        <div key={c.field} className="grid grid-cols-[120px_1fr] gap-2 text-[11px]">
                          <span className="font-black text-slate-400 truncate">{c.label}</span>
                          <span className="flex flex-wrap items-center gap-1.5 font-semibold min-w-0">
                            <span className="text-slate-400 line-through break-all">{c.old ?? 'vacío'}</span>
                            <ArrowRight size={11} className="text-slate-300 shrink-0" />
                            <span className="text-slate-800 break-all">{c.new ?? 'vacío'}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] font-bold text-slate-400 mt-2">Por {e.user ?? 'Sistema'}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-4 text-xs font-bold text-slate-400">
            <Loader2 size={15} className="animate-spin text-[#EE9D4C]" /> Cargando…
          </div>
        )}
        {!loading && page < lastPage && (
          <button type="button" onClick={() => load(page + 1, true)} className="w-full py-3 rounded-2xl bg-white border border-slate-100 text-xs font-black text-[#004C6C] hover:bg-slate-50">
            Ver movimientos anteriores
          </button>
        )}
      </div>
    </HistoryModal>
  );
}
