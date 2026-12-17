import type { MaterialPatternKey, PileDetail } from '../types';
import { MaterialPatternDef } from './MaterialPattern';
import { STATUS_META, todayIso } from '../constants';

const DAY_COLORS = ['#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#6366f1', '#14b8a6', '#f97316', '#a855f7', '#eab308'];
const TODAY_COLOR = '#10b981';
const POURED_COLOR = '#0ea5e9';

const NO_MATERIAL = '#cbd5e1';

/** Tramos excavados agrupados por material: jornadas seguidas con el mismo material forman un solo tramo. */
function materialSegments(pile: PileDetail) {
  const segments: { name: string; color: string; pattern: MaterialPatternKey | null; from: number; to: number; dates: string[] }[] = [];
  for (const l of pile.logs) {
    if (l.depth_end <= l.depth_start) continue; // jornada sin avance
    const name = l.material?.name ?? 'Sin material registrado';
    const color = l.material?.color ?? NO_MATERIAL;
    const last = segments[segments.length - 1];
    if (last && last.name === name && Math.abs(last.to - l.depth_start) < 0.001) {
      last.to = l.depth_end;
      last.dates.push(l.date);
    } else {
      segments.push({ name, color, pattern: l.material?.pattern ?? null, from: l.depth_start, to: l.depth_end, dates: [l.date] });
    }
  }
  return segments;
}

/**
 * Perfil vertical de la pila: a la izquierda el material que se fue encontrando según lo registrado en
 * cada jornada (no el estudio geotécnico); a la derecha cada jornada de excavación con su color (la de
 * hoy en verde), la campana al fondo y la cota de diseño.
 */
export function PileProfile({ pile }: { pile: PileDetail }) {
  const width = 300;
  const top = 18;
  const height = 360;
  const maxDepth = Math.max(pile.target_depth, pile.current_depth) + 0.5;
  const segments = materialSegments(pile);
  const sy = (height - top - 10) / maxDepth;
  const y = (d: number) => top + d * sy;
  const cx = 190;
  const shaftW = 34;
  const bellW = shaftW * ((pile.bell_d ?? pile.shaft_d) / pile.shaft_d);
  const poured = pile.status === 'poured';
  const today = todayIso();

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
      {/* Material encontrado por tramo, según lo registrado cada día */}
      <rect x={0} y={y(0)} width={130} height={(pile.target_depth) * sy} fill="#f8fafc" stroke="#e2e8f0" strokeDasharray="3 3" />
      {pile.current_depth < pile.target_depth && (
        <text x={65} y={y((pile.current_depth + pile.target_depth) / 2)} textAnchor="middle" fontSize="8.5" fill="#94a3b8" fontWeight="bold">Por excavar</text>
      )}
      {segments.map((s, i) => {
        const h = (s.to - s.from) * sy;
        return (
          <g key={`${s.name}-${i}`}>
            <defs><MaterialPatternDef id={`pp-mat-${pile.id}-${i}`} pattern={s.pattern} color={s.color} /></defs>
            <rect x={0} y={y(s.from)} width={130} height={h} fill={`url(#pp-mat-${pile.id}-${i})`} stroke={s.color} strokeWidth="0.8">
              <title>{`${s.name}: ${s.from.toFixed(2)}–${s.to.toFixed(2)} m (${s.dates.length} jornada(s))`}</title>
            </rect>
            {h >= 11 && <text x={6} y={y(s.from) + Math.min(12, h - 2)} fontSize="9" fontWeight="bold" fill="#334155">{s.name}</text>}
            {h >= 22 && <text x={6} y={y(s.from) + 23} fontSize="8" fill="#64748b" fontFamily="monospace">{s.from.toFixed(1)}–{s.to.toFixed(1)} m</text>}
          </g>
        );
      })}
      {segments.length === 0 && (
        <text x={65} y={y(0) + 14} textAnchor="middle" fontSize="8.5" fill="#94a3b8" fontWeight="bold">Sin excavación registrada</text>
      )}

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
