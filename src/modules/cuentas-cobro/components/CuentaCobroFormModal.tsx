import React, { useMemo, useState } from 'react';
import { Receipt, RotateCcw, Send, Loader2, AlertCircle, Info, Plus, X } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { FileDrop } from '../../../components/ui/FileDrop';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { formatMoneyInput, parseMoney } from '../../../utils/money';
import { formatBytes, formatMaxSize } from '../../cortes/utils/format';
import { cuentaCobroService, getApiErrorMessage } from '../services/cuentaCobroService';
import { AttachmentsInput } from '../../../components/ui/AttachmentsInput';
import { useContractorContracts } from '../../contratacion/hooks/useContractorContracts';
import type { CuentaCobro, CuentaCobroCatalogs, CuentaCobroPayload, CuentaCobroTipo } from '../types';

const GENERAL = 'general' as const;

interface CuentaCobroFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: CuentaCobroPayload, id?: number) => Promise<CuentaCobro>;
  catalogs: CuentaCobroCatalogs | null;
  /** Cuenta devuelta que se corrige y reenvía; null para radicar una nueva */
  cuenta: CuentaCobro | null;
  /** Se creó un tipo desde el formulario: recargar los catálogos */
  onTipoCreated?: (tipo: CuentaCobroTipo) => void;
}

/**
 * Radicación de la cuenta de cobro: tipo, proyecto, frente (o General / Indirectos), proveedor, contrato opcional,
 * valor, la cuenta de cobro y sus adjuntos. El frente define el flujo: las indirectas (sin frente o con un frente
 * indirecto) van Director de Obra -> Gerencia -> Contabilidad y siempre llevan anexo; las directas siguen el ERP.
 */
export const CuentaCobroFormModal: React.FC<CuentaCobroFormModalProps> = ({ isOpen, ...props }) => (
  // Se monta en cada apertura (`key`), así el formulario arranca limpio
  isOpen ? <FormContent key={props.cuenta?.id ?? 'new'} {...props} /> : null
);

