import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Loader2, Trash2, X } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { SuggestInput } from '../../../components/ui/SuggestInput';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { useConfirm } from '../../../context/ConfirmContext';
import { useNotification } from '../../../context/NotificationContext';
import { getErrorMessage } from '../../../lib/apiError';
import { todayIso } from '../../pilas/constants';
import { programacionService, type Activity, type ActivityInput, type LinkedTask, type Schedule, type ScheduleOptions } from './programacionService';

interface Props {
  towerId: number;
  schedule: Schedule;
  activity: Activity | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (schedule: Schedule) => void;
}

/** Crear, editar o consultar una actividad o hito, con sus predecesoras y sus tareas del Kanban. */
export function ActivityModal({ towerId, schedule, activity, canEdit, onClose, onSaved }: Props) {
  const { showNotification } = useNotification();
  const confirm = useConfirm();
  const [form, setForm] = useState({
    name: activity?.name ?? '',
    chapter: activity?.chapter ?? '',
    type: activity?.type ?? ('activity' as Activity['type']),
    start_date: activity?.start_date ?? todayIso(),
    end_date: activity?.end_date ?? todayIso(),
    responsible_id: activity?.responsible?.id ?? null as number | null,
    progress: String(activity?.manual_progress ?? 0),
    notes: activity?.notes ?? '',
  });
  const [predecessors, setPredecessors] = useState<number[]>(activity?.predecessor_ids ?? []);
  const [tasks, setTasks] = useState<LinkedTask[]>(activity?.tasks ?? []);
  const [createTask, setCreateTask] = useState(false);
  const [shift, setShift] = useState(true);
  const [options, setOptions] = useState<ScheduleOptions | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canEdit) return;
    let cancelled = false;
    programacionService.options(towerId)
      .then((data) => { if (!cancelled) setOptions(data); })
      .catch((err) => { if (!cancelled) setError(getErrorMessage(err, 'No se pudieron cargar las personas y tareas.')); });
    return () => { cancelled = true; };
  }, [towerId, canEdit]);

  const milestone = form.type === 'milestone';
  const fromTasks = tasks.length > 0 || createTask;
  const taskAverage = tasks.length ? Math.round(tasks.reduce((s, t) => s + t.progress, 0) / (tasks.length + (createTask ? 1 : 0))) : 0;
  const chapters = useMemo(() => [...new Set(schedule.activities.map((a) => a.chapter).filter((c): c is string => !!c))], [schedule]);
  const hasSuccessors = !!activity && schedule.activities.some((a) => a.predecessor_ids.includes(activity.id));
  const others = schedule.activities.filter((a) => a.id !== activity?.id && !predecessors.includes(a.id));
  const available = [...(options?.tasks ?? []), ...(activity?.tasks ?? [])].filter((t) => !tasks.some((s) => s.id === t.id));
  const people = (options?.users ?? []).map((u) => ({ value: u.id, label: u.name }));
  if (activity?.responsible && !people.some((p) => p.value === activity.responsible!.id)) people.unshift({ value: activity.responsible.id, label: activity.responsible.name });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!milestone && form.end_date < form.start_date) {
      setError('La fecha de fin no puede ser anterior a la de inicio.');
      return;
    }
    setSaving(true);
    setError(null);
    const input: ActivityInput = {
      ...form,
      name: form.name.trim(),
      chapter: form.chapter.trim() || null,
      end_date: milestone ? null : form.end_date,
      progress: Math.min(100, Math.max(0, Math.round(Number(form.progress) || 0))),
      notes: form.notes.trim() || null,
      predecessor_ids: predecessors,
      task_ids: tasks.map((t) => t.id),
      create_task: createTask,
      shift_successors: hasSuccessors && shift,
    };
    try {
      const updated = await programacionService.save(towerId, input, activity?.id);
      showNotification(activity ? 'Actividad actualizada.' : 'Actividad creada.', 'success');
      onSaved(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la actividad.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!activity || !(await confirm({ title: 'Eliminar actividad', message: `Se eliminará «${activity.name}» de la programación.${activity.tasks.length ? ' Sus tareas siguen en el Kanban.' : ''}`, confirmText: 'Eliminar', tone: 'danger' }))) return;
    try {
      onSaved(await programacionService.remove(activity.id));
      showNotification('Actividad eliminada.', 'success');
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo eliminar la actividad.'), 'error');
    }
  };

  const pill = (on: boolean) => `px-4 py-3 rounded-2xl text-xs font-black border disabled:cursor-not-allowed ${on ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`;
  const chip = 'flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600';

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      icon={<CalendarRange size={22} />}
      title={activity ? activity.name : 'Nueva actividad'}
      subtitle={activity ? `Programado ${Math.round(activity.planned)}% · Ejecutado ${Math.round(activity.progress)}% · ${activity.status_label}` : schedule.tower.name}
      footer={
        <div className="flex items-center gap-3">
          {activity && canEdit && <button type="button" onClick={remove} className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold text-red-600 hover:bg-red-50"><Trash2 size={16} /> Eliminar</button>}
          <button type="button" onClick={onClose} className="ml-auto px-5 py-3 rounded-2xl text-sm font-bold text-slate-500 hover:bg-slate-100">{canEdit ? 'Cancelar' : 'Cerrar'}</button>
          {canEdit && (
            <button type="submit" form="actividad-form" disabled={saving || !form.name.trim()} className="px-6 py-3 rounded-2xl text-sm font-black bg-[#004C6C] text-white hover:bg-[#003850] disabled:opacity-50 flex items-center gap-2">
              {saving && <Loader2 size={16} className="animate-spin" />} Guardar
            </button>
          )}
        </div>
      }
    >
      <form id="actividad-form" onSubmit={submit} autoComplete="off">
        <fieldset disabled={!canEdit} className="space-y-5">
          <div className="flex gap-2">
            <button type="button" aria-pressed={!milestone} onClick={() => setForm({ ...form, type: 'activity' })} className={pill(!milestone)}>Actividad</button>
            <button type="button" aria-pressed={milestone} onClick={() => setForm({ ...form, type: 'milestone' })} className={pill(milestone)}>Hito</button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="act-nombre" className={`block ${labelClass}`}>Nombre</label>
              <input id="act-nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={255} className={inputClass} placeholder="Ej. Excavación de pilas" required />
            </div>
            <div className="space-y-1.5">
              <p className={labelClass}>Capítulo o especialidad</p>
              <SuggestInput value={form.chapter} onChange={(v: string) => setForm((f) => ({ ...f, chapter: v }))} suggestions={chapters} className={inputClass} disabled={!canEdit} placeholder="Ej. Fundaciones" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="act-inicio" className={`block ${labelClass}`}>{milestone ? 'Fecha' : 'Inicio'}</label>
              <input id="act-inicio" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value, end_date: form.end_date < e.target.value ? e.target.value : form.end_date })} className={inputClass} required />
            </div>
            {!milestone && (
              <div className="space-y-1.5">
                <label htmlFor="act-fin" className={`block ${labelClass}`}>Fin</label>
                <input id="act-fin" type="date" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className={inputClass} required />
              </div>
            )}
            <CustomSelect label="Responsable" options={people} value={form.responsible_id} onChange={(v) => setForm({ ...form, responsible_id: v ? Number(v) : null })} clearable onClear={() => setForm({ ...form, responsible_id: null })} placeholder={canEdit ? 'Selecciona…' : 'Sin responsable'} disabled={!canEdit} />
            <div className="space-y-1.5">
              <label htmlFor="act-avance" className={`block ${labelClass}`}>Avance ejecutado (%)</label>
              <input id="act-avance" type="number" min={0} max={100} step={1} value={fromTasks ? taskAverage : form.progress} disabled={fromTasks || !canEdit} onChange={(e) => setForm({ ...form, progress: e.target.value })} className={inputClass} />
              {fromTasks && <p className="ml-1 text-[11px] font-semibold text-slate-400">Se calcula con el avance de sus tareas.</p>}
            </div>
          </div>

          <div className="space-y-2">
            <p className={labelClass}>Tareas del Kanban</p>
            {tasks.map((t) => (
              <div key={t.id} className={chip}>
                <span className="flex-1 truncate" title={t.title}>{t.title}</span>
                <span className="text-slate-400 whitespace-nowrap">{t.status} · {t.progress}%</span>
                {canEdit && <button type="button" title="Desvincular" onClick={() => setTasks((list) => list.filter((s) => s.id !== t.id))} className="text-slate-400 hover:text-red-600"><X size={15} /></button>}
              </div>
            ))}
            {!canEdit && !tasks.length && <p className="text-xs font-semibold text-slate-400">Sin tareas vinculadas.</p>}
            {canEdit && (
              <>
                <CustomSelect options={available.map((t) => ({ value: t.id, label: t.title, sublabel: `${t.status}${t.responsible ? ` · ${t.responsible}` : ''}` }))} value={null} onChange={(v) => { const task = available.find((t) => t.id === Number(v)); if (task) setTasks((list) => [...list, task]); }} placeholder={options ? 'Vincular una tarea existente…' : 'Cargando tareas…'} disabled={!options} />
                <button type="button" aria-pressed={createTask} onClick={() => setCreateTask(!createTask)} className={pill(createTask)}>{createTask ? 'Se creará una tarea al guardar' : 'Crear una tarea para esta actividad'}</button>
              </>
            )}
          </div>

          <div className="space-y-2">
            <p className={labelClass}>Empieza cuando terminen</p>
            <div className="flex flex-wrap gap-2">
              {predecessors.map((id) => (
                <span key={id} className={chip}>
                  {schedule.activities.find((a) => a.id === id)?.name}
                  {canEdit && <button type="button" title="Quitar predecesora" onClick={() => setPredecessors((list) => list.filter((p) => p !== id))} className="text-slate-400 hover:text-red-600"><X size={15} /></button>}
                </span>
              ))}
              {!canEdit && !predecessors.length && <p className="text-xs font-semibold text-slate-400">Sin predecesoras.</p>}
            </div>
            {canEdit && others.length > 0 && <CustomSelect options={others.map((a) => ({ value: a.id, label: a.name, sublabel: `Termina el ${a.end_date}` }))} value={null} onChange={(v) => setPredecessors((list) => [...list, Number(v)])} placeholder="Agregar predecesora…" />}
            {canEdit && hasSuccessors && <button type="button" aria-pressed={shift} onClick={() => setShift(!shift)} className={pill(shift)}>{shift ? 'Correr las sucesoras si se cruzan: sí' : 'Correr las sucesoras si se cruzan: no'}</button>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="act-notas" className={`block ${labelClass}`}>Notas</label>
            <textarea id="act-notas" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} maxLength={2000} className={inputClass} />
          </div>
        </fieldset>
        {error && <p className="mt-4 p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-bold text-red-600 whitespace-pre-line">{error}</p>}
      </form>
    </ModalShell>
  );
}
