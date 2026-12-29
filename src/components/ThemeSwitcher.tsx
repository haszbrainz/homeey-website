'use client';

import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '@/lib/types';
import { useTheme } from './ThemeProvider';

const OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { id: 'light', label: 'Terang', Icon: Sun },
  { id: 'dark', label: 'Gelap', Icon: Moon },
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Pilih mode tampilan"
      className="inline-flex items-center gap-1 rounded-[10px] p-1"
      style={{ backgroundColor: 'var(--surface-high)' }}
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3 text-[12px] font-medium transition-[background-color,color,box-shadow] duration-150"
            style={
              active
                ? {
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                    boxShadow: '0 1px 2px rgba(17, 24, 39, 0.08)',
                  }
                : {
                    color: 'var(--muted)',
                  }
            }
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
