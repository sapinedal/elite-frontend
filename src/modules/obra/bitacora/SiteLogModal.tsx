import { useState } from 'react';
import { Cloud, CloudRain, CloudRainWind, CloudSun, FileText, Loader2, NotebookPen, Paperclip, Plus, Sun, X } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { compressImage } from '../../../lib/compressImage';
import { todayIso } from '../../pilas/constants';
import { bitacoraService, type SiteLog } from './bitacoraService';

export const WEATHER = [
  { value: 'soleado', label: 'Soleado', icon: Sun },
  { value: 'parcialmente_nublado', label: 'Parcial', icon: CloudSun },
  { value: 'nublado', label: 'Nublado', icon: Cloud },
  { value: 'lluvia_ligera', label: 'Lluvia ligera', icon: CloudRain },
  { value: 'lluvia_fuerte', label: 'Lluvia fuerte', icon: CloudRainWind },
];

interface Props {
  towerId: number;
  towerName: string;
  log: SiteLog | null;
  onClose: () => void;
  /** Se llama en cada cambio guardado; close indica si ya terminó */
  onSaved: (close: boolean) => void;
}

/** Registro diario de la bitácora: clima, personal, actividades, novedades y adjuntos. */
export function SiteLogModal({ towerId, towerName, log: initial, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  // Si el registro se crea y falla una foto, queda en edición para reintentar sin duplicar el día
  const [log, setLog] = useState(initial);
  const [form, setForm] = useState({
    date: initial?.date ?? todayIso(),
    weather: initial?.weather ?? null,
    activities: initial?.activities ?? '',
    news: initial?.news ?? '',
    observations: initial?.observations ?? '',
  });
  const [people, setPeople] = useState(() => (initial?.personnel.length ? initial.personnel : [{ role: '', count: 0 }]).map((p) => ({ role: p.role, count: p.count ? String(p.count) : '' })));
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = people.reduce((sum, p) => sum + (Number(p.count) || 0), 0);
  const setPerson = (i: number, change: Partial<{ role: string; count: string }>) => setPeople((list) => list.map((p, j) => (j === i ? { ...p, ...change } : p)));

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const ready = await Promise.all(Array.from(list).map((f) => compressImage(f)));
    setFiles((current) => [...current, ...ready]);
  };

  const removeAttachment = async (id: number, name: string) => {
    if (!(await confirm({ title: 'Eliminar archivo', message: `Se eliminará «${name}» de la bitácora.`, confirmText: 'Eliminar', tone: 'danger' }))) return;
    try {
      setLog(await bitacoraService.detach(id));
      onSaved(false);
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar el archivo.'), 'error');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const personnel = people.filter((p) => p.role.trim() || p.count).map((p) => ({ role: p.role.trim(), count: Number(p.count) }));
    if (personnel.some((p) => !p.role || !Number.isInteger(p.count) || p.count < 1)) {
      setError('Completa el cargo y la cantidad de cada fila de personal, o quítala.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await bitacoraService.save(towerId, { ...form, news: form.news.trim() || null, observations: form.observations.trim() || null, personnel }, log?.id);
      setLog(saved);
      const failed: File[] = [];
      let reason = '';
      for (const file of files) {
        try {
          setLog(await bitacoraService.attach(saved.id, file));
        } catch (err) {
          failed.push(file);
          reason = getErrorMessage(err, 'No se pudo subir el archivo.');
        }
      }
      setFiles(failed);
      if (failed.length) {
        setError(`El registro quedó guardado, pero no se subió: ${failed.map((f) => f.name).join(', ')}. ${reason}`);
        onSaved(false);
      } else {
        showNotification('Bitácora guardada.', 'success');
        onSaved(true);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la bitácora.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<NotebookPen size={22} />}
      title={log ? 'Editar registro' : 'Nuevo registro diario'}
      subtitle={towerName}
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">Cancelar</button>
          <button type="submit" form="bitacora-form" disabled={saving || !form.activities.trim()} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Guardar
          </button>
        </div>
      }
    >
      <form id="bitacora-form" onSubmit={submit} autoComplete="off" className="space-y-5">
        <div className="grid sm:grid-cols-[200px_1fr] gap-4">
          <div className="space-y-1.5">
            <label htmlFor="bitacora-fecha" className={`block ${labelClass}`}>Fecha</label>
            <input id="bitacora-fecha" type="date" value={form.date} max={todayIso()} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} required />
          </div>
          <div className="space-y-1.5">
            <p className={labelClass}>Clima</p>
            <div className="flex flex-wrap gap-2">
              {WEATHER.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" aria-pressed={form.weather === value} onClick={() => setForm({ ...form, weather: form.weather === value ? null : value })} className={`flex items-center gap-1.5 px-3 py-3 rounded-2xl text-xs font-black border ${form.weather === value ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bitacora-actividades" className={`block ${labelClass}`}>Actividades del día</label>
          <textarea id="bitacora-actividades" value={form.activities} onChange={(e) => setForm({ ...form, activities: e.target.value })} rows={4} className={inputClass} placeholder="Qué se hizo hoy en obra" required />
        </div>

        <div className="space-y-2">
          <p className={labelClass}>Personal en obra · {total}</p>
          {people.map((p, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label="Cargo o cuadrilla" value={p.role} onChange={(e) => setPerson(i, { role: e.target.value })} maxLength={100} className={inputClass} placeholder="Cargo o cuadrilla (ej. Oficiales)" />
              <div className="w-28 shrink-0"><input aria-label="Cantidad" type="number" min={1} step={1} value={p.count} onChange={(e) => setPerson(i, { count: e.target.value })} className={inputClass} placeholder="Cant." /></div>
              <button type="button" title="Quitar fila" onClick={() => setPeople((list) => list.filter((_, j) => j !== i))} className="px-3 text-slate-400 hover:text-red-600"><X size={18} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setPeople((list) => [...list, { role: '', count: '' }])} className="flex items-center gap-1.5 text-xs font-black text-[#004C6C] hover:underline"><Plus size={14} /> Agregar personal</button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="bitacora-novedades" className={`block ${labelClass}`}>Novedades</label>
            <textarea id="bitacora-novedades" value={form.news} onChange={(e) => setForm({ ...form, news: e.target.value })} rows={3} className={inputClass} placeholder="Lo que gerencia debe saber" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bitacora-observaciones" className={`block ${labelClass}`}>Observaciones</label>
            <textarea id="bitacora-observaciones" value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} rows={3} className={inputClass} placeholder="Opcional" />
          </div>
        </div>

        <div className="space-y-2">
          <p className={labelClass}>Fotos y documentos</p>
          <label className="flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-slate-200 bg-white text-sm font-bold text-slate-500 hover:border-[#004C6C] cursor-pointer">
            <Paperclip size={16} /> Agregar archivos
            <input type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </label>
          <ul className="space-y-1.5">
            {log?.attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-100 text-xs font-bold text-slate-600">
                <FileText size={14} className="shrink-0" /><a href={a.url} target="_blank" rel="noreferrer" className="truncate flex-1 hover:underline">{a.name}</a>
                <button type="button" title={`Eliminar ${a.name}`} onClick={() => removeAttachment(a.id, a.name)} className="text-slate-400 hover:text-red-600"><X size={15} /></button>
              </li>
            ))}
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 text-xs font-bold text-[#004C6C]">
                <Paperclip size={14} className="shrink-0" /><span className="truncate flex-1">{f.name}</span><span className="text-slate-400">por subir</span>
                <button type="button" title={`Quitar ${f.name}`} onClick={() => setFiles((list) => list.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600"><X size={15} /></button>
              </li>
            ))}
          </ul>
        </div>
        {error && <p className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600 whitespace-pre-line">{error}</p>}
      </form>
    </ModalShell>
  );
}