const FormContent: React.FC<Omit<CuentaCobroFormModalProps, 'isOpen'>> = ({ onClose, onSave, catalogs, cuenta, onTipoCreated }) => {
  const [tipoId, setTipoId] = useState<number | null>(cuenta?.tipo_id ?? null);
  // Tipos creados aquí mientras los catálogos se recargan
  const [createdTipos, setCreatedTipos] = useState<CuentaCobroTipo[]>([]);
  const [newTipoOpen, setNewTipoOpen] = useState(false);
  const [newTipo, setNewTipo] = useState({ name: '', requires_attachment: false, attachment_hint: '' });
  const [savingTipo, setSavingTipo] = useState(false);
  const [tipoError, setTipoError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<number | null>(cuenta?.project_id ?? null);
  // GENERAL = General / Indirectos (sin frente); null = aún no se elige
  const [frente, setFrente] = useState<number | typeof GENERAL | null>(cuenta ? cuenta.tower_id ?? GENERAL : null);
  const [contractId, setContractId] = useState<number | null>(cuenta?.contract_id ?? null);
  const [contractorId, setContractorId] = useState<number | null>(cuenta?.contractor_id ?? null);
  const [documentNumber, setDocumentNumber] = useState(cuenta?.document_number ?? '');
  const [amount, setAmount] = useState(cuenta ? formatMoneyInput(String(cuenta.amount)) : '');
  const [description, setDescription] = useState(cuenta?.description ?? '');
  const [comment, setComment] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isResubmit = cuenta !== null;
  const maxMb = catalogs?.max_upload_mb ?? 100;
  const tipos = useMemo(() => [
    ...(catalogs?.tipos ?? []),
    ...createdTipos.filter((c) => !(catalogs?.tipos ?? []).some((t) => t.id === c.id)),
  ], [catalogs, createdTipos]);
  const tipo = tipos.find((t) => t.id === tipoId) ?? null;

  const handleCreateTipo = async () => {
    const name = newTipo.name.trim();
    if (!name) return setTipoError('Escribe el nombre del tipo.');
    setSavingTipo(true);
    setTipoError(null);
    try {
      const created = await cuentaCobroService.saveTipo({
        name,
        description: null,
        requires_attachment: newTipo.requires_attachment,
        attachment_hint: newTipo.requires_attachment ? newTipo.attachment_hint.trim() || null : null,
        is_active: true,
      });
      setCreatedTipos((current) => [...current, created]);
      setTipoId(created.id);
      setNewTipo({ name: '', requires_attachment: false, attachment_hint: '' });
      setNewTipoOpen(false);
      onTipoCreated?.(created);
    } catch (err) {
      setTipoError(getApiErrorMessage(err, 'Error al crear el tipo.'));
    } finally {
      setSavingTipo(false);
    }
  };
  const existingAttachments = cuenta?.adjuntos?.length ?? 0;

  const project = (catalogs?.projects ?? []).find((p) => p.id === projectId) ?? null;
  const towerId = typeof frente === 'number' ? frente : null;
  const tower = project?.towers.find((t) => t.id === towerId) ?? null;
  // Sin frente o con un frente indirecto: Director de Obra -> Gerencia -> Contabilidad, con anexo obligatorio
  const isIndirect = frente === GENERAL || !!tower?.is_indirect;
  const attachmentRequired = (frente !== null && isIndirect) || !!tipo?.requires_attachment;

  const frenteOptions = useMemo(() => [
    { value: GENERAL, label: 'General / Indirectos', sublabel: 'Sin frente · va directo a Contabilidad' },
    ...(project?.towers ?? []).map((t) => ({ value: t.id, label: t.name, sublabel: t.is_indirect ? 'Indirecto · va directo a Contabilidad' : 'Directo · cargue y liquidación ERP' })),
  ], [project]);

  // Contratos del proveedor elegido en el proyecto elegido (los filtra el backend). Al corregir una cuenta devuelta
  // se conserva su contrato aunque todavía no tenga proveedor asignado.
  const { contracts: contractorContracts, loading: loadingContracts, error: contractsError } =
    useContractorContracts(projectId ? contractorId : null, projectId);
  const contractOptions = useMemo(() => {
    const options = contractorContracts.map((c) => ({ value: c.id, label: c.contract_code, sublabel: [c.tower, c.object].filter(Boolean).join(' · ') }));
    const current = catalogs?.contracts.find((c) => c.id === cuenta?.contract_id);
    return current && current.project_id === projectId && contractorId === cuenta?.contractor_id && !options.some((o) => o.value === current.id)
      ? [{ value: current.id, label: current.contract_code, sublabel: current.contractor_name }, ...options]
      : options;
  }, [contractorContracts, catalogs, cuenta, projectId, contractorId]);

  const contractPlaceholder = !projectId
    ? 'Primero elige el proyecto'
    : !contractorId
      ? 'Primero elige el proveedor'
      : loadingContracts
        ? 'Cargando contratos...'
        : contractOptions.length ? 'Sin contrato' : 'El proveedor no tiene contratos en este proyecto';

  const selectFile = (selected: File) => {
    if (selected.size > maxMb * 1024 * 1024) {
      setError(`El archivo pesa ${formatBytes(selected.size)} y supera el máximo de ${formatMaxSize(maxMb)}.`);
      return;
    }
    setError(null);
    setFile(selected);
  };

  const handleSubmit = async () => {
    if (!tipoId) return setError('Elige el tipo de cuenta de cobro.');
    if (!projectId) return setError('Elige el proyecto.');
    if (frente === null) return setError('Elige el frente o General / Indirectos.');
    if (!contractorId) return setError('Elige el proveedor.');
    if (!documentNumber.trim()) return setError('Indica el número de la cuenta de cobro.');
    if (!parseMoney(amount)) return setError('Indica el valor.');
    if (!isResubmit && !file) return setError('Adjunta la cuenta de cobro.');
    if (isIndirect && existingAttachments + attachments.length === 0) {
      return setError('Las cuentas de cobro de General / Indirectos requieren el archivo anexo.');
    }
    if (tipo?.requires_attachment && existingAttachments + attachments.length === 0) {
      return setError(`Las cuentas de cobro de ${tipo.name} requieren adjunto${tipo.attachment_hint ? `: ${tipo.attachment_hint}` : ''}.`);
    }

    setSubmitting(true);
    setError(null);
    try {
      let token: string | null = null;
      if (file) {
        setProgress('Subiendo la cuenta de cobro...');
        token = await cuentaCobroService.uploadFile(file);
      }
      const attachmentTokens: string[] = [];
      for (const [i, attachment] of attachments.entries()) {
        setProgress(`Subiendo adjunto ${i + 1} de ${attachments.length}...`);
        attachmentTokens.push(await cuentaCobroService.uploadFile(attachment));
      }
      setProgress('Guardando...');
      await onSave({
        tipo_id: tipoId,
        project_id: projectId,
        tower_id: towerId,
        contract_id: contractId,
        contractor_id: contractorId,
        document_number: documentNumber.trim(),
        amount: parseMoney(amount) ?? 0,
        description: description.trim() || null,
        upload_token: token,
        attachment_tokens: attachmentTokens,
        comment: comment.trim() || null,
      }, cuenta?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : getApiErrorMessage(err, 'Error al radicar la cuenta de cobro.'));
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  };

  const lastReturn = cuenta?.history?.find((h) => h.action === 'devuelto' || h.action === 'contabilidad_devuelta');

  return (
    <ModalShell
      isOpen
      onClose={() => !submitting && onClose()}
      icon={isResubmit ? <RotateCcw size={24} /> : <Receipt size={24} />}
      title={isResubmit ? 'Corregir y reenviar cuenta de cobro' : 'Radicar cuenta de cobro'}
      subtitle={isResubmit ? cuenta.code : 'Director de Obra · Gerencia · Contabilidad'}
      footer={
        <button type="button" onClick={handleSubmit} disabled={submitting}
          className="w-full px-6 py-3.5 bg-[#004C6C] hover:bg-[#003a53] text-white rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-60">
          {submitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          {progress ?? (isResubmit ? 'Reenviar al Director de Obra' : 'Radicar y notificar al Director de Obra')}
        </button>
      }
    >
      {error && (
        <div className="p-3 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" /> <span className="whitespace-pre-line">{error}</span>
        </div>
      )}
      {lastReturn && (
        <div className="p-4 bg-orange-50 border border-orange-100 rounded-2xl text-xs text-orange-700">
          <p className="font-black uppercase tracking-widest text-[10px] mb-1">Devuelta por {lastReturn.stage_label} · {lastReturn.user}</p>
          <p className="font-bold whitespace-pre-line">{lastReturn.comment}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <CustomSelect
            pyClass="py-3.5"
            label="Tipo de cuenta de cobro *"
            placeholder="Selecciona el tipo"
            disabled={submitting}
            options={tipos.map((t) => ({ value: t.id, label: t.name, sublabel: t.requires_attachment ? 'Requiere adjunto' : undefined }))}
            value={tipoId}
            onChange={(v) => setTipoId(Number(v))}
          />
          {catalogs?.can_create_tipo && !newTipoOpen && (
            <button type="button" onClick={() => { setNewTipoOpen(true); setTipoError(null); }} disabled={submitting}
              className="mt-1.5 ml-1 flex items-center gap-1 text-xs font-bold text-[#EE9D4C] hover:text-[#d9822f] disabled:opacity-60">
              <Plus size={14} /> Crear tipo nuevo
            </button>
          )}
        </div>
        <CustomSelect
          pyClass="py-3.5"
          label="Proyecto *"
          placeholder="Selecciona el proyecto"
          disabled={submitting}
          options={(catalogs?.projects ?? []).map((p) => ({ value: p.id, label: p.name }))}
          value={projectId}
          onChange={(v) => {
            const id = Number(v);
            // Otro proyecto: el frente y el contrato elegidos ya no aplican
            if (id !== projectId) { setFrente(null); setContractId(null); }
            setProjectId(id);
          }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <CustomSelect
          pyClass="py-3.5"
          label="Frente *"
          placeholder={projectId ? 'Selecciona el frente o General / Indirectos' : 'Primero elige el proyecto'}
          disabled={submitting || !projectId}
          options={frenteOptions}
          value={frente}
          onChange={(v) => setFrente(v === GENERAL ? GENERAL : Number(v))}
        />
        {frente !== null && (
          <div className="md:mt-6 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
            <p className="font-black text-[10px] uppercase tracking-widest text-[#004C6C] mb-1">
              {isIndirect ? 'Flujo General / Indirectos' : 'Flujo de frente directo'}
            </p>
            <p className="font-bold">
              {isIndirect
                ? 'Director de Obra → Gerencia → Contabilidad → Cuadro de pagos. Requiere la cuenta de cobro y el archivo anexo.'
                : 'Director de Obra → Gerencia → Cargue ERP → Factura → Liquidación ERP → Contabilidad.'}
            </p>
          </div>
        )}
      </div>

      {newTipoOpen && (
        <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-[#004C6C] uppercase tracking-widest">Nuevo tipo de cuenta de cobro</p>
            <button type="button" onClick={() => setNewTipoOpen(false)} disabled={savingTipo} className="p-1 rounded-lg text-slate-400 hover:bg-white" title="Cancelar">
              <X size={16} />
            </button>
          </div>
          {tipoError && <p className="text-xs font-bold text-red-600">{tipoError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Nombre *</label>
              <input className={inputClass} value={newTipo.name} maxLength={150} disabled={savingTipo} autoFocus
                placeholder="Ej. Gestión ambiental"
                onChange={(e) => setNewTipo((t) => ({ ...t, name: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateTipo(); } }} />
            </div>
            {newTipo.requires_attachment && (
              <div>
                <label className={labelClass}>Qué adjuntar</label>
                <input className={inputClass} value={newTipo.attachment_hint} maxLength={255} disabled={savingTipo}
                  placeholder="Ej. Informe SST y planilla de seguridad social"
                  onChange={(e) => setNewTipo((t) => ({ ...t, attachment_hint: e.target.value }))} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
              <input type="checkbox" checked={newTipo.requires_attachment} disabled={savingTipo}
                onChange={(e) => setNewTipo((t) => ({ ...t, requires_attachment: e.target.checked }))} />
              Exige adjuntos además de la cuenta de cobro
            </label>
            <button type="button" onClick={handleCreateTipo} disabled={savingTipo || !newTipo.name.trim()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#004C6C] hover:bg-[#003a53] text-white text-xs font-bold disabled:opacity-60">
              {savingTipo ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Crear y seleccionar
            </button>
          </div>
        </div>
      )}

      {tipo?.requires_attachment && (
        <p className="flex items-start gap-2 text-xs font-bold text-[#004C6C] bg-blue-50 rounded-2xl p-3">
          <Info size={15} className="shrink-0 mt-0.5" />
          {tipo.name} requiere adjunto{tipo.attachment_hint ? `: ${tipo.attachment_hint}` : ''}.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CustomSelect
          pyClass="py-3.5"
          label="Proveedor *"
          placeholder="Selecciona el proveedor"
          disabled={submitting}
          options={(catalogs?.contractors ?? []).map((c) => ({ value: c.id, label: c.name, sublabel: c.nit ? `NIT ${c.nit}` : undefined }))}
          value={contractorId}
          onChange={(v) => {
            const id = Number(v);
            // Otro proveedor: el contrato elegido ya no aplica
            if (id !== contractorId) setContractId(null);
            setContractorId(id);
          }}
        />
        <CustomSelect
          pyClass="py-3.5"
          label="Contrato (opcional)"
          placeholder={contractPlaceholder}
          disabled={submitting || !projectId || !contractorId || loadingContracts || contractOptions.length === 0}
          clearable
          onClear={() => setContractId(null)}
          options={contractOptions}
          value={contractId}
          onChange={(v) => setContractId(Number(v))}
        />
      </div>
      {contractsError && <p className="text-[11px] font-bold text-red-500 -mt-3 ml-1">{contractsError}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={labelClass}>N.º cuenta de cobro *</label>
          <input disabled={submitting} className={inputClass} placeholder="Ej: C-C 12"
            value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label className={labelClass}>Valor *</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">$</span>
            <input disabled={submitting} inputMode="numeric" className={`${inputClass} pl-8`} placeholder="0"
              value={amount} onChange={(e) => setAmount(formatMoneyInput(e.target.value))} />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className={labelClass}>Concepto</label>
        <textarea rows={2} disabled={submitting} className={`${inputClass} resize-none`} placeholder="Ej: servicio SST de octubre"
          value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      <div className="space-y-2">
        <label className={labelClass}>Cuenta de cobro {isResubmit ? '(opcional: deja vacío para conservar la actual)' : '*'}</label>
        <FileDrop file={file} onSelect={selectFile} disabled={submitting}
          hint={isResubmit ? `Actual: ${cuenta.file_name}. Arrastra otra para reemplazarla` : 'Arrastra la cuenta de cobro o haz clic'} />
      </div>

      <div className="space-y-2">
        <label className={labelClass}>
          {isIndirect && frente !== null ? 'Archivo anexo' : 'Adjuntos'} {attachmentRequired ? '*' : '(opcional)'}
          {existingAttachments > 0 && ` · ya tiene ${existingAttachments}`}
        </label>
        <AttachmentsInput files={attachments} onChange={setAttachments} maxMb={maxMb} onError={setError} disabled={submitting}
          hint={tipo?.attachment_hint ? `${tipo.attachment_hint} (arrastra, haz clic o pega)` : 'Arrastra los soportes, haz clic o pega capturas'} />
      </div>

      <div className="space-y-2">
        <label className={labelClass}>{isResubmit ? 'Ajustes realizados' : 'Comentario para los aprobadores'}</label>
        <textarea rows={2} disabled={submitting} className={`${inputClass} resize-none`} placeholder="Opcional"
          value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
    </ModalShell>
  );
};
