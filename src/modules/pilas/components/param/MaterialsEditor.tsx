import { useCallback, useEffect, useState } from 'react';
import { Gem, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useConfirm } from '../../../../context/ConfirmContext';
import { CustomSelect } from '../../../../components/ui/CustomSelect';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { Material, MaterialPatternKey } from '../../types';
import { MATERIAL_PATTERNS, MaterialSwatch } from '../MaterialPattern';

const cell = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 outline-none focus:border-[#004C6C]';
type Draft = { name: string; color: string; pattern: MaterialPatternKey; description: string };
const empty: Draft = { name: '', color: '#64748b', pattern: 'solid', description: '' };

/**
 * Catálogo de materiales (elementos del suelo) que se eligen al registrar el avance de una pila.
 * Es el mismo para todas las torres, porque el suelo tiene la misma composición.
 */
export function MaterialsEditor() {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const [items, setItems] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await pilasService.materials());
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudieron cargar los materiales.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (m?: Material) => {
    setEditingId(m ? m.id : 'new');
    setDraft(m ? { name: m.name, color: m.color ?? '#64748b', pattern: m.pattern ?? 'solid', description: m.description ?? '' } : empty);
  };

  const save = async () => {
    if (!draft.name.trim()) return;
    setBusy(true);
    try {
      const payload = { name: draft.name.trim(), color: draft.color, pattern: draft.pattern, description: draft.description.trim() || null };
      if (editingId === 'new') await pilasService.createMaterial(payload);
      else if (editingId) await pilasService.updateMaterial(editingId, payload);
      showNotification(editingId === 'new' ? 'Material creado.' : 'Material actualizado.', 'success');
      setEditingId(null);
      await load();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo guardar el material.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (m: Material) => {
    try {
      await pilasService.updateMaterial(m.id, { is_active: !m.is_active });
      await load();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo actualizar.'), 'error');
    }
  };

  const remove = async (m: Material) => {
    const ok = await confirm({
      title: 'Eliminar material',
      message: m.uses
        ? `«${m.name}» se usó en ${m.uses} registro(s) de excavación; se desactivará para que no salga en la lista, sin perder el histórico.`
        : `Se eliminará «${m.name}» del catálogo.`,
      confirmText: m.uses ? 'Desactivar' : 'Eliminar',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      showNotification(await pilasService.deleteMaterial(m.id), 'success');
      await load();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar.'), 'error');
    }
  };

  const editRow = (
    <div className="grid grid-cols-[44px_44px_1fr_1fr_1.2fr_auto] gap-2 items-center p-2 rounded-2xl bg-blue-50/50 border border-blue-100">
      <MaterialSwatch pattern={draft.pattern} color={draft.color} />
      <input type="color" value={draft.color} onChange={(e) => setDraft((d) => ({ ...d, color: e.target.value }))} className="h-9 w-full rounded-xl cursor-pointer bg-transparent border border-slate-200" title="Color" />
      <CustomSelect
        options={MATERIAL_PATTERNS.map((p) => ({ ...p, icon: <MaterialSwatch pattern={p.value} color={draft.color} className="h-5 w-8" /> }))}
        value={draft.pattern}
        onChange={(v) => setDraft((d) => ({ ...d, pattern: (v || 'solid') as MaterialPatternKey }))}
        placeholder="Fondo"
        className="w-full flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 cursor-pointer"
      />
      <input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Nombre (ej. Arcilla)" className={cell} autoFocus onKeyDown={(e) => e.key === 'Enter' && save()} />
      <input value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} placeholder="Descripción (opcional)" className={cell} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <div className="flex gap-1">
        <button type="button" onClick={save} disabled={busy || !draft.name.trim()} className="p-2 rounded-lg bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-40" title="Guardar">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
        </button>
        <button type="button" onClick={() => setEditingId(null)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100" title="Cancelar"><X size={14} /></button>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-amber-50 text-[#EE9D4C] flex items-center justify-center"><Gem size={20} /></div>
          <div>
            <h3 className="font-black text-[#004C6C]">Materiales del suelo</h3>
            <p className="text-xs font-bold text-slate-400">Lista que se elige al registrar el avance · la misma para todas las torres</p>
          </div>
        </div>
        <button type="button" onClick={() => startEdit()} disabled={editingId !== null} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs font-black text-[#004C6C] hover:bg-slate-100 disabled:opacity-40">
          <Plus size={14} /> Material
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-[#EE9D4C]" /></div>
      ) : (
        <div className="space-y-2">
          {editingId === 'new' && editRow}
          {items.map((m) =>
            editingId === m.id ? (
              <div key={m.id}>{editRow}</div>
            ) : (
              <div key={m.id} className={`grid grid-cols-[44px_1fr_1.4fr_auto] gap-2 items-center p-2 rounded-2xl border border-slate-100 ${m.is_active ? '' : 'opacity-50'}`}>
                <MaterialSwatch pattern={m.pattern} color={m.color} />
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-700 truncate">{m.name}</p>
                  <p className="text-[11px] font-semibold text-slate-400">{m.uses} registro(s){m.is_active ? '' : ' · inactivo'}</p>
                </div>
                <p className="text-xs font-semibold text-slate-500 truncate">{m.description || '—'}</p>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => toggle(m)} className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${m.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`} title={m.is_active ? 'Desactivar' : 'Activar'}>
                    {m.is_active ? 'Activo' : 'Inactivo'}
                  </button>
                  <button type="button" onClick={() => startEdit(m)} disabled={editingId !== null} className="p-2 rounded-lg text-slate-400 hover:text-[#004C6C] hover:bg-slate-100 disabled:opacity-30" title="Editar"><Pencil size={14} /></button>
                  <button type="button" onClick={() => remove(m)} className="p-2 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50" title="Eliminar"><Trash2 size={14} /></button>
                </div>
              </div>
            ),
          )}
          {items.length === 0 && editingId !== 'new' && (
            <p className="text-xs font-bold text-slate-400 p-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">Sin materiales.</p>
          )}
        </div>
      )}
    </div>
  );
}
