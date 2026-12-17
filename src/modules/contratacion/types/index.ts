export interface ContractTower {
  id: number;
  name: string;
  code?: string | null;
}

export interface ContractTypeOption {
  id: number;
  name: string;
  description?: string | null;
  /** Contratación exige los adjuntos de este tipo (las Órdenes de Servicio no) */
  requires_documents?: boolean;
}

export interface ContractTypePayload {
  name: string;
  description?: string | null;
  requires_documents?: boolean;
}

export interface ContractPolicy {
  id?: number;
  policy_type: string;
  policy_number?: string | null;
  insurer?: string | null;
  expires_at: string;
  days_to_expire?: number;
  alert_sent_at?: string | null;
}

export interface MissingDocument {
  key: string;
  folder: string;
  label: string;
}

export interface ContractDocument {
  id: number;
  folder: string;
  document_type: string | null;
  name: string;
  size: number;
  mime_type: string | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface Contract {
  id: number;
  project_id: number;
  tower_id: number | null;
  tower: ContractTower | null;
  contract_type_id: number | null;
  contract_type: ContractTypeOption | null;
  contract_code: string;
  consecutive: string;
  contractor_id: number | null;
  contractor: ContractorOption | null;
  contractor_name: string;
  object: string;
  signed_at: string | null;
  start_act_date: string | null;
  estimated_end_date: string | null;
  status: string;
  s3_path: string | null;
  policies: ContractPolicy[];
  /** false: el tipo de contrato no exige adjuntos (p. ej. Órdenes de Servicio) */
  documents_required: boolean;
  missing_documents: MissingDocument[];
  expiring_policies: ContractPolicy[];
  documents_count: number;
  created_at: string;
  // Solo en el detalle
  documents?: ContractDocument[];
  /** Carpetas de S3 vinculadas por tipo de documento: { legal: 'tecnica/...' } */
  folder_links?: Record<string, string>;
  created_by?: string | null;
}

export interface ContractPayload {
  tower_id: number | null;
  contract_type_id: number | null;
  contract_code: string;
  consecutive: string;
  contractor_id: number | null;
  contractor_name: string;
  object: string;
  signed_at: string | null;
  start_act_date: string | null;
  estimated_end_date: string | null;
  status: string;
  policies: ContractPolicy[];
}

/** Proveedor (ftra_contractors) */
export interface ContractorOption {
  id: number;
  name: string;
  nit: string | null;
}

/** Contrato de un proveedor, para los selectores de cortes, anticipos y cuentas de cobro */
export interface ContractorContract {
  id: number;
  project_id: number;
  tower_id: number | null;
  contractor_id: number;
  contract_code: string;
  contractor_name: string;
  object: string;
  status: string;
  project: string | null;
  tower: string | null;
}

export interface CatalogFolder {
  key: string;
  name: string;
}

export interface ContratacionCatalogs {
  towers: ContractTower[];
  contract_types: ContractTypeOption[];
  contractors: ContractorOption[];
  statuses: string[];
  policy_types: string[];
  policy_alert_days: number;
  /** Tamaño máximo por archivo y por envío (MB) */
  max_upload_mb: number;
  folders: CatalogFolder[];
  legal_documents: { key: string; label: string }[];
  required_folders: string[];
}

export interface ContratacionAlerts {
  missing_documents: {
    contract_id: number;
    contract_code: string;
    contractor_name: string;
    missing: string[];
  }[];
  expiring_policies: (ContractPolicy & {
    contract_id: number;
    contract_code: string;
    contractor_name: string;
  })[];
  policy_alert_days: number;
}

export interface ContractFilters {
  search: string;
  tower_id: string;
  contract_type_id: string;
  status: string;
  alerts_only: boolean;
}

export interface ContractPage {
  data: Contract[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

/** Carpeta del gestor documental para elegir una existente desde Contratación */
export interface S3FolderListing {
  path: string;
  root: string;
  parent: string | null;
  folders: { name: string; path: string }[];
  files_count: number;
}
