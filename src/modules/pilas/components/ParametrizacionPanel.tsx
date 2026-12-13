import { useEffect, useState } from 'react';
import { Layers, Loader2, Plus, Ruler, Save, Trash2 } from 'lucide-react';
import { inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import type { PileSummary, Stratum, TowerDashboard } from '../types';
import { PATTERNS } from '../constants';

interface Props {
  dashboard: TowerDashboard;
  onChanged: () => void;
}

const cell = 'w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-sm font-bold text-slate-700 outline-none focus:border-[#004C6C]';

/**
 * Parametrización de la torre: cota de diseño e inicio de campana (para todas o por pila),
 * dimensiones de cada pila y perfil geotécnico.
 */
export function ParametrizacionPanel({ dashboard, onChanged }: Props) {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const towerId = dashboard.tower.id;

  const [depths, setDepths] = useState({ target: '', bell: '' });
  const [strata, setStrata] = useState<Stratum[]>([]);
  const [edits, setEdits] = useState<Record<number, Partial<PileSummary>>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setDepths({
      target: String(dashboard.layout?.default_target_depth ?? 19.5),
      bell: String(dashboard.layout?.default_bell_start_depth ?? 18),
    });
    setStrata(dashboard.strata.map((s) => ({ ...s })));
    setEdits({});
  }, [dashboard]);

  const run = async (key: string, fn: () => Promise<string | void>) => {
    setBusy(key);
    try {
      const msg = await fn();
      if (msg) showNotification(msg, 'success');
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

  const savePile = (p: PileSummary) =>
    run(`pile-${p.id}`, async () => {
      await pilasService.updatePile(p.id, edits[p.id] ?? {});
      setEdits((e) => {
        const next = { ...e };
        delete next[p.id];
        return next;
      });
      return `${p.code} actualizada.`;
    });

  const setPile = (id: number, key: keyof PileSummary, value: string) =>
    setEdits((e) => ({ ...e, [id]: { ...e[id], [key]: key === 'type' ? value : value === '' ? null : Number(value) } }));

  const setStratum = (i: number, key: keyof Stratum, value: string) =>
    setStrata((list) => list.map((s, idx) => (idx === i ? { ...s, [key]: key === 'depth_start' || key === 'depth_end' ? Number(value) : value || null } : s)));

  const addStratum = () => {
    const last = strata[strata.length - 1];
    const start = last ? last.depth_end : 0;
    setStrata((l) => [...l, { name: 'Nuevo estrato', depth_start: start, depth_end: start + 2, color: '#64748b', pattern: 'clay' }]);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-5 flex flex-col gap-6">
        {/* Profundidades para toda la torre */}
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-blue-50 text-[#004C6C] flex items-center justify-center"><Ruler size={18} /></div>
            <div>
              <h3 className="font-black text-[#004C6C]">Profundidades de diseño</h3>
              <p className="text-xs font-bold text-slate-400">Valores para todas las pilas de {dashboard.tower.name}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Cota de diseño (m)</label>
              <input type="number" step="0.01" value={depths.target} onChange={(e) => setDepths((d) => ({ ...d, target: e.target.value }))} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Inicio de campana (m)</label>
              <input type="number" step="0.01" value={depths.bell} onChange={(e) => setDepths((d) => ({ ...d, bell: e.target.value }))} className={inputClass} />
            </div>
          </div>
          <button type="button" onClick={applyAll} disabled={busy === 'depths'} className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#004C6C] text-white text-sm font-black hover:bg-[#003850] disabled:opacity-50">
            {busy === 'depths' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Aplicar a todas las pilas
          </button>
        </div>

        {/* Perfil geotécnico */}
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><Layers size={18} /></div>
              <div>
                <h3 className="font-black text-[#004C6C]">Perfil geotécnico</h3>
                <p className="text-xs font-bold text-slate-400">Estratos del suelo por profundidad</p>
              </div>
            </div>
            <button type="button" onClick={addStratum} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600" title="Agregar estrato"><Plus size={16} /></button>
          </div>
          <div className="space-y-2">
            {strata.map((s, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center p-2 rounded-2xl bg-slate-50 border border-slate-100">
                <input type="color" value={s.color ?? '#64748b'} onChange={(e) => setStratum(i, 'color', e.target.value)} className="col-span-1 h-8 w-full rounded-lg cursor-pointer bg-transparent" title="Color" />
                <input value={s.name} onChange={(e) => setStratum(i, 'name', e.target.value)} className={`${cell} col-span-3`} />
                <input type="number" step="0.1" value={s.depth_start} onChange={(e) => setStratum(i, 'depth_start', e.target.value)} className={`${cell} col-span-2`} title="Desde (m)" />
                <input type="number" step="0.1" value={s.depth_end} onChange={(e) => setStratum(i, 'depth_end', e.target.value)} className={`${cell} col-span-2`} title="Hasta (m)" />
                <select value={s.pattern ?? ''} onChange={(e) => setStratum(i, 'pattern', e.target.value)} className={`${cell} col-span-3 px-1`}>
                  {PATTERNS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
                <button type="button" onClick={() => setStrata((l) => l.filter((_, idx) => idx !== i))} className="col-span-1 p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 justify-self-center" title="Quitar"><Trash2 size={14} /></button>
              </div>
            ))}
            {strata.length === 0 && <p className="text-xs font-bold text-slate-400 p-2">Sin estratos.</p>}
          </div>
          <button
            type="button"
            onClick={() => run('strata', async () => { await pilasService.updateStrata(towerId, strata); return 'Perfil geotécnico guardado.'; })}
            disabled={busy === 'strata'}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#004C6C] text-white text-sm font-black hover:bg-[#003850] disabled:opacity-50"
          >
            {busy === 'strata' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar perfil
          </button>
        </div>
      </div>

      {/* Pilas una por una */}
      <div className="xl:col-span-7 bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="font-black text-[#004C6C]">Dimensiones por pila</h3>
          <p className="text-xs font-bold text-slate-400">Ajusta una pila puntual (tipo, diámetros, cota de diseño o campana) y guarda la fila.</p>
        </div>
        <div className="overflow-auto max-h-[640px]">
          <table className="w-full text-left">
            <thead className="bg-slate-50 sticky top-0 z-10">
              <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-3 py-3">Pila</th>
                <th className="px-2 py-3">Tipo</th>
                <th className="px-2 py-3">Ø fuste</th>
                <th className="px-2 py-3">Ø campana</th>
                <th className="px-2 py-3">Cota diseño</th>
                <th className="px-2 py-3">Inicio campana</th>
                <th className="px-2 py-3" />
              </tr>
            </thead>
            <tbody>
              {dashboard.piles.map((p) => {
                const e = edits[p.id] ?? {};
                const v = (k: keyof PileSummary) => String((k in e ? e[k] : p[k]) ?? '');
                const dirty = Object.keys(e).length > 0;
                return (
                  <tr key={p.id} className={`border-t border-slate-50 ${dirty ? 'bg-amber-50/60' : ''}`}>
                    <td className="px-3 py-2 font-black font-mono text-[#004C6C]">{p.code}</td>
                    <td className="px-2 py-2 w-20"><input value={v('type')} onChange={(ev) => setPile(p.id, 'type', ev.target.value)} className={cell} /></td>
                    <td className="px-2 py-2 w-20"><input type="number" step="0.05" value={v('shaft_d')} onChange={(ev) => setPile(p.id, 'shaft_d', ev.target.value)} className={cell} /></td>
                    <td className="px-2 py-2 w-20"><input type="number" step="0.05" value={v('bell_d')} onChange={(ev) => setPile(p.id, 'bell_d', ev.target.value)} className={cell} /></td>
                    <td className="px-2 py-2 w-24"><input type="number" step="0.01" value={v('target_depth')} onChange={(ev) => setPile(p.id, 'target_depth', ev.target.value)} className={cell} /></td>
                    <td className="px-2 py-2 w-24"><input type="number" step="0.01" value={v('bell_start_depth')} onChange={(ev) => setPile(p.id, 'bell_start_depth', ev.target.value)} className={cell} /></td>
                    <td className="px-2 py-2 w-12">
                      <button type="button" disabled={!dirty || busy === `pile-${p.id}`} onClick={() => savePile(p)} className="p-2 rounded-xl text-[#004C6C] hover:bg-blue-50 disabled:opacity-25" title="Guardar fila">
                        {busy === `pile-${p.id}` ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
