export type PileStatus = 'pending' | 'digging' | 'campana' | 'done' | 'steel' | 'poured';

export interface Axis {
  name: string;
  pos: number;
  dim: string;
}

export interface Stratum {
  id?: number;
  name: string;
  depth_start: number;
  depth_end: number;
  color: string | null;
  pattern: 'clay' | 'gravel' | 'rock' | 'sand' | null;
}

export interface PileSummary {
  id: number;
  code: string;
  /** Nombre con el que se conoce en obra (P1…P74) */
  number: string | null;
  /** Número de obra y código por ejes: «P1 · B6» */
  label: string;
  name: string;
  axis_x: string | null;
  axis_y: string | null;
  type: string | null;
  shaft_d: number;
  bell_d: number | null;
  casing_d: number | null;
  x: number;
  y: number;
  target_depth: number;
  bell_start_depth: number;
  current_depth: number;
  remaining_depth: number;
  progress_pct: number;
  status: PileStatus;
  status_label: string;
  started_at: string | null;
  steel_installed_at: string | null;
  steel_notes: string | null;
  last_date: string | null;
  working_days: number;
  avg_m_per_day: number;
  eta_days: number | null;
  eta_date: string | null;
  theoretical_volume: number;
  poured_at: string | null;
  today_advance: number;
}

export interface ProgressLog {
  id: number;
  date: string;
  depth_start: number;
  depth_end: number;
  advance: number;
  notes: string | null;
  material: { id: number; name: string; color: string | null; pattern: MaterialPatternKey | null } | null;
  /** Cantidad de desembombe de piedra */
  stone_removal: number | null;
  /** Pulgadas de minería */
  mining_inches: number | null;
  /** Hubo excavación de mochos (con soporte adjunto) */
  mochos: boolean;
  support_url: string | null;
  support_name: string | null;
  /** Foto opcional de la jornada */
  photo_url: string | null;
  photo_name: string | null;
  user: string | null;
}

/** Material (elemento del suelo) del catálogo, común a todas las torres. */
export type MaterialPatternKey = 'solid' | 'lines' | 'dots' | 'sand' | 'diagonal' | 'cross';

export interface Material {
  id: number;
  name: string;
  color: string | null;
  /** Fondo con que se dibuja en el perfil */
  pattern: MaterialPatternKey | null;
  description: string | null;
  is_active: boolean;
  sort: number;
  uses: number;
}

/** Datos de una jornada de excavación además de la cota. */
export interface ProgressFields {
  material_id: number | null;
  stone_removal: number | null;
  mining_inches: number | null;
  mochos: boolean;
  support?: File | null;
  /** Foto opcional de la jornada */
  photo?: File | null;
  /** En una corrección: quitar la foto actual */
  remove_photo?: boolean;
  notes: string | null;
}

export interface Pour {
  id: number;
  date: string;
  theoretical_volume: number | null;
  actual_volume: number | null;
  fc: string | null;
  slump: string | null;
  remision: string | null;
  supplier: string | null;
  notes: string | null;
  user: string | null;
}

export interface PileDetail extends PileSummary {
  logs: ProgressLog[];
  pour: Pour | null;
}

export interface TowerOption {
  id: number;
  name: string;
  code: string | null;
  project: { id: number; name: string; code: string } | null;
  piles_count: number;
}

export interface TowerDashboard {
  tower: { id: number; name: string; code: string | null; project: { id: number; name: string; code: string } | null };
  layout: {
    axes_x: Axis[];
    axes_y: Axis[];
    default_target_depth: number;
    default_bell_start_depth: number;
    template: string | null;
  } | null;
  strata: Stratum[];
  piles: PileSummary[];
  kpis: {
    total: number;
    target_meters: number;
    dug_meters: number;
    progress_pct: number;
    today_meters: number;
    by_status: Record<PileStatus, number>;
    active: number;
    /** Llegaron a la cota: excavadas, con acero y vaciadas */
    excavated: number;
    poured_volume: number;
  };
  templates: { key: string; label: string }[];
  statuses: Record<PileStatus, string>;
  version: string;
}

/** Datos editables de una pila en la parametrización. */
export interface PileInput {
  code: string;
  number?: string | null;
  name?: string | null;
  axis_x?: string | null;
  axis_y?: string | null;
  x: number;
  y: number;
  type?: string | null;
  shaft_d: number;
  bell_d?: number | null;
  casing_d?: number | null;
  target_depth?: number;
  bell_start_depth?: number;
}
