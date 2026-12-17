import type { PileStatus } from './types';

/** Colores por estado, los mismos de la herramienta de obra. */
export const STATUS_META: Record<PileStatus, { label: string; color: string; bg: string; text: string }> = {
  pending: { label: 'Sin iniciar', color: '#94a3b8', bg: 'bg-slate-100', text: 'text-slate-600' },
  digging: { label: 'En excavación', color: '#f97316', bg: 'bg-orange-50', text: 'text-orange-600' },
  campana: { label: 'En campana', color: '#8b5cf6', bg: 'bg-violet-50', text: 'text-violet-600' },
  done: { label: 'Excavada', color: '#10b981', bg: 'bg-emerald-50', text: 'text-emerald-600' },
  steel: { label: 'Acero instalado', color: '#eab308', bg: 'bg-yellow-50', text: 'text-yellow-700' },
  poured: { label: 'Vaciada', color: '#0ea5e9', bg: 'bg-sky-50', text: 'text-sky-600' },
};

export const STATUS_ORDER: PileStatus[] = ['pending', 'digging', 'campana', 'done', 'steel', 'poured'];

/** Orden natural por número de obra (P1, P2… P74); si no tiene, por código de ejes. */
export const byPileNumber = (a: { number: string | null; code: string }, b: { number: string | null; code: string }) =>
  (a.number ?? `~${a.code}`).localeCompare(b.number ?? `~${b.code}`, 'es', { numeric: true });

export const PATTERNS = [
  { value: 'clay', label: 'Arcilla' },
  { value: 'gravel', label: 'Gravas / bolos' },
  { value: 'sand', label: 'Arena' },
  { value: 'rock', label: 'Roca' },
];

export const fmtM = (n: number | null | undefined, digits = 2) =>
  n == null ? '—' : `${n.toLocaleString('es-CO', { minimumFractionDigits: digits, maximumFractionDigits: digits })} m`;

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Torre elegida, compartida entre el tablero y la parametrización. */
export const TOWER_STORAGE_KEY = 'elite.pilas.tower';
