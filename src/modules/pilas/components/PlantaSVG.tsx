import { useMemo, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type { Axis, PileStatus, PileSummary } from '../types';
import { STATUS_META, fmtM } from '../constants';

interface Props {
  piles: PileSummary[];
  axesX: Axis[];
  axesY: Axis[];
  selectedId: number | null;
  onSelect: (pile: PileSummary) => void;
  filter: PileStatus | 'all';
}

const SCALE_X = 26.5;
const SCALE_Y = 25;
const ORIGIN_X = 75;
const ORIGIN_Y = 65;

/**
 * Planta de localización de la cimentación: ejes con sus cotas y cada pila dibujada a escala
 * (campana punteada, camisa y fuste con el color de su estado).
 */
export function PlantaSVG({ piles, axesX, axesY, selectedId, onSelect, filter }: Props) {
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<{ pile: PileSummary; x: number; y: number } | null>(null);

  const extent = useMemo(() => {
    const maxX = Math.max(0, ...axesX.map((a) => a.pos), ...piles.map((p) => p.x));
    const maxY = Math.max(0, ...axesY.map((a) => a.pos), ...piles.map((p) => p.y));
    return { maxX, maxY, width: ORIGIN_X + maxX * SCALE_X + 60, height: ORIGIN_Y + maxY * SCALE_Y + 55 };
  }, [axesX, axesY, piles]);

  const px = (x: number) => ORIGIN_X + x * SCALE_X;
  const py = (y: number) => ORIGIN_Y + y * SCALE_Y;

  return (
    <div className="relative bg-[#0b1626] rounded-3xl border border-slate-800 overflow-hidden">
      <div className="absolute top-3 right-3 z-10 flex gap-1.5">
        {[
          { icon: <Plus size={14} />, title: 'Acercar', fn: () => setZoom((z) => Math.min(3, z + 0.25)) },
          { icon: <Minus size={14} />, title: 'Alejar', fn: () => setZoom((z) => Math.max(0.6, z - 0.25)) },
          { icon: <RotateCcw size={14} />, title: 'Restablecer', fn: () => setZoom(1) },
        ].map((b) => (
          <button key={b.title} type="button" title={b.title} onClick={b.fn} className="h-8 w-8 flex items-center justify-center rounded-xl bg-slate-800/90 text-slate-200 hover:bg-slate-700 border border-slate-700">
            {b.icon}
          </button>
        ))}
      </div>

      <div className="overflow-auto max-h-[620px]" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${extent.width} ${extent.height}`}
          style={{ width: `${zoom * 100}%`, minWidth: zoom * 760 }}
          className="block select-none"
        >
          <defs>
            <pattern id="planta-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#13233a" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width={extent.width} height={extent.height} fill="url(#planta-grid)" />

          {/* Ejes en X (letras) */}
          {axesX.map((ax, i) => {
            const x = px(ax.pos);
            const next = axesX[i + 1];
            return (
              <g key={`ax-${ax.name}-${i}`}>
                <line x1={x} y1={ORIGIN_Y - 25} x2={x} y2={py(extent.maxY) + 25} stroke="#1e3a5f" strokeWidth="0.8" strokeDasharray="6 4" />
                <circle cx={x} cy={ORIGIN_Y - 25} r={9} fill="#0b1626" stroke="#38bdf8" strokeWidth="1.2" />
                <text x={x} y={ORIGIN_Y - 21.5} textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold">{ax.name}</text>
                {ax.dim && next && (
                  <text x={(x + px(next.pos)) / 2} y={ORIGIN_Y - 40} textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontFamily="monospace">{ax.dim}</text>
                )}
              </g>
            );
          })}

          {/* Ejes en Y (números) */}
          {axesY.map((ay, i) => {
            const y = py(ay.pos);
            const next = axesY[i + 1];
            return (
              <g key={`ay-${ay.name}-${i}`}>
                <line x1={ORIGIN_X - 35} y1={y} x2={px(extent.maxX) + 35} y2={y} stroke="#1e3a5f" strokeWidth="0.8" strokeDasharray="6 4" />
                <circle cx={ORIGIN_X - 35} cy={y} r={9} fill="#0b1626" stroke="#38bdf8" strokeWidth="1.2" />
                <text x={ORIGIN_X - 35} y={y + 3.5} textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold">{ay.name}</text>
                {ay.dim && next && (
                  <text x={ORIGIN_X - 55} y={(y + py(next.pos)) / 2 + 3} textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontFamily="monospace">{ay.dim}</text>
                )}
              </g>
            );
          })}

          {/* Pilas */}
          {piles.map((p) => {
            const meta = STATUS_META[p.status];
            const cx = px(p.x);
            const cy = py(p.y);
            const selected = p.id === selectedId;
            const dimmed = filter !== 'all' && p.status !== filter;
            const rShaft = (p.shaft_d / 2) * SCALE_X;
            const rBell = ((p.bell_d ?? p.shaft_d) / 2) * SCALE_X;
            const rCasing = ((p.casing_d ?? p.shaft_d) / 2) * SCALE_X;
            const poured = p.status === 'poured';

            return (
              <g
                key={p.id}
                onClick={() => onSelect(p)}
                onMouseEnter={(e) => setHover({ pile: p, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => setHover({ pile: p, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setHover(null)}
                className="cursor-pointer"
                opacity={dimmed ? 0.18 : 1}
              >
                {selected && <circle cx={cx} cy={cy} r={rBell + 6} fill="none" stroke="#EE9D4C" strokeWidth="2.2" className="animate-pulse" />}
                <circle cx={cx} cy={cy} r={rBell} fill={poured ? 'rgba(14,165,233,0.18)' : 'rgba(30,41,59,0.35)'} stroke={meta.color} strokeWidth="1" strokeDasharray="3 2" opacity={0.8} />
                <circle cx={cx} cy={cy} r={rCasing} fill="none" stroke="rgba(148,163,184,0.4)" strokeWidth="0.8" />
                <circle cx={cx} cy={cy} r={rShaft} fill={meta.color} stroke={selected ? '#EE9D4C' : '#020617'} strokeWidth={selected ? 2.5 : 1.2} />
                {poured ? (
                  <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#020617" fontSize="10" fontWeight="bold">✓</text>
                ) : (
                  <>
                    <line x1={cx - rShaft * 0.7} y1={cy} x2={cx + rShaft * 0.7} y2={cy} stroke="#020617" strokeWidth="0.8" />
                    <line x1={cx} y1={cy - rShaft * 0.7} x2={cx} y2={cy + rShaft * 0.7} stroke="#020617" strokeWidth="0.8" />
                  </>
                )}
                <text x={cx} y={cy + rBell + 10} textAnchor="middle" fill={selected ? '#EE9D4C' : '#cbd5e1'} fontSize={selected ? 10 : 8.5} fontWeight={selected ? 'bold' : 600} fontFamily="monospace">
                  {p.code}
                </text>
                {(poured || p.current_depth > 0) && (
                  <text x={cx} y={cy - rBell - 3} textAnchor="middle" fill={poured ? '#38bdf8' : p.status === 'done' ? '#34d399' : '#fb923c'} fontSize="7.5" fontWeight="bold" fontFamily="monospace">
                    {poured ? 'VACIADA' : `${p.current_depth.toFixed(1)}m`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {hover && (
        <div className="fixed z-50 pointer-events-none bg-slate-900/95 border border-slate-700 rounded-2xl px-3.5 py-2.5 text-xs text-slate-200 shadow-xl" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <p className="font-black text-white">{hover.pile.name} <span className="text-slate-400 font-bold">· {hover.pile.type}</span></p>
          <p className="font-bold mt-0.5" style={{ color: STATUS_META[hover.pile.status].color }}>{STATUS_META[hover.pile.status].label}</p>
          <p className="mt-1">Profundidad: <strong>{fmtM(hover.pile.current_depth)}</strong> / {fmtM(hover.pile.target_depth)}</p>
          <p>Avance: <strong>{hover.pile.progress_pct}%</strong></p>
          <p className="text-slate-400">Ejes {hover.pile.axis_x} / {hover.pile.axis_y} · Campana Ø{hover.pile.bell_d} m</p>
        </div>
      )}
    </div>
  );
}
