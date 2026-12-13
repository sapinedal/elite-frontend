import type { PileDetail, Stratum } from '../types';
import { STATUS_META, todayIso } from '../constants';

const DAY_COLORS = ['#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#6366f1', '#14b8a6', '#f97316', '#a855f7', '#eab308'];
const TODAY_COLOR = '#10b981';
const POURED_COLOR = '#0ea5e9';

const PATTERN_FILL: Record<string, string> = {
  clay: 'url(#pp-clay)',
  gravel: 'url(#pp-gravel)',
  sand: 'url(#pp-sand)',
  rock: 'url(#pp-rock)',
};

/**
 * Perfil vertical de la pila sobre el perfil geotécnico: cada jornada de excavación con su color
 * (la de hoy en verde), la campana al fondo y la cota de diseño.
 */
export function PileProfile({ pile, strata }: { pile: PileDetail; strata: Stratum[] }) {
  const width = 300;
  const top = 18;
  const height = 360;
  const maxDepth = Math.max(pile.target_depth, pile.current_depth, ...strata.map((s) => s.depth_end)) + 0.5;
  const sy = (height - top - 10) / maxDepth;
  const y = (d: number) => top + d * sy;
  const cx = 190;
  const shaftW = 34;
  const bellW = shaftW * ((pile.bell_d ?? pile.shaft_d) / pile.shaft_d);
  const poured = pile.status === 'poured';
  const today = todayIso();

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
      <defs>
        <pattern id="pp-clay" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#fef3c7" />
          <path d="M0 4 H8" stroke="#d6b26b" strokeWidth="0.8" />
        </pattern>
        <pattern id="pp-gravel" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#f1f5f9" />
          <circle cx="3" cy="3" r="1.4" fill="#94a3b8" />
          <circle cx="8" cy="7" r="1.1" fill="#94a3b8" />
        </pattern>
        <pattern id="pp-sand" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#fefce8" />
          <circle cx="2" cy="2" r="0.6" fill="#ca8a04" />
        </pattern>
        <pattern id="pp-rock" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#ffedd5" />
          <path d="M0 12 L12 0" stroke="#d97706" strokeWidth="0.8" />
        </pattern>
      </defs>

      {/* Estratos */}
      {strata.map((s, i) => (
        <g key={`${s.name}-${i}`}>
          <rect x={0} y={y(s.depth_start)} width={130} height={(s.depth_end - s.depth_start) * sy} fill={PATTERN_FILL[s.pattern ?? ''] ?? '#f8fafc'} stroke={s.color ?? '#cbd5e1'} strokeWidth="0.8" />
          <text x={6} y={y(s.depth_start) + 12} fontSize="9" fontWeight="bold" fill="#334155">{s.name}</text>
          <text x={6} y={y(s.depth_start) + 23} fontSize="8" fill="#64748b" fontFamily="monospace">{s.depth_start.toFixed(1)}–{s.depth_end.toFixed(1)} m</text>
        </g>
      ))}

      {/* Escala */}
      {Array.from({ length: Math.floor(maxDepth) + 1 }, (_, d) => d).filter((d) => d % 2 === 0).map((d) => (
        <g key={d}>
          <line x1={134} x2={140} y1={y(d)} y2={y(d)} stroke="#94a3b8" />
          <text x={142} y={y(d) + 3} fontSize="8" fill="#94a3b8" fontFamily="monospace">{d}</text>
        </g>
      ))}

      {/* Excavación de diseño (contorno) */}
      <path
        d={`M ${cx - shaftW / 2} ${y(0)} V ${y(pile.bell_start_depth)} L ${cx - bellW / 2} ${y(pile.target_depth)} H ${cx + bellW / 2} L ${cx + shaftW / 2} ${y(pile.bell_start_depth)} V ${y(0)}`}
        fill="#f8fafc"
        stroke="#94a3b8"
        strokeDasharray="4 3"
      />

      {/* Jornadas de excavación */}
      {poured ? (
        <path
          d={`M ${cx - shaftW / 2} ${y(0)} V ${y(pile.bell_start_depth)} L ${cx - bellW / 2} ${y(pile.target_depth)} H ${cx + bellW / 2} L ${cx + shaftW / 2} ${y(pile.bell_start_depth)} V ${y(0)} Z`}
          fill={POURED_COLOR}
          opacity={0.85}
        />
      ) : (
        pile.logs.map((l, i) => {
          const w = (d: number) => (d <= pile.bell_start_depth ? shaftW : shaftW + (bellW - shaftW) * Math.min(1, (d - pile.bell_start_depth) / Math.max(0.01, pile.target_depth - pile.bell_start_depth)));
          const w1 = w(l.depth_start);
          const w2 = w(l.depth_end);
          const color = l.date === today ? TODAY_COLOR : DAY_COLORS[i % DAY_COLORS.length];
          return (
            <path
              key={l.id}
              d={`M ${cx - w1 / 2} ${y(l.depth_start)} L ${cx - w2 / 2} ${y(l.depth_end)} H ${cx + w2 / 2} L ${cx + w1 / 2} ${y(l.depth_start)} Z`}
              fill={color}
              opacity={0.85}
            >
              <title>{`${l.date}: ${l.depth_start.toFixed(2)} → ${l.depth_end.toFixed(2)} m (+${l.advance.toFixed(2)} m)`}</title>
            </path>
          );
        })
      )}

      {/* Cotas */}
      <line x1={cx - 40} x2={cx + 55} y1={y(pile.bell_start_depth)} y2={y(pile.bell_start_depth)} stroke="#8b5cf6" strokeDasharray="3 2" />
      <text x={cx + 28} y={y(pile.bell_start_depth) - 3} fontSize="8" fill="#8b5cf6" fontWeight="bold">Campana {pile.bell_start_depth.toFixed(1)}</text>
      <line x1={cx - 40} x2={cx + 55} y1={y(pile.target_depth)} y2={y(pile.target_depth)} stroke="#ef4444" strokeDasharray="3 2" />
      <text x={cx + 28} y={y(pile.target_depth) + 10} fontSize="8" fill="#ef4444" fontWeight="bold">Diseño {pile.target_depth.toFixed(1)}</text>
      {!poured && pile.current_depth > 0 && (
        <>
          <line x1={cx - 40} x2={cx + 55} y1={y(pile.current_depth)} y2={y(pile.current_depth)} stroke={STATUS_META[pile.status].color} strokeWidth="1.5" />
          <text x={cx + 28} y={y(pile.current_depth) - 3} fontSize="8.5" fill={STATUS_META[pile.status].color} fontWeight="bold">{pile.current_depth.toFixed(2)} m</text>
        </>
      )}
    </svg>
  );
}
