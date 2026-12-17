import { useEffect, useMemo, useState } from 'react';
import { CircleDot, Loader2 } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../../components/ui/ModalShell';
import { CustomSelect } from '../../../../components/ui/CustomSelect';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { PileInput, PileSummary, TowerDashboard } from '../../types';

interface Props {
  isOpen: boolean;
  dashboard: TowerDashboard;
  /** Pila a editar; sin ella el formulario crea una nueva */
  pile: PileSummary | null;
  onClose: () => void;
  onSaved: () => void;
}

type Form = Record<keyof PileInput, string>;

const toForm = (p: PileSummary | null, d: TowerDashboard): Form => ({
  code: p?.code ?? '',
  number: p?.number ?? '',
  name: p?.name ?? '',
  axis_x: p?.axis_x ?? '',
  axis_y: p?.axis_y ?? '',
  x: p ? String(p.x) : '',
  y: p ? String(p.y) : '',
  type: p?.type ?? '',
  shaft_d: p ? String(p.shaft_d) : '1',
  bell_d: p?.bell_d != null ? String(p.bell_d) : '',
  casing_d: p?.casing_d != null ? String(p.casing_d) : '',
  target_depth: String(p?.target_depth ?? d.layout?.default_target_depth ?? 19.5),
  bell_start_depth: String(p?.bell_start_depth ?? d.layout?.default_bell_start_depth ?? 18),
});

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** Crear o editar una pila: código, nombre, ubicación en la planta, tipo, diámetros y cotas. */
export function PileFormModal({ isOpen, dashboard, pile, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const [form, setForm] = useState<Form>(() => toForm(pile, dashboard));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(toForm(pile, dashboard));
      setError(null);
    }
  }, [isOpen, pile, dashboard]);

  // Tipos de pila ya usados en la torre con sus diámetros, para llenar el formulario de un clic
  const types = useMemo(() => {
    const map = new Map<string, PileSummary>();
    dashboard.piles.forEach((p) => p.type && !map.has(p.type) && map.set(p.type, p));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }));
  }, [dashboard.piles]);

  const axesX = dashboard.layout?.axes_x ?? [];
  const axesY = dashboard.layout?.axes_y ?? [];

  if (!isOpen) return null;

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const applyType = (type: string) => {
    const ref = types.find(([t]) => t === type)?.[1];
    setForm((f) => ({
      ...f,
      type,
      shaft_d: ref ? String(ref.shaft_d) : f.shaft_d,
      bell_d: ref?.bell_d != null ? String(ref.bell_d) : f.bell_d,
      casing_d: ref?.casing_d != null ? String(ref.casing_d) : f.casing_d,
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: PileInput = {
      code: form.code.trim(),
      number: form.number.trim() || null,
      name: form.name.trim() || null,
      axis_x: form.axis_x.trim() || null,
      axis_y: form.axis_y.trim() || null,
      x: num(form.x) ?? 0,
      y: num(form.y) ?? 0,
      type: form.type.trim() || null,
      shaft_d: num(form.shaft_d) ?? 1,
      bell_d: num(form.bell_d),
      casing_d: num(form.casing_d),
      target_depth: num(form.target_depth) ?? undefined,
      bell_start_depth: num(form.bell_start_depth) ?? undefined,
    };
    try {
      if (pile) await pilasService.updatePile(pile.id, payload);
      else await pilasService.createPile(dashboard.tower.id, payload);
      showNotification(pile ? `Pila ${payload.code.toUpperCase()} actualizada.` : `Pila ${payload.code.toUpperCase()} creada.`, 'success');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la pila.'));
    } finally {
      setSaving(false);
    }
  };

  const section = 'text-[10px] font-black text-[#EE9D4C] uppercase tracking-widest';

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<CircleDot size={22} />}
      title={pile ? `Editar pila ${pile.code}` : 'Nueva pila'}
      subtitle={`${dashboard.tower.name} · las medidas van en metros`}
      maxWidth="max-w-3xl"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="pile-form" disabled={saving} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} {pile ? 'Guardar cambios' : 'Crear pila'}
          </button>
        </div>
      }
    >
      <form id="pile-form" onSubmit={submit} autoComplete="off" className="space-y-6">
        <div className="space-y-3">
          <p className={section}>Identificación</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Código</label>
              <input value={form.code} onChange={set('code')} className={`${inputClass} uppercase`} placeholder="Ej. A5" required maxLength={20} autoFocus />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Número en obra</label>
              <input value={form.number} onChange={set('number')} className={`${inputClass} uppercase`} placeholder="Ej. P12" maxLength={20} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Nombre</label>
              <input value={form.name} onChange={set('name')} className={inputClass} placeholder={`Pila ${form.code.toUpperCase() || 'A5'}`} maxLength={255} />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className={section}>Ubicación en la planta</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CustomSelect
              label="Ubicar sobre eje (letra)"
              placeholder={axesX.length ? 'Elegir eje…' : 'Primero crea los ejes'}
              disabled={!axesX.length}
              options={axesX.map((a) => ({ value: a.name, label: `Eje ${a.name}`, sublabel: `${a.pos} m` }))}
              value={axesX.find((a) => a.name === form.axis_x)?.name ?? null}
              onChange={(v) => { const a = axesX.find((ax) => ax.name === v); if (a) setForm((f) => ({ ...f, axis_x: a.name, x: String(a.pos) })); }}
            />
            <CustomSelect
              label="Ubicar sobre eje (número)"
              placeholder={axesY.length ? 'Elegir eje…' : 'Primero crea los ejes'}
              disabled={!axesY.length}
              options={axesY.map((a) => ({ value: a.name, label: `Eje ${a.name}`, sublabel: `${a.pos} m` }))}
              value={axesY.find((a) => a.name === form.axis_y)?.name ?? null}
              onChange={(v) => { const a = axesY.find((ay) => ay.name === v); if (a) setForm((f) => ({ ...f, axis_y: a.name, y: String(a.pos) })); }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Ejes (letra)</label>
              <input value={form.axis_x} onChange={set('axis_x')} className={inputClass} placeholder="Ej. A-B" />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Ejes (número)</label>
              <input value={form.axis_y} onChange={set('axis_y')} className={inputClass} placeholder="Ej. 2" />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>X (m)</label>
              <input type="number" step="0.001" value={form.x} onChange={set('x')} className={inputClass} required />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Y (m)</label>
              <input type="number" step="0.001" value={form.y} onChange={set('y')} className={inputClass} required />
            </div>
          </div>
          <p className="text-[11px] font-semibold text-slate-400 ml-1">Elegir un eje llena la coordenada; si la pila va entre ejes, ajusta X o Y a mano.</p>
        </div>

        <div className="space-y-3">
          <p className={section}>Tipo y diámetros</p>
          {types.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {types.map(([t, ref]) => (
                <button key={t} type="button" onClick={() => applyType(t)} className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${form.type === t ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-600 border-slate-200 hover:border-[#004C6C]'}`} title={`Fuste Ø${ref.shaft_d} · Campana Ø${ref.bell_d ?? '—'} · Camisa Ø${ref.casing_d ?? '—'}`}>
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Tipo</label>
              <input value={form.type} onChange={set('type')} className={inputClass} placeholder="Ej. CT2" maxLength={20} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Ø fuste</label>
              <input type="number" step="0.05" min="0.1" value={form.shaft_d} onChange={set('shaft_d')} className={inputClass} required />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Ø campana</label>
              <input type="number" step="0.05" min="0.1" value={form.bell_d} onChange={set('bell_d')} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Ø camisa</label>
              <input type="number" step="0.05" min="0.1" value={form.casing_d} onChange={set('casing_d')} className={inputClass} />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className={section}>Profundidades</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Cota de diseño</label>
              <input type="number" step="0.01" min="0.5" value={form.target_depth} onChange={set('target_depth')} className={inputClass} required />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Inicio de campana</label>
              <input type="number" step="0.01" min="0" value={form.bell_start_depth} onChange={set('bell_start_depth')} className={inputClass} required />
            </div>
          </div>
        </div>

        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      </form>
    </ModalShell>
  );
}
