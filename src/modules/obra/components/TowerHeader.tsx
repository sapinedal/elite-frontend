import type { ReactNode } from 'react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import type { TowerOption } from '../../pilas/types';

interface Props {
  icon: ReactNode;
  title: string;
  towers: TowerOption[];
  towerId: number | null;
  onTower: (id: number) => void;
  children?: ReactNode;
}

/** Encabezado de los módulos de obra que trabajan por centro de costos (torre). */
export function TowerHeader({ icon, title, towers, towerId, onTower, children }: Props) {
  const tower = towers.find((t) => t.id === towerId);

  return (
    <div className="bg-gradient-to-r from-[#004C6C] via-[#005981] to-[#003850] p-6 md:p-8 rounded-[32px] text-white shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-6">
      <div className="flex items-center gap-4 min-w-0">
        <div className="h-14 w-14 shrink-0 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10 text-[#EE9D4C]">{icon}</div>
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">{title}</h1>
          <p className="text-xs font-bold text-white/60 uppercase tracking-widest mt-1">{tower ? `${tower.project?.name ?? ''} · ${tower.name}` : 'Por centro de costos'}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {towers.length > 0 && (
          <div className="w-60">
            <CustomSelect
              options={towers.map((t) => ({ value: t.id, label: t.name, sublabel: t.project?.name }))}
              value={towerId ?? ''}
              onChange={(v) => onTower(Number(v))}
              searchable={towers.length > 6}
              className="w-full flex items-center justify-between gap-2 bg-white text-[#004C6C] border border-white rounded-2xl px-4 py-3 text-sm font-black shadow-sm cursor-pointer"
            />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export const headerButton = 'flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-3 rounded-2xl text-sm font-bold disabled:opacity-50';
export const headerPrimary = 'flex items-center gap-2 bg-[#EE9D4C] hover:bg-[#e08a35] px-4 py-3 rounded-2xl text-sm font-black text-white';
