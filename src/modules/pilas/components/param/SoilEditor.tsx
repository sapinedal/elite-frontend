import { useEffect, useState } from 'react';
import { Layers, Loader2, Plus, Ruler, Save, Trash2 } from 'lucide-react';
import { inputClass, labelClass } from '../../../../components/ui/ModalShell';
import { CustomSelect } from '../../../../components/ui/CustomSelect';
import { useConfirm } from '../../../../context/ConfirmContext';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { Stratum, TowerDashboard } from '../../types';
import { PATTERNS } from '../../constants';

interface Props {
  dashboard: TowerDashboard;
  onChanged: () => void;
}

const cell = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-[#004C6C]';
const selectCell = 'w-full flex items-center justify-between gap-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 cursor-pointer';

/** Cota de diseño e inicio de campana para toda la torre, y perfil geotécnico (estratos). */
export function SoilEditor({ dashboard, onChanged }: Props) {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const towerId = dashboard.tower.id;
  const [depths, setDepths] = useState({ target: '', bell: '' });
  const [strata, setStrata] = useState<Stratum[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setDepths({ target: String(dashboard.layout?.default_target_depth ?? 19.5), bell: String(dashboard.layout?.default_bell_start_depth ?? 18) });
    setStrata(dashboard.strata.map((s) => ({ ...s })));
  }, [dashboard]);

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    try {
      showNotification(await fn(), 'success');
      onChanged();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo guardar.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const applyAll = async () => {
    const ok = await confirm({
      title: 'Aplicar a todas las pilas',
      message: `Se pondrá cota de diseño ${depths.target} m e inicio de campana ${depths.bell} m a las ${dashboard.piles.length} pilas de ${dashboard.tower.name}. Los estados se recalculan.`,
      confirmText: 'Aplicar',
      tone: 'warning',
    });
    if (ok) run('depths', () => pilasService.applyDepths(towerId, Number(depths.target), Number(depths.bell)));
  };

  const setStratum = (i: number, key: keyof Stratum, value: string) =>
    setStrata((list) => list.map((s, idx) => (idx === i ? { ...s, [key]: key === 'depth_start' || key === 'depth_end' ? Number(value) : value || null } : s)));

  const addStratum = () => {
    const start = strata.length ? strata[strata.length - 1].depth_end : 0;
    setStrata((l) => [...l, { name: 'Nuevo estrato', depth_start: start, depth_end: start + 2, color: '#64748b', pattern: 'clay' }]);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-4 bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4 h-fit">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-blue-50 text-[#004C6C] flex items-center justify-center"><Ruler size={20} /></div>
          <div>
            <h3 className="font-black text-[#004C6C]">Profundidades de diseño</h3>
            <p className="text-xs font-bold text-slate-400">Para todas las pilas de {dashboard.tower.name}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Cota de diseño (m)</label>
            <input type="number" step="0.01" value={depths.target} onChange={(e) => setDepths((d) => ({ ...d, target: e.target.value }))} className={inputClass} />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Inicio campana (m)</label>
            <input type="number" step="0.01" value={depths.bell} onChange={(e) => setDepths((d) => ({ ...d, bell: e.target.value }))} className={inputClass} />
          </div>
        </div>
        <p className="text-[11px] font-semibold text-slate-400">Para cambiar una sola pila, edítala en la pestaña Pilas.</p>
        <button type="button" onClick={applyAll} disabled={busy === 'depths' || !dashboard.piles.length} className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-[#004C6C] text-white text-xs font-black uppercase tracking-widest hover:bg-[#003850] disabled:opacity-50">
          {busy === 'depths' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Aplicar a todas
        </button>
      </div>

      <div className="xl:col-span-8 bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-amber-50 text-[#EE9D4C] flex items-center justify-center"><Layers size={20} /></div>
            <div>
              <h3 className="font-black text-[#004C6C]">Perfil geotécnico</h3>
              <p className="text-xs font-bold text-slate-400">Estratos del suelo que se ven en el perfil de cada pila</p>
            </div>
          </div>
          <button type="button" onClick={addStratum} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs font-black text-[#004C6C] hover:bg-slate-100">
            <Plus size={14} /> Estrato
          </button>
        </div>
        <div className="grid grid-cols-[44px_1fr_90px_90px_150px_36px] gap-2 px-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">
          <span>Color</span><span>Nombre</span><span>Desde</span><span>Hasta</span><span>Tipo de suelo</span><span />
        </div>
        <div className="space-y-2">
          {strata.map((s, i) => (
            <div key={i} className="grid grid-cols-[44px_1fr_90px_90px_150px_36px] gap-2 items-center">
              <input type="color" value={s.color ?? '#64748b'} onChange={(e) => setStratum(i, 'color', e.target.value)} className="h-9 w-full rounded-xl cursor-pointer bg-transparent border border-slate-200" title="Color del estrato" />
              <input value={s.name} onChange={(e) => setStratum(i, 'name', e.target.value)} className={cell} autoComplete="off" />
              <input type="number" step="0.1" value={s.depth_start} onChange={(e) => setStratum(i, 'depth_start', e.target.value)} className={cell} />
              <input type="number" step="0.1" value={s.depth_end} onChange={(e) => setStratum(i, 'depth_end', e.target.value)} className={cell} />
              <CustomSelect options={PATTERNS} value={s.pattern ?? ''} onChange={(v) => setStratum(i, 'pattern', String(v))} searchable={false} className={selectCell} />
              <button type="button" onClick={() => setStrata((l) => l.filter((_, idx) => idx !== i))} className="p-2 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50" title="Quitar estrato"><Trash2 size={14} /></button>
            </div>
          ))}
          {strata.length === 0 && <p className="text-xs font-bold text-slate-400 p-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">Sin estratos.</p>}
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={() => run('strata', async () => { await pilasService.updateStrata(towerId, strata); return 'Perfil geotécnico guardado.'; })} disabled={busy === 'strata'} className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#004C6C] text-white text-xs font-black uppercase tracking-widest hover:bg-[#003850] disabled:opacity-50">
            {busy === 'strata' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar perfil
          </button>
        </div>
      </div>
    </div>
  );
}
