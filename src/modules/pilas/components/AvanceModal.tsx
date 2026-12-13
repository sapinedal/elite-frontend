import { useEffect, useState } from 'react';
import { Loader2, Shovel } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { PileDetail, ProgressLog } from '../types';
import { fmtM, todayIso } from '../constants';

interface Props {
  pile: PileDetail | null;
  /** Con un registro, el modal corrige ese día en lugar de crear uno nuevo */
  editing?: ProgressLog | null;
  onClose: () => void;
  onSaved: (pile: PileDetail) => void;
}

/**
 * Registro del avance de una jornada: por cota final alcanzada o por metros excavados.
 */
export function AvanceModal({ pile, editing, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const [mode, setMode] = useState<'final' | 'delta'>('final');
  const [date, setDate] = useState(todayIso());
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pile) return;
    setError(null);
    if (editing) {
      setMode('final');
      setDate(editing.date);
      setValue(String(editing.depth_end));
      setNotes(editing.notes ?? '');
    } else {
      setMode('final');
      setDate(todayIso());
      setValue('');
      setNotes('');
    }
  }, [pile, editing]);

  if (!pile) return null;

  const base = editing ? editing.depth_start : pile.current_depth;
  const num = parseFloat(value.replace(',', '.'));
  const depthEnd = Number.isFinite(num) ? (mode === 'delta' ? base + num : num) : null;
  const advance = depthEnd != null ? depthEnd - base : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (depthEnd == null) return;
    setSaving(true);
    setError(null);
    try {
      const updated = editing
        ? await pilasService.updateProgress(editing.id, { date, depth_end: Number(depthEnd.toFixed(2)), notes: notes || null })
        : await pilasService.addProgress(pile.id, { date, mode, value: num, notes: notes || undefined });
      showNotification(editing ? 'Registro corregido.' : `Avance registrado en ${pile.code}.`, 'success');
      onSaved(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar el avance.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<Shovel size={22} />}
      title={editing ? `Corregir avance · ${pile.code}` : `Registrar avance · ${pile.code}`}
      subtitle={`Profundidad actual ${fmtM(pile.current_depth)} · diseño ${fmtM(pile.target_depth)}`}
      maxWidth="max-w-xl"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="avance-form" disabled={saving || depthEnd == null} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Guardar
          </button>
        </div>
      }
    >
      <form id="avance-form" onSubmit={submit} autoComplete="off" className="space-y-5">
        {!editing && (
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl">
            {([
              ['final', 'Cota final alcanzada'],
              ['delta', 'Metros excavados hoy'],
            ] as const).map(([m, label]) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`py-2.5 rounded-xl text-xs font-black transition ${mode === m ? 'bg-white text-[#004C6C] shadow-sm' : 'text-slate-500'}`}>
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Fecha de la jornada</label>
            <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>{mode === 'final' ? 'Cota alcanzada (m)' : 'Metros excavados (+m)'}</label>
            <input type="number" step="0.01" min="0.01" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} placeholder={mode === 'final' ? 'Ej. 4.80' : 'Ej. 1.20'} autoFocus required />
          </div>
        </div>

        {depthEnd != null && (
          <div className={`p-4 rounded-2xl border text-sm font-bold grid grid-cols-3 gap-3 ${advance != null && advance > 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-red-50 border-red-100 text-red-700'}`}>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Cota inicial</p>{fmtM(base)}</div>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Cota final</p>{fmtM(depthEnd)}</div>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Avance neto</p>{advance != null ? `${advance >= 0 ? '+' : ''}${advance.toFixed(2)} m` : '—'}</div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className={labelClass}>Observaciones geotécnicas</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} placeholder="Tipo de suelo, anillos vaciados, presencia de agua…" />
        </div>

        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      </form>
    </ModalShell>
  );
}
