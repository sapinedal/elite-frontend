import api from '../../../lib/axios';
import type { Task, TaskObservation, PaginatedTasksResponse } from '../types';

export const taskService = {
  /**
   * Obtiene la lista de tareas con filtros opcionales de estado, prioridad, área, responsable o búsqueda.
   */
  getTasks: async (filters: Record<string, unknown> = {}): Promise<Task[] | PaginatedTasksResponse> => {
    const { data } = await api.get('/v1/tasks', { params: filters });
    return data;
  },

  /**
   * IDs de los usuarios que pueden ser responsables en el proyecto activo (header X-Project-Id).
   */
  getAssignableUserIds: async (): Promise<number[]> => {
    const { data } = await api.get('/v1/tasks/assignable-users');
    return data.user_ids ?? [];
  },

  /**
   * Obtiene el detalle completo de una tarea incluyendo su historial de observaciones y auditorías.
   */
  getTaskById: async (id: number): Promise<Task> => {
    const { data } = await api.get(`/v1/tasks/${id}`);
    return data;
  },

  /**
   * Registra una nueva tarea. Cualquier colaborador puede hacerlo.
   */
  createTask: async (taskData: Partial<Task>): Promise<Task> => {
    const { data } = await api.post('/v1/tasks', taskData);
    return data.task;
  },

  /**
   * Actualiza una tarea. Si es colaborador común, el backend restringirá los cambios
   * únicamente al campo 'status'. Si es editor, puede modificar cualquier campo.
   */
  updateTask: async (id: number, taskData: Partial<Task>): Promise<Task> => {
    const { data } = await api.put(`/v1/tasks/${id}`, taskData);
    return data.task;
  },

  /**
   * Elimina permanentemente una tarea. Requiere privilegios de edición.
   */
  deleteTask: async (id: number): Promise<void> => {
    await api.delete(`/v1/tasks/${id}`);
  },

  /**
   * Áreas cuyo reporte de tiempos puede descargar el usuario (según sus permisos).
   */
  getTimeReportAreas: async (): Promise<{ id: number; name: string }[]> => {
    const { data } = await api.get('/v1/tasks/time-report/options');
    return data.areas ?? [];
  },

  /**
   * Descarga el Excel de tiempos de un área: resumen por persona y detalle por tarea.
   */
  downloadTimeReport: async (params: { area_id: number; from: string; to: string; all_projects?: boolean }): Promise<void> => {
    try {
      const response = await api.get('/v1/tasks/time-report', {
        params: { ...params, all_projects: params.all_projects ? 1 : 0 },
        responseType: 'blob',
      });
      const name = /filename="?([^";]+)"?/.exec(response.headers['content-disposition'] ?? '')?.[1]
        ?? `Tiempos de tareas ${params.from} a ${params.to}.xlsx`;
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = decodeURIComponent(name);
      link.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      // Con responseType blob el error llega como Blob: se convierte a JSON para mostrar el mensaje del backend
      const data = error?.response?.data;
      if (data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await data.text());
        } catch {
          /* respuesta no JSON */
        }
      }
      throw error;
    }
  },

  /**
   * Añade un comentario de seguimiento de daily a la tarea.
   */
  addObservation: async (taskId: number, observation: string): Promise<TaskObservation> => {
    const { data } = await api.post(`/v1/tasks/${taskId}/observations`, { observation });
    return data.observation;
  }
};
