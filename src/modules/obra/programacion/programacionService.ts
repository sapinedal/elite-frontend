import api from '../../../lib/axios';
import { downloadFile } from '../../../lib/downloadFile';

export type ActivityStatus = 'completada' | 'no_iniciada' | 'en_meta' | 'atencion' | 'atrasada';

export interface LinkedTask {
  id: number;
  title: string;
  status: string;
  progress: number;
  responsible: string | null;
}

export interface Activity {
  id: number;
  name: string;
  chapter: string | null;
  type: 'activity' | 'milestone';
  start_date: string;
  end_date: string;
  duration: number;
  responsible: { id: number; name: string } | null;
  /** Ejecutado: promedio de las tareas o avance manual */
  progress: number;
  manual_progress: number;
  /** Programado a hoy */
  planned: number;
  status: ActivityStatus;
  status_label: string;
  notes: string | null;
  predecessor_ids: number[];
  conflicts: string[];
  tasks: LinkedTask[];
}

export interface Schedule {
  tower: { id: number; name: string };
  today: string;
  activities: Activity[];
  summary: {
    planned: number | null;
    progress: number | null;
    difference: number | null;
    status: ActivityStatus | null;
    count: number;
    by_status: Record<ActivityStatus, number>;
    today_ids: number[];
    next_milestones: { id: number; name: string; date: string }[];
  };
  chapters: { name: string | null; planned: number | null; progress: number | null; count: number }[];
}

export interface ActivityInput {
  name: string;
  chapter: string | null;
  type: Activity['type'];
  start_date: string;
  end_date: string | null;
  responsible_id: number | null;
  progress: number;
  notes: string | null;
  predecessor_ids: number[];
  task_ids: number[];
  create_task: boolean;
  shift_successors: boolean;
}

export interface ScheduleOptions {
  users: { id: number; name: string }[];
  tasks: LinkedTask[];
}

export const PROGRAMACION_BASE = '/v1/programacion';

export const STATUS_STYLE: Record<ActivityStatus, { label: string; color: string; cls: string }> = {
  completada: { label: 'Completada', color: '#0ea5e9', cls: 'bg-sky-50 text-sky-700' },
  en_meta: { label: 'En meta', color: '#10b981', cls: 'bg-emerald-50 text-emerald-700' },
  atencion: { label: 'Atención', color: '#f59e0b', cls: 'bg-amber-50 text-amber-700' },
  atrasada: { label: 'Atrasada', color: '#ef4444', cls: 'bg-red-50 text-red-700' },
  no_iniciada: { label: 'No iniciada', color: '#94a3b8', cls: 'bg-slate-100 text-slate-600' },
};

export const programacionService = {
  async get(towerId: number): Promise<Schedule> {
    const { data } = await api.get(`${PROGRAMACION_BASE}/towers/${towerId}`);
    return data.data;
  },
  async options(towerId: number): Promise<ScheduleOptions> {
    const { data } = await api.get(`${PROGRAMACION_BASE}/towers/${towerId}/opciones`);
    return data.data;
  },
  async save(towerId: number, input: ActivityInput, id?: number): Promise<Schedule> {
    const { data } = id
      ? await api.put(`${PROGRAMACION_BASE}/actividades/${id}`, input)
      : await api.post(`${PROGRAMACION_BASE}/towers/${towerId}`, input);
    return data.data;
  },
  async remove(id: number): Promise<Schedule> {
    const { data } = await api.delete(`${PROGRAMACION_BASE}/actividades/${id}`);
    return data.data;
  },
  async export(towerId: number, towerName: string, format: 'xlsx' | 'pdf'): Promise<void> {
    await downloadFile(`${PROGRAMACION_BASE}/towers/${towerId}/exportar`, { format }, `Programación de obra ${towerName}.${format}`);
  },
};
