import React, { useMemo, useRef, useState } from 'react';

interface SuggestInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /** Máximo de sugerencias visibles */
  limit?: number;
}

// Ignora tildes y mayúsculas al comparar
const normalize = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Campo de texto libre con sugerencias propias de la aplicación (reemplaza el datalist del navegador):
 * se puede escribir un valor nuevo o elegir uno ya usado para escribirlo igual.
 */
export const SuggestInput: React.FC<SuggestInputProps> = ({ value, onChange, suggestions, placeholder, disabled, required, className, limit = 8 }) => {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const blurTimer = useRef<number | null>(null);

  const matches = useMemo(() => {
    const q = normalize(value.trim());
    return [...new Set(suggestions)].filter((s) => s && normalize(s) !== q && (!q || normalize(s).includes(q))).slice(0, limit);
  }, [suggestions, value, limit]);

  const pick = (s: string) => {
    onChange(s);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => (h + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => (h - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(matches[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={`relative ${open ? 'z-50' : ''}`}>
      <input
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          blurTimer.current = window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
      />
      {open && !disabled && matches.length > 0 && (
        <div className="absolute z-50 w-full min-w-[200px] mt-2 bg-white border border-slate-200/80 rounded-2xl shadow-2xl py-2 animate-in fade-in zoom-in-95 duration-150 max-h-60 overflow-y-auto">
          <p className="px-4 pb-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ya usados</p>
          {matches.map((s, i) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              onMouseEnter={() => setHighlight(i)}
              className={`w-full text-left px-4 py-2 text-sm font-semibold transition-colors ${i === highlight ? 'bg-blue-50 text-[#004C6C]' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
