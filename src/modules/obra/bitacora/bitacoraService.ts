import api from '../../../lib/axios';
import { downloadFile } from '../../../lib/downloadFile';

export interface SiteLogAttachment {
  id: number;
  name: string;
  size: number;
  is_image: boolean;
  url: string;
}

export interface SiteLog {
  id: number;
  date: string;
  weather: string | null;
  weather_label: string | null;
  personnel: { role: string; count: number }[];
  personnel_total: number;
  activities: string;
  news: string | null;
  observations: string | null;
  user: string | null;
  attachments: SiteLogAttachment[];
}

export type SiteLogInput = Pick<SiteLog, 'date' | 'weather' | 'personnel' | 'activities' | 'news' | 'observations'>;

export interface SiteLogPage {
  data: SiteLog[];
  meta: { current_page: number; last_page: number; total: number };
}

export const BITACORA_BASE = '/v1/bitacora-obra';

export const bitacoraService = {
  async list(towerId: number, params: { from?: string; to?: string; page: number }): Promise<SiteLogPage> {
    const { data } = await api.get(`${BITACORA_BASE}/towers/${towerId}`, { params });
    return data;
  },
  async save(towerId: number, input: SiteLogInput, id?: number): Promise<SiteLog> {
    const { data } = id
      ? await api.put(`${BITACORA_BASE}/registros/${id}`, input)
      : await api.post(`${BITACORA_BASE}/towers/${towerId}`, input);
    return data.data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`${BITACORA_BASE}/registros/${id}`);
  },
  async attach(id: number, file: File): Promise<SiteLog> {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post(`${BITACORA_BASE}/registros/${id}/adjuntos`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
    return data.data;
  },
  async detach(attachmentId: number): Promise<SiteLog> {
    const { data } = await api.delete(`${BITACORA_BASE}/adjuntos/${attachmentId}`);
    return data.data;
  },
  async pdf(towerId: number, from: string, to: string): Promise<void> {
    await downloadFile(`${BITACORA_BASE}/towers/${towerId}/pdf`, { from, to }, `Bitacora de obra ${from} a ${to}.pdf`);
  },
};
