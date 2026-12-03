import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface PillOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface PillSelectProps<T extends string> {
  value: T;
  options: PillOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  isActive?: boolean;
  align?: 'left' | 'right';
}

export function PillSelect<T extends string>({
  value,
  options,
  onChange,
  placeholder = 'Pilih...',
  isActive = false,
  align = 'left',
}: PillSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const selected = options.find((opt) => opt.value === value);

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className={`wf-pill-btn${isActive ? ' is-active' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        {selected?.icon}
        <span>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={12} style={{ opacity: 0.65 }} />
      </button>

      {isOpen && (
        <div
          className="wf-popover"
          role="listbox"
          style={align === 'right' ? { left: 'auto', right: 0 } : undefined}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value || '__empty'}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`wf-popover-item${isSelected ? ' is-selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  {opt.icon}
                  <span>{opt.label}</span>
                </span>
                {isSelected && <Check size={13} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
