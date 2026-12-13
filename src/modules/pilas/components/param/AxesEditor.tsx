import { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { TowerDashboard } from '../../types';

interface Props {
  dashboard: TowerDashboard;
  onChanged: () => void;
}

type Row = { name: string; pos: string };

const cell = 'w-full bg-slate-50/60 border border-slate-100 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:bg-white focus:border-[#004C6C]';

/** Ejes de la planta: nombre y posición en metros. La distancia entre ejes se calcula sola. */
export function AxesEditor({ dashboard, onChanged }: Props) {
  const { showNotification } = useNotification();
  const [x, setX] = useState<Row[]>([]);
  const [y, setY] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setX((dashboard.layout?.axes_x ?? []).map((a) => ({ name: a.name, pos: String(a.pos) })));
    setY((dashboard.layout?.axes_y ?? []).map((a) => ({ name: a.name, pos: String(a.pos) })));
  }, [dashboard.layout]);

  const save = async () => {
    setSaving(true);
    try {
      const clean = (rows: Row[]) => rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), pos: Number(r.pos.replace(',', '.')) || 0 }));
      showNotification(await pilasService.updateAxes(dashboard.tower.id, clean(x), clean(y)), 'success');
      onChanged();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudieron guardar los ejes.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const column = (title: string, hint: string, rows: Row[], setRows: (fn: (r: Row[]) => Row[]) => void, placeholder: string) => {
    const sorted = rows.map((r, i) => ({ ...r, i })).sort((a, b) => Number(a.pos) - Number(b.pos));
    const dist = (i: number) => {
      const idx = sorted.findIndex((r) => r.i === i);
      const next = sorted[idx + 1];
      return next ? (Number(next.pos) - Number(sorted[idx].pos)).toFixed(2) : '—';
    };
    return (
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-[#004C6C]">{title}</h3>
            <p className="text-xs font-bold text-slate-400">{hint}</p>
          </div>
          <button
            type="button"
            onClick={() => setRows((r) => [...r, { name: '', pos: String(r.length ? Math.max(...r.map((a) => Number(a.pos) || 0)) + 3 : 0) }])}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs font-black text-[#004C6C] hover:bg-slate-100"
          >
            <Plus size={14} /> Eje
          </button>
        </div>
        <div className="grid grid-cols-[1fr_1fr_80px_36px] gap-2 px-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">
          <span>Nombre</span><span>Posición (m)</span><span className="text-right">Al sig.</span><span />
        </div>
        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_80px_36px] gap-2 items-center">
              <input value={r.name} onChange={(e) => setRows((list) => list.map((a, idx) => (idx === i ? { ...a, name: e.target.value } : a)))} className={cell} placeholder={placeholder} autoComplete="off" maxLength={10} />
              <input type="number" step="0.01" value={r.pos} onChange={(e) => setRows((list) => list.map((a, idx) => (idx === i ? { ...a, pos: e.target.value } : a)))} className={cell} />
              <span className="text-right text-xs font-black font-mono text-[#EE9D4C]">{dist(i)}</span>
              <button type="button" onClick={() => setRows((list) => list.filter((_, idx) => idx !== i))} className="p-2 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50" title="Quitar eje"><Trash2 size={14} /></button>
            </div>
          ))}
          {rows.length === 0 && <p className="text-xs font-bold text-slate-400 p-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">Sin ejes. Agrega el primero con «+ Eje».</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {column('Ejes horizontales (letras)', 'Se dibujan de izquierda a derecha según su posición', x, setX, 'Ej. A')}
        {column('Ejes verticales (números)', 'Se dibujan de arriba hacia abajo según su posición', y, setY, 'Ej. 1')}
      </div>
      <div className="flex justify-center">
        <button type="button" onClick={save} disabled={saving} className="flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-[#004C6C] text-white text-xs font-black uppercase tracking-widest hover:bg-[#003850] disabled:opacity-50 shadow-lg shadow-blue-900/10">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar ejes
        </button>
      </div>
    </div>
  );
}
