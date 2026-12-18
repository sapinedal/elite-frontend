import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCw } from 'lucide-react';
import type { Axis, PileStatus, PileSummary } from '../types';
import { STATUS_META, STATUS_ORDER, fmtM } from '../constants';

interface Props {
  piles: PileSummary[];
  axesX: Axis[];
  axesY: Axis[];
  selectedId: number | null;
  onSelect: (pile: PileSummary) => void;
  filter?: PileStatus | 'all';
  /** Título del encabezado de la planta */
  title?: string;
  /** Alto máximo del lienzo en px */
  maxHeight?: number;
  /** Oculta la leyenda de estados (en parametrización no aplica) */
  hideLegend?: boolean;
}

// Escala de dibujo (px por metro) y márgenes para los ejes y sus cotas
const SCALE = 26;
const PAD_LEFT = 80;
const PAD_TOP = 70;
const PAD_RIGHT = 45;
const PAD_BOTTOM = 45;

const BRAND_ORANGE = '#EE9D4C';
const ROTATION_STORAGE_KEY = 'elite.pilas.plantaRotada';

/**
 * Planta de localización de la cimentación: ejes con sus cotas y cada pila a escala (campana punteada,
 * camisa y fuste con el color de su estado). Se acerca con la rueda del mouse o los botones y se mueve arrastrando.
 */
