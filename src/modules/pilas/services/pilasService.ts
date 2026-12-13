import api from '../../../lib/axios';
import type { Axis, PileDetail, PileInput, Stratum, TowerDashboard, TowerOption } from '../types';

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

  async addProgress(pileId: number, payload: { date: string; mode: 'final' | 'delta'; value: number; notes?: string }): Promise<PileDetail> {
    const { data } = await api.post(`${base}/piles/${pileId}/avances`, payload);
    return data.data;
  },

  async updateProgress(logId: number, payload: { date?: string; depth_end?: number; notes?: string | null }): Promise<PileDetail> {
    const { data } = await api.put(`${base}/avances/${logId}`, payload);
    return data.data;
  },

  async deleteProgress(logId: number): Promise<PileDetail> {
    const { data } = await api.delete(`${base}/avances/${logId}`);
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
