import type { MaterialPatternKey } from '../types';

/** Fondos que se pueden elegir para un material. */
export const MATERIAL_PATTERNS: { value: MaterialPatternKey; label: string }[] = [
  { value: 'solid', label: 'Liso' },
  { value: 'lines', label: 'Rayas (arcillas, limos)' },
  { value: 'dots', label: 'Puntos (gravas, bolos)' },
  { value: 'sand', label: 'Punteado fino (arenas)' },
  { value: 'diagonal', label: 'Diagonales (roca)' },
  { value: 'cross', label: 'Cuadrícula (rellenos)' },
];

/**
 * Definición SVG del fondo de un material con su color. Va dentro de <defs>; se usa con fill={`url(#id)`}.
 */
export function MaterialPatternDef({ id, pattern, color }: { id: string; pattern: MaterialPatternKey | null | undefined; color: string }) {
  const bg = `${color}33`;
  switch (pattern) {
    case 'lines':
      return (
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={bg} />
          <path d="M0 4 H8" stroke={color} strokeWidth="1" />
        </pattern>
      );
    case 'dots':
      return (
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={bg} />
          <circle cx="3" cy="3" r="1.6" fill={color} />
          <circle cx="8" cy="7.5" r="1.2" fill={color} />
        </pattern>
      );
    case 'sand':
      return (
        <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill={bg} />
          <circle cx="1.5" cy="1.5" r="0.6" fill={color} />
          <circle cx="4" cy="3.8" r="0.5" fill={color} />
        </pattern>
      );
    case 'diagonal':
      return (
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={bg} />
          <path d="M-1 11 L11 -1" stroke={color} strokeWidth="1" />
        </pattern>
      );
    case 'cross':
      return (
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={bg} />
          <path d="M0 0.5 H8 M0.5 0 V8" stroke={color} strokeWidth="0.8" />
        </pattern>
      );
    default:
      return (
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={`${color}66`} />
        </pattern>
      );
  }
}

/** Muestra pequeña del fondo y color de un material. */
export function MaterialSwatch({ pattern, color, className = 'h-9 w-full' }: { pattern: MaterialPatternKey | null | undefined; color: string | null; className?: string }) {
  const c = color ?? '#94a3b8';
  const id = `sw-${pattern ?? 'solid'}-${c.replace('#', '')}`;
  return (
    <svg className={`${className} rounded-xl border border-slate-200 overflow-hidden`} preserveAspectRatio="none" viewBox="0 0 40 24">
      <defs><MaterialPatternDef id={id} pattern={pattern} color={c} /></defs>
      <rect width="40" height="24" fill={`url(#${id})`} />
    </svg>
  );
}
