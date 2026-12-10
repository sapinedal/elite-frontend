import { parseMoney } from '../../../utils/money';
import type { FacturaDocumentType, FacturaPayload } from '../types';

/** Datos de una factura mientras Contabilidad la diligencia (valor como texto con separador de miles) */
export interface FacturaDraft {
  documentType: FacturaDocumentType;
  invoiceNumber: string;
  contractorId: number | null;
  supplierName: string;
  relatedDocument: string;
  amount: string;
  observation: string;
}

export const affectsAnother = (type: FacturaDocumentType) => type === 'nota_credito' || type === 'factura_reemplazo';

/** La cotización no va a cortes ni órdenes: el residente la radica como anticipo de un contrato */
export const isAnticipo = (type: FacturaDocumentType) => type === 'cotizacion';

/**
 * El indirecto no se asocia a obra: se carga sin valor y el analista contable lo registra al aprobarlo.
 * Los reembolsos siempre son indirectos: siguen el mismo flujo.
 */
export const isIndirecto = (type: FacturaDocumentType) => type === 'indirecto' || type === 'reembolso';

/** Documentos del proveedor que se asocian a una orden de compra */
export const fitsOrden = (type: FacturaDocumentType) => type === 'factura' || type === 'cuenta_cobro';

/** Valida el borrador; devuelve el mensaje de error o null */
export const draftError = (draft: FacturaDraft): string | null => {
  if (!draft.invoiceNumber.trim()) return 'Indica el número del documento.';
  if (!draft.contractorId && !draft.supplierName.trim()) return 'Indica el proveedor.';
  if (affectsAnother(draft.documentType) && !draft.relatedDocument.trim()) return 'Indica la factura que se afecta o reemplaza.';
  return null;
};

export const draftToPayload = (draft: FacturaDraft, period: string): FacturaPayload => ({
  period,
  document_type: draft.documentType,
  invoice_number: draft.invoiceNumber.trim(),
  contractor_id: draft.contractorId,
  supplier_name: draft.supplierName.trim() || null,
  related_document: affectsAnother(draft.documentType) ? draft.relatedDocument.trim() : null,
  // El valor del indirecto lo registra el analista contable al aprobarlo
  amount: isIndirecto(draft.documentType) ? null : parseMoney(draft.amount),
  observation: draft.observation.trim() || null,
});
