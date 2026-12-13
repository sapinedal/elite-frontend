import { useState } from 'react';
import { Copy, LayoutTemplate, Loader2, PencilRuler } from 'lucide-react';
import { CustomSelect } from '../../../../components/ui/CustomSelect';
import { useNotification } from '../../../../context/NotificationContext';
import { getErrorMessage } from '../../../../lib/apiError';
import { pilasService } from '../../services/pilasService';
import type { TowerDashboard, TowerOption } from '../../types';

interface Props {
  dashboard: TowerDashboard;
  towers: TowerOption[];
  onLoaded: () => void;
  onManual: () => void;
}

/** Torre sin pilas: se carga la planta con una plantilla, copiándola de otra torre o desde cero. */
export function GeometryStart({ dashboard, towers, onLoaded, onManual }: Props) {
  const { showNotification } = useNotification();
  const [template, setTemplate] = useState<string>(dashboard.templates[0]?.key ?? '');
  const sources = towers.filter((t) => t.id !== dashboard.tower.id && t.piles_count > 0);
  const [source, setSource] = useState<number | null>(sources[0]?.id ?? null);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    try {
      showNotification(await fn(), 'success');
      onLoaded();
    } catch (err) {
      showNotification(getErrorMessage(err, 'No se pudo cargar la geometría.'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const card = 'bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 flex flex-col gap-4';
  const btn = 'mt-auto w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest disabled:opacity-40';

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h3 className="text-lg font-black text-[#004C6C]">{dashboard.tower.name} todavía no tiene planta de cimentación</h3>
        <p className="text-sm font-semibold text-slate-500">Elige cómo cargar los ejes, las pilas y el perfil geotécnico.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={card}>
          <div className="h-12 w-12 rounded-2xl bg-blue-50 text-[#004C6C] flex items-center justify-center"><LayoutTemplate size={22} /></div>
          <div>
            <h4 className="font-black text-slate-800">Usar una plantilla</h4>
            <p className="text-xs font-semibold text-slate-500 mt-1">Geometrías ya levantadas de los planos estructurales.</p>
          </div>
          <CustomSelect options={dashboard.templates.map((t) => ({ value: t.key, label: t.label }))} value={template} onChange={(v) => setTemplate(String(v))} placeholder="Sin plantillas" disabled={!dashboard.templates.length} searchable={false} />
          <button type="button" disabled={!template || !!busy} onClick={() => run('template', () => pilasService.loadTemplate(dashboard.tower.id, template))} className={`${btn} bg-[#004C6C] text-white hover:bg-[#003850]`}>
            {busy === 'template' && <Loader2 size={15} className="animate-spin" />} Cargar plantilla
          </button>
        </div>

        <div className={card}>
          <div className="h-12 w-12 rounded-2xl bg-amber-50 text-[#EE9D4C] flex items-center justify-center"><Copy size={22} /></div>
          <div>
            <h4 className="font-black text-slate-800">Copiar de otra torre</h4>
            <p className="text-xs font-semibold text-slate-500 mt-1">Para torres iguales (p. ej. Torre 4 igual a Torre 3). Se copian ejes, pilas y estratos, sin avances; luego ajustas lo que cambie.</p>
          </div>
          <CustomSelect
            options={sources.map((t) => ({ value: t.id, label: t.name, sublabel: `${t.piles_count} pilas` }))}
            value={source}
            onChange={(v) => setSource(Number(v))}
            placeholder={sources.length ? 'Elegir torre…' : 'Ninguna torre tiene pilas'}
            disabled={!sources.length}
            searchable={sources.length > 6}
          />
          <button type="button" disabled={!source || !!busy} onClick={() => source && run('copy', () => pilasService.copyGeometry(dashboard.tower.id, source))} className={`${btn} bg-[#EE9D4C] text-white hover:bg-[#e08a35]`}>
            {busy === 'copy' && <Loader2 size={15} className="animate-spin" />} Copiar geometría
          </button>
        </div>

        <div className={card}>
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><PencilRuler size={22} /></div>
          <div>
            <h4 className="font-black text-slate-800">Crear desde cero</h4>
            <p className="text-xs font-semibold text-slate-500 mt-1">Primero registra los ejes con su posición y luego agrega las pilas una a una ubicándolas sobre los ejes.</p>
          </div>
          <button type="button" disabled={!!busy} onClick={onManual} className={`${btn} bg-white border border-slate-200 text-[#004C6C] hover:bg-slate-50`}>
            Empezar por los ejes
          </button>
        </div>
      </div>
    </div>
  );
}
