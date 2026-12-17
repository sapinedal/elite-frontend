import { useEffect, useState } from 'react';
import { Loader2, Truck } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { PileDetail } from '../types';
import { fmtM, todayIso } from '../constants';

interface Props {
  pile: PileDetail | null;
  onClose: () => void;
  onSaved: (pile: PileDetail) => void;
}

/** Registro del vaciado de concreto con el volumen teórico calculado para comparar. */
export function VaciadoModal({ pile, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const [form, setForm] = useState({ date: todayIso(), actual_volume: '', fc: '4000 psi', slump: '', remision: '', supplier: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({ date: todayIso(), actual_volume: '', fc: '4000 psi', slump: '', remision: '', supplier: '', notes: '' });
    setError(null);
  }, [pile?.id]);

  if (!pile) return null;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const actual = parseFloat(form.actual_volume.replace(',', '.'));
  const diff = Number.isFinite(actual) ? actual - pile.theoretical_volume : null;
  const diffPct = diff != null && pile.theoretical_volume > 0 ? (diff / pile.theoretical_volume) * 100 : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await pilasService.addPour(pile.id, { ...form, actual_volume: actual });
      showNotification(`Vaciado de ${pile.label} registrado.`, 'success');
      onSaved(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo registrar el vaciado.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<Truck size={22} />}
      title={`Registrar vaciado · ${pile.label}`}
      subtitle={`Excavada a ${fmtM(pile.current_depth)} · fuste Ø${pile.shaft_d} m · campana Ø${pile.bell_d ?? pile.shaft_d} m`}
      maxWidth="max-w-2xl"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="vaciado-form" disabled={saving || !Number.isFinite(actual)} className="px-6 py-3 rounded-2xl text-sm font-black bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Registrar vaciado
          </button>
        </div>
      }
    >
      <form id="vaciado-form" onSubmit={submit} autoComplete="off" className="space-y-5">
        <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-sky-50 border border-sky-100 text-sm font-bold text-sky-900">
          <div><p className="text-[10px] uppercase tracking-widest opacity-70">Volumen teórico</p>{pile.theoretical_volume.toFixed(2)} m³</div>
          <div><p className="text-[10px] uppercase tracking-widest opacity-70">Volumen real</p>{Number.isFinite(actual) ? `${actual.toFixed(2)} m³` : '—'}</div>
          <div>
            <p className="text-[10px] uppercase tracking-widest opacity-70">Diferencia</p>
            {diff != null ? <span className={Math.abs(diffPct ?? 0) > 10 ? 'text-red-600' : ''}>{diff >= 0 ? '+' : ''}{diff.toFixed(2)} m³ ({diffPct?.toFixed(1)}%)</span> : '—'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Fecha del vaciado</label>
            <input type="date" value={form.date} max={todayIso()} onChange={set('date')} className={inputClass} required />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Volumen real (m³)</label>
            <input type="number" step="0.01" min="0.1" value={form.actual_volume} onChange={set('actual_volume')} className={inputClass} placeholder={pile.theoretical_volume.toFixed(1)} required autoFocus />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Resistencia f'c</label>
            <input value={form.fc} onChange={set('fc')} className={inputClass} placeholder="4000 psi" />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Asentamiento</label>
            <input value={form.slump} onChange={set('slump')} className={inputClass} placeholder='Ej. 7"' />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Remisión</label>
            <input value={form.remision} onChange={set('remision')} className={inputClass} placeholder="N° de remisión" />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Proveedor del concreto</label>
            <input value={form.supplier} onChange={set('supplier')} className={inputClass} placeholder="Ej. Argos" />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className={labelClass}>Observaciones</label>
          <textarea value={form.notes} onChange={set('notes')} rows={3} className={inputClass} placeholder="Método de vaciado, tubo tremie, novedades…" />
        </div>

        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      </form>
    </ModalShell>
  );
}
