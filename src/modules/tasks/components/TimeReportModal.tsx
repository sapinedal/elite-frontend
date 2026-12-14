import { useEffect, useState } from 'react';
import { Download, Loader2, Timer, AlertCircle } from 'lucide-react';
import { ModalShell, inputClass, labelClass } from '../../../components/ui/ModalShell';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { taskService } from '../services/taskService';
import { getErrorMessage } from '../../../lib/apiError';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  projectName?: string;
}

const toISO = (d: Date) => d.toLocaleDateString('en-CA');

/**
 * Descarga del reporte de tiempos por área.
 * Las áreas disponibles dependen del permiso: la propia (bitacora.reporte_tiempos) o todas (bitacora.reporte_tiempos_todas).
 */
export function TimeReportModal({ isOpen, onClose, projectName }: Props) {
  const today = new Date();
  const [areas, setAreas] = useState<{ id: number; name: string }[]>([]);
  const [areaId, setAreaId] = useState<string>('');
  const [from, setFrom] = useState(toISO(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(toISO(new Date(today.getFullYear(), today.getMonth() + 1, 0)));
  const [allProjects, setAllProjects] = useState(false);
  const [loadingAreas, setLoadingAreas] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setLoadingAreas(true);
    taskService.getTimeReportAreas()
      .then(list => {
        setAreas(list);
        if (list.length === 1) setAreaId(String(list[0].id));
      })
      .catch(err => setError(getErrorMessage(err)))
      .finally(() => setLoadingAreas(false));
  }, [isOpen]);

  const handleDownload = async () => {
    if (!areaId || !from || !to) {
      setError('Selecciona el área y el periodo.');
      return;
    }
    if (from > to) {
      setError('La fecha inicial no puede ser posterior a la final.');
      return;
    }
    setError(null);
    setDownloading(true);
    try {
      await taskService.downloadTimeReport({ area_id: Number(areaId), from, to, all_projects: allProjects });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={() => !downloading && onClose()}
      icon={<Timer size={24} />}
      title="Reporte de tiempos"
      subtitle="Cantidad de tareas y tiempos por persona del área"
      maxWidth="max-w-lg"
      footer={
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading || loadingAreas || areas.length === 0}
          className="w-full px-6 py-3.5 bg-[#004C6C] hover:bg-[#003a53] text-white rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
        >
          {downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
          Descargar Excel
        </button>
      }
    >
      {error && (
        <div className="p-3 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" /> <span>{error}</span>
        </div>
      )}

      {!loadingAreas && areas.length === 0 && !error ? (
        <p className="text-sm font-bold text-slate-500">
          Tu usuario no tiene un área asignada. Pide que te asignen una para descargar el reporte.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <label className={labelClass}>Área</label>
            <CustomSelect
              options={areas.map(a => ({ value: String(a.id), label: a.name }))}
              value={areaId}
              onChange={val => setAreaId(String(val ?? ''))}
              placeholder={loadingAreas ? 'Cargando áreas...' : 'Selecciona un área'}
              disabled={loadingAreas || areas.length <= 1}
              searchable={areas.length > 6}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className={labelClass}>Desde</label>
              <input type="date" value={from} onChange={e => setFrom(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-2">
              <label className={labelClass}>Hasta</label>
              <input type="date" value={to} onChange={e => setTo(e.target.value)} className={inputClass} />
            </div>
          </div>

          <label className="flex items-center gap-3 text-sm font-bold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allProjects}
              onChange={e => setAllProjects(e.target.checked)}
              className="h-4 w-4 accent-[#004C6C]"
            />
            Incluir todos mis proyectos {!allProjects && projectName ? `(ahora: solo ${projectName})` : ''}
          </label>

          <p className="text-xs font-semibold text-slate-400 leading-relaxed">
            Incluye las tareas del área creadas o completadas en el periodo. Los tiempos salen del historial de cambios
            de estado: horas en "Por hacer", "En progreso" y "En espera", y el total desde que se creó hasta que se completó.
          </p>
        </>
      )}
    </ModalShell>
  );
}
