import api from '../../../lib/axios';
import { downloadFile } from '../../../lib/downloadFile';
import type { Axis, Material, PileDetail, PileInput, ProgressFields, Stratum, TowerDashboard, TowerOption } from '../types';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** Avance con posible soporte adjunto: se envía como multipart. */
const progressForm = (payload: Record<string, unknown>) => {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) return;
    if (value instanceof File) form.append(key, value);
    else if (typeof value === 'boolean') form.append(key, value ? '1' : '0');
    else form.append(key, value === null ? '' : String(value));
  });
  return form;
};

const base = '/v1/pilas';

export const pilasService = {
  async towers(): Promise<TowerOption[]> {
    const { data } = await api.get(`${base}/towers`);
    return data.data;
  },

  async tower(towerId: number): Promise<TowerDashboard> {
    const { data } = await api.get(`${base}/towers/${towerId}`);
    return data.data;
  },

  async version(towerId: number): Promise<string> {
    const { data } = await api.get(`${base}/towers/${towerId}/version`);
    return data.data.version;
  },

  async pile(pileId: number): Promise<PileDetail> {
    const { data } = await api.get(`${base}/piles/${pileId}`);
    return data.data;
  },

  async addProgress(pileId: number, payload: { date: string; mode: 'final' | 'delta' | 'none'; value?: number } & ProgressFields): Promise<PileDetail> {
    const { data } = await api.post(`${base}/piles/${pileId}/avances`, progressForm({ ...payload, support: payload.support ?? undefined, photo: payload.photo ?? undefined }), multipart);
    return data.data;
  },

  /** Planilla de fin de jornada: la cota de varias pilas en un solo envío */
  async addBatch(towerId: number, date: string, entries: { pile_id: number; depth_end: number; notes: string | null }[]): Promise<string> {
    const { data } = await api.post(`${base}/towers/${towerId}/avances`, { date, entries });
    return data.message;
  },

  async export(towerId: number, towerName: string, format: 'xlsx' | 'csv'): Promise<void> {
    await downloadFile(`${base}/towers/${towerId}/exportar`, { format }, `Seguimiento de pilas ${towerName}.${format}`);
  },

  async updateProgress(logId: number, payload: { date?: string; depth_end?: number } & Partial<ProgressFields>): Promise<PileDetail> {
    const { data } = await api.post(`${base}/avances/${logId}`, progressForm({ ...payload, support: payload.support ?? undefined, photo: payload.photo ?? undefined }), multipart);
    return data.data;
  },

  async materials(onlyActive = false): Promise<Material[]> {
    const { data } = await api.get(`${base}/materiales`, { params: onlyActive ? { active: 1 } : undefined });
    return data.data;
  },

  async createMaterial(payload: Partial<Material>): Promise<Material> {
    const { data } = await api.post(`${base}/materiales`, payload);
    return data.data;
  },

  async updateMaterial(id: number, payload: Partial<Material>): Promise<Material> {
    const { data } = await api.put(`${base}/materiales/${id}`, payload);
    return data.data;
  },

  async deleteMaterial(id: number): Promise<string> {
    const { data } = await api.delete(`${base}/materiales/${id}`);
    return data.message;
  },

  async deleteProgress(logId: number): Promise<PileDetail> {
    const { data } = await api.delete(`${base}/avances/${logId}`);
    return data.data;
  },

  async addSteel(pileId: number, payload: { date: string; notes: string | null }): Promise<PileDetail> {
    const { data } = await api.post(`${base}/piles/${pileId}/acero`, payload);
    return data.data;
  },

  async deleteSteel(pileId: number): Promise<PileDetail> {
    const { data } = await api.delete(`${base}/piles/${pileId}/acero`);
    return data.data;
  },

  async addPour(pileId: number, payload: Record<string, unknown>): Promise<PileDetail> {
    const { data } = await api.post(`${base}/piles/${pileId}/vaciado`, payload);
    return data.data;
  },

  async deletePour(pileId: number): Promise<PileDetail> {
    const { data } = await api.delete(`${base}/piles/${pileId}/vaciado`);
    return data.data;
  },

  async createPile(towerId: number, payload: PileInput): Promise<PileDetail> {
    const { data } = await api.post(`${base}/towers/${towerId}/pilas`, payload);
    return data.data;
  },

  async deletePile(pileId: number): Promise<string> {
    const { data } = await api.delete(`${base}/piles/${pileId}`);
    return data.message;
  },

  async updateAxes(towerId: number, axes_x: Pick<Axis, 'name' | 'pos'>[], axes_y: Pick<Axis, 'name' | 'pos'>[]): Promise<string> {
    const { data } = await api.put(`${base}/towers/${towerId}/ejes`, { axes_x, axes_y });
    return data.message;
  },

  async copyGeometry(towerId: number, sourceTowerId: number): Promise<string> {
    const { data } = await api.post(`${base}/towers/${towerId}/copiar`, { source_tower_id: sourceTowerId });
    return data.message;
  },

  async clearGeometry(towerId: number): Promise<string> {
    const { data } = await api.delete(`${base}/towers/${towerId}/geometria`);
    return data.message;
  },

  async updatePile(pileId: number, payload: Partial<PileInput>): Promise<PileDetail> {
    const { data } = await api.put(`${base}/piles/${pileId}`, payload);
    return data.data;
  },

  async applyDepths(towerId: number, target_depth: number, bell_start_depth: number): Promise<string> {
    const { data } = await api.put(`${base}/towers/${towerId}/profundidades`, { target_depth, bell_start_depth });
    return data.message;
  },

  async updateStrata(towerId: number, strata: Stratum[]): Promise<Stratum[]> {
    const { data } = await api.put(`${base}/towers/${towerId}/estratos`, { strata });
    return data.data;
  },

  async loadTemplate(towerId: number, template: string): Promise<string> {
    const { data } = await api.post(`${base}/towers/${towerId}/plantilla`, { template });
    return data.message;
  },
};
