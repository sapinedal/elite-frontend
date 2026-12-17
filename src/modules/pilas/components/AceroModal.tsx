import { useEffect, useState } from 'react';
import { Grid3x3, Loader2 } from 'lucide-react';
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

/** Instalación del acero (canasta de refuerzo): paso entre la excavación terminada y el vaciado. */
export function AceroModal({ pile, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const [date, setDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDate(todayIso());
    setNotes('');
    setError(null);
  }, [pile?.id]);

  if (!pile) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await pilasService.addSteel(pile.id, { date, notes: notes.trim() || null });
      showNotification(`Acero instalado en ${pile.label}.`, 'success');
      onSaved(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo registrar el acero.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<Grid3x3 size={22} />}
      title={`Acero instalado · ${pile.label}`}
      subtitle={`Excavada a ${fmtM(pile.current_depth)} · cota de diseño ${fmtM(pile.target_depth)}`}
      maxWidth="max-w-lg"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="acero-form" disabled={saving} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Guardar
          </button>
        </div>
      }
    >
      <form id="acero-form" onSubmit={submit} autoComplete="off" className="space-y-5">
        <div className="space-y-1.5">
          <label className={labelClass}>Fecha de instalación</label>
          <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
        </div>
        <div className="space-y-1.5">
          <label className={labelClass}>Notas</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} placeholder="Canasta, longitud, novedades…" />
        </div>
        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      </form>
    </ModalShell>
  );
}
