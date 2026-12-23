import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { PileSummary, Stratum } from '../types';
import { STATUS_META, byPileNumber, fmtDate, fmtM } from '../constants';

interface Props {
  piles: PileSummary[];
  strata: Stratum[];
  towerName: string;
  onSelect: (pile: PileSummary) => void;
}

/** Pila dibujada a escala: estratos del estudio al fondo, contorno de diseño y lo excavado con el color de su estado. */
function MiniProfile({ pile, strata }: { pile: PileSummary; strata: Stratum[] }) {
  const H = 220;
  const max = Math.max(pile.target_depth, pile.current_depth, 1);
  const y = (d: number) => (Math.min(d, max) / max) * H;
  const shaft = 22;
  const bell = Math.min(44, shaft * ((pile.bell_d ?? pile.shaft_d) / pile.shaft_d));
  const half = (d: number) => {
    if (d <= pile.bell_start_depth) return shaft;
    const t = Math.min(1, (d - pile.bell_start_depth) / Math.max(0.01, pile.target_depth - pile.bell_start_depth));
    return shaft + (bell - shaft) * t;
  };
  const shape = (to: number) => {
    const mid = Math.min(to, pile.bell_start_depth);
    return `M ${60 - shaft} 0 V ${y(mid)} L ${60 - half(to)} ${y(to)} H ${60 + half(to)} L ${60 + shaft} ${y(mid)} V 0 Z`;
  };

  return (
    <svg viewBox={`0 -2 120 ${H + 4}`} className="h-56 w-full" role="img" aria-label={`${pile.label}: ${fmtM(pile.current_depth)} de ${fmtM(pile.target_depth)}`}>
      {strata.map((s, i) => (
        <rect key={s.id ?? i} x={0} width={120} y={y(s.depth_start)} height={Math.max(0, y(s.depth_end) - y(s.depth_start))} fill={s.color ?? '#cbd5e1'} opacity={0.35}>
          <title>{`${s.name}: ${s.depth_start}–${s.depth_end} m`}</title>
        </rect>
      ))}
      <path d={shape(pile.target_depth)} fill="#ffffff" stroke="#94a3b8" strokeDasharray="4 3" />
      {pile.current_depth > 0 && <path d={shape(pile.current_depth)} fill={STATUS_META[pile.status].color} opacity={0.9} />}
    </svg>
  );
}

/** Galería en gran formato de las pilas en ejecución, con pantalla completa para el televisor o la tableta de la obra. */
export function PilasEjecucion({ piles, strata, towerName, onSelect }: Props) {
  const [mode, setMode] = useState<'active' | 'progress'>('active');
  const [full, setFull] = useState(false);

  const active = useMemo(() => piles.filter((p) => p.status === 'digging' || p.status === 'campana').sort(byPileNumber), [piles]);
  const withProgress = useMemo(() => piles.filter((p) => p.current_depth > 0 && p.status !== 'poured').sort(byPileNumber), [piles]);
  const shown = mode === 'active' ? active : withProgress;

  // Escape sale de la pantalla completa del navegador: la vista ampliada se cierra con ella
  useEffect(() => {
    if (!full) return;
    const onChange = () => { if (!document.fullscreenElement) setFull(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [full]);

  const open = () => {
    setFull(true);
    // Si el navegador no lo permite, la vista igual ocupa toda la ventana
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const pill = (on: boolean) => `px-3 py-2 rounded-xl text-xs font-black border ${on ? 'bg-[#004C6C] text-white border-[#004C6C]' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'}`;

  const content = (
    <div className={full ? 'fixed inset-0 z-100 bg-slate-100 overflow-auto p-4 md:p-8' : 'bg-white rounded-[32px] border border-slate-100 shadow-sm p-5'}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className={`font-black text-[#004C6C] ${full ? 'text-2xl' : 'text-base'}`}>Pilas en ejecución · {towerName}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode('active')} className={pill(mode === 'active')}>Solo activas · {active.length}</button>
          <button type="button" onClick={() => setMode('progress')} className={pill(mode === 'progress')}>Con avance · {withProgress.length}</button>
          <button type="button" onClick={() => (full ? setFull(false) : open())} className="px-3 py-2 rounded-xl text-xs font-black bg-[#EE9D4C] hover:bg-[#e08a35] text-white flex items-center gap-1.5">
            {full ? <><Minimize2 size={14} /> Salir</> : <><Maximize2 size={14} /> Pantalla completa</>}
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm font-bold text-slate-400">{mode === 'active' ? 'No hay pilas en excavación en este momento.' : 'Ninguna pila tiene avance por vaciar.'}</p>
      ) : (
        <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${full ? 'xl:grid-cols-4 2xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
          {shown.map((p) => (
            <button key={p.id} type="button" onClick={() => { setFull(false); onSelect(p); }} className="text-left bg-white rounded-3xl border border-slate-200 p-4 hover:border-[#004C6C] transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="text-2xl font-black text-[#004C6C] leading-none">{p.number ?? p.code}<span className="block mt-1 text-xs font-bold text-slate-400">{p.code} · {p.type}</span></p>
                <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap ${STATUS_META[p.status].bg} ${STATUS_META[p.status].text}`}>{STATUS_META[p.status].label}</span>
              </div>
              <div className="my-3 rounded-2xl overflow-hidden bg-slate-50"><MiniProfile pile={p} strata={strata} /></div>
              <div className="flex items-end justify-between">
                <p className="text-3xl font-black font-mono text-slate-700 leading-none">{fmtM(p.current_depth)}</p>
                <p className="text-xl font-black" style={{ color: STATUS_META[p.status].color }}>{Math.round(p.progress_pct)}%</p>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-semibold text-slate-500">
                <div><dt className="inline">Faltan </dt><dd className="inline font-black text-slate-700">{fmtM(p.remaining_depth)}</dd></div>
                <div><dt className="inline">Hoy </dt><dd className="inline font-black text-emerald-600">+{fmtM(p.today_advance)}</dd></div>
                <div><dt className="inline">Rend. </dt><dd className="inline font-black text-slate-700">{fmtM(p.avg_m_per_day)}/día</dd></div>
                <div><dt className="inline">Fin </dt><dd className="inline font-black text-slate-700">{fmtDate(p.eta_date)}</dd></div>
              </dl>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return full ? createPortal(content, document.body) : content;
}
