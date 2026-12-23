import { useEffect, useMemo, useRef } from 'react';
import { AlertTriangle, ListChecks } from 'lucide-react';
import { STATUS_STYLE, type Activity, type Schedule } from './programacionService';

export type GanttScale = 'day' | 'week' | 'month';

interface Props {
  schedule: Schedule;
  activities: Activity[];
  scale: GanttScale;
  onSelect: (activity: Activity) => void;
}

const DAY_WIDTH: Record<GanttScale, number> = { day: 30, week: 11, month: 3.6 };
const ROW = 44;
const CHAPTER_ROW = 34;
const HEAD = 48;
const DAY_MS = 86_400_000;

// Todo en UTC: así un día siempre dura 24 horas y las barras no se corren
const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
const fmt = (day: number, options: Intl.DateTimeFormatOptions) => new Date(day * DAY_MS).toLocaleDateString('es-CO', { timeZone: 'UTC', ...options });
const short = (iso: string) => fmt(toDay(iso), { day: '2-digit', month: 'short' });

type Row = { kind: 'chapter'; name: string; planned: number | null; progress: number | null; y: number } | { kind: 'activity'; activity: Activity; y: number };

/** Diagrama de Gantt: la barra clara es lo programado, la llena lo ejecutado y la marca vertical lo que debería ir hoy. */
export function GanttChart({ schedule, activities, scale, onSelect }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const px = DAY_WIDTH[scale];

  const { rows, height } = useMemo(() => {
    const groups = new Map<string, Activity[]>();
    activities.forEach((a) => groups.set(a.chapter ?? '', [...(groups.get(a.chapter ?? '') ?? []), a]));
    const list: Row[] = [];
    let y = 0;
    groups.forEach((items, name) => {
      const totals = schedule.chapters.find((c) => (c.name ?? '') === name);
      list.push({ kind: 'chapter', name: name || 'Sin capítulo', planned: totals?.planned ?? null, progress: totals?.progress ?? null, y });
      y += CHAPTER_ROW;
      items.forEach((activity) => {
        list.push({ kind: 'activity', activity, y });
        y += ROW;
      });
    });
    return { rows: list, height: y };
  }, [activities, schedule.chapters]);

  const { from, days, today } = useMemo(() => {
    const now = toDay(schedule.today);
    const starts = schedule.activities.map((a) => toDay(a.start_date));
    const ends = schedule.activities.map((a) => toDay(a.end_date));
    const margin = scale === 'month' ? 15 : 5;
    const first = Math.min(now, ...starts) - margin;
    const last = Math.max(now, ...ends) + margin * 3;
    return { from: first, days: last - first + 1, today: now };
  }, [schedule, scale]);

  const width = days * px;
  const x = (day: number) => (day - from) * px;

  const { months, ticks } = useMemo(() => {
    const monthList: { day: number; label: string }[] = [];
    const tickList: { day: number; label: string; weekend: boolean }[] = [];
    for (let d = from; d < from + days; d++) {
      const date = new Date(d * DAY_MS);
      if (d === from || date.getUTCDate() === 1) monthList.push({ day: d, label: fmt(d, scale === 'month' ? { month: 'short', year: '2-digit' } : { month: 'long', year: 'numeric' }) });
      const weekday = date.getUTCDay();
      if (scale === 'day') tickList.push({ day: d, label: String(date.getUTCDate()), weekend: weekday === 0 || weekday === 6 });
      if (scale === 'week' && weekday === 1) tickList.push({ day: d, label: String(date.getUTCDate()), weekend: false });
    }
    // El primer mes parcial se omite si no cabe su nombre antes del siguiente
    if (monthList.length > 1 && (monthList[1].day - monthList[0].day) * px < 90) monthList.shift();
    return { months: monthList, ticks: tickList };
  }, [from, days, scale, px]);

  // Al abrir o cambiar de escala, hoy queda a la vista
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, (today - from) * px - 120);
  }, [today, from, px]);

  const position = new Map(rows.flatMap((r) => (r.kind === 'activity' ? [[r.activity.id, r] as const] : [])));
  const links = rows.flatMap((r) => (r.kind !== 'activity' ? [] : r.activity.predecessor_ids.flatMap((id) => {
    const source = position.get(id);
    if (!source) return [];
    const x1 = x(toDay(source.activity.end_date) + 1);
    const y1 = source.y + ROW / 2;
    const x2 = x(toDay(r.activity.start_date));
    const y2 = r.y + ROW / 2;
    const conflict = r.activity.conflicts.includes(source.activity.name);
    const path = x2 >= x1 + 12
      ? `M ${x1} ${y1} H ${x1 + 6} V ${y2} H ${x2 - 2}`
      : `M ${x1} ${y1} H ${x1 + 6} V ${y2 + (y2 > y1 ? -ROW / 2 : ROW / 2)} H ${x2 - 10} V ${y2} H ${x2 - 2}`;
    return [{ key: `${id}-${r.activity.id}`, path, conflict }];
  })));

  return (
    <div ref={scrollRef} className="overflow-auto max-h-[70vh] bg-white rounded-3xl border border-slate-200">
      <div className="flex" style={{ width: `calc(var(--gantt-names) + ${width}px)` }}>
        {/* Actividades: fijas a la izquierda */}
        <div className="sticky left-0 z-20 bg-white border-r border-slate-200 shrink-0" style={{ width: 'var(--gantt-names)' }}>
          <div className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 flex items-end px-4 pb-2 text-xs font-black text-slate-500" style={{ height: HEAD }}>
            <span className="flex-1">Actividad</span><span className="hidden md:block w-20 text-right">Prog.</span><span className="w-14 text-right">Ejec.</span>
          </div>
          {rows.map((r) => (r.kind === 'chapter' ? (
            <div key={`c-${r.name}`} className="flex items-center px-4 bg-slate-50 border-b border-slate-100 text-xs font-black text-[#004C6C]" style={{ height: CHAPTER_ROW }}>
              <span className="flex-1 truncate">{r.name}</span>
              <span className="hidden md:block w-20 text-right tabular-nums">{r.planned === null ? '' : `${Math.round(r.planned)}%`}</span>
              <span className="w-14 text-right tabular-nums">{r.progress === null ? '' : `${Math.round(r.progress)}%`}</span>
            </div>
          ) : (
            <button key={r.activity.id} type="button" onClick={() => onSelect(r.activity)} className="w-full flex items-center px-4 border-b border-slate-100 text-left hover:bg-slate-50" style={{ height: ROW }}>
              <span className="flex-1 min-w-0 pr-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
                  <span className="truncate" title={r.activity.name}>{r.activity.name}</span>
                  {r.activity.conflicts.length > 0 && <span title={`Empieza antes de que termine: ${r.activity.conflicts.join(', ')}`}><AlertTriangle size={13} className="text-red-500" /></span>}
                  {r.activity.tasks.length > 0 && <span className="flex items-center gap-0.5 text-[11px] text-slate-400 shrink-0" title={`${r.activity.tasks.length} tarea(s) del Kanban`}><ListChecks size={12} />{r.activity.tasks.length}</span>}
                </span>
                <span className="block truncate text-[11px] font-semibold text-slate-400">{r.activity.type === 'milestone' ? `Hito · ${short(r.activity.start_date)}` : `${short(r.activity.start_date)} – ${short(r.activity.end_date)} · ${r.activity.duration} d`}{r.activity.responsible ? ` · ${r.activity.responsible.name}` : ''}</span>
              </span>
              <span className="hidden md:block w-20 text-right text-xs font-bold text-slate-400 tabular-nums">{Math.round(r.activity.planned)}%</span>
              <span className="w-14 text-right text-xs font-black tabular-nums" style={{ color: STATUS_STYLE[r.activity.status].color }}>{Math.round(r.activity.progress)}%</span>
            </button>
          )))}
        </div>

        {/* Línea de tiempo */}
        <div className="relative shrink-0" style={{ width }}>
          <div className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 overflow-hidden" style={{ height: HEAD }}>
            {months.map((m) => <span key={m.day} className="absolute top-1.5 pl-1.5 border-l border-slate-300 text-[11px] font-black text-slate-600 whitespace-nowrap first-letter:uppercase" style={{ left: x(m.day) }}>{m.label}</span>)}
            {ticks.map((t) => <span key={t.day} className={`absolute bottom-1 text-center text-[10px] font-bold ${t.weekend ? 'text-slate-300' : 'text-slate-500'}`} style={{ left: x(t.day), width: scale === 'day' ? px : px * 7 }}>{t.label}</span>)}
          </div>
          <svg width={width} height={height} className="block">
            {scale === 'day' && ticks.filter((t) => t.weekend).map((t) => <rect key={t.day} x={x(t.day)} width={px} height={height} fill="#f8fafc" />)}
            {(scale === 'month' ? months : ticks).map((t) => <line key={t.day} x1={x(t.day)} x2={x(t.day)} y2={height} stroke="#f1f5f9" />)}
            {rows.map((r) => (r.kind === 'chapter'
              ? <rect key={`c-${r.name}`} y={r.y} width={width} height={CHAPTER_ROW} fill="#f8fafc" />
              : <line key={r.activity.id} x2={width} y1={r.y + ROW} y2={r.y + ROW} stroke="#f1f5f9" />))}

            <defs>
              {['#94a3b8', '#ef4444'].map((c) => <marker key={c} id={`gantt-arrow-${c.slice(1)}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill={c} /></marker>)}
            </defs>
            {links.map((l) => <path key={l.key} d={l.path} fill="none" stroke={l.conflict ? '#ef4444' : '#94a3b8'} strokeWidth={1.3} markerEnd={`url(#gantt-arrow-${l.conflict ? 'ef4444' : '94a3b8'})`} />)}

            {rows.map((r) => {
              if (r.kind === 'chapter') return null;
              const a = r.activity;
              const color = STATUS_STYLE[a.status].color;
              const left = x(toDay(a.start_date));
              const w = a.duration * px;
              const mid = r.y + ROW / 2;
              const title = `${a.name}\n${a.start_date} a ${a.end_date}\nProgramado ${Math.round(a.planned)}% · Ejecutado ${Math.round(a.progress)}% · ${a.status_label}`;
              if (a.type === 'milestone') {
                const c = left + px / 2;
                return <path key={a.id} d={`M ${c} ${mid - 9} L ${c + 9} ${mid} L ${c} ${mid + 9} L ${c - 9} ${mid} Z`} fill={a.status === 'completada' ? color : '#EE9D4C'} stroke="#fff" className="cursor-pointer" onClick={() => onSelect(a)}><title>{title}</title></path>;
              }
              return (
                <g key={a.id} className="cursor-pointer" onClick={() => onSelect(a)}>
                  <title>{title}</title>
                  <rect x={left} y={mid - 9} width={w} height={18} rx={5} fill={color} opacity={0.25} />
                  {a.progress > 0 && <rect x={left} y={mid - 9} width={Math.max(3, (w * a.progress) / 100)} height={18} rx={5} fill={color} />}
                  {a.planned > 0 && a.planned < 100 && <line x1={left + (w * a.planned) / 100} x2={left + (w * a.planned) / 100} y1={mid - 12} y2={mid + 12} stroke="#0f172a" strokeWidth={1.5} />}
                </g>
              );
            })}
            <line x1={x(today) + px / 2} x2={x(today) + px / 2} y2={height} stroke="#dc2626" strokeDasharray="4 3" />
          </svg>
        </div>
      </div>
    </div>
  );
}