export function PlantaSVG({ piles, axesX, axesY, selectedId, onSelect, filter = 'all', title = 'Plano de cimentación', maxHeight = 560, hideLegend }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const [hover, setHover] = useState<{ pile: PileSummary; x: number; y: number } | null>(null);

  const extent = useMemo(() => {
    const xs = [...axesX.map((a) => a.pos), ...piles.map((p) => p.x)];
    const ys = [...axesY.map((a) => a.pos), ...piles.map((p) => p.y)];
    const minX = Math.min(0, ...xs);
    const minY = Math.min(0, ...ys);
    const maxX = Math.max(1, ...xs);
    const maxY = Math.max(1, ...ys);
    return { minX, minY, maxX, maxY, width: PAD_LEFT + (maxX - minX) * SCALE + PAD_RIGHT, height: PAD_TOP + (maxY - minY) * SCALE + PAD_BOTTOM };
  }, [axesX, axesY, piles]);

  // Giro de 180°: se invierten ambas coordenadas (los textos siguen derechos y los ejes quedan arriba/izquierda)
  const [rotated, setRotated] = useState(() => localStorage.getItem(ROTATION_STORAGE_KEY) !== '0');
  const toggleRotation = () =>
    setRotated((r) => {
      localStorage.setItem(ROTATION_STORAGE_KEY, r ? '0' : '1');
      return !r;
    });

  const px = (x: number) => PAD_LEFT + (rotated ? extent.maxX - x : x - extent.minX) * SCALE;
  const py = (y: number) => PAD_TOP + (rotated ? extent.maxY - y : y - extent.minY) * SCALE;

  // Ventana visible (zoom y desplazamiento)
  const [view, setView] = useState({ x: 0, y: 0, w: extent.width, h: extent.height });
  useEffect(() => setView({ x: 0, y: 0, w: extent.width, h: extent.height }), [extent.width, extent.height]);
  const zoomPct = Math.round((extent.width / view.w) * 100);

  const zoomAt = (factor: number, cx = view.x + view.w / 2, cy = view.y + view.h / 2) => {
    setView((v) => {
      const w = Math.min(extent.width, Math.max(extent.width / 5, v.w / factor));
      const h = (w / extent.width) * extent.height;
      const x = Math.min(Math.max(cx - ((cx - v.x) * w) / v.w, 0), extent.width - w);
      const y = Math.min(Math.max(cy - ((cy - v.y) * h) / v.h, 0), extent.height - h);
      return { x, y, w, h };
    });
  };

  // La rueda acerca/aleja hacia donde está el cursor (listener no pasivo para evitar el scroll de la página)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      setView((v) => {
        const cx = v.x + ((e.clientX - rect.left) / rect.width) * v.w;
        const cy = v.y + ((e.clientY - rect.top) / rect.height) * v.h;
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        const w = Math.min(extent.width, Math.max(extent.width / 5, v.w / factor));
        const h = (w / extent.width) * extent.height;
        return {
          x: Math.min(Math.max(cx - ((cx - v.x) * w) / v.w, 0), extent.width - w),
          y: Math.min(Math.max(cy - ((cy - v.y) * h) / v.h, 0), extent.height - h),
          w,
          h,
        };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [extent.width, extent.height]);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !svgRef.current) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setHover(null);
    const rect = svgRef.current.getBoundingClientRect();
    setView((v) => ({
      ...v,
      x: Math.min(Math.max(d.vx - (dx / rect.width) * v.w, 0), extent.width - v.w),
      y: Math.min(Math.max(d.vy - (dy / rect.height) * v.h, 0), extent.height - v.h),
    }));
  };
  const endDrag = () => {
    setTimeout(() => (drag.current = null), 0);
  };

  const showTip = (e: React.MouseEvent, pile: PileSummary) => {
    if (drag.current?.moved) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover({ pile, x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const axisRange = (axes: Axis[]) => (axes.length ? `${axes[0].name} a ${axes[axes.length - 1].name}` : '—');

  return (
    <div className="bg-[#00283a] rounded-[32px] border border-[#003850] shadow-xl overflow-hidden">
      {/* Encabezado de la planta */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <p className="text-sm font-black text-white truncate">{title}</p>
          <p className="hidden md:block text-[11px] font-semibold text-white/50 truncate">
            Ejes {axisRange(axesX)} · {axisRange(axesY)} · {piles.length} pilas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!hideLegend && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {STATUS_ORDER.map((s) => (
                <span key={s} className="flex items-center gap-1.5 text-[11px] font-bold text-white/70">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[s].color, boxShadow: s === 'pending' ? undefined : `0 0 6px ${STATUS_META[s].color}` }} />
                  {STATUS_META[s].label}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-0.5 bg-white/5 border border-white/10 rounded-xl p-0.5">
            <button type="button" title="Alejar" onClick={() => zoomAt(1 / 1.3)} className="h-7 w-7 flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"><Minus size={14} /></button>
            <span className="w-11 text-center text-[11px] font-black text-white/70 tabular-nums">{zoomPct}%</span>
            <button type="button" title="Acercar" onClick={() => zoomAt(1.3)} className="h-7 w-7 flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"><Plus size={14} /></button>
            <button type="button" title="Ver toda la planta" onClick={() => setView({ x: 0, y: 0, w: extent.width, h: extent.height })} className="h-7 w-7 flex items-center justify-center rounded-lg text-white/80 hover:bg-white/10"><Maximize2 size={13} /></button>
            <button type="button" title={rotated ? 'Ver orientación original' : 'Girar planta 180°'} onClick={toggleRotation} className={`h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 ${rotated ? 'text-[#EE9D4C]' : 'text-white/80'}`}><RotateCw size={13} /></button>
          </div>
        </div>
      </div>

      {/* Lienzo */}
      <div ref={wrapRef} className="relative bg-gradient-to-br from-[#002233] via-[#003048] to-[#001f2e]" onMouseLeave={() => setHover(null)}>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          className={`block w-full select-none touch-none ${drag.current?.moved ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ aspectRatio: `${extent.width} / ${extent.height}`, maxHeight }}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          <defs>
            <pattern id="pl-grid" width={SCALE} height={SCALE} patternUnits="userSpaceOnUse">
              <path d={`M ${SCALE} 0 L 0 0 0 ${SCALE}`} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.8" />
            </pattern>
            {STATUS_ORDER.filter((s) => s !== 'pending').map((s) => (
              <filter key={s} id={`pl-glow-${s}`} x="-80%" y="-80%" width="260%" height="260%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.2" floodColor={STATUS_META[s].color} floodOpacity="0.85" />
              </filter>
            ))}
            <filter id="pl-glow-selected" x="-80%" y="-80%" width="260%" height="260%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={BRAND_ORANGE} floodOpacity="0.95" />
            </filter>
          </defs>

          <rect x={0} y={0} width={extent.width} height={extent.height} fill="url(#pl-grid)" />

          {/* Ejes en X (letras) */}
          {axesX.map((ax, i) => {
            const x = px(ax.pos);
            const next = axesX[i + 1];
            return (
              <g key={`ax-${ax.name}-${i}`}>
                <line x1={x} y1={PAD_TOP - 30} x2={x} y2={extent.height - 12} stroke={BRAND_ORANGE} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="8 5" />
                {ax.dim && next && (
                  <>
                    <line x1={x} x2={px(next.pos)} y1={PAD_TOP - 52} y2={PAD_TOP - 52} stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
                    <text x={(x + px(next.pos)) / 2} y={PAD_TOP - 56} textAnchor="middle" fill={BRAND_ORANGE} fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">{ax.dim}</text>
                  </>
                )}
                <circle cx={x} cy={PAD_TOP - 30} r={10} fill="#004C6C" stroke={BRAND_ORANGE} strokeWidth="1.4" />
                <text x={x} y={PAD_TOP - 26.5} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">{ax.name}</text>
              </g>
            );
          })}

          {/* Ejes en Y (números) */}
          {axesY.map((ay, i) => {
            const y = py(ay.pos);
            const next = axesY[i + 1];
            return (
              <g key={`ay-${ay.name}-${i}`}>
                <line x1={PAD_LEFT - 30} y1={y} x2={extent.width - 12} y2={y} stroke={BRAND_ORANGE} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="8 5" />
                {ay.dim && next && (
                  <>
                    <line x1={PAD_LEFT - 58} x2={PAD_LEFT - 58} y1={y} y2={py(next.pos)} stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
                    <text x={PAD_LEFT - 62} y={(y + py(next.pos)) / 2 + 3} textAnchor="end" fill={BRAND_ORANGE} fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="600">{ay.dim}</text>
                  </>
                )}
                <circle cx={PAD_LEFT - 30} cy={y} r={10} fill="#004C6C" stroke={BRAND_ORANGE} strokeWidth="1.4" />
                <text x={PAD_LEFT - 30} y={y + 3.5} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800">{ay.name}</text>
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
            const rShaft = (p.shaft_d / 2) * SCALE;
            const rBell = ((p.bell_d ?? p.shaft_d) / 2) * SCALE;
            const rCasing = ((p.casing_d ?? p.shaft_d) / 2) * SCALE;
            const poured = p.status === 'poured';
            const glow = selected ? 'url(#pl-glow-selected)' : p.status !== 'pending' ? `url(#pl-glow-${p.status})` : undefined;

            return (
              <g
                key={p.id}
                onClick={() => !drag.current?.moved && onSelect(p)}
                onMouseEnter={(e) => showTip(e, p)}
                onMouseMove={(e) => showTip(e, p)}
                onMouseLeave={() => setHover(null)}
                className="cursor-pointer [&:hover_.fuste]:brightness-125"
                opacity={dimmed ? 0.15 : 1}
              >
                {selected && (
                  <circle cx={cx} cy={cy} r={rBell + 4} fill="none" stroke={BRAND_ORANGE} strokeWidth="2">
                    <animate attributeName="r" values={`${rBell + 3};${rBell + 15};${rBell + 3}`} dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.9;0;0" dur="2s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx={cx} cy={cy} r={rBell} fill={poured ? 'rgba(14,165,233,0.22)' : p.status === 'done' ? 'rgba(16,185,129,0.15)' : p.status === 'steel' ? 'rgba(234,179,8,0.18)' : 'rgba(255,255,255,0.04)'} stroke={meta.color} strokeWidth="1" strokeDasharray="3 2" opacity={0.85} />
                <circle cx={cx} cy={cy} r={rCasing} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
                <circle className="fuste transition-all" cx={cx} cy={cy} r={rShaft} fill={meta.color} stroke={selected ? BRAND_ORANGE : '#001a26'} strokeWidth={selected ? 3 : 1.2} filter={glow} />
                {poured ? (
                  <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#001a26" fontSize="10" fontWeight="900">✓</text>
                ) : (
                  <>
                    <line x1={cx - rShaft * 0.65} y1={cy} x2={cx + rShaft * 0.65} y2={cy} stroke="#001a26" strokeWidth="0.8" />
                    <line x1={cx} y1={cy - rShaft * 0.65} x2={cx} y2={cy + rShaft * 0.65} stroke="#001a26" strokeWidth="0.8" />
                  </>
                )}
                <text x={cx} y={cy + rBell + 11} textAnchor="middle" fill={selected ? BRAND_ORANGE : poured ? '#7dd3fc' : p.status === 'digging' ? '#fdba74' : 'rgba(255,255,255,0.8)'} fontSize={selected ? 10.5 : 9} fontWeight={selected ? 900 : 700} fontFamily="ui-monospace, monospace">
                  {p.number ?? p.code}
                </text>
                {(poured || p.current_depth > 0) && (
                  <text x={cx} y={cy - rBell - 4} textAnchor="middle" fill={poured ? '#7dd3fc' : p.status === 'done' ? '#6ee7b7' : p.status === 'steel' ? '#fde047' : '#fdba74'} fontSize="8" fontWeight="800" fontFamily="ui-monospace, monospace">
                    {poured ? 'VACIADA' : `${p.current_depth.toFixed(1)}m`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hover && (
          <div
            className="absolute z-20 pointer-events-none bg-[#00283a]/95 backdrop-blur border border-[#EE9D4C]/40 rounded-2xl px-3.5 py-2.5 text-xs text-white/80 shadow-2xl min-w-[190px]"
            style={{ left: Math.min(hover.x + 16, (wrapRef.current?.clientWidth ?? 0) - 210), top: hover.y + 16 }}
          >
            <p className="font-black text-white text-sm">{hover.pile.label} <span className="text-white/50 font-bold text-xs">· {hover.pile.type}</span></p>
            <p className="font-black mt-0.5" style={{ color: STATUS_META[hover.pile.status].color }}>{STATUS_META[hover.pile.status].label} · {hover.pile.progress_pct}%</p>
            <p className="mt-1.5">Profundidad <strong className="text-white">{fmtM(hover.pile.current_depth)}</strong> de {fmtM(hover.pile.target_depth)}</p>
            <p>Ejes {hover.pile.axis_x || '—'} / {hover.pile.axis_y || '—'}</p>
            <p>Fuste Ø{hover.pile.shaft_d} · Campana Ø{hover.pile.bell_d ?? hover.pile.shaft_d}</p>
          </div>
        )}

        <p className="absolute bottom-2 right-4 text-[10px] font-bold text-white/35 pointer-events-none">Rueda: zoom · Arrastra para moverte</p>
      </div>
    </div>
  );
}
