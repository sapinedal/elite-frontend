import { useEffect, useMemo, useState } from 'react';
import { Camera, FileText, Loader2, Paperclip, Shovel, X } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { useNotification } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { getErrorMessage } from '../../../lib/apiError';
import { pilasService } from '../services/pilasService';
import { compressImage } from '../../../lib/compressImage';
import type { Material, PileDetail, ProgressLog } from '../types';
import { fmtM, todayIso } from '../constants';

interface Props {
  pile: PileDetail | null;
  /** Con un registro, el modal corrige ese día en lugar de crear uno nuevo */
  editing?: ProgressLog | null;
  onClose: () => void;
  onSaved: (pile: PileDetail) => void;
}

const selectClass = 'w-full flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-bold text-slate-700 cursor-pointer';
const parseNum = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/**
 * Registro de una jornada: profundidad total alcanzada (el avance es la diferencia con la anterior), material
 * encontrado, desembombe de piedra, pulgadas de minería y excavación de mochos (si la hubo, con soporte).
 */
export function AvanceModal({ pile, editing, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const { user } = useAuth();
  // Jornada sin metros excavados (p. ej. solo vaciado de anillo): solo con permiso y con nota obligatoria
  const canNoAdvance = user?.permissions?.includes('pilas.sin_avance') ?? false;
  const [materials, setMaterials] = useState<Material[]>([]);
  const [mode, setMode] = useState<'final' | 'delta' | 'none'>('final');
  const [date, setDate] = useState(todayIso());
  const [value, setValue] = useState('');
  const [materialId, setMaterialId] = useState<number | null>(null);
  const [stone, setStone] = useState('');
  const [mining, setMining] = useState('');
  const [mochos, setMochos] = useState<boolean | null>(null);
  const [support, setSupport] = useState<File | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    setPreparingPhoto(true);
    try {
      setPhoto(await compressImage(f));
      setRemovePhoto(false);
    } finally {
      setPreparingPhoto(false);
    }
  };
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pilasService.materials(true).then(setMaterials).catch(() => setMaterials([]));
  }, []);

  useEffect(() => {
    if (!pile) return;
    setError(null);
    setMode('final');
    setSupport(null);
    setPhoto(null);
    setRemovePhoto(false);
    setDate(editing?.date ?? todayIso());
    setValue(editing ? String(editing.depth_end) : '');
    setMaterialId(editing?.material?.id ?? null);
    setStone(editing?.stone_removal != null ? String(editing.stone_removal) : '');
    setMining(editing?.mining_inches != null ? String(editing.mining_inches) : '');
    setMochos(editing ? editing.mochos : null);
    setNotes(editing?.notes ?? '');
  }, [pile, editing]);

  // Un registro viejo puede tener un material que ya se desactivó: se sigue mostrando
  const materialOptions = useMemo(() => {
    const list = materials.map((m) => ({ value: m.id, label: m.name }));
    if (editing?.material && !materials.some((m) => m.id === editing.material!.id)) {
      list.push({ value: editing.material.id, label: `${editing.material.name} (inactivo)` });
    }
    return list;
  }, [materials, editing]);

  // Vista previa de la foto elegida
  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  if (!pile) return null;

  const currentPhoto = editing?.photo_url && !removePhoto ? editing.photo_url : null;

  const base = editing ? editing.depth_start : pile.current_depth;
  const num = parseNum(value);
  const depthEnd = mode === 'none' ? base : num != null ? (mode === 'delta' ? base + num : num) : null;
  const advance = depthEnd != null ? depthEnd - base : null;
  const hasSupport = !!support || (!!editing?.mochos && !!editing.support_url);
  const noAdvance = depthEnd != null && Math.round((depthEnd - base) * 100) <= 0;
  const missing = depthEnd == null
    ? 'la profundidad'
    : noAdvance
      ? (!canNoAdvance ? 'avance: la cota debe ser mayor que la anterior' : !notes.trim() ? 'la nota de por qué no hubo avance' : mochos && !hasSupport ? 'el soporte de mochos' : null)
      : !materialId ? 'el material' : mochos == null ? 'si hubo mochos' : mochos && !hasSupport ? 'el soporte de mochos' : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missing || depthEnd == null) {
      setError(`Falta ${missing}.`);
      return;
    }
    setSaving(true);
    setError(null);
    const fields = {
      material_id: materialId,
      stone_removal: parseNum(stone),
      mining_inches: parseNum(mining),
      mochos: !!mochos,
      support: mochos ? support : null,
      photo,
      remove_photo: !photo && removePhoto ? true : undefined,
      notes: notes || null,
    };
    try {
      const updated = editing
        ? await pilasService.updateProgress(editing.id, { date, depth_end: Number(depthEnd.toFixed(2)), ...fields })
        : await pilasService.addProgress(pile.id, { date, mode, value: mode === 'none' ? undefined : num!, ...fields });
      showNotification(editing ? 'Registro corregido.' : `Avance registrado en ${pile.label}.`, 'success');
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
      title={editing ? `Corregir avance · ${pile.label}` : `Registrar avance · ${pile.label}`}
      subtitle={`Profundidad actual ${fmtM(pile.current_depth)} · diseño ${fmtM(pile.target_depth)}`}
      maxWidth="max-w-2xl"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="avance-form" disabled={saving || preparingPhoto || !!missing} title={missing ? `Falta ${missing}` : ''} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Guardar
          </button>
        </div>
      }
    >
      <form id="avance-form" onSubmit={submit} autoComplete="off" className="space-y-5">
        {!editing && (
          <div className={`grid ${canNoAdvance ? 'grid-cols-3' : 'grid-cols-2'} gap-2 p-1.5 bg-slate-100 rounded-2xl`}>
            {([
              ['final', 'Profundidad total alcanzada'],
              ['delta', 'Metros excavados hoy'],
              ...(canNoAdvance ? [['none', 'Sin avance (con nota)']] : []),
            ] as [typeof mode, string][]).map(([m, label]) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`py-2.5 rounded-xl text-xs font-black transition ${mode === m ? 'bg-white text-[#004C6C] shadow-sm' : 'text-slate-500'}`}>
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Fecha de la jornada</label>
            <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
          </div>
          {mode === 'none' ? (
            <div className="space-y-1.5">
              <label className={labelClass}>Metros excavados</label>
              <p className="px-4 py-3 rounded-2xl bg-slate-100 text-sm font-bold text-slate-500">0 m · se mantiene en {fmtM(base)}</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className={labelClass}>{mode === 'final' ? 'Profundidad total (m)' : 'Metros excavados (+m)'}</label>
              <input type="number" step="0.01" min={editing ? '0' : '0.01'} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} placeholder={mode === 'final' ? `Ej. ${(base + 1).toFixed(2)}` : 'Ej. 1.20'} autoFocus required />
            </div>
          )}
          <div className="space-y-1.5">
            <label className={labelClass}>Material encontrado{noAdvance && <span className="normal-case tracking-normal font-semibold text-slate-400"> (opcional)</span>}</label>
            <CustomSelect options={materialOptions} value={materialId ?? ''} onChange={(v) => setMaterialId(v ? Number(v) : null)} placeholder="Selecciona…" searchable={materialOptions.length > 8} className={selectClass} />
          </div>
        </div>

        {depthEnd != null && mode !== 'none' && (
          <div className={`p-4 rounded-2xl border text-sm font-bold grid grid-cols-3 gap-3 ${advance != null && advance > 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : noAdvance && canNoAdvance ? 'bg-amber-50 border-amber-100 text-amber-800' : 'bg-red-50 border-red-100 text-red-700'}`}>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Profundidad anterior</p>{fmtM(base)}</div>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Profundidad total</p>{fmtM(depthEnd)}</div>
            <div><p className="text-[10px] uppercase tracking-widest opacity-70">Avance del día</p>{advance != null ? `${advance >= 0 ? '+' : ''}${advance.toFixed(2)} m` : '—'}</div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Cantidad de desembombe de piedra</label>
            <input type="number" step="0.01" min="0" inputMode="decimal" value={stone} onChange={(e) => setStone(e.target.value)} className={inputClass} placeholder="0" />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Pulgadas de minería</label>
            <input type="number" step="0.01" min="0" inputMode="decimal" value={mining} onChange={(e) => setMining(e.target.value)} className={inputClass} placeholder="0" />
          </div>
        </div>

        <div className="space-y-2">
          <label className={labelClass}>¿Hubo excavación de mochos?</label>
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl">
            {([[true, 'Sí'], [false, 'No']] as const).map(([v, label]) => (
              <button key={label} type="button" onClick={() => setMochos(v)} className={`py-2.5 rounded-xl text-xs font-black transition ${mochos === v ? (v ? 'bg-amber-500 text-white shadow-sm' : 'bg-[#004C6C] text-white shadow-sm') : 'text-slate-500 hover:bg-white/60'}`}>
                {label}
              </button>
            ))}
          </div>
          {mochos && (
            <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/60 space-y-2">
              <p className="text-xs font-black text-amber-800">Soporte de la excavación de mochos</p>
              {editing?.mochos && editing.support_url && !support && (
                <a href={editing.support_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-bold text-[#004C6C] hover:underline">
                  <FileText size={14} /> {editing.support_name || 'Soporte actual'} <span className="text-slate-400 font-semibold">(sube otro para reemplazarlo)</span>
                </a>
              )}
              {support ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-amber-100 text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-2 truncate"><FileText size={14} className="shrink-0" /> {support.name}</span>
                  <button type="button" onClick={() => setSupport(null)} className="p-1 rounded-lg text-slate-400 hover:text-red-600" title="Quitar"><X size={14} /></button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl border border-dashed border-amber-300 bg-white text-xs font-black text-amber-700 cursor-pointer hover:bg-amber-50">
                  <Paperclip size={14} /> Adjuntar foto o documento
                  <input type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; setSupport(f ? await compressImage(f) : null); }} />
                </label>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className={labelClass}>Foto de la jornada <span className="normal-case tracking-normal font-semibold text-slate-400">(opcional)</span></label>
          {photo || currentPhoto ? (
            <div className="flex items-center gap-3 p-2 rounded-2xl border border-slate-200 bg-slate-50">
              <a href={photoPreview ?? currentPhoto!} target="_blank" rel="noreferrer" className="shrink-0">
                <img src={photoPreview ?? currentPhoto!} alt="Foto de la jornada" className="h-20 w-20 rounded-xl object-cover bg-slate-200" />
              </a>
              <div className="min-w-0 flex-1 text-xs font-bold text-slate-600">
                <p className="truncate">{photo?.name ?? editing?.photo_name ?? 'Foto actual'}</p>
                <label className="inline-block mt-1 text-[#004C6C] hover:underline cursor-pointer">
                  Cambiar foto
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                </label>
              </div>
              <button type="button" onClick={() => { setPhoto(null); if (editing?.photo_url) setRemovePhoto(true); }} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" title="Quitar foto"><X size={16} /></button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-2 px-3 py-4 rounded-2xl border border-dashed border-slate-300 bg-white text-xs font-black text-slate-500 cursor-pointer hover:bg-slate-50 hover:text-[#004C6C]">
              {preparingPhoto ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />} {preparingPhoto ? 'Preparando foto…' : 'Tomar o subir foto'}
              <input type="file" accept="image/*" className="hidden" disabled={preparingPhoto} onChange={(e) => pickPhoto(e.target.files?.[0])} />
            </label>
          )}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass}>Notas{noAdvance && canNoAdvance && <span className="normal-case tracking-normal font-semibold text-amber-600"> · obligatoria: ¿por qué no hubo avance?</span>}</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${inputClass} ${noAdvance && canNoAdvance && !notes.trim() ? 'ring-2 ring-amber-300' : ''}`} placeholder={noAdvance ? 'Ej. Solo se vació el anillo del tramo 3; lluvia; sin personal…' : 'Presencia de agua, anillos vaciados, novedades de la jornada…'} required={noAdvance} />
        </div>

        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600">{error}</p>}
      </form>
    </ModalShell>
  );
}
